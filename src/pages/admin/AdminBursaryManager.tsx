import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useBursaryApplications, useStudents } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { Wallet, Plus, Pencil, Trash2, Search, Loader2, X, FileCheck, AlertCircle } from 'lucide-react';
import type { BursaryApplication } from '@/types';

const BURSARY_TYPES = ['nsfas', 'funza_lushaka', 'provincial', 'corporate', 'ngo', 'other'] as const;
const STATUS_OPTIONS = ['draft', 'submitted', 'under_review', 'documents_required', 'approved', 'rejected', 'disbursed'] as const;
const REQUIRED_DOCS = ['ID Copy', 'Proof of Income', 'Academic Record', 'Motivation Letter', 'Parent/Guardian ID', 'Proof of Registration', 'Affidavit', 'Bank Statement'];

export function BursaryManagerPanel() {
  const { school } = useAuth();
  const { data: applications, loading, refetch } = useBursaryApplications();
  const { data: students } = useStudents();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState<BursaryApplication | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState('');

  const filtered = useMemo(() => applications.filter(a => {
    const st = students.find(s => s.id === a.studentId);
    if (search && st && !st.name.toLowerCase().includes(search.toLowerCase()) && !a.providerName.toLowerCase().includes(search.toLowerCase())) return false;
    if (typeFilter && a.bursaryType !== typeFilter) return false;
    if (statusFilter && a.status !== statusFilter) return false;
    return true;
  }), [applications, students, search, typeFilter, statusFilter]);

  const stats = useMemo(() => {
    const totalAmount = applications.filter(a => a.status === 'approved' || a.status === 'disbursed').reduce((sum, a) => sum + (a.amount || 0), 0);
    return {
      total: applications.length,
      approved: applications.filter(a => a.status === 'approved' || a.status === 'disbursed').length,
      pending: applications.filter(a => ['submitted', 'under_review', 'documents_required'].includes(a.status)).length,
      totalAmount,
    };
  }, [applications]);

  const openAdd = () => { setForm({ student_id: '', provider_name: '', bursary_type: 'nsfas', year: new Date().getFullYear(), amount: 0, status: 'applied', reference_number: '', documents_submitted: [], documents_required: REQUIRED_DOCS.slice(0, 4), notes: '' }); setAdding(true); setEditing(null); };
  const openEdit = (a: BursaryApplication) => { setForm({ student_id: a.studentId, provider_name: a.providerName, bursary_type: a.bursaryType, year: a.year, amount: a.amount, status: a.status, reference_number: a.referenceNumber, documents_submitted: a.documentsSubmitted, documents_required: a.documentsRequired, notes: a.notes }); setEditing(a); setAdding(false); };
  const close = () => { setAdding(false); setEditing(null); };

  const save = async () => { setError(''); if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; } setSaving(true); try { if (editing) await updateRow('bursary_applications', editing.id, form); else await insertRow('bursary_applications', form, school.id); await refetch(); close(); } catch (err: any) { console.error('[Bursary] Save failed:', err); setError(err?.message || 'Save failed'); } setSaving(false); };
  const remove = async () => { if (!delId) return; await deleteRow('bursary_applications', delId); await refetch(); setDelId(''); };

  const getStatusColor = (s: string) => {
    if (s === 'approved' || s === 'disbursed') return 'text-emerald-600';
    if (s === 'rejected') return 'text-red-500';
    if (s === 'documents_required') return 'text-amber-600';
    if (s === 'under_review') return 'text-blue-600';
    return 'text-muted-foreground';
  };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">NSFAS & Bursary Manager</h1>
          <p className="text-sm text-muted-foreground">Track applications, documents & disbursement status</p>
        </div>
        <button onClick={openAdd} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> New Application</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-foreground">{stats.total}</p><p className="text-xs text-muted-foreground">Applications</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-amber-600">{stats.pending}</p><p className="text-xs text-muted-foreground">Pending</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-emerald-600">{stats.approved}</p><p className="text-xs text-muted-foreground">Approved</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-blue-600">R{stats.totalAmount.toLocaleString()}</p><p className="text-xs text-muted-foreground">Total Funded</p></div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student or bursary..." className="lumina-input pl-9 py-2 text-sm w-full" />
        </div>
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Types</option>{BURSARY_TYPES.map(t => <option key={t} value={t}>{t === 'nsfas' ? 'NSFAS' : t === 'funza_lushaka' ? 'Funza Lushaka' : t.replace('_', ' ')}</option>)}</select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Status</option>{STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select>
      </div>

      <div className="bg-card border border-border/40 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Student</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Bursary</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Amount</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Docs</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Status</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Ref #</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-sm text-muted-foreground">No applications found.</td></tr>
              ) : filtered.map(a => {
                const st = students.find(s => s.id === a.studentId);
                const docsComplete = a.documentsRequired.length > 0 ? (a.documentsSubmitted.length / a.documentsRequired.length) * 100 : 0;
                return (
                  <tr key={a.id} className="border-t border-border/30">
                    <td className="px-4 py-2.5 font-medium text-foreground">{st?.name || 'Unknown'}<br /><span className="text-xs text-muted-foreground font-normal">Grade {st?.grade}</span></td>
                    <td className="px-4 py-2.5 text-foreground">{a.providerName}<br /><span className="text-xs text-muted-foreground capitalize">{a.bursaryType === 'nsfas' ? 'NSFAS' : a.bursaryType.replace('_', ' ')}</span></td>
                    <td className="px-4 py-2.5 text-center font-medium text-foreground">R{(a.amount || 0).toLocaleString()}</td>
                    <td className="px-4 py-2.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <div className="w-10 bg-muted/30 rounded-full h-1.5"><div className={`rounded-full h-1.5 ${docsComplete >= 100 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, docsComplete)}%` }} /></div>
                        <span className="text-[10px] text-muted-foreground">{a.documentsSubmitted.length}/{a.documentsRequired.length}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-center"><span className={`text-xs font-medium capitalize ${getStatusColor(a.status)}`}>{a.status.replace('_', ' ')}</span></td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="text-xs text-muted-foreground">{a.referenceNumber || '—'}</span>
                    </td>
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
              <p className="text-sm font-medium text-foreground">{editing ? 'Edit Application' : 'New Bursary Application'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div><label className="text-xs text-muted-foreground">Student</label><select value={String(form.student_id ?? '')} onChange={e => setForm({ ...form, student_id: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="">Select student</option>{students.filter(s => s.status === 'active').map(s => <option key={s.id} value={s.id}>{s.name} (Gr {s.grade})</option>)}</select></div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Provider Name</label><input value={String(form.provider_name ?? '')} onChange={e => setForm({ ...form, provider_name: e.target.value })} placeholder="e.g. NSFAS" className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Type</label><select value={String(form.bursary_type ?? 'nsfas')} onChange={e => setForm({ ...form, bursary_type: e.target.value })} className="lumina-input py-1.5 text-sm w-full">{BURSARY_TYPES.map(t => <option key={t} value={t}>{t === 'nsfas' ? 'NSFAS' : t === 'funza_lushaka' ? 'Funza Lushaka' : t.replace('_', ' ')}</option>)}</select></div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Amount (R)</label><input type="number" value={String(form.amount ?? 0)} onChange={e => setForm({ ...form, amount: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Year</label><input type="number" value={String(form.year ?? new Date().getFullYear())} onChange={e => setForm({ ...form, year: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Reference #</label><input value={String(form.reference_number ?? '')} onChange={e => setForm({ ...form, reference_number: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div><label className="text-xs text-muted-foreground">Status</label><select value={String(form.status ?? 'applied')} onChange={e => setForm({ ...form, status: e.target.value })} className="lumina-input py-1.5 text-sm w-full">{STATUS_OPTIONS.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select></div>
              <div>
                <label className="text-xs text-muted-foreground">Required Documents</label>
                <div className="flex flex-wrap gap-1.5 mt-1">{REQUIRED_DOCS.map(doc => {
                  const req = Array.isArray(form.documents_required) ? form.documents_required as string[] : [];
                  const isReq = req.includes(doc);
                  return <button key={doc} type="button" onClick={() => setForm({ ...form, documents_required: isReq ? req.filter(d => d !== doc) : [...req, doc] })} className={`text-[10px] rounded px-2 py-1 border ${isReq ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-muted/20 border-border/40 text-muted-foreground'}`}>{doc}</button>;
                })}</div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Submitted Documents</label>
                <div className="flex flex-wrap gap-1.5 mt-1">{(Array.isArray(form.documents_required) ? form.documents_required as string[] : []).map(doc => {
                  const sub = Array.isArray(form.documents_submitted) ? form.documents_submitted as string[] : [];
                  const isSub = sub.includes(doc);
                  return <button key={doc} type="button" onClick={() => setForm({ ...form, documents_submitted: isSub ? sub.filter(d => d !== doc) : [...sub, doc] })} className={`text-[10px] rounded px-2 py-1 border flex items-center gap-1 ${isSub ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-muted/20 border-border/40 text-muted-foreground'}`}>{isSub && <FileCheck size={10} />}{doc}</button>;
                })}</div>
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
            <p className="text-sm font-medium text-foreground mb-2">Delete this application?</p>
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

export default function AdminBursaryManager() {
  return <DashboardLayout><BursaryManagerPanel /></DashboardLayout>;
}
