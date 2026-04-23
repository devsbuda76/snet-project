import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useRealtimeTable } from '@/hooks/useRealtimeTable';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  MessageSquarePlus, Bug, Lightbulb, TrendingUp, HelpCircle, Star,
  Loader2, ChevronDown, ChevronUp, ExternalLink, Clock, CheckCircle2,
  Eye, AlertCircle, XCircle, Search,
} from 'lucide-react';
import { useState } from 'react';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';

interface Feedback {
  id: string;
  user_id: string | null;
  school_id: string | null;
  category: string;
  rating: number | null;
  message: string;
  page_url: string;
  status: string;
  admin_notes: string;
  created_at: string;
  updated_at: string;
  // joined
  user_name?: string;
  user_email?: string;
  school_name?: string;
}

const CATEGORY_META: Record<string, { label: string; icon: typeof Bug; color: string }> = {
  bug: { label: 'Bug', icon: Bug, color: 'text-red-500 bg-red-500/10' },
  feature: { label: 'Feature', icon: Lightbulb, color: 'text-amber-500 bg-amber-500/10' },
  improvement: { label: 'Improvement', icon: TrendingUp, color: 'text-blue-500 bg-blue-500/10' },
  other: { label: 'Other', icon: HelpCircle, color: 'text-gray-500 bg-gray-500/10' },
};

const STATUS_META: Record<string, { label: string; color: string }> = {
  new: { label: 'New', color: 'lumina-badge-blue' },
  reviewed: { label: 'Reviewed', color: 'lumina-badge-purple' },
  in_progress: { label: 'In Progress', color: 'lumina-badge-amber' },
  resolved: { label: 'Resolved', color: 'lumina-badge-green' },
  dismissed: { label: 'Dismissed', color: 'lumina-badge-red' },
};

const mapFeedback = (r: Record<string, unknown>): Feedback => ({
  id: String(r.id),
  user_id: r.user_id ? String(r.user_id) : null,
  school_id: r.school_id ? String(r.school_id) : null,
  category: String(r.category ?? 'other'),
  rating: r.rating != null ? Number(r.rating) : null,
  message: String(r.message ?? ''),
  page_url: String(r.page_url ?? ''),
  status: String(r.status ?? 'new'),
  admin_notes: String(r.admin_notes ?? ''),
  created_at: String(r.created_at ?? ''),
  updated_at: String(r.updated_at ?? ''),
});

