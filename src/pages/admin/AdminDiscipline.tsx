import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DeleteDialog } from '@/components/shared/FormModal';
import { useDisciplineIncidents, useStudents } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import {
  ShieldAlert, Plus, Pencil, Trash2, Search, Eye,
  AlertTriangle, CheckCircle2, X, Loader2, Users, Clock,
} from 'lucide-react';
import { useState, useMemo } from 'react';
import type { DisciplineIncident } from '@/types';

const INCIDENT_TYPES = [
  { value: 'late_coming', label: 'Late Coming' },
  { value: 'bunking', label: 'Bunking / Truancy' },
  { value: 'fighting', label: 'Fighting' },
  { value: 'bullying', label: 'Bullying' },
  { value: 'vandalism', label: 'Vandalism' },
  { value: 'dress_code', label: 'Dress Code Violation' },
  { value: 'disruptive', label: 'Disruptive Behaviour' },
  { value: 'substance', label: 'Substance Abuse' },
  { value: 'theft', label: 'Theft' },
  { value: 'cheating', label: 'Cheating / Plagiarism' },
  { value: 'other', label: 'Other' },
] as const;

const SEVERITY_LEVELS = [
  { value: 'minor', label: 'Minor', color: 'text-blue-600 bg-blue-50 dark:bg-blue-500/10', points: '1-2' },
  { value: 'moderate', label: 'Moderate', color: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10', points: '3-5' },
  { value: 'major', label: 'Major', color: 'text-orange-600 bg-orange-50 dark:bg-orange-500/10', points: '6-8' },
  { value: 'critical', label: 'Critical', color: 'text-red-600 bg-red-50 dark:bg-red-500/10', points: '9-10' },
] as const;

const ACTIONS = [
  { value: 'none', label: 'No Action' },
  { value: 'verbal_warning', label: 'Verbal Warning' },
  { value: 'written_warning', label: 'Written Warning' },
  { value: 'detention', label: 'Detention' },
  { value: 'community_service', label: 'Community Service' },
  { value: 'parent_meeting', label: 'Parent Meeting' },
  { value: 'suspension', label: 'Suspension' },
  { value: 'expulsion_referral', label: 'Expulsion Referral' },
  { value: 'counseling', label: 'Counselling Referral' },
] as const;

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  open: { label: 'Open', color: 'lumina-badge-blue' },
  resolved: { label: 'Resolved', color: 'lumina-badge-green' },
  escalated: { label: 'Escalated', color: 'lumina-badge-red' },
  dismissed: { label: 'Dismissed', color: 'text-gray-500 bg-gray-100 dark:bg-gray-500/20 px-2 py-0.5 rounded-full text-[10px] font-semibold' },
};

