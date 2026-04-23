import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useSbaTasks, useTeachers, useCourses } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { ClipboardCheck, Plus, Pencil, Trash2, Search, Loader2, X } from 'lucide-react';
import type { SbaTask } from '@/types';

const TASK_TYPES = [
  { value: 'test', label: 'Test' },
  { value: 'exam', label: 'Exam' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'project', label: 'Project' },
  { value: 'practical', label: 'Practical' },
  { value: 'oral', label: 'Oral' },
  { value: 'investigation', label: 'Investigation' },
  { value: 'pat', label: 'PAT' },
  { value: 'case_study', label: 'Case Study' },
];

const PHASES = [
  { value: 'foundation', label: 'Foundation (R-3)' },
  { value: 'intermediate', label: 'Intermediate (4-6)' },
  { value: 'senior', label: 'Senior (7-9)' },
  { value: 'fet', label: 'FET (10-12)' },
];

const STATUS_COLORS: Record<string, string> = {
  upcoming: 'text-blue-600',
  in_progress: 'text-amber-600',
  completed: 'text-emerald-600',
  overdue: 'text-red-500',
};

const GRADES = ['R', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

export function SbaManagerPanel() {
  const { school } = useAuth();
  const { data: tasks, loading, refetch } = useSbaTasks();
  const { data: teachers } = useTeachers();
  const { data: courses } = useCourses();

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const [editing, setEditing] = useState<SbaTask | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState('');

  const subjects = useMemo(() => [...new Set(courses.map(c => c.subject).filter(Boolean))], [courses]);

  const filtered = useMemo(() => tasks.filter(t => {
    if (search && !t.taskName.toLowerCase().includes(search.toLowerCase()) && !t.subject.toLowerCase().includes(search.toLowerCase())) return false;
    if (gradeFilter && t.grade !== gradeFilter) return false;
    if (termFilter && t.term !== Number(termFilter)) return false;
    return true;
  }), [tasks, search, gradeFilter, termFilter]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const completed = filtered.filter(t => t.status === 'completed').length;
    const overdue = filtered.filter(t => t.status === 'overdue').length;
    const totalWeight = filtered.reduce((s, t) => s + t.weighting, 0);
    return { total, completed, overdue, totalWeight: Math.round(totalWeight) };
  }, [filtered]);

  const openAdd = () => { setForm({ subject: '', grade: '', term: 1, task_name: '', task_type: 'test', weighting: 0, max_marks: 100, due_date: '', status: 'upcoming', teacher_id: '', phase: 'fet' }); setAdding(true); setEditing(null); };
  const openEdit = (t: SbaTask) => { setForm({ subject: t.subject, grade: t.grade, term: t.term, task_name: t.taskName, task_type: t.taskType, weighting: t.weighting, max_marks: t.maxMarks, due_date: t.dueDate, status: t.status, teacher_id: t.teacherId || '', phase: t.phase }); setEditing(t); setAdding(false); };
  const close = () => { setAdding(false); setEditing(null); };

  const save = async () => {
    setError('');
    if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; }
    setSaving(true);
    try {
      if (editing) await updateRow('sba_tasks', editing.id, form);
      else await insertRow('sba_tasks', form, school.id);
      await refetch();
      close();
    } catch (err: any) { console.error('[SBA] Save failed:', err); setError(err?.message || 'Save failed'); }
    setSaving(false);
  };

  const remove = async () => { if (!delId) return; await deleteRow('sba_tasks', delId); await refetch(); setDelId(''); };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <div className="space-y-5 max-w-7xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">SBA Task Manager</h1>
          <p className="text-sm text-muted-foreground">School-Based Assessment tasks aligned with CAPS weightings</p>
        </div>
        <button onClick={openAdd} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> Add Task</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-foreground">{stats.total}</p>
          <p className="text-xs text-muted-foreground">Total Tasks</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-emerald-600">{stats.completed}</p>
          <p className="text-xs text-muted-foreground">Completed</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-red-500">{stats.overdue}</p>
          <p className="text-xs text-muted-foreground">Overdue</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-foreground">{stats.totalWeight}%</p>
          <p className="text-xs text-muted-foreground">Total Weighting</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tasks..." className="lumina-input pl-9 py-2 text-sm w-full" />
        </div>
        <select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)} className="lumina-input py-2 text-sm">
          <option value="">All Grades</option>
          {GRADES.map(g => <option key={g} value={g}>Grade {g}</option>)}
        </select>
        <select value={termFilter} onChange={e => setTermFilter(e.target.value)} className="lumina-input py-2 text-sm">
          <option value="">All Terms</option>
          {[1, 2, 3, 4].map(t => <option key={t} value={t}>Term {t}</option>)}
        </select>
      </div>

      <div className="bg-card border border-border/40 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Task</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Subject</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Grade</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Term</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Type</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Weight</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Due Date</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Status</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-8 text-sm text-muted-foreground">No SBA tasks yet.</td></tr>
              ) : filtered.map(t => (
                <tr key={t.id} className="border-t border-border/30">
                  <td className="px-4 py-2.5 font-medium text-foreground">{t.taskName}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{t.subject}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{t.grade}</td>
                  <td className="px-4 py-2.5 text-center text-muted-foreground">{t.term}</td>
                  <td className="px-4 py-2.5 text-center text-xs">{TASK_TYPES.find(tt => tt.value === t.taskType)?.label || t.taskType}</td>
                  <td className="px-4 py-2.5 text-center tabular-nums">{t.weighting}%</td>
                  <td className="px-4 py-2.5 text-center text-muted-foreground">{t.dueDate || '—'}</td>
                  <td className="px-4 py-2.5 text-center"><span className={`text-xs font-medium ${STATUS_COLORS[t.status] || ''}`}>{t.status.replace('_', ' ')}</span></td>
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

      {/* Form */}
      {(adding || editing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">{editing ? 'Edit Task' : 'Add SBA Task'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground">Task Name</label>
                <input value={String(form.task_name ?? '')} onChange={e => setForm({ ...form, task_name: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs text-muted-foreground">Subject</label>
                  <input list="sba-subj" value={String(form.subject ?? '')} onChange={e => setForm({ ...form, subject: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  <datalist id="sba-subj">{subjects.map(s => <option key={s} value={s} />)}</datalist>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Grade</label>
                  <select value={String(form.grade ?? '')} onChange={e => setForm({ ...form, grade: e.target.value })} className="lumina-input py-1.5 text-sm w-full">
                    <option value="">Select</option>
                    {GRADES.map(g => <option key={g} value={g}>Grade {g}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs text-muted-foreground">Term</label>
                  <select value={String(form.term ?? 1)} onChange={e => setForm({ ...form, term: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full">
                    {[1, 2, 3, 4].map(t => <option key={t} value={t}>Term {t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Task Type</label>
                  <select value={String(form.task_type ?? 'test')} onChange={e => setForm({ ...form, task_type: e.target.value })} className="lumina-input py-1.5 text-sm w-full">
                    {TASK_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Phase</label>
                  <select value={String(form.phase ?? 'fet')} onChange={e => setForm({ ...form, phase: e.target.value })} className="lumina-input py-1.5 text-sm w-full">
                    {PHASES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs text-muted-foreground">Weighting %</label>
                  <input type="number" value={String(form.weighting ?? 0)} onChange={e => setForm({ ...form, weighting: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Max Marks</label>
                  <input type="number" value={String(form.max_marks ?? 100)} onChange={e => setForm({ ...form, max_marks: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Due Date</label>
                  <input type="date" value={String(form.due_date ?? '')} onChange={e => setForm({ ...form, due_date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs text-muted-foreground">Status</label>
                  <select value={String(form.status ?? 'upcoming')} onChange={e => setForm({ ...form, status: e.target.value })} className="lumina-input py-1.5 text-sm w-full">
                    <option value="upcoming">Upcoming</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Teacher</label>
                  <select value={String(form.teacher_id ?? '')} onChange={e => setForm({ ...form, teacher_id: e.target.value || null })} className="lumina-input py-1.5 text-sm w-full">
                    <option value="">Unassigned</option>
                    {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button onClick={save} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : null} {editing ? 'Update' : 'Add Task'}
                </button>
                <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {delId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-sm mx-4">
            <p className="text-sm font-medium text-foreground mb-2">Delete this SBA task?</p>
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

export default function AdminSbaManager() {
  return <DashboardLayout><SbaManagerPanel /></DashboardLayout>;
}
