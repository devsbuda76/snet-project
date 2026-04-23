import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useTvetProgrammes, useTvetEnrolments, useStudents } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { printTablePdf } from '@/lib/pdfExport';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { GraduationCap, Plus, Pencil, Trash2, Search, Loader2, X, Users, Download, ChevronDown, ChevronUp, BarChart3, TrendingUp, Award, AlertTriangle, Eye } from 'lucide-react';
import type { TvetProgramme, TvetEnrolment } from '@/types';

const PROG_TYPES = ['ncv', 'nated', 'skills_programme', 'learnership', 'apprenticeship'] as const;
const NQF_LEVELS = [1, 2, 3, 4, 5, 6] as const;
const DEFAULT_ROWS = 6;

const statusColor: Record<string, string> = { active: 'bg-emerald-100 text-emerald-700', completed: 'bg-blue-100 text-blue-700', inactive: 'bg-gray-100 text-gray-600', phasing_out: 'bg-amber-100 text-amber-700', withdrawn: 'bg-red-100 text-red-600', failed: 'bg-red-100 text-red-600', repeating: 'bg-orange-100 text-orange-700' };

export function TvetTrackerPanel() {
  const { school } = useAuth();
  const { data: programmes, loading: pLoading, refetch: refetchProgrammes } = useTvetProgrammes();
  const { data: enrolments, loading: eLoading, refetch: refetchEnrolments } = useTvetEnrolments();
  const { data: students } = useStudents();

  const [tab, setTab] = useState<'programmes' | 'enrolments'>('programmes');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState<TvetProgramme | TvetEnrolment | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState<{ id: string; table: string }>({ id: '', table: '' });
  const [showAllProgs, setShowAllProgs] = useState(false);
  const [showAllEnrol, setShowAllEnrol] = useState(false);
  const [viewProg, setViewProg] = useState<TvetProgramme | null>(null);
  const [viewEnrol, setViewEnrol] = useState<TvetEnrolment | null>(null);

  const loading = pLoading || eLoading;

  const filteredProgs = useMemo(() => programmes.filter(p => {
    if (search && !p.programmeName.toLowerCase().includes(search.toLowerCase()) && !p.department?.toLowerCase().includes(search.toLowerCase())) return false;
    if (typeFilter && p.programmeType !== typeFilter) return false;
    if (statusFilter && p.status !== statusFilter) return false;
    return true;
  }), [programmes, search, typeFilter, statusFilter]);

  const filteredEnrol = useMemo(() => enrolments.filter(e => {
    const st = students.find(s => s.id === e.studentId);
    const prog = programmes.find(p => p.id === e.programmeId);
    if (search && !st?.name.toLowerCase().includes(search.toLowerCase()) && !prog?.programmeName.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter && e.status !== statusFilter) return false;
    return true;
  }), [enrolments, students, programmes, search, statusFilter]);

  const stats = useMemo(() => {
    const totalEnrol = enrolments.length;
    const completed = enrolments.filter(e => e.status === 'completed').length;
    const withdrawn = enrolments.filter(e => e.status === 'withdrawn').length;
    const atRisk = enrolments.filter(e => {
      if (e.modulesTotal <= 0) return false;
      return (e.modulesCompleted / e.modulesTotal) < 0.3 && e.status === 'active';
    }).length;
    const avgProgress = totalEnrol > 0 ? Math.round(enrolments.reduce((s, e) => s + (e.modulesTotal > 0 ? (e.modulesCompleted / e.modulesTotal) * 100 : 0), 0) / totalEnrol) : 0;
    const byType: Record<string, number> = {};
    programmes.forEach(p => { byType[p.programmeType] = (byType[p.programmeType] || 0) + 1; });
    return {
      totalProgs: programmes.length,
      activeProgs: programmes.filter(p => p.status === 'active').length,
      totalEnrol,
      completed,
      withdrawn,
      atRisk,
      avgProgress,
      completionRate: totalEnrol > 0 ? Math.round((completed / totalEnrol) * 100) : 0,
      byType,
    };
  }, [programmes, enrolments]);

  const openAddProg = () => { setForm({ programme_name: '', programme_type: 'ncv', nqf_level: 4, duration_months: 36, department: '', status: 'active' }); setAdding(true); setEditing(null); };
  const openEditProg = (p: TvetProgramme) => { setForm({ programme_name: p.programmeName, programme_type: p.programmeType, nqf_level: p.nqfLevel, duration_months: p.durationMonths, department: p.department, status: p.status }); setEditing(p); setAdding(false); };
  const openAddEnrol = () => { setForm({ student_id: '', programme_id: '', level: '', start_date: new Date().toISOString().split('T')[0], expected_end: '', status: 'active', modules_completed: 0, modules_total: 0 }); setAdding(true); setEditing(null); };
  const openEditEnrol = (e: TvetEnrolment) => { setForm({ student_id: e.studentId, programme_id: e.programmeId, level: e.level, start_date: e.startDate?.split('T')[0], expected_end: e.expectedEnd?.split('T')[0], status: e.status, modules_completed: e.modulesCompleted, modules_total: e.modulesTotal }); setEditing(e); setAdding(false); };
  const close = () => { setAdding(false); setEditing(null); };

  const save = async () => {
    setError('');
    if (!school?.id) { setError('No school selected. Please select a school via "View As" first.'); return; }
    setSaving(true);
    const table = tab === 'programmes' ? 'tvet_programmes' : 'tvet_enrolments';
    try {
      if (editing) await updateRow(table, editing.id, form);
      else await insertRow(table, form, school.id);
      if (tab === 'programmes') await refetchProgrammes(); else await refetchEnrolments();
      close();
    } catch (err: any) { console.error('[TVET] Save failed:', err); setError(err?.message || 'Save failed'); }
    setSaving(false);
  };
  const remove = async () => { if (!delId.id) return; await deleteRow(delId.table, delId.id); if (delId.table === 'tvet_programmes') await refetchProgrammes(); else await refetchEnrolments(); setDelId({ id: '', table: '' }); };

  const exportProgsPdf = () => {
    printTablePdf({
      title: 'TVET Programme Report',
      subtitle: `${filteredProgs.length} programmes · Generated from SNET`,
      schoolName: school?.name,
      orientation: 'landscape',
      columns: [
        { header: 'Programme', accessor: r => String(r.programmeName || '') },
        { header: 'Type', accessor: r => String(r.programmeType || '').replace('_', ' ').toUpperCase(), align: 'center' },
        { header: 'NQF', accessor: r => `L${r.nqfLevel}`, align: 'center' },
        { header: 'Duration', accessor: r => `${r.durationMonths}m`, align: 'center' },
        { header: 'Department', accessor: r => String(r.department || '—') },
        { header: 'Enrolled', accessor: r => String(enrolments.filter(e => e.programmeId === r.id).length), align: 'center' },
        { header: 'Status', accessor: r => String(r.status || ''), align: 'center' },
      ],
      rows: filteredProgs as unknown as Record<string, unknown>[],
    });
  };

  const exportEnrolPdf = () => {
    printTablePdf({
      title: 'TVET Enrolment Report',
      subtitle: `${filteredEnrol.length} enrolments · Completion rate: ${stats.completionRate}%`,
      schoolName: school?.name,
      orientation: 'landscape',
      columns: [
        { header: 'Student', accessor: r => { const st = students.find(s => s.id === r.studentId); return st?.name || 'Unknown'; } },
        { header: 'Programme', accessor: r => { const p = programmes.find(p => p.id === r.programmeId); return p?.programmeName || '—'; } },
        { header: 'Level', accessor: r => String(r.level || '—'), align: 'center' },
        { header: 'Start', accessor: r => r.startDate ? new Date(String(r.startDate)).toLocaleDateString('en-ZA') : '—', align: 'center' },
        { header: 'End', accessor: r => r.expectedEnd ? new Date(String(r.expectedEnd)).toLocaleDateString('en-ZA') : '—', align: 'center' },
        { header: 'Progress', accessor: r => { const t = Number(r.modulesTotal || 0); return t > 0 ? `${r.modulesCompleted}/${t} (${Math.round((Number(r.modulesCompleted) / t) * 100)}%)` : '—'; }, align: 'center' },
        { header: 'Status', accessor: r => String(r.status || ''), align: 'center' },
      ],
      rows: filteredEnrol as unknown as Record<string, unknown>[],
    });
  };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  const visibleProgs = showAllProgs ? filteredProgs : filteredProgs.slice(0, DEFAULT_ROWS);
  const visibleEnrol = showAllEnrol ? filteredEnrol : filteredEnrol.slice(0, DEFAULT_ROWS);

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">TVET Programme Tracker</h1>
          <p className="text-sm text-muted-foreground">NCV, NATED, Skills Programmes, Learnerships & Apprenticeships</p>
        </div>
        <div className="flex gap-2">
          <button onClick={tab === 'programmes' ? exportProgsPdf : exportEnrolPdf} className="lumina-btn-secondary text-sm gap-1.5"><Download size={14} /> Export PDF</button>
          <button onClick={tab === 'programmes' ? openAddProg : openAddEnrol} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> {tab === 'programmes' ? 'New Programme' : 'New Enrolment'}</button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><GraduationCap size={14} className="text-muted-foreground" /><p className="text-xs text-muted-foreground">Programmes</p></div>
          <p className="text-2xl font-semibold tabular-nums text-foreground">{stats.totalProgs}</p>
          <p className="text-[10px] text-muted-foreground">{stats.activeProgs} active</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><Users size={14} className="text-blue-600" /><p className="text-xs text-muted-foreground">Enrolments</p></div>
          <p className="text-2xl font-semibold tabular-nums text-blue-600">{stats.totalEnrol}</p>
          <p className="text-[10px] text-muted-foreground">{stats.completed} completed</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><TrendingUp size={14} className="text-emerald-600" /><p className="text-xs text-muted-foreground">Avg Progress</p></div>
          <p className="text-2xl font-semibold tabular-nums text-emerald-600">{stats.avgProgress}%</p>
          <div className="w-full mt-1 bg-muted/30 rounded-full h-1.5"><div className="bg-emerald-500 rounded-full h-1.5 transition-all" style={{ width: `${stats.avgProgress}%` }} /></div>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><Award size={14} className="text-purple-600" /><p className="text-xs text-muted-foreground">Completion Rate</p></div>
          <p className="text-2xl font-semibold tabular-nums text-purple-600">{stats.completionRate}%</p>
          <p className="text-[10px] text-muted-foreground">{stats.withdrawn} withdrawn</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><AlertTriangle size={14} className="text-amber-600" /><p className="text-xs text-muted-foreground">At Risk</p></div>
          <p className="text-2xl font-semibold tabular-nums text-amber-600">{stats.atRisk}</p>
          <p className="text-[10px] text-muted-foreground">&lt;30% progress</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><BarChart3 size={14} className="text-muted-foreground" /><p className="text-xs text-muted-foreground">By Type</p></div>
          <div className="space-y-0.5 mt-1">
            {Object.entries(stats.byType).slice(0, 3).map(([t, c]) => (
              <div key={t} className="flex justify-between text-[10px]"><span className="text-muted-foreground uppercase">{t.replace('_', ' ')}</span><span className="font-medium text-foreground">{c}</span></div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-border/40">
        <button onClick={() => { setTab('programmes'); setSearch(''); setStatusFilter(''); }} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === 'programmes' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}><GraduationCap size={14} className="inline mr-1.5" />Programmes ({programmes.length})</button>
        <button onClick={() => { setTab('enrolments'); setSearch(''); setStatusFilter(''); }} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === 'enrolments' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}><Users size={14} className="inline mr-1.5" />Enrolments ({enrolments.length})</button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={tab === 'programmes' ? 'Search programme or department...' : 'Search student or programme...'} className="lumina-input pl-9 py-2 text-sm w-full" />
        </div>
        {tab === 'programmes' && <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Types</option>{PROG_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ').toUpperCase()}</option>)}</select>}
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input py-2 text-sm">
          <option value="">All Statuses</option>
          {tab === 'programmes' ? (
            <>{['active', 'inactive', 'phasing_out'].map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</>
          ) : (
            <>{['active', 'completed', 'withdrawn', 'failed', 'repeating'].map(s => <option key={s} value={s}>{s}</option>)}</>
          )}
        </select>
      </div>

      {/* Programmes Table */}
      {tab === 'programmes' ? (
        <div className="bg-card border border-border/40 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Programme</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Type</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">NQF</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Duration</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Enrolled</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Status</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr></thead>
              <tbody>
                {visibleProgs.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-8 text-sm text-muted-foreground">No programmes found.</td></tr>
                ) : visibleProgs.map(p => {
                  const enrolled = enrolments.filter(e => e.programmeId === p.id).length;
                  const completedInProg = enrolments.filter(e => e.programmeId === p.id && e.status === 'completed').length;
                  return (
                    <tr key={p.id} className="border-t border-border/30 hover:bg-muted/10 transition-colors">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-foreground">{p.programmeName}</p>
                        <p className="text-xs text-muted-foreground">{p.department || '—'}</p>
                      </td>
                      <td className="px-4 py-2.5"><span className="text-[10px] font-medium uppercase bg-muted/40 rounded px-1.5 py-0.5">{p.programmeType.replace('_', ' ')}</span></td>
                      <td className="px-4 py-2.5 text-center font-medium text-foreground">L{p.nqfLevel}</td>
                      <td className="px-4 py-2.5 text-center text-muted-foreground">{p.durationMonths}m</td>
                      <td className="px-4 py-2.5 text-center">
                        <span className="font-medium text-foreground">{enrolled}</span>
                        {enrolled > 0 && <span className="text-[10px] text-muted-foreground ml-1">({completedInProg} done)</span>}
                      </td>
                      <td className="px-4 py-2.5 text-center"><span className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${statusColor[p.status] || 'bg-muted text-muted-foreground'}`}>{p.status.replace('_', ' ')}</span></td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => setViewProg(p)} className="p-1 rounded hover:bg-muted/50 text-blue-500" title="View Details"><Eye size={14} /></button>
                          <button onClick={() => openEditProg(p)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground" title="Edit"><Pencil size={14} /></button>
                          <button onClick={() => setDelId({ id: p.id, table: 'tvet_programmes' })} className="p-1 rounded hover:bg-muted/50 text-red-500" title="Delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredProgs.length > DEFAULT_ROWS && (
            <button onClick={() => setShowAllProgs(!showAllProgs)} className="w-full py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/20 border-t border-border/30 flex items-center justify-center gap-1 transition-colors">
              {showAllProgs ? <><ChevronUp size={14} /> Show Less</> : <><ChevronDown size={14} /> Show More ({filteredProgs.length - DEFAULT_ROWS} more)</>}
            </button>
          )}
        </div>
      ) : (
        /* Enrolments Table */
        <div className="bg-card border border-border/40 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Student</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Programme</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Level</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Progress</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Dates</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Status</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr></thead>
              <tbody>
                {visibleEnrol.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-8 text-sm text-muted-foreground">No enrolments found.</td></tr>
                ) : visibleEnrol.map(e => {
                  const st = students.find(s => s.id === e.studentId);
                  const prog = programmes.find(p => p.id === e.programmeId);
                  const pct = e.modulesTotal > 0 ? Math.round((e.modulesCompleted / e.modulesTotal) * 100) : 0;
                  const isAtRisk = e.status === 'active' && pct < 30 && e.modulesTotal > 0;
                  return (
                    <tr key={e.id} className={`border-t border-border/30 hover:bg-muted/10 transition-colors ${isAtRisk ? 'bg-amber-50/30' : ''}`}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-foreground">{st?.name || 'Unknown'}</p>
                        {isAtRisk && <span className="text-[10px] text-amber-600 flex items-center gap-0.5"><AlertTriangle size={10} /> At risk</span>}
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-foreground">{prog?.programmeName || '—'}</p>
                        <p className="text-[10px] text-muted-foreground uppercase">{prog?.programmeType?.replace('_', ' ')}</p>
                      </td>
                      <td className="px-4 py-2.5 text-center text-foreground font-medium">{e.level || '—'}</td>
                      <td className="px-4 py-2.5 text-center">
                        <div className="w-20 mx-auto bg-muted/30 rounded-full h-2"><div className={`rounded-full h-2 transition-all ${pct >= 70 ? 'bg-emerald-500' : pct >= 30 ? 'bg-blue-500' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} /></div>
                        <span className="text-[10px] text-muted-foreground">{e.modulesCompleted}/{e.modulesTotal} ({pct}%)</span>
                      </td>
                      <td className="px-4 py-2.5 text-center text-[10px] text-muted-foreground">
                        {e.startDate ? new Date(e.startDate).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' }) : '—'}
                        {' → '}
                        {e.expectedEnd ? new Date(e.expectedEnd).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' }) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-center"><span className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${statusColor[e.status] || 'bg-muted text-muted-foreground'}`}>{e.status}</span></td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => setViewEnrol(e)} className="p-1 rounded hover:bg-muted/50 text-blue-500" title="View Details"><Eye size={14} /></button>
                          <button onClick={() => openEditEnrol(e)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground" title="Edit"><Pencil size={14} /></button>
                          <button onClick={() => setDelId({ id: e.id, table: 'tvet_enrolments' })} className="p-1 rounded hover:bg-muted/50 text-red-500" title="Delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredEnrol.length > DEFAULT_ROWS && (
            <button onClick={() => setShowAllEnrol(!showAllEnrol)} className="w-full py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/20 border-t border-border/30 flex items-center justify-center gap-1 transition-colors">
              {showAllEnrol ? <><ChevronUp size={14} /> Show Less</> : <><ChevronDown size={14} /> Show More ({filteredEnrol.length - DEFAULT_ROWS} more)</>}
            </button>
          )}
        </div>
      )}

      {/* Add/Edit Modal */}
      {(adding || editing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">{editing ? 'Edit' : 'New'} {tab === 'programmes' ? 'Programme' : 'Enrolment'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            {tab === 'programmes' ? (
              <div className="space-y-3">
                <div><label className="text-xs text-muted-foreground">Programme Name</label><input value={String(form.programme_name ?? '')} onChange={e => setForm({ ...form, programme_name: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div><label className="text-xs text-muted-foreground">Type</label><select value={String(form.programme_type ?? 'ncv')} onChange={e => setForm({ ...form, programme_type: e.target.value })} className="lumina-input py-1.5 text-sm w-full">{PROG_TYPES.map(t => <option key={t} value={t}>{t.replace('_', ' ').toUpperCase()}</option>)}</select></div>
                  <div><label className="text-xs text-muted-foreground">NQF Level</label><select value={String(form.nqf_level ?? 4)} onChange={e => setForm({ ...form, nqf_level: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full">{NQF_LEVELS.map(l => <option key={l} value={l}>Level {l}</option>)}</select></div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div><label className="text-xs text-muted-foreground">Duration (months)</label><input type="number" value={String(form.duration_months ?? 36)} onChange={e => setForm({ ...form, duration_months: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
                  <div><label className="text-xs text-muted-foreground">Department</label><input value={String(form.department ?? '')} onChange={e => setForm({ ...form, department: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                </div>
                <div><label className="text-xs text-muted-foreground">Status</label><select value={String(form.status ?? 'active')} onChange={e => setForm({ ...form, status: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="active">Active</option><option value="inactive">Inactive</option><option value="phasing_out">Phasing Out</option></select></div>
              </div>
            ) : (
              <div className="space-y-3">
                <div><label className="text-xs text-muted-foreground">Student</label><select value={String(form.student_id ?? '')} onChange={e => setForm({ ...form, student_id: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="">Select student</option>{students.filter(s => s.status === 'active').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                <div><label className="text-xs text-muted-foreground">Programme</label><select value={String(form.programme_id ?? '')} onChange={e => setForm({ ...form, programme_id: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="">Select programme</option>{programmes.map(p => <option key={p.id} value={p.id}>{p.programmeName} ({p.programmeType.toUpperCase()})</option>)}</select></div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div><label className="text-xs text-muted-foreground">Level</label><input value={String(form.level ?? '')} onChange={e => setForm({ ...form, level: e.target.value })} placeholder="e.g. NCV L2" className="lumina-input py-1.5 text-sm w-full" /></div>
                  <div><label className="text-xs text-muted-foreground">Start Date</label><input type="date" value={String(form.start_date ?? '')} onChange={e => setForm({ ...form, start_date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div><label className="text-xs text-muted-foreground">Expected End</label><input type="date" value={String(form.expected_end ?? '')} onChange={e => setForm({ ...form, expected_end: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                  <div><label className="text-xs text-muted-foreground">Modules Completed / Total</label>
                    <div className="flex gap-1">
                      <input type="number" min={0} value={String(form.modules_completed ?? 0)} onChange={e => setForm({ ...form, modules_completed: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" />
                      <span className="py-1.5 text-muted-foreground">/</span>
                      <input type="number" min={0} value={String(form.modules_total ?? 0)} onChange={e => setForm({ ...form, modules_total: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" />
                    </div>
                  </div>
                </div>
                <div><label className="text-xs text-muted-foreground">Status</label><select value={String(form.status ?? 'active')} onChange={e => setForm({ ...form, status: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="active">Active</option><option value="completed">Completed</option><option value="withdrawn">Withdrawn</option><option value="failed">Failed</option><option value="repeating">Repeating</option></select></div>
              </div>
            )}
            {error && <p className="text-sm text-destructive mt-2">{error}</p>}
            <div className="flex gap-2 pt-3">
              <button onClick={save} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">{saving && <Loader2 size={14} className="animate-spin" />} Save</button>
              <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {delId.id && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-sm mx-4">
            <p className="text-sm font-medium text-foreground mb-1">Delete this {tab === 'programmes' ? 'programme' : 'enrolment'}?</p>
            <p className="text-xs text-muted-foreground mb-3">This action cannot be undone.</p>
            <div className="flex gap-2">
              <button onClick={remove} className="lumina-btn-primary bg-red-600 hover:bg-red-700 flex-1 text-sm py-2">Delete</button>
              <button onClick={() => setDelId({ id: '', table: '' })} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* View Programme Detail Modal */}
      {viewProg && (() => {
        const vp = viewProg;
        const progEnrolments = enrolments.filter(e => e.programmeId === vp.id);
        const completed = progEnrolments.filter(e => e.status === 'completed').length;
        const active = progEnrolments.filter(e => e.status === 'active').length;
        const avgProg = progEnrolments.length > 0 ? Math.round(progEnrolments.reduce((s, e) => s + (e.modulesTotal > 0 ? (e.modulesCompleted / e.modulesTotal) * 100 : 0), 0) / progEnrolments.length) : 0;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-card border border-border rounded-md p-5 w-full max-w-2xl mx-4 max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Programme Details</p>
                  <p className="text-xs text-muted-foreground">{vp.programmeName}</p>
                </div>
                <button onClick={() => setViewProg(null)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Programme Name</p>
                  <p className="text-sm font-medium text-foreground">{vp.programmeName}</p>
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Type</p>
                  <span className="text-xs font-medium uppercase bg-muted/40 rounded px-1.5 py-0.5">{vp.programmeType.replace('_', ' ')}</span>
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">NQF Level</p>
                  <p className="text-sm font-medium text-foreground">Level {vp.nqfLevel}</p>
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Duration</p>
                  <p className="text-sm font-medium text-foreground">{vp.durationMonths} months</p>
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Department</p>
                  <p className="text-sm font-medium text-foreground">{vp.department || '—'}</p>
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Status</p>
                  <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${statusColor[vp.status] || 'bg-muted'}`}>{vp.status.replace('_', ' ')}</span>
                </div>
              </div>

              {/* Programme Stats */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-blue-50/50 border border-blue-100 rounded px-3 py-2 text-center">
                  <p className="text-lg font-semibold text-blue-600">{progEnrolments.length}</p>
                  <p className="text-[10px] text-muted-foreground">Total Enrolled</p>
                </div>
                <div className="bg-emerald-50/50 border border-emerald-100 rounded px-3 py-2 text-center">
                  <p className="text-lg font-semibold text-emerald-600">{completed}</p>
                  <p className="text-[10px] text-muted-foreground">Completed</p>
                </div>
                <div className="bg-purple-50/50 border border-purple-100 rounded px-3 py-2 text-center">
                  <p className="text-lg font-semibold text-purple-600">{avgProg}%</p>
                  <p className="text-[10px] text-muted-foreground">Avg Progress</p>
                </div>
              </div>

              {/* Enrolled Students */}
              <div className="border-t border-border/30 pt-3">
                <p className="text-xs font-medium text-foreground mb-2">Enrolled Students ({progEnrolments.length})</p>
                {progEnrolments.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic py-4 text-center">No students enrolled in this programme yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-[250px] overflow-y-auto">
                    {progEnrolments.map(e => {
                      const st = students.find(s => s.id === e.studentId);
                      const epct = e.modulesTotal > 0 ? Math.round((e.modulesCompleted / e.modulesTotal) * 100) : 0;
                      return (
                        <div key={e.id} className="flex items-center gap-3 bg-muted/10 rounded px-3 py-2 border border-border/20">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{st?.name || 'Unknown'}</p>
                            <p className="text-[10px] text-muted-foreground">{e.level || 'No level'} · {e.startDate ? new Date(e.startDate).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' }) : '—'}</p>
                          </div>
                          <div className="w-20 shrink-0">
                            <div className="bg-muted/30 rounded-full h-1.5"><div className={`rounded-full h-1.5 ${epct >= 70 ? 'bg-emerald-500' : epct >= 30 ? 'bg-blue-500' : 'bg-amber-500'}`} style={{ width: `${epct}%` }} /></div>
                            <p className="text-[10px] text-muted-foreground text-center">{e.modulesCompleted}/{e.modulesTotal}</p>
                          </div>
                          <span className={`text-[10px] font-medium rounded-full px-2 py-0.5 shrink-0 ${statusColor[e.status] || 'bg-muted'}`}>{e.status}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-3 border-t border-border/30 mt-3">
                <button onClick={() => { openEditProg(vp); setViewProg(null); }} className="lumina-btn-primary flex-1 text-sm py-2 gap-1"><Pencil size={14} /> Edit</button>
                <button onClick={() => setViewProg(null)} className="lumina-btn-secondary flex-1 text-sm py-2">Close</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* View Enrolment Detail Modal */}
      {viewEnrol && (() => {
        const ve = viewEnrol;
        const st = students.find(s => s.id === ve.studentId);
        const prog = programmes.find(p => p.id === ve.programmeId);
        const pct = ve.modulesTotal > 0 ? Math.round((ve.modulesCompleted / ve.modulesTotal) * 100) : 0;
        const isAtRisk = ve.status === 'active' && pct < 30 && ve.modulesTotal > 0;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-card border border-border rounded-md p-5 w-full max-w-md mx-4 max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Enrolment Details</p>
                  <p className="text-xs text-muted-foreground">{st?.name || 'Unknown'} — {prog?.programmeName || '—'}</p>
                </div>
                <button onClick={() => setViewEnrol(null)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Student</p>
                    <p className="text-sm font-medium text-foreground">{st?.name || 'Unknown'}</p>
                  </div>
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Status</p>
                    <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${statusColor[ve.status] || 'bg-muted'}`}>{ve.status}</span>
                    {isAtRisk && <p className="text-[10px] text-amber-600 flex items-center gap-0.5 mt-1"><AlertTriangle size={10} /> At risk — low progress</p>}
                  </div>
                </div>

                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Programme</p>
                  <p className="text-sm font-medium text-foreground">{prog?.programmeName || '—'}</p>
                  <p className="text-xs text-muted-foreground">{prog?.programmeType?.replace('_', ' ').toUpperCase()} · NQF Level {prog?.nqfLevel} · {prog?.durationMonths}m</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Level</p>
                    <p className="text-sm font-medium text-foreground">{ve.level || '—'}</p>
                  </div>
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Period</p>
                    <p className="text-xs text-foreground">{ve.startDate ? new Date(ve.startDate).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' }) : '—'} → {ve.expectedEnd ? new Date(ve.expectedEnd).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' }) : '—'}</p>
                  </div>
                </div>

                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-1">Module Progress</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="w-full bg-muted/30 rounded-full h-3"><div className={`rounded-full h-3 transition-all ${pct >= 70 ? 'bg-emerald-500' : pct >= 30 ? 'bg-blue-500' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} /></div>
                    </div>
                    <span className="text-sm font-semibold text-foreground shrink-0">{pct}%</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{ve.modulesCompleted} of {ve.modulesTotal} modules completed</p>
                </div>
              </div>

              <div className="flex gap-2 pt-3 mt-3 border-t border-border/30">
                <button onClick={() => { openEditEnrol(ve); setViewEnrol(null); }} className="lumina-btn-primary flex-1 text-sm py-2 gap-1"><Pencil size={14} /> Edit</button>
                <button onClick={() => setViewEnrol(null)} className="lumina-btn-secondary flex-1 text-sm py-2">Close</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export default function AdminTvetTracker() {
  return <DashboardLayout><TvetTrackerPanel /></DashboardLayout>;
}
