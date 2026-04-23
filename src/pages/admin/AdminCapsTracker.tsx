import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useCapsTopics, useTeachers, useCourses } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { BookOpen, Plus, Pencil, Trash2, Search, Loader2, CheckCircle2, Clock, AlertTriangle, X } from 'lucide-react';
import type { CapsTopic } from '@/types';

const STATUS_COLORS: Record<string, string> = {
  not_started: 'text-muted-foreground',
  in_progress: 'text-blue-600',
  completed: 'text-emerald-600',
  behind: 'text-red-500',
};

const STATUS_LABELS: Record<string, string> = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  completed: 'Completed',
  behind: 'Behind Schedule',
};

const GRADES = ['R', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const TERMS = [1, 2, 3, 4];

export function CapsTrackerPanel() {
  const { school } = useAuth();
  const { data: topics, loading, refetch } = useCapsTopics();
  const { data: teachers } = useTeachers();
  const { data: courses } = useCourses();

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [editing, setEditing] = useState<CapsTopic | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState('');

  const subjects = useMemo(() => [...new Set(courses.map(c => c.subject).filter(Boolean))], [courses]);

  const filtered = useMemo(() => topics.filter(t => {
    if (search && !t.topic.toLowerCase().includes(search.toLowerCase()) && !t.subject.toLowerCase().includes(search.toLowerCase())) return false;
    if (gradeFilter && t.grade !== gradeFilter) return false;
    if (termFilter && t.term !== Number(termFilter)) return false;
    if (subjectFilter && t.subject !== subjectFilter) return false;
    return true;
  }), [topics, search, gradeFilter, termFilter, subjectFilter]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const completed = filtered.filter(t => t.status === 'completed').length;
    const behind = filtered.filter(t => t.status === 'behind').length;
    const inProgress = filtered.filter(t => t.status === 'in_progress').length;
    return { total, completed, behind, inProgress, pct: total ? Math.round((completed / total) * 100) : 0 };
  }, [filtered]);

  const openAdd = () => { setForm({ subject: '', grade: '', term: 1, topic: '', subtopic: '', hours_allocated: 0, hours_completed: 0, status: 'not_started', teacher_id: '', notes: '' }); setAdding(true); setEditing(null); };
  const openEdit = (t: CapsTopic) => { setForm({ subject: t.subject, grade: t.grade, term: t.term, topic: t.topic, subtopic: t.subtopic, hours_allocated: t.hoursAllocated, hours_completed: t.hoursCompleted, status: t.status, teacher_id: t.teacherId || '', notes: t.notes }); setEditing(t); setAdding(false); };
  const close = () => { setAdding(false); setEditing(null); };

  const save = async () => {
    setError('');
    if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; }
    setSaving(true);
    try {
      if (editing) {
        await updateRow('caps_topics', editing.id, form);
      } else {
        await insertRow('caps_topics', form, school.id);
      }
      await refetch();
      close();
    } catch (err: any) { console.error('[CAPS] Save failed:', err); setError(err?.message || 'Save failed'); }
    setSaving(false);
  };

  const remove = async () => {
    if (!delId) return;
    await deleteRow('caps_topics', delId);
    await refetch();
    setDelId('');
  };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <div className="space-y-5 max-w-7xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">CAPS Curriculum Tracker</h1>
          <p className="text-sm text-muted-foreground">Track topic coverage per subject, grade and term</p>
        </div>
        <button onClick={openAdd} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> Add Topic</button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-foreground">{stats.total}</p>
          <p className="text-xs text-muted-foreground">Total Topics</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-emerald-600">{stats.pct}%</p>
          <p className="text-xs text-muted-foreground">Coverage</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-blue-600">{stats.inProgress}</p>
          <p className="text-xs text-muted-foreground">In Progress</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-red-500">{stats.behind}</p>
          <p className="text-xs text-muted-foreground">Behind Schedule</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search topics..." className="lumina-input pl-9 py-2 text-sm w-full" />
        </div>
        <select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)} className="lumina-input py-2 text-sm">
          <option value="">All Grades</option>
          {GRADES.map(g => <option key={g} value={g}>Grade {g}</option>)}
        </select>
        <select value={termFilter} onChange={e => setTermFilter(e.target.value)} className="lumina-input py-2 text-sm">
          <option value="">All Terms</option>
          {TERMS.map(t => <option key={t} value={t}>Term {t}</option>)}
        </select>
        <select value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)} className="lumina-input py-2 text-sm">
          <option value="">All Subjects</option>
          {subjects.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-card border border-border/40 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Subject</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Grade</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Term</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Topic</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Hours</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Status</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-sm text-muted-foreground">No CAPS topics found. Add your first topic to start tracking.</td></tr>
              ) : filtered.map(t => (
                <tr key={t.id} className="border-t border-border/30">
                  <td className="px-4 py-2.5 font-medium text-foreground">{t.subject}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{t.grade}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">Term {t.term}</td>
                  <td className="px-4 py-2.5">
                    <p className="text-foreground">{t.topic}</p>
                    {t.subtopic && <p className="text-xs text-muted-foreground">{t.subtopic}</p>}
                  </td>
                  <td className="px-4 py-2.5 text-center tabular-nums text-muted-foreground">{t.hoursCompleted}/{t.hoursAllocated}h</td>
                  <td className="px-4 py-2.5 text-center">
                    <span className={`text-xs font-medium ${STATUS_COLORS[t.status]}`}>{STATUS_LABELS[t.status]}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openEdit(t)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                      <button onClick={() => setDelId(t.id)} className="p-1 rounded hover:bg-muted/50 text-red-500"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Form Modal */}
      {(adding || editing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">{editing ? 'Edit Topic' : 'Add CAPS Topic'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs text-muted-foreground">Subject</label>
                  <input list="subj-list" value={String(form.subject ?? '')} onChange={e => setForm({ ...form, subject: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  <datalist id="subj-list">{subjects.map(s => <option key={s} value={s} />)}</datalist>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Grade</label>
                  <select value={String(form.grade ?? '')} onChange={e => setForm({ ...form, grade: e.target.value })} className="lumina-input py-1.5 text-sm w-full">
                    <option value="">Select</option>
                    {GRADES.map(g => <option key={g} value={g}>Grade {g}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs text-muted-foreground">Term</label>
                  <select value={String(form.term ?? 1)} onChange={e => setForm({ ...form, term: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full">
                    {TERMS.map(t => <option key={t} value={t}>Term {t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Status</label>
                  <select value={String(form.status ?? 'not_started')} onChange={e => setForm({ ...form, status: e.target.value })} className="lumina-input py-1.5 text-sm w-full">
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="behind">Behind Schedule</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Topic</label>
                <input value={String(form.topic ?? '')} onChange={e => setForm({ ...form, topic: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Subtopic</label>
                <input value={String(form.subtopic ?? '')} onChange={e => setForm({ ...form, subtopic: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs text-muted-foreground">Hours Allocated</label>
                  <input type="number" value={String(form.hours_allocated ?? 0)} onChange={e => setForm({ ...form, hours_allocated: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Hours Completed</label>
                  <input type="number" value={String(form.hours_completed ?? 0)} onChange={e => setForm({ ...form, hours_completed: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" />
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Teacher</label>
                <select value={String(form.teacher_id ?? '')} onChange={e => setForm({ ...form, teacher_id: e.target.value || null })} className="lumina-input py-1.5 text-sm w-full">
                  <option value="">Unassigned</option>
                  {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Notes</label>
                <textarea value={String(form.notes ?? '')} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} className="lumina-input py-1.5 text-sm w-full" />
              </div>
              <div className="flex gap-2 pt-1">
                <button onClick={save} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : null} {editing ? 'Update' : 'Add Topic'}
                </button>
                <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {delId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-sm mx-4">
            <p className="text-sm font-medium text-foreground mb-2">Delete this topic?</p>
            <p className="text-xs text-muted-foreground mb-4">This action cannot be undone.</p>
            <div className="flex gap-2">
              <button onClick={remove} className="lumina-btn-primary bg-red-600 hover:bg-red-700 flex-1 text-sm py-2">Delete</button>
              <button onClick={() => setDelId('')} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminCapsTracker() {
  return <DashboardLayout><CapsTrackerPanel /></DashboardLayout>;
}
