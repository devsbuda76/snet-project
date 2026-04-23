import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useCareerAssessments, useStudents } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { Compass, Plus, Pencil, Trash2, Search, Loader2, X } from 'lucide-react';
import type { CareerAssessment } from '@/types';

const ASSESSMENT_TYPES = ['aptitude', 'interest', 'personality', 'skills'] as const;
const SA_CAREER_FIELDS = ['Engineering', 'Medicine/Health', 'Education/Teaching', 'Law', 'Business/Finance', 'IT/Software', 'Agriculture', 'Mining & Geology', 'Social Work', 'Arts & Design', 'Tourism & Hospitality', 'Public Service', 'Science & Research', 'Trades & Technical', 'Media & Communication'];

export function CareerGuidancePanel() {
  const { school } = useAuth();
  const { data: assessments, loading, refetch } = useCareerAssessments();
  const { data: students } = useStudents();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [editing, setEditing] = useState<CareerAssessment | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState('');

  const filtered = useMemo(() => assessments.filter(a => {
    const st = students.find(s => s.id === a.studentId);
    if (search && st && !st.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (typeFilter && a.assessmentType !== typeFilter) return false;
    return true;
  }), [assessments, students, search, typeFilter]);

  const stats = useMemo(() => {
    const assessed = new Set(assessments.map(a => a.studentId)).size;
    const byType = ASSESSMENT_TYPES.reduce((acc, t) => ({ ...acc, [t]: assessments.filter(a => a.assessmentType === t).length }), {} as Record<string, number>);
    const topCareers: Record<string, number> = {};
    assessments.forEach(a => a.recommendedCareers?.forEach(c => { topCareers[c] = (topCareers[c] || 0) + 1; }));
    const top3 = Object.entries(topCareers).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return { total: assessments.length, studentsAssessed: assessed, byType, top3 };
  }, [assessments]);

  const openAdd = () => { setForm({ student_id: '', assessment_type: 'aptitude', assessment_date: new Date().toISOString().split('T')[0], results: {}, recommended_careers: [], recommended_programmes: [], counselor_id: '', notes: '' }); setAdding(true); setEditing(null); };
  const openEdit = (a: CareerAssessment) => { setForm({ student_id: a.studentId, assessment_type: a.assessmentType, assessment_date: a.createdAt?.split('T')[0], results: a.results || {}, recommended_careers: a.recommendedCareers, recommended_programmes: a.recommendedProgrammes, counselor_id: a.counselorId, notes: a.notes }); setEditing(a); setAdding(false); };
  const close = () => { setAdding(false); setEditing(null); };

  const save = async () => { setError(''); if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; } setSaving(true); try { if (editing) await updateRow('career_assessments', editing.id, form); else await insertRow('career_assessments', form, school.id); await refetch(); close(); } catch (err: any) { console.error('[Career] Save failed:', err); setError(err?.message || 'Save failed'); } setSaving(false); };
  const remove = async () => { if (!delId) return; await deleteRow('career_assessments', delId); await refetch(); setDelId(''); };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Career Guidance</h1>
          <p className="text-sm text-muted-foreground">Aptitude assessments, career recommendations & programme matching</p>
        </div>
        <button onClick={openAdd} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> New Assessment</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-foreground">{stats.total}</p><p className="text-xs text-muted-foreground">Assessments</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-blue-600">{stats.studentsAssessed}</p><p className="text-xs text-muted-foreground">Students Assessed</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="text-sm text-foreground">
            {stats.top3.length > 0 ? stats.top3.map(([c]) => <span key={c} className="block text-xs">{c}</span>) : <span className="text-xs text-muted-foreground">No data</span>}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">Top Career Fields</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-emerald-600">{stats.byType.aptitude || 0}</p><p className="text-xs text-muted-foreground">Aptitude Tests</p></div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student..." className="lumina-input pl-9 py-2 text-sm w-full" />
        </div>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Types</option>{ASSESSMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select>
      </div>

      <div className="bg-card border border-border/40 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Student</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Type</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Date</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Recommended Careers</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Programmes</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-sm text-muted-foreground">No assessments recorded yet.</td></tr>
              ) : filtered.map(a => {
                const st = students.find(s => s.id === a.studentId);
                return (
                  <tr key={a.id} className="border-t border-border/30">
                    <td className="px-4 py-2.5 font-medium text-foreground">{st?.name || 'Unknown'}<br /><span className="text-xs text-muted-foreground font-normal">Grade {st?.grade}</span></td>
                    <td className="px-4 py-2.5 capitalize text-foreground">{a.assessmentType}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{a.createdAt ? new Date(a.createdAt).toLocaleDateString('en-ZA') : '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{a.recommendedCareers?.join(', ') || '—'}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{a.recommendedProgrammes?.join(', ') || '—'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(a)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                        <button onClick={() => setDelId(a.id)} className="p-1 rounded hover:bg-muted/50 text-red-500"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {(adding || editing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">{editing ? 'Edit Assessment' : 'New Career Assessment'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div><label className="text-xs text-muted-foreground">Student</label><select value={String(form.student_id ?? '')} onChange={e => setForm({ ...form, student_id: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="">Select student</option>{students.filter(s => s.status === 'active').map(s => <option key={s.id} value={s.id}>{s.name} (Gr {s.grade})</option>)}</select></div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Type</label><select value={String(form.assessment_type ?? 'aptitude')} onChange={e => setForm({ ...form, assessment_type: e.target.value })} className="lumina-input py-1.5 text-sm w-full">{ASSESSMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
                <div><label className="text-xs text-muted-foreground">Date</label><input type="date" value={String(form.assessment_date ?? '')} onChange={e => setForm({ ...form, assessment_date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Recommended Careers (comma separated)</label>
                <input value={Array.isArray(form.recommended_careers) ? (form.recommended_careers as string[]).join(', ') : ''} onChange={e => setForm({ ...form, recommended_careers: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} placeholder="e.g. Engineering, IT, Medicine" className="lumina-input py-1.5 text-sm w-full" />
                <div className="flex flex-wrap gap-1 mt-1">{SA_CAREER_FIELDS.map(c => <button key={c} type="button" onClick={() => { const curr = Array.isArray(form.recommended_careers) ? form.recommended_careers as string[] : []; if (!curr.includes(c)) setForm({ ...form, recommended_careers: [...curr, c] }); }} className="text-[10px] bg-muted/40 text-muted-foreground rounded px-1.5 py-0.5 hover:bg-muted/70">{c}</button>)}</div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Recommended Programmes (comma separated)</label>
                <input value={Array.isArray(form.recommended_programmes) ? (form.recommended_programmes as string[]).join(', ') : ''} onChange={e => setForm({ ...form, recommended_programmes: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} placeholder="e.g. BSc Engineering, BComm Accounting" className="lumina-input py-1.5 text-sm w-full" />
              </div>
              <div><label className="text-xs text-muted-foreground">Notes</label><textarea value={String(form.notes ?? '')} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} className="lumina-input py-1.5 text-sm w-full" /></div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex gap-2 pt-1">
                <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {delId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-sm mx-4">
            <p className="text-sm font-medium text-foreground mb-2">Delete this assessment?</p>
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

export default function AdminCareerGuidance() {
  return <DashboardLayout><CareerGuidancePanel /></DashboardLayout>;
}