export const DisciplinePanel = () => {
  const { school, user } = useAuth();
  const { t } = useI18n();
  const { data: incidents, refetch } = useDisciplineIncidents();
  const { data: students } = useStudents();
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const emptyForm = {
    student_id: '', incident_type: 'late_coming' as string, severity: 'minor' as string,
    description: '', location: '', date_of_incident: new Date().toISOString().slice(0, 10),
    witnesses: '', action_taken: 'verbal_warning' as string, demerit_points: 1,
    parent_notified: false, parent_notified_date: '', follow_up_date: '', follow_up_notes: '',
    status: 'open' as string,
  };
  const [form, setForm] = useState(emptyForm);

  const studentMap = useMemo(() => new Map(students.map(s => [s.id, s])), [students]);

  const resetForm = () => { setForm(emptyForm); setEditingId(null); setShowForm(false); };

  const openEdit = (inc: DisciplineIncident) => {
    setEditingId(inc.id);
    setForm({
      student_id: inc.studentId, incident_type: inc.incidentType, severity: inc.severity,
      description: inc.description, location: inc.location,
      date_of_incident: inc.dateOfIncident, witnesses: inc.witnesses,
      action_taken: inc.actionTaken, demerit_points: inc.demeritPoints,
      parent_notified: inc.parentNotified,
      parent_notified_date: inc.parentNotifiedDate ?? '',
      follow_up_date: inc.followUpDate ?? '',
      follow_up_notes: inc.followUpNotes ?? '',
      status: inc.status,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    setError('');
    if (!form.student_id || !form.description) return;
    if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; }
    setSaving(true);
    try {
      const payload = {
        ...form,
        parent_notified_date: form.parent_notified_date || null,
        follow_up_date: form.follow_up_date || null,
        follow_up_notes: form.follow_up_notes || null,
        reported_by: user?.id,
      };
      if (editingId) await updateRow('discipline_incidents', editingId, payload);
      else await insertRow('discipline_incidents', payload, school?.id);
      await refetch();
      resetForm();
    } finally { setSaving(false); }
  };

  const handleResolve = async (id: string) => {
    await updateRow('discipline_incidents', id, {
      status: 'resolved', resolved_by: user?.id, resolved_at: new Date().toISOString(),
    });
    await refetch();
  };

  const handleEscalate = async (id: string) => {
    await updateRow('discipline_incidents', id, { status: 'escalated' });
    await refetch();
  };

  const handleDelete = async () => {
    if (deleting) { await deleteRow('discipline_incidents', deleting); await refetch(); }
    setDeleting(null);
  };

  const filtered = useMemo(() => {
    let f = incidents;
    if (search) {
      const q = search.toLowerCase();
      f = f.filter(i =>
        (studentMap.get(i.studentId)?.name ?? '').toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.location.toLowerCase().includes(q)
      );
    }
    if (severityFilter) f = f.filter(i => i.severity === severityFilter);
    if (statusFilter) f = f.filter(i => i.status === statusFilter);
    if (typeFilter) f = f.filter(i => i.incidentType === typeFilter);
    return f.sort((a, b) => b.dateOfIncident.localeCompare(a.dateOfIncident));
  }, [incidents, search, severityFilter, statusFilter, typeFilter, studentMap]);

  // Stats
  const openCount = incidents.filter(i => i.status === 'open').length;
  const totalDemerits = incidents.reduce((s, i) => s + i.demeritPoints, 0);
  const repeatOffenders = useMemo(() => {
    const counts = new Map<string, number>();
    incidents.forEach(i => counts.set(i.studentId, (counts.get(i.studentId) ?? 0) + 1));
    return [...counts.entries()].filter(([, c]) => c >= 3).length;
  }, [incidents]);

  const viewingInc = viewingId ? incidents.find(i => i.id === viewingId) : null;

  const sevBadge = (sev: string) => {
    const s = SEVERITY_LEVELS.find(l => l.value === sev);
    return s ? `${s.color} px-2 py-0.5 rounded-full text-[10px] font-semibold` : '';
  };

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
              <ShieldAlert size={16} className="text-red-600" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">{t('discipline.title', 'Discipline Log')}</h1>
              <p className="text-[13px] text-muted-foreground">{t('discipline.subtitle', 'Record incidents, issue warnings, track patterns')}</p>
            </div>
          </div>
          <button onClick={() => { resetForm(); setShowForm(true); }} className="lumina-btn-primary">
            <Plus size={16} /> {t('discipline.logIncident', 'Log Incident')}
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <ShieldAlert size={18} className="text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{incidents.length}</p>
              <p className="text-xs text-muted-foreground">{t('discipline.totalIncidents', 'Total Incidents')}</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Clock size={18} className="text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-600">{openCount}</p>
              <p className="text-xs text-muted-foreground">{t('discipline.openCases', 'Open Cases')}</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center">
              <AlertTriangle size={18} className="text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-red-600">{repeatOffenders}</p>
              <p className="text-xs text-muted-foreground">{t('discipline.repeatOffenders', 'Repeat Offenders')} (3+)</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
              <Users size={18} className="text-violet-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{totalDemerits}</p>
              <p className="text-xs text-muted-foreground">{t('discipline.totalDemerits', 'Total Demerits')}</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student, description..." className="lumina-input pl-9 text-sm w-full" />
          </div>
          <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="lumina-input text-sm py-2 w-40">
            <option value="">All Types</option>
            {INCIDENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <select value={severityFilter} onChange={e => setSeverityFilter(e.target.value)} className="lumina-input text-sm py-2 w-32">
            <option value="">All Severity</option>
            {SEVERITY_LEVELS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input text-sm py-2 w-32">
            <option value="">All Status</option>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
            <option value="escalated">Escalated</option>
            <option value="dismissed">Dismissed</option>
          </select>
        </div>

        {/* Add/Edit Form */}
        {showForm && (
          <div className="lumina-card p-5 space-y-4 border-primary/30">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-foreground">{editingId ? 'Edit Incident' : 'Log New Incident'}</h3>
              <button onClick={resetForm} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Student *</label>
                <select value={form.student_id} onChange={e => setForm(p => ({ ...p, student_id: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                  <option value="">— Select —</option>
                  {students.sort((a, b) => a.name.localeCompare(b.name)).map(s => (
                    <option key={s.id} value={s.id}>{s.name} — Grade {s.grade}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Incident Type *</label>
                <select value={form.incident_type} onChange={e => setForm(p => ({ ...p, incident_type: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                  {INCIDENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Severity *</label>
                <select value={form.severity} onChange={e => setForm(p => ({ ...p, severity: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                  {SEVERITY_LEVELS.map(s => <option key={s.value} value={s.value}>{s.label} ({s.points} pts)</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Date *</label>
                <input type="date" value={form.date_of_incident} onChange={e => setForm(p => ({ ...p, date_of_incident: e.target.value }))} className="lumina-input text-sm w-full mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Location</label>
                <input value={form.location} onChange={e => setForm(p => ({ ...p, location: e.target.value }))} className="lumina-input text-sm w-full mt-1" placeholder="e.g. Classroom 4B, Sports field" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Action Taken</label>
                <select value={form.action_taken} onChange={e => setForm(p => ({ ...p, action_taken: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                  {ACTIONS.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="text-xs font-medium text-muted-foreground">Description *</label>
                <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} className="lumina-input text-sm w-full mt-1" rows={2} placeholder="Describe what happened..." />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Witnesses</label>
                <input value={form.witnesses} onChange={e => setForm(p => ({ ...p, witnesses: e.target.value }))} className="lumina-input text-sm w-full mt-1" placeholder="Names of witnesses" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Demerit Points</label>
                <input type="number" value={form.demerit_points} onChange={e => setForm(p => ({ ...p, demerit_points: Number(e.target.value) }))} min={0} max={10} className="lumina-input text-sm w-full mt-1" />
              </div>
              <div className="flex items-end gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.parent_notified} onChange={e => setForm(p => ({ ...p, parent_notified: e.target.checked }))} className="w-4 h-4 rounded" />
                  Parent Notified
                </label>
              </div>
              {form.parent_notified && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Date Notified</label>
                  <input type="date" value={form.parent_notified_date} onChange={e => setForm(p => ({ ...p, parent_notified_date: e.target.value }))} className="lumina-input text-sm w-full mt-1" />
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-muted-foreground">Follow-up Date</label>
                <input type="date" value={form.follow_up_date} onChange={e => setForm(p => ({ ...p, follow_up_date: e.target.value }))} className="lumina-input text-sm w-full mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Status</label>
                <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                  <option value="open">Open</option>
                  <option value="resolved">Resolved</option>
                  <option value="escalated">Escalated</option>
                  <option value="dismissed">Dismissed</option>
                </select>
              </div>
            </div>
            {error && <p className="text-sm text-destructive mb-2">{error}</p>}
            <div className="flex gap-2">
              <button onClick={handleSave} disabled={saving || !form.student_id || !form.description} className="lumina-btn-primary text-sm disabled:opacity-50">
                {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : editingId ? 'Update Incident' : 'Log Incident'}
              </button>
              <button onClick={resetForm} className="lumina-btn-ghost text-sm">Cancel</button>
            </div>
          </div>
        )}

        {/* Incidents List */}
        {filtered.length === 0 && !showForm ? (
          <div className="lumina-card p-8 text-center text-sm text-muted-foreground">
            <ShieldAlert size={32} className="mx-auto mb-2 text-muted-foreground/40" />
            No discipline incidents found.
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(inc => {
              const student = studentMap.get(inc.studentId);
              const stInfo = STATUS_LABELS[inc.status] ?? STATUS_LABELS.open;
              return (
                <div key={inc.id} className="lumina-card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-foreground">{student?.name ?? 'Unknown'}</span>
                      <span className={stInfo.color + ' text-[10px]'}>{stInfo.label}</span>
                      <span className={sevBadge(inc.severity)}>
                        {SEVERITY_LEVELS.find(s => s.value === inc.severity)?.label}
                      </span>
                      <span className="lumina-badge-blue text-[10px]">
                        {INCIDENT_TYPES.find(t => t.value === inc.incidentType)?.label}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                      {inc.dateOfIncident} · {inc.location || 'No location'} · {inc.demeritPoints} demerit{inc.demeritPoints !== 1 ? 's' : ''}
                      {inc.parentNotified ? ' · Parent notified ✓' : ''}
                    </p>
                    <p className="text-xs text-foreground/70 mt-0.5 line-clamp-1">{inc.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {inc.status === 'open' && (
                      <>
                        <button onClick={() => handleResolve(inc.id)} className="lumina-btn-primary text-xs py-1 px-2.5">Resolve</button>
                        <button onClick={() => handleEscalate(inc.id)} className="lumina-btn-ghost text-xs py-1 px-2.5 text-amber-600">Escalate</button>
                      </>
                    )}
                    <button onClick={() => setViewingId(inc.id)} className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground"><Eye size={14} /></button>
                    <button onClick={() => openEdit(inc)} className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                    <button onClick={() => setDeleting(inc.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 size={14} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* View Detail Modal */}
        {viewingInc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setViewingId(null)} />
            <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-foreground">Incident Details</h2>
                <button onClick={() => setViewingId(null)} className="p-1.5 rounded-md hover:bg-muted/60"><X size={16} /></button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-muted-foreground block">Student</span><span className="font-medium">{studentMap.get(viewingInc.studentId)?.name ?? 'Unknown'}</span></div>
                <div><span className="text-xs text-muted-foreground block">Grade</span><span className="font-medium">{studentMap.get(viewingInc.studentId)?.grade ?? '—'}</span></div>
                <div><span className="text-xs text-muted-foreground block">Type</span><span className="font-medium">{INCIDENT_TYPES.find(t => t.value === viewingInc.incidentType)?.label}</span></div>
                <div><span className="text-xs text-muted-foreground block">Severity</span><span className={`font-medium ${sevBadge(viewingInc.severity)}`}>{SEVERITY_LEVELS.find(s => s.value === viewingInc.severity)?.label}</span></div>
                <div><span className="text-xs text-muted-foreground block">Date</span><span className="font-medium">{viewingInc.dateOfIncident}</span></div>
                <div><span className="text-xs text-muted-foreground block">Location</span><span className="font-medium">{viewingInc.location || '—'}</span></div>
                <div><span className="text-xs text-muted-foreground block">Demerit Points</span><span className="font-bold text-red-600">{viewingInc.demeritPoints}</span></div>
                <div><span className="text-xs text-muted-foreground block">Action Taken</span><span className="font-medium">{ACTIONS.find(a => a.value === viewingInc.actionTaken)?.label}</span></div>
                <div className="col-span-2"><span className="text-xs text-muted-foreground block">Description</span><p className="font-medium">{viewingInc.description}</p></div>
                {viewingInc.witnesses && <div className="col-span-2"><span className="text-xs text-muted-foreground block">Witnesses</span><p className="font-medium">{viewingInc.witnesses}</p></div>}
                <div><span className="text-xs text-muted-foreground block">Parent Notified</span><span className="font-medium">{viewingInc.parentNotified ? `Yes${viewingInc.parentNotifiedDate ? ` (${viewingInc.parentNotifiedDate})` : ''}` : 'No'}</span></div>
                <div><span className="text-xs text-muted-foreground block">Status</span><span className={`${STATUS_LABELS[viewingInc.status]?.color ?? ''} text-[10px]`}>{STATUS_LABELS[viewingInc.status]?.label}</span></div>
                {viewingInc.followUpDate && <div><span className="text-xs text-muted-foreground block">Follow-up Date</span><span className="font-medium">{viewingInc.followUpDate}</span></div>}
                {viewingInc.followUpNotes && <div className="col-span-2"><span className="text-xs text-muted-foreground block">Follow-up Notes</span><p className="font-medium">{viewingInc.followUpNotes}</p></div>}
              </div>
            </div>
          </div>
        )}
      </div>

      <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={handleDelete} title="Delete incident?" description="This will permanently remove this discipline record." />
    </>
  );
};

const AdminDiscipline = () => (
  <DashboardLayout>
    <DisciplinePanel />
  </DashboardLayout>
);

export default AdminDiscipline;
