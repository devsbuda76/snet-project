import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useResources, EducationalResource } from '@/hooks/useResources';
import { useStudents, useCourses } from '@/hooks/useAdminData';
import { insertRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { BookOpen, Plus, Trash2, Search, Loader2, X, Download, FileText, ExternalLink } from 'lucide-react';

const EXAM_TYPES = ['past_exam', 'textbook'] as const;
const NSC_SUBJECTS = ['Mathematics', 'Mathematical Literacy', 'Physical Sciences', 'Life Sciences', 'Accounting', 'Business Studies', 'Economics', 'Geography', 'History', 'English HL', 'Afrikaans FAL', 'Life Orientation', 'Information Technology', 'Computer Applications Technology', 'Engineering Graphics & Design', 'Tourism', 'Visual Arts', 'Music', 'Dramatic Arts'];

export function ExamPrepPanel() {
  const { school } = useAuth();
  const { resources, loading, refetch } = useResources('past_exam');
  const { data: courses } = useCourses();

  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState('');

  const filtered = useMemo(() => {
    let list = resources;
    if (search) list = list.filter(r => r.title?.toLowerCase().includes(search.toLowerCase()) || r.description?.toLowerCase().includes(search.toLowerCase()));
    if (subjectFilter) list = list.filter(r => r.subject === subjectFilter);
    if (typeFilter) list = list.filter(r => r.type === typeFilter);
    if (gradeFilter) list = list.filter(r => String(r.grade) === gradeFilter);
    return list;
  }, [resources, search, subjectFilter, typeFilter, gradeFilter]);

  const stats = useMemo(() => ({
    total: resources.length,
    pastExams: resources.filter(r => r.type === 'past_exam').length,
    textbooks: resources.filter(r => r.type === 'textbook').length,
    subjects: new Set(resources.map(r => r.subject).filter(Boolean)).size,
  }), [resources]);

  const uniqueSubjects = useMemo(() => [...new Set(resources.map(r => r.subject).filter(Boolean))].sort(), [resources]);

  const openAdd = () => { setForm({ title: '', description: '', subject: '', grade: '12', type: 'past_exam', file_url: '', year: new Date().getFullYear() }); setAdding(true); };
  const close = () => setAdding(false);

  const save = async () => {
    setError('');
    if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; }
    setSaving(true);
    try {
      await insertRow('educational_resources', form, school.id);
      await refetch();
      close();
    } catch (err: any) { console.error('[ExamPrep] Save failed:', err); setError(err?.message || 'Save failed'); }
    setSaving(false);
  };
  const remove = async () => { if (!delId) return; await deleteRow('educational_resources', delId); await refetch(); setDelId(''); };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">NSC Exam Prep Hub</h1>
          <p className="text-sm text-muted-foreground">Past papers, memos, study guides & practice tests</p>
        </div>
        <button onClick={openAdd} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> Add Resource</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-foreground">{stats.total}</p><p className="text-xs text-muted-foreground">Total Resources</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-blue-600">{stats.pastExams}</p><p className="text-xs text-muted-foreground">Past Exams</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-emerald-600">{stats.textbooks}</p><p className="text-xs text-muted-foreground">Textbooks</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-purple-600">{stats.subjects}</p><p className="text-xs text-muted-foreground">Subjects</p></div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search resources..." className="lumina-input pl-9 py-2 text-sm w-full" />
        </div>
        <select value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Subjects</option>{NSC_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}</select>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Types</option>{EXAM_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}</select>
        <select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Grades</option>{['10', '11', '12'].map(g => <option key={g} value={g}>Grade {g}</option>)}</select>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.length === 0 ? (
          <div className="col-span-full text-center py-12 text-sm text-muted-foreground">No resources found. Add past papers and study materials to get started.</div>
        ) : filtered.map(r => (
          <div key={r.id} className="bg-card border border-border/40 rounded-md p-4 hover:border-border/70 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <FileText size={16} className="mt-0.5 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-sm font-medium text-foreground leading-tight">{r.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{r.subject} · Grade {r.grade} · {r.type?.replace('_', ' ')}</p>
                </div>
              </div>
              <button onClick={() => setDelId(r.id)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><Trash2 size={13} /></button>
            </div>
            {r.description && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{r.description}</p>}
            <div className="flex items-center gap-2 mt-3">
              {r.fileUrl && <a href={r.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline"><ExternalLink size={11} /> Open</a>}
              {r.fileUrl && <a href={r.fileUrl} download className="flex items-center gap-1 text-xs text-primary hover:underline"><Download size={11} /> Download</a>}
            </div>
          </div>
        ))}
      </div>

      {adding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">Add Exam Resource</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div><label className="text-xs text-muted-foreground">Title</label><input value={String(form.title ?? '')} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Maths P1 Nov 2023" className="lumina-input py-1.5 text-sm w-full" /></div>
              <div><label className="text-xs text-muted-foreground">Description</label><textarea value={String(form.description ?? '')} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} className="lumina-input py-1.5 text-sm w-full" /></div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Subject</label><select value={String(form.subject ?? '')} onChange={e => setForm({ ...form, subject: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="">Select</option>{NSC_SUBJECTS.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
                <div><label className="text-xs text-muted-foreground">Type</label><select value={String(form.type ?? '')} onChange={e => setForm({ ...form, type: e.target.value })} className="lumina-input py-1.5 text-sm w-full">{EXAM_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}</select></div>
                <div><label className="text-xs text-muted-foreground">Grade</label><select value={String(form.grade ?? '12')} onChange={e => setForm({ ...form, grade: e.target.value })} className="lumina-input py-1.5 text-sm w-full">{['10', '11', '12'].map(g => <option key={g} value={g}>Grade {g}</option>)}</select></div>
                <div><label className="text-xs text-muted-foreground">Year</label><input type="number" value={String(form.year ?? new Date().getFullYear())} onChange={e => setForm({ ...form, year: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div><label className="text-xs text-muted-foreground">URL (link to paper)</label><input value={String(form.file_url ?? '')} onChange={e => setForm({ ...form, file_url: e.target.value })} placeholder="https://..." className="lumina-input py-1.5 text-sm w-full" /></div>
              <div className="flex gap-2 pt-1">
                <button onClick={save} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">{saving && <Loader2 size={14} className="animate-spin" />} Save</button>
                <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {delId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-sm mx-4">
            <p className="text-sm font-medium text-foreground mb-2">Delete this resource?</p>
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

export default function AdminExamPrep() {
  return <DashboardLayout><ExamPrepPanel /></DashboardLayout>;
}
