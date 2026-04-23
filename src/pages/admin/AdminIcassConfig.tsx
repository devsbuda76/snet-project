import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useIcassConfigs, useCourses } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import {
  ClipboardList, Plus, Pencil, Trash2, Search, X, Loader2,
  Scale, BarChart3, BookOpen, GraduationCap, Copy,
} from 'lucide-react';
import { useState, useMemo } from 'react';
import type { IcassConfig } from '@/types';

const GRADES = ['8', '9', '10', '11', '12'];
const TERMS = ['Term 1', 'Term 2', 'Term 3', 'Term 4'];
const ASSESSMENT_TYPES = [
  { value: 'test', label: 'Test' },
  { value: 'exam', label: 'Exam' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'practical', label: 'Practical' },
  { value: 'oral', label: 'Oral' },
  { value: 'research', label: 'Research Project' },
  { value: 'portfolio', label: 'Portfolio' },
  { value: 'case_study', label: 'Case Study' },
  { value: 'investigation', label: 'Investigation' },
  { value: 'pat', label: 'PAT (Practical Assessment Task)' },
] as const;

const SA_SUBJECTS = [
  'Mathematics', 'Mathematical Literacy', 'Physical Sciences', 'Life Sciences',
  'Accounting', 'Business Studies', 'Economics', 'Geography', 'History',
  'English HL', 'English FAL', 'Afrikaans HL', 'Afrikaans FAL', 'IsiZulu HL', 'IsiZulu FAL',
  'IsiXhosa HL', 'IsiXhosa FAL', 'Sesotho HL', 'Setswana HL',
  'Life Orientation', 'Information Technology', 'Computer Applications Technology',
  'Engineering Graphics & Design', 'Tourism', 'Visual Arts', 'Music', 'Dramatic Arts',
  'Consumer Studies', 'Hospitality Studies', 'Agricultural Sciences', 'Agricultural Technology',
];

