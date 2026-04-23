import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { FormModal, DeleteDialog, type FormField } from '@/components/shared/FormModal';
import { useAnnouncements } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { Megaphone, Plus, Pencil, Trash2, AlertTriangle, Bell, Info, Calendar, UserCircle, ChevronDown, ChevronUp, Pin, Mail, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { sendEmail, getParentEmails, buildAnnouncementEmail } from '@/lib/email';
import type { Announcement } from '@/types';

const priorityConfig: Record<string, { gradient: string; icon: typeof AlertTriangle; iconColor: string; border: string; badge: string; badgeBg: string; glow: string }> = {
  high: {
    gradient: 'from-red-500/10 via-red-500/5 to-transparent',
    icon: AlertTriangle,
    iconColor: 'text-red-500',
    border: 'border-l-red-500',
    badge: 'text-red-700 dark:text-red-400',
    badgeBg: 'bg-red-100 dark:bg-red-500/20',
    glow: 'shadow-red-500/5',
  },
  medium: {
    gradient: 'from-transparent to-transparent',
    icon: Bell,
    iconColor: 'text-amber-500',
    border: 'border-l-amber-500',
    badge: 'text-amber-700 dark:text-amber-400',
    badgeBg: 'bg-amber-100 dark:bg-amber-500/20',
    glow: '',
  },
  low: {
    gradient: 'from-blue-500/10 via-blue-500/5 to-transparent',
    icon: Info,
    iconColor: 'text-blue-500',
    border: 'border-l-blue-500',
    badge: 'text-blue-700 dark:text-blue-400',
    badgeBg: 'bg-blue-100 dark:bg-blue-500/20',
    glow: 'shadow-blue-500/5',
  },
};

const announcementFields: FormField[] = [
  { key: 'title', label: 'Title', required: true, placeholder: 'e.g. Term 2 Exam Timetable Released' },
  { key: 'content', label: 'Content', type: 'textarea', required: true, placeholder: 'Announcement details...' },
  { key: 'author', label: 'Author', required: true, placeholder: 'e.g. Principal Dlamini' },
  { key: 'priority', label: 'Priority', type: 'select', required: true, options: [
    { label: 'High', value: 'high' },
    { label: 'Medium', value: 'medium' },
    { label: 'Low', value: 'low' },
  ]},
  { key: 'date', label: 'Date', required: true, placeholder: 'YYYY-MM-DD' },
];

const emptyAnnouncement = { title: '', content: '', author: '', priority: 'medium', date: new Date().toISOString().slice(0, 10) };

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} week${Math.floor(days / 7) > 1 ? 's' : ''} ago`;
  return dateStr;
}

export const AnnouncementsPanel = () => {
  const { school } = useAuth();
  const { t } = useI18n();
  const { data: announcements, refetch } = useAnnouncements();
  const [filter, setFilter] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInit, setFormInit] = useState<Record<string, unknown>>(emptyAnnouncement);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);

  const openAdd = () => { setEditingId(null); setFormInit(emptyAnnouncement); setFormOpen(true); };
  const openEdit = (a: Announcement) => {
    setEditingId(a.id);
    setFormInit({ title: a.title, content: a.content, author: a.author, priority: a.priority, date: a.date });
    setFormOpen(true);
  };
  const openDelete = (id: string) => { setDeletingId(id); setDeleteOpen(true); };

  const handleSubmit = async (data: Record<string, unknown>) => {
    if (editingId) await updateRow('announcements', editingId, data);
    else await insertRow('announcements', data, school?.id);
    await refetch();
  };
  const handleDelete = async () => {
    if (deletingId) await deleteRow('announcements', deletingId);
    await refetch();
  };

  const handleEmailParents = async (a: Announcement) => {
    if (!school?.id) return;
    setSendingEmailId(a.id);
    try {
      const emails = await getParentEmails(school.id);
      if (emails.length === 0) {
        toast.error('No parent emails found. Ensure students have parent emails on file.');
        return;
      }
      const html = buildAnnouncementEmail(a.title, a.content, a.author, school.name || 'Your School');
      const result = await sendEmail({
        to: emails,
        subject: `📢 ${a.title}`,
        html,
        schoolId: school.id,
        type: 'announcement',
      });
      toast.success(`Announcement emailed to ${result.sent} parent${result.sent !== 1 ? 's' : ''}!`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to send emails');
    } finally {
      setSendingEmailId(null);
    }
  };

  const filtered = announcements.filter(a => !filter || a.priority === filter);
  const pinnedCount = filtered.filter(a => a.priority === 'high').length;

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md shadow-primary/20">
              <Megaphone size={16} className="text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">{t('announcements.title', 'Announcements')}</h1>
              <p className="text-[13px] text-muted-foreground">
                {filtered.length} announcement{filtered.length !== 1 ? 's' : ''}
                {pinnedCount > 0 && <span className="text-red-500 font-medium"> · {pinnedCount} urgent</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex rounded-lg border border-border overflow-hidden">
              {[
                { value: '', label: 'All' },
                { value: 'high', label: 'Urgent' },
                { value: 'medium', label: 'Normal' },
                { value: 'low', label: 'Info' },
              ].map(f => (
                <button
                  key={f.value}
                  onClick={() => setFilter(f.value)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    filter === f.value
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button onClick={openAdd} className="lumina-btn-primary">
              <Plus size={16} /> New
            </button>
          </div>
        </div>

        {/* Empty State */}
        {filtered.length === 0 && (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
              <Megaphone size={28} className="text-muted-foreground/40" />
            </div>
            <p className="text-lg font-semibold text-foreground">No announcements</p>
            <p className="text-sm text-muted-foreground mt-1">Create your first announcement to communicate with your school.</p>
            <button onClick={openAdd} className="lumina-btn-primary mt-4 mx-auto">
              <Plus size={16} /> Create Announcement
            </button>
          </div>
        )}

        {/* Announcement Cards */}
        <div className="space-y-3 max-w-2xl">
          {filtered.map(a => {
            const cfg = priorityConfig[a.priority] || priorityConfig.low;
            const PriorityIcon = cfg.icon;
            const isExpanded = expandedId === a.id;
            const isLong = a.content.length > 120;

            return (
              <div
                key={a.id}
                className={`group relative rounded-lg border border-border/60 bg-card overflow-hidden transition-all duration-300 hover:shadow-md ${cfg.glow} border-l-[3px] ${cfg.border}`}
              >
                <div className={`absolute inset-0 bg-gradient-to-r ${cfg.gradient} pointer-events-none`} />

                <div className="relative p-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-lg ${cfg.badgeBg} flex items-center justify-center shrink-0 mt-0.5`}>
                      <PriorityIcon size={14} className={cfg.iconColor} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                            {a.priority === 'high' && (
                              <span className="flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-widest text-red-500">
                                <Pin size={8} /> Pinned
                              </span>
                            )}
                            <span className={`px-1.5 py-px rounded-full text-[9px] font-bold uppercase tracking-wider ${cfg.badgeBg} ${cfg.badge}`}>
                              {a.priority}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-foreground leading-snug">{a.title}</h3>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => handleEmailParents(a)}
                            disabled={sendingEmailId === a.id}
                            className="p-1.5 rounded-md hover:bg-blue-500/10 text-muted-foreground hover:text-blue-600 transition-colors disabled:opacity-50"
                            title="Email to parents"
                          >
                            {sendingEmailId === a.id ? <Loader2 size={13} className="animate-spin" /> : <Mail size={13} />}
                          </button>
                          <button onClick={() => openEdit(a)} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                            <Pencil size={13} />
                          </button>
                          <button onClick={() => openDelete(a.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <p className={`text-xs text-muted-foreground mt-1.5 leading-relaxed ${!isExpanded && isLong ? 'line-clamp-2' : ''}`}>
                        {a.content}
                      </p>
                      {isLong && (
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : a.id)}
                          className="flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary/80 mt-1 transition-colors"
                        >
                          {isExpanded ? <><ChevronUp size={11} /> Show less</> : <><ChevronDown size={11} /> Read more</>}
                        </button>
                      )}

                      <div className="flex items-center gap-3 mt-2 pt-2 border-t border-border/30">
                        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <UserCircle size={11} className="opacity-60" />
                          <span className="font-medium">{a.author}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Calendar size={11} className="opacity-60" />
                          <span>{timeAgo(a.date)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <FormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Announcement' : 'New Announcement'}
        description={editingId ? 'Update this announcement.' : 'Create a new school-wide announcement.'}
        fields={announcementFields}
        initial={formInit}
        onSubmit={handleSubmit}
      />
      <DeleteDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete announcement?"
        description="This announcement will be permanently removed."
      />
    </>
  );
};

const AdminAnnouncements = () => (
  <DashboardLayout><AnnouncementsPanel /></DashboardLayout>
);

export default AdminAnnouncements;