export function FeedbackPanel() {
  const { role } = useAuth();
  const isSystemEngineer = role === 'system_engineer';
  const { data: feedback, loading, refetch } = useRealtimeTable<Feedback>('user_feedback', mapFeedback);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedFeedback, setSelectedFeedback] = useState<Feedback | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Record<string, { name: string; email: string }>>({});
  const [schools, setSchools] = useState<Record<string, string>>({});
  const [loadedMeta, setLoadedMeta] = useState(false);

  // Fetch user/school names once feedback loads
  if (feedback.length > 0 && !loadedMeta && !loading) {
    setLoadedMeta(true);
    const userIds = [...new Set(feedback.map(f => f.user_id).filter(Boolean))] as string[];
    const schoolIds = [...new Set(feedback.map(f => f.school_id).filter(Boolean))] as string[];
    if (userIds.length) {
      supabase.from('profiles').select('id, name, email').in('id', userIds).then(({ data }) => {
        if (data) {
          const map: Record<string, { name: string; email: string }> = {};
          data.forEach((p: Record<string, unknown>) => { map[String(p.id)] = { name: String(p.name ?? ''), email: String(p.email ?? '') }; });
          setProfiles(map);
        }
      });
    }
    if (schoolIds.length) {
      supabase.from('schools').select('id, name').in('id', schoolIds).then(({ data }) => {
        if (data) {
          const map: Record<string, string> = {};
          data.forEach((s: Record<string, unknown>) => { map[String(s.id)] = String(s.name ?? ''); });
          setSchools(map);
        }
      });
    }
  }

  const handleStatusChange = async (id: string, newStatus: string) => {
    setUpdatingId(id);
    await supabase.from('user_feedback').update({ status: newStatus, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
    setUpdatingId(null);
  };

  const handleNotesChange = async (id: string, notes: string) => {
    await supabase.from('user_feedback').update({ admin_notes: notes, updated_at: new Date().toISOString() }).eq('id', id);
    await refetch();
  };

  const filtered = feedback
    .filter(f => {
      if (categoryFilter && f.category !== categoryFilter) return false;
      if (statusFilter && f.status !== statusFilter) return false;
      if (search) {
        const s = search.toLowerCase();
        const userName = profiles[f.user_id ?? '']?.name ?? '';
        const schoolName = schools[f.school_id ?? ''] ?? '';
        return f.message.toLowerCase().includes(s) || userName.toLowerCase().includes(s) || schoolName.toLowerCase().includes(s);
      }
      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const counts = {
    total: feedback.length,
    new: feedback.filter(f => f.status === 'new').length,
    bugs: feedback.filter(f => f.category === 'bug').length,
    avgRating: feedback.filter(f => f.rating).length > 0
      ? (feedback.reduce((s, f) => s + (f.rating ?? 0), 0) / feedback.filter(f => f.rating).length).toFixed(1)
      : '—',
  };

  return (
    <>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md shadow-primary/20">
              <MessageSquarePlus size={16} className="text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">User Feedback</h1>
              <p className="text-[13px] text-muted-foreground">
                {isSystemEngineer ? 'All feedback across all schools' : 'Feedback from your school users'}
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="animate-spin text-primary" />
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="lumina-card p-3.5 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                  <MessageSquarePlus size={16} className="text-primary" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground">{counts.total}</p>
                  <p className="text-[11px] text-muted-foreground">Total</p>
                </div>
              </div>
              <div className="lumina-card p-3.5 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <AlertCircle size={16} className="text-blue-500" />
                </div>
                <div>
                  <p className="text-xl font-bold text-blue-600">{counts.new}</p>
                  <p className="text-[11px] text-muted-foreground">New</p>
                </div>
              </div>
              <div className="lumina-card p-3.5 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-red-500/10 flex items-center justify-center">
                  <Bug size={16} className="text-red-500" />
                </div>
                <div>
                  <p className="text-xl font-bold text-red-600">{counts.bugs}</p>
                  <p className="text-[11px] text-muted-foreground">Bugs</p>
                </div>
              </div>
              <div className="lumina-card p-3.5 flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center">
                  <Star size={16} className="text-amber-500" />
                </div>
                <div>
                  <p className="text-xl font-bold text-amber-600">{counts.avgRating}</p>
                  <p className="text-[11px] text-muted-foreground">Avg Rating</p>
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search feedback..."
                  className="lumina-input text-[13px] pl-8 pr-3 py-1.5 w-full"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={e => setCategoryFilter(e.target.value)}
                className="lumina-input text-[13px] py-1.5 px-2.5"
              >
                <option value="">All Categories</option>
                <option value="bug">Bugs</option>
                <option value="feature">Features</option>
                <option value="improvement">Improvements</option>
                <option value="other">Other</option>
              </select>
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="lumina-input text-[13px] py-1.5 px-2.5"
              >
                <option value="">All Statuses</option>
                <option value="new">New</option>
                <option value="reviewed">Reviewed</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>

            {/* Feedback list */}
            <div className="space-y-2">
              {filtered.length === 0 && (
                <div className="lumina-card p-8 text-center">
                  <MessageSquarePlus size={28} className="mx-auto text-muted-foreground/40 mb-2" />
                  <p className="text-[13px] text-muted-foreground">No feedback found</p>
                </div>
              )}
              {filtered.map(f => {
                const catMeta = CATEGORY_META[f.category] || CATEGORY_META.other;
                const statusMeta = STATUS_META[f.status] || STATUS_META.new;
                const CatIcon = catMeta.icon;
                const userName = profiles[f.user_id ?? '']?.name || 'Unknown User';
                const schoolName = schools[f.school_id ?? ''] || '';
                const timeAgo = getRelativeTime(f.created_at);

                return (
                  <div key={f.id} className="lumina-card overflow-hidden">
                    <button
                      onClick={() => setSelectedFeedback(f)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/20 transition-colors"
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${catMeta.color}`}>
                        <CatIcon size={14} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-semibold text-foreground">{userName}</span>
                          {schoolName && <span className="text-[11px] text-muted-foreground">· {schoolName}</span>}
                          <span className="text-[11px] text-muted-foreground">· {timeAgo}</span>
                        </div>
                        <p className="text-[13px] text-muted-foreground truncate mt-0.5">{f.message}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {f.rating && (
                          <span className="flex items-center gap-0.5 text-[11px] text-amber-500">
                            <Star size={11} className="fill-amber-400" /> {f.rating}
                          </span>
                        )}
                        <span className={`${statusMeta.color} text-[10px]`}>{statusMeta.label}</span>
                        <Eye size={14} className="text-muted-foreground" />
                      </div>
                    </button>
                  </div>
                );
              })}

              {/* Landscape Feedback Detail Modal */}
              {selectedFeedback && (() => {
                const f = selectedFeedback;
                const catMeta = CATEGORY_META[f.category] || CATEGORY_META.other;
                const statusMeta = STATUS_META[f.status] || STATUS_META.new;
                const CatIcon = catMeta.icon;
                const userName = profiles[f.user_id ?? '']?.name || 'Unknown User';
                const userEmail = profiles[f.user_id ?? '']?.email || '';
                const schoolName = schools[f.school_id ?? ''] || '';
                return (
                  <Dialog open={!!selectedFeedback} onOpenChange={open => { if (!open) setSelectedFeedback(null); }}>
                    <DialogContent className="max-w-4xl w-[95vw]">
                      <DialogHeader>
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${catMeta.color}`}>
                            <CatIcon size={16} />
                          </div>
                          <div className="min-w-0">
                            <DialogTitle className="text-base">{userName}</DialogTitle>
                            <DialogDescription className="flex items-center gap-2 flex-wrap mt-0.5">
                              <span className={`${statusMeta.color} text-[10px]`}>{statusMeta.label}</span>
                              <span className="text-[11px]">{catMeta.label}</span>
                              {schoolName && <span className="text-[11px]">· {schoolName}</span>}
                              {f.rating != null && (
                                <span className="flex items-center gap-0.5 text-[11px] text-amber-500">
                                  <Star size={11} className="fill-amber-400" /> {f.rating}/5
                                </span>
                              )}
                            </DialogDescription>
                          </div>
                        </div>
                      </DialogHeader>

                      {/* Two-column landscape layout */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2">
                        {/* Left – Message & Meta */}
                        <div className="space-y-4">
                          <div>
                            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">Message</label>
                            <div className="bg-muted/30 rounded-lg p-4 max-h-[220px] overflow-y-auto">
                              <p className="text-[13px] text-foreground whitespace-pre-wrap leading-relaxed">{f.message}</p>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">Details</label>
                            <div className="grid grid-cols-2 gap-2 text-[12px]">
                              {userEmail && (
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <span className="font-medium text-foreground">Email</span>
                                  <span className="truncate">{userEmail}</span>
                                </div>
                              )}
                              {f.page_url && (
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <ExternalLink size={11} />
                                  <span className="truncate">{f.page_url}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Clock size={11} />
                                <span>{new Date(f.created_at).toLocaleString()}</span>
                              </div>
                              {f.updated_at && f.updated_at !== f.created_at && (
                                <div className="flex items-center gap-1.5 text-muted-foreground">
                                  <CheckCircle2 size={11} />
                                  <span>Updated {new Date(f.updated_at).toLocaleString()}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right – Status & Admin Notes */}
                        <div className="space-y-4">
                          <div>
                            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">Status</label>
                            <div className="flex items-center gap-2">
                              <select
                                value={f.status}
                                onChange={async e => {
                                  await handleStatusChange(f.id, e.target.value);
                                  setSelectedFeedback({ ...f, status: e.target.value });
                                }}
                                disabled={updatingId === f.id}
                                className="lumina-input text-[13px] py-1.5 px-2.5 flex-1"
                              >
                                <option value="new">New</option>
                                <option value="reviewed">Reviewed</option>
                                <option value="in_progress">In Progress</option>
                                <option value="resolved">Resolved</option>
                                <option value="dismissed">Dismissed</option>
                              </select>
                              {updatingId === f.id && <Loader2 size={14} className="animate-spin text-primary" />}
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">Admin Notes</label>
                            <textarea
                              defaultValue={f.admin_notes}
                              onBlur={async e => {
                                if (e.target.value !== f.admin_notes) {
                                  await handleNotesChange(f.id, e.target.value);
                                  setSelectedFeedback({ ...f, admin_notes: e.target.value });
                                }
                              }}
                              placeholder="Add internal notes..."
                              rows={6}
                              className="lumina-input text-[13px] w-full resize-none"
                            />
                          </div>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                );
              })()}
            </div>
          </>
        )}
      </div>
    </>
  );
}

export default function AdminFeedback() {
  return <DashboardLayout><FeedbackPanel /></DashboardLayout>;
}

function getRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}