export const IcassConfigPanel = () => {
  const { school, user } = useAuth();
  const { t } = useI18n();
  const [gradeFilter, setGradeFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const [search, setSearch] = useState('');
  const { data: configs, loading, refetch } = useIcassConfigs(
    gradeFilter || undefined,
    subjectFilter || undefined,
  );

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const emptyForm = {
    grade: '12', subject: '', term: 'Term 1', assessment_type: 'test',
    task_number: 1, weight: 0, description: '',
  };
  const [form, setForm] = useState(emptyForm);

  const resetForm = () => { setForm(emptyForm); setEditingId(null); setShowForm(false); };

  const openEdit = (c: IcassConfig) => {
    setEditingId(c.id);
    setForm({
      grade: c.grade, subject: c.subject, term: c.term,
      assessment_type: c.assessmentType, task_number: c.taskNumber,
      weight: c.weight, description: c.description,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    setError('');
    if (!form.subject || !form.grade) return;
    if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; }
    setSaving(true);
    try {
      if (editingId) await updateRow('icass_configs', editingId, form);
      else await insertRow('icass_configs', form, school.id);
      await refetch();
      resetForm();
    } catch (err: any) {
      console.error('[ICASS] Save failed:', err);
      setError(err?.message || 'Save failed');
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (deleting) { await deleteRow('icass_configs', deleting); await refetch(); }
    setDeleting(null);
  };

  const handleDuplicate = async (c: IcassConfig) => {
    await insertRow('icass_configs', {
      grade: c.grade, subject: c.subject, term: c.term,
      assessment_type: c.assessmentType, task_number: c.taskNumber + 1,
      weight: c.weight, description: c.description,
    }, school?.id);
    await refetch();
  };

  const filtered = useMemo(() => {
    let f = configs;
    if (termFilter) f = f.filter(c => c.term === termFilter);
    if (search) {
      const q = search.toLowerCase();
      f = f.filter(c =>
        c.subject.toLowerCase().includes(q) ||
        c.assessmentType.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    }
    return f.sort((a, b) => {
      const g = a.grade.localeCompare(b.grade);
      if (g !== 0) return g;
      const s = a.subject.localeCompare(b.subject);
      if (s !== 0) return s;
      const t = a.term.localeCompare(b.term);
      if (t !== 0) return t;
      return a.taskNumber - b.taskNumber;
    });
  }, [configs, termFilter, search]);

  // Group configs by grade+subject for weight totals
  const weightSummary = useMemo(() => {
    const map = new Map<string, number>();
    configs.forEach(c => {
      const key = `${c.grade}|${c.subject}|${c.term}`;
      map.set(key, (map.get(key) ?? 0) + c.weight);
    });
    return map;
  }, [configs]);

  const uniqueSubjects = useMemo(() =>
    [...new Set(configs.map(c => c.subject))].filter(Boolean).sort(),
  [configs]);

  // Stats
  const totalConfigs = configs.length;
  const subjectsConfigured = new Set(configs.map(c => `${c.grade}-${c.subject}`)).size;
  const gradesConfigured = new Set(configs.map(c => c.grade)).size;
  const avgWeight = configs.length > 0
    ? (configs.reduce((s, c) => s + c.weight, 0) / configs.length).toFixed(1)
    : '0';

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
              <ClipboardList size={16} className="text-violet-600" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">ICASS Configuration</h1>
              <p className="text-[13px] text-muted-foreground">Manage assessment weightings by grade, subject &amp; term</p>
            </div>
          </div>
          <button onClick={() => { resetForm(); setShowForm(true); }} className="lumina-btn-primary">
            <Plus size={16} /> Add Assessment
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
              <ClipboardList size={18} className="text-violet-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{totalConfigs}</p>
              <p className="text-xs text-muted-foreground">Total Assessments</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <BookOpen size={18} className="text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-600">{subjectsConfigured}</p>
              <p className="text-xs text-muted-foreground">Subject Configs</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <GraduationCap size={18} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-600">{gradesConfigured}</p>
              <p className="text-xs text-muted-foreground">Grades Active</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Scale size={18} className="text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-600">{avgWeight}%</p>
              <p className="text-xs text-muted-foreground">Avg Weight</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search assessments..." className="lumina-input pl-9 py-2 text-sm w-full" />
          </div>
          <select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)} className="lumina-input py-2 text-sm">
            <option value="">All Grades</option>
            {GRADES.map(g => <option key={g} value={g}>Grade {g}</option>)}
          </select>
          <select value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)} className="lumina-input py-2 text-sm">
            <option value="">All Subjects</option>
            {SA_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={termFilter} onChange={e => setTermFilter(e.target.value)} className="lumina-input py-2 text-sm">
            <option value="">All Terms</option>
            {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/30">
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Grade</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Subject</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Term</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Assessment</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Task #</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Weight</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Term Total</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-sm text-muted-foreground">No assessments configured. Add ICASS weightings to get started.</td></tr>
              ) : filtered.map(c => {
                const termKey = `${c.grade}|${c.subject}|${c.term}`;
                const termTotal = weightSummary.get(termKey) ?? 0;
                const overWeight = termTotal > 100;
                const typeLabel = ASSESSMENT_TYPES.find(a => a.value === c.assessmentType)?.label ?? c.assessmentType;
                return (
                  <tr key={c.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-violet-500/10 text-violet-600 text-xs font-bold">{c.grade}</span>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-foreground">{c.subject}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{c.term}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-foreground">{typeLabel}</span>
                      {c.description && <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{c.description}</p>}
                    </td>
                    <td className="px-4 py-2.5 text-center font-mono text-muted-foreground">{c.taskNumber}</td>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold tabular-nums text-foreground">{c.weight}%</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs font-semibold tabular-nums ${overWeight ? 'text-red-600' : termTotal === 100 ? 'text-emerald-600' : 'text-muted-foreground'}`}>
                        {termTotal}%
                        {overWeight && <span className="ml-1 text-[10px]">⚠</span>}
                        {termTotal === 100 && <span className="ml-1 text-[10px]">✓</span>}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => handleDuplicate(c)} className="p-1.5 rounded hover:bg-muted/50 text-muted-foreground" title="Duplicate">
                          <Copy size={13} />
                        </button>
                        <button onClick={() => openEdit(c)} className="p-1.5 rounded hover:bg-muted/50 text-muted-foreground" title="Edit">
                          <Pencil size={13} />
                        </button>
                        <button onClick={() => setDeleting(c.id)} className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-500/10 text-muted-foreground hover:text-red-600" title="Delete">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Weight summary per term */}
        {gradeFilter && subjectFilter && (
          <div className="lumina-card p-4">
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <BarChart3 size={14} className="text-violet-600" />
              Weight Summary — Grade {gradeFilter} {subjectFilter}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {TERMS.map(term => {
                const key = `${gradeFilter}|${subjectFilter}|${term}`;
                const total = weightSummary.get(key) ?? 0;
                return (
                  <div key={term} className="text-center">
                    <p className="text-xs text-muted-foreground mb-1">{term}</p>
                    <div className="relative w-full h-2 rounded-full bg-muted/50 overflow-hidden">
                      <div
                        className={`absolute inset-y-0 left-0 rounded-full transition-all ${
                          total > 100 ? 'bg-red-500' : total === 100 ? 'bg-emerald-500' : 'bg-violet-500'
                        }`}
                        style={{ width: `${Math.min(total, 100)}%` }}
                      />
                    </div>
                    <p className={`text-sm font-bold mt-1 tabular-nums ${total > 100 ? 'text-red-600' : total === 100 ? 'text-emerald-600' : 'text-foreground'}`}>
                      {total}%
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-lg p-6 w-full max-w-lg mx-4 max-h-[85vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm font-semibold text-foreground">{editingId ? 'Edit Assessment' : 'Add Assessment Weighting'}</h2>
              <button onClick={resetForm} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Grade</label>
                  <select value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })} className="lumina-input py-2 text-sm w-full">
                    {GRADES.map(g => <option key={g} value={g}>Grade {g}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Term</label>
                  <select value={form.term} onChange={e => setForm({ ...form, term: e.target.value })} className="lumina-input py-2 text-sm w-full">
                    {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Subject</label>
                <select value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} className="lumina-input py-2 text-sm w-full">
                  <option value="">Select subject</option>
                  {SA_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Assessment Type</label>
                  <select value={form.assessment_type} onChange={e => setForm({ ...form, assessment_type: e.target.value })} className="lumina-input py-2 text-sm w-full">
                    {ASSESSMENT_TYPES.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Task Number</label>
                  <input type="number" min={1} max={20} value={form.task_number} onChange={e => setForm({ ...form, task_number: Number(e.target.value) })} className="lumina-input py-2 text-sm w-full" />
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Weight (%)</label>
                <input type="number" min={0} max={100} step={0.5} value={form.weight} onChange={e => setForm({ ...form, weight: Number(e.target.value) })} className="lumina-input py-2 text-sm w-full" />
                {form.grade && form.subject && form.term && (
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Current {form.term} total for Grade {form.grade} {form.subject}:{' '}
                    <span className="font-semibold">
                      {(weightSummary.get(`${form.grade}|${form.subject}|${form.term}`) ?? 0)}%
                    </span>
                  </p>
                )}
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Description (optional)</label>
                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} placeholder="e.g. Mid-year Exam Paper 1 — Algebra & Functions" className="lumina-input py-2 text-sm w-full" />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex gap-2 pt-2">
                <button onClick={handleSave} disabled={saving || !form.subject} className="lumina-btn-primary flex-1 py-2.5">
                  {saving && <Loader2 size={14} className="animate-spin mr-1" />}
                  {editingId ? 'Update' : 'Save'}
                </button>
                <button onClick={resetForm} className="lumina-btn-secondary flex-1 py-2.5">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-lg p-5 w-full max-w-sm mx-4 shadow-xl">
            <p className="text-sm font-medium text-foreground mb-1">Delete this assessment config?</p>
            <p className="text-xs text-muted-foreground mb-4">This cannot be undone.</p>
            <div className="flex gap-2">
              <button onClick={handleDelete} className="lumina-btn-primary bg-red-600 hover:bg-red-700 flex-1 py-2">Delete</button>
              <button onClick={() => setDeleting(null)} className="lumina-btn-secondary flex-1 py-2">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

const AdminIcassConfig = () => (
  <DashboardLayout>
    <IcassConfigPanel />
  </DashboardLayout>
);

export default AdminIcassConfig;
