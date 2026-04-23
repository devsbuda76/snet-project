import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useSubjectChoices, useStudents } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { GitBranch, Plus, Pencil, Trash2, Search, Loader2, X, CheckCircle2 } from 'lucide-react';
import type { SubjectChoice } from '@/types';

const STREAMS = [
  { value: 'science', label: 'Science (Maths, Physical Science, Life Science)' },
  { value: 'commerce', label: 'Commerce (Accounting, Business Studies, Economics)' },
  { value: 'general', label: 'General (History, Geography, Tourism)' },
  { value: 'technology', label: 'Technology (IT, CAT, Engineering)' },
  { value: 'arts', label: 'Arts (Visual Arts, Music, Drama)' },
];

const SA_COMPULSORY = ['English Home Language', 'Afrikaans FAL', 'Mathematics/Maths Literacy', 'Life Orientation'];

export function SubjectChoicePanel() {
  const { school } = useAuth();
  const { data: choices, loading, refetch } = useSubjectChoices();
  const { data: students } = useStudents();

  const [search, setSearch] = useState('');
  const [streamFilter, setStreamFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState<SubjectChoice | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState('');

  const grade9Students = useMemo(() => students.filter(s => s.grade === '9' && s.status === 'active'), [students]);

  const filtered = useMemo(() => choices.filter(c => {
    const st = students.find(s => s.id === c.studentId);
    if (search && st && !st.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (streamFilter && c.stream !== streamFilter) return false;
    if (statusFilter && c.status !== statusFilter) return false;
    return true;
  }), [choices, students, search, streamFilter, statusFilter]);

  const stats = useMemo(() => ({
    total: choices.length,
    pending: choices.filter(c => c.status === 'pending').length,
    approved: choices.filter(c => c.status === 'approved').length,
    consented: choices.filter(c => c.parentConsent).length,
  }), [choices]);

  const openAdd = () => { setForm({ student_id: '', year: new Date().getFullYear(), stream: 'science', compulsory_subjects: SA_COMPULSORY, elective_subjects: [], parent_consent: false, status: 'pending', counselor_notes: '' }); setAdding(true); setEditing(null); };
  const openEdit = (c: SubjectChoice) => { setForm({ student_id: c.studentId, year: c.year, stream: c.stream, compulsory_subjects: c.compulsorySubjects, elective_subjects: c.electiveSubjects, parent_consent: c.parentConsent, parent_consent_date: c.parentConsentDate || null, status: c.status, counselor_notes: c.counselorNotes }); setEditing(c); setAdding(false); };
  const close = () => { setAdding(false); setEditing(null); };

  const save = async () => { setError(''); if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; } setSaving(true); try { if (editing) await updateRow('subject_choices', editing.id, form); else await insertRow('subject_choices', form, school.id); await refetch(); close(); } catch (err: any) { console.error('[SubjectChoice] Save failed:', err); setError(err?.message || 'Save failed'); } setSaving(false); };
  const remove = async () => { if (!delId) return; await deleteRow('subject_choices', delId); await refetch(); setDelId(''); };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Subject Choice Manager</h1>
          <p className="text-sm text-muted-foreground">Grade 9→10 stream selection with parent consent tracking</p>
        </div>
        <button onClick={openAdd} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> New Selection</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-foreground">{stats.total}</p><p className="text-xs text-muted-foreground">Total Choices</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-amber-600">{stats.pending}</p><p className="text-xs text-muted-foreground">Pending</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-emerald-600">{stats.approved}</p><p className="text-xs text-muted-foreground">Approved</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-blue-600">{stats.consented}</p><p className="text-xs text-muted-foreground">Parent Consent</p></div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student..." className="lumina-input pl-9 py-2 text-sm w-full" />
        </div>
        <select value={streamFilter} onChange={e => setStreamFilter(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Streams</option>{STREAMS.map(s => <option key={s.value} value={s.value}>{s.value}</option>)}</select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Status</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="locked">Locked</option></select>
      </div>

      <div className="bg-card border border-border/40 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Student</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Stream</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Electives</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Consent</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Status</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-sm text-muted-foreground">No subject choices recorded yet.</td></tr>
              ) : filtered.map(c => {
                const st = students.find(s => s.id === c.studentId);
                return (
                  <tr key={c.id} className="border-t border-border/30">
                    <td className="px-4 py-2.5 font-medium text-foreground">{st?.name || 'Unknown'}<br /><span className="text-xs text-muted-foreground font-normal">Grade {st?.grade}</span></td>
                    <td className="px-4 py-2.5 capitalize text-foreground">{c.stream}</td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{c.electiveSubjects.join(', ') || '—'}</td>
                    <td className="px-4 py-2.5 text-center">{c.parentConsent ? <CheckCircle2 size={14} className="inline text-emerald-600" /> : <span className="text-xs text-amber-600">No</span>}</td>
                    <td className="px-4 py-2.5 text-center">
                      <span className={`text-xs font-medium ${c.status === 'approved' ? 'text-emerald-600' : c.status === 'rejected' ? 'text-red-500' : c.status === 'locked' ? 'text-purple-600' : 'text-amber-600'}`}>{c.status}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(c)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                        <button onClick={() => setDelId(c.id)} className="p-1 rounded hover:bg-muted/50 text-red-500"><Trash2 size={14} /></button>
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
              <p className="text-sm font-medium text-foreground">{editing ? 'Edit Choice' : 'New Subject Choice'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div><label className="text-xs text-muted-foreground">Student</label><select value={String(form.student_id ?? '')} onChange={e => setForm({ ...form, student_id: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="">Select student</option>{grade9Students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Year</label><input type="number" value={String(form.year ?? new Date().getFullYear())} onChange={e => setForm({ ...form, year: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Stream</label><select value={String(form.stream ?? 'science')} onChange={e => setForm({ ...form, stream: e.target.value })} className="lumina-input py-1.5 text-sm w-full">{STREAMS.map(s => <option key={s.value} value={s.value}>{s.value}</option>)}</select></div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Elective Subjects (comma separated)</label>
                <input value={Array.isArray(form.elective_subjects) ? (form.elective_subjects as string[]).join(', ') : ''} onChange={e => setForm({ ...form, elective_subjects: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} placeholder="e.g. Physical Science, Accounting" className="lumina-input py-1.5 text-sm w-full" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Status</label><select value={String(form.status ?? 'pending')} onChange={e => setForm({ ...form, status: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="locked">Locked</option></select></div>
                <div className="flex items-end gap-2 pb-1">
                  <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                    <input type="checkbox" checked={Boolean(form.parent_consent)} onChange={e => setForm({ ...form, parent_consent: e.target.checked, parent_consent_date: e.target.checked ? new Date().toISOString() : null })} className="rounded border-border" /> Parent Consent
                  </label>
                </div>
              </div>
              <div><label className="text-xs text-muted-foreground">Counselor Notes</label><textarea value={String(form.counselor_notes ?? '')} onChange={e => setForm({ ...form, counselor_notes: e.target.value })} rows={2} className="lumina-input py-1.5 text-sm w-full" /></div>
              <div className="flex gap-2 pt-1">
                <button onClick={save} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">{saving ? <Loader2 size={14} className="animate-spin" /> : null} Save</button>
                <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {delId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-sm mx-4">
            <p className="text-sm font-medium text-foreground mb-2">Delete this choice?</p>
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

export default function AdminSubjectChoice() {
  return <DashboardLayout><SubjectChoicePanel /></DashboardLayout>;
}
