import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useWilPlacements, useWilLogEntries, useStudents } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { printTablePdf } from '@/lib/pdfExport';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { Briefcase, Plus, Pencil, Trash2, Search, Loader2, X, Clock, FileText, Download, ChevronDown, ChevronUp, MapPin, Phone, Mail, CheckCircle2, AlertTriangle, TrendingUp, Calendar, Eye, PlusCircle } from 'lucide-react';
import type { WilPlacement, WilLogEntry } from '@/types';

const DEFAULT_ROWS = 6;
const statusColor: Record<string, string> = { pending: 'bg-amber-100 text-amber-700', active: 'bg-emerald-100 text-emerald-700', completed: 'bg-blue-100 text-blue-700', withdrawn: 'bg-red-100 text-red-600' };

export function WilLogbookPanel() {
  const { school } = useAuth();
  const { data: placements, loading: pLoading, refetch: refetchPlacements } = useWilPlacements();
  const { data: logEntries, loading: lLoading, refetch: refetchLogs } = useWilLogEntries();
  const { data: students } = useStudents();

  const [tab, setTab] = useState<'placements' | 'logbook'>('placements');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedPlacement, setSelectedPlacement] = useState('');
  const [editing, setEditing] = useState<WilPlacement | WilLogEntry | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState<{ id: string; table: string }>({ id: '', table: '' });
  const [showAllPlacements, setShowAllPlacements] = useState(false);
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [expandedPlacement, setExpandedPlacement] = useState<string | null>(null);
  const [viewPlacement, setViewPlacement] = useState<WilPlacement | null>(null);
  const [viewLog, setViewLog] = useState<WilLogEntry | null>(null);
  const [quickLogPlacement, setQuickLogPlacement] = useState<WilPlacement | null>(null);

  const loading = pLoading || lLoading;

  const filteredPlacements = useMemo(() => placements.filter(p => {
    const st = students.find(s => s.id === p.studentId);
    if (search && !st?.name.toLowerCase().includes(search.toLowerCase()) && !p.companyName.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter && p.status !== statusFilter) return false;
    return true;
  }), [placements, students, search, statusFilter]);

  const filteredLogs = useMemo(() => {
    let list = logEntries;
    if (selectedPlacement) list = list.filter(l => l.placementId === selectedPlacement);
    if (search) list = list.filter(l => l.tasksPerformed?.toLowerCase().includes(search.toLowerCase()) || l.skillsPracticed?.some(s => s.toLowerCase().includes(search.toLowerCase())));
    return list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [logEntries, selectedPlacement, search]);

  const stats = useMemo(() => {
    const totalHours = logEntries.reduce((sum, l) => sum + (l.hours || 0), 0);
    const signedOff = logEntries.filter(l => l.supervisorSigned).length;
    const totalRequired = placements.reduce((sum, p) => sum + (p.totalHoursRequired || 0), 0);
    const avgHoursPerDay = logEntries.length > 0 ? Math.round((totalHours / logEntries.length) * 10) / 10 : 0;
    const uniqueCompanies = new Set(placements.map(p => p.companyName)).size;
    const completionRate = totalRequired > 0 ? Math.round((totalHours / totalRequired) * 100) : 0;

    // Students at risk: active placements with <25% hours logged
    const atRisk = placements.filter(p => {
      if (p.status !== 'active' || !p.totalHoursRequired) return false;
      const logged = logEntries.filter(l => l.placementId === p.id).reduce((s, l) => s + (l.hours || 0), 0);
      return (logged / p.totalHoursRequired) < 0.25;
    }).length;

    return {
      totalPlacements: placements.length,
      active: placements.filter(p => p.status === 'active').length,
      totalHours: Math.round(totalHours),
      totalRequired,
      signedOff,
      unsignedLogs: logEntries.length - signedOff,
      avgHoursPerDay,
      uniqueCompanies,
      completionRate: Math.min(completionRate, 100),
      atRisk,
      totalLogs: logEntries.length,
    };
  }, [placements, logEntries]);

  const openAddPlacement = () => { setForm({ student_id: '', company_name: '', company_address: '', supervisor_name: '', supervisor_phone: '', supervisor_email: '', start_date: new Date().toISOString().split('T')[0], end_date: '', total_hours_required: 200, status: 'active' }); setAdding(true); setEditing(null); };
  const openEditPlacement = (p: WilPlacement) => { setForm({ student_id: p.studentId, company_name: p.companyName, supervisor_name: p.supervisorName, supervisor_phone: p.supervisorPhone, supervisor_email: p.supervisorEmail, start_date: p.startDate?.split('T')[0], end_date: p.endDate?.split('T')[0] || '', total_hours_required: p.totalHoursRequired, status: p.status, company_address: p.companyAddress }); setEditing(p); setAdding(false); };
  const openAddLog = () => { setForm({ placement_id: selectedPlacement || (placements[0]?.id ?? ''), date: new Date().toISOString().split('T')[0], hours: 8, tasks_performed: '', skills_practiced: [], supervisor_signed: false, student_reflection: '' }); setAdding(true); setEditing(null); };
  const quickAddLog = (p: WilPlacement) => { setSelectedPlacement(p.id); setTab('logbook'); setForm({ placement_id: p.id, date: new Date().toISOString().split('T')[0], hours: 8, tasks_performed: '', skills_practiced: [], supervisor_signed: false, student_reflection: '' }); setAdding(true); setEditing(null); };
  const openEditLog = (l: WilLogEntry) => { setForm({ placement_id: l.placementId, date: l.date?.split('T')[0], hours: l.hours, tasks_performed: l.tasksPerformed, skills_practiced: l.skillsPracticed, supervisor_signed: l.supervisorSigned, student_reflection: l.studentReflection }); setEditing(l); setAdding(false); };
  const close = () => { setAdding(false); setEditing(null); };

  const save = async () => {
    setError('');
    if (!school?.id) { setError('No school selected. Please select a school via "View As" first.'); return; }
    setSaving(true);
    const table = tab === 'placements' ? 'wil_placements' : 'wil_log_entries';
    try {
      if (editing) await updateRow(table, editing.id, form);
      else await insertRow(table, form, school.id);
      if (tab === 'placements') await refetchPlacements(); else await refetchLogs();
      close();
    } catch (err: any) { console.error('[WIL] Save failed:', err); setError(err?.message || 'Save failed'); }
    setSaving(false);
  };
  const remove = async () => { if (!delId.id) return; await deleteRow(delId.table, delId.id); if (delId.table === 'wil_placements') await refetchPlacements(); else await refetchLogs(); setDelId({ id: '', table: '' }); };

  const exportPlacementsPdf = () => {
    printTablePdf({
      title: 'WIL Placements Report',
      subtitle: `${filteredPlacements.length} placements · ${stats.totalHours}h logged`,
      schoolName: school?.name,
      orientation: 'landscape',
      columns: [
        { header: 'Student', accessor: r => { const st = students.find(s => s.id === r.studentId); return st?.name || 'Unknown'; } },
        { header: 'Company', accessor: r => String(r.companyName || '') },
        { header: 'Supervisor', accessor: r => String(r.supervisorName || '—') },
        { header: 'Phone', accessor: r => String(r.supervisorPhone || '—') },
        { header: 'Start', accessor: r => r.startDate ? new Date(String(r.startDate)).toLocaleDateString('en-ZA') : '—', align: 'center' },
        { header: 'End', accessor: r => r.endDate ? new Date(String(r.endDate)).toLocaleDateString('en-ZA') : 'Ongoing', align: 'center' },
        { header: 'Hours', accessor: r => { const logged = logEntries.filter(l => l.placementId === r.id).reduce((s, l) => s + (l.hours || 0), 0); return `${Math.round(logged)}/${r.totalHoursRequired}h`; }, align: 'center' },
        { header: 'Status', accessor: r => String(r.status || ''), align: 'center' },
      ],
      rows: filteredPlacements as unknown as Record<string, unknown>[],
    });
  };

  const exportLogsPdf = () => {
    printTablePdf({
      title: 'WIL Logbook Report',
      subtitle: `${filteredLogs.length} entries · ${stats.signedOff} signed off`,
      schoolName: school?.name,
      orientation: 'landscape',
      columns: [
        { header: 'Date', accessor: r => r.date ? new Date(String(r.date)).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—' },
        { header: 'Student', accessor: r => { const p = placements.find(p => p.id === r.placementId); const st = p ? students.find(s => s.id === p.studentId) : null; return st?.name || '—'; } },
        { header: 'Company', accessor: r => { const p = placements.find(p => p.id === r.placementId); return p?.companyName || '—'; } },
        { header: 'Hours', accessor: r => String(r.hours || 0), align: 'center' },
        { header: 'Tasks Performed', accessor: r => String(r.tasksPerformed || '—') },
        { header: 'Skills', accessor: r => Array.isArray(r.skillsPracticed) ? (r.skillsPracticed as string[]).join(', ') : '—' },
        { header: 'Signed', accessor: r => r.supervisorSigned ? 'Yes' : 'No', align: 'center' },
        { header: 'Reflection', accessor: r => { const ref = String(r.studentReflection || ''); return ref.length > 60 ? ref.slice(0, 57) + '...' : ref || '—'; } },
      ],
      rows: filteredLogs as unknown as Record<string, unknown>[],
    });
  };

  const exportSinglePlacementPdf = (p: WilPlacement) => {
    const st = students.find(s => s.id === p.studentId);
    const logs = logEntries.filter(l => l.placementId === p.id).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    printTablePdf({
      title: `WIL Logbook — ${st?.name || 'Student'}`,
      subtitle: `${p.companyName} · Supervisor: ${p.supervisorName || '—'} · ${logs.reduce((s, l) => s + l.hours, 0)}h / ${p.totalHoursRequired}h`,
      schoolName: school?.name,
      orientation: 'portrait',
      columns: [
        { header: 'Date', accessor: r => r.date ? new Date(String(r.date)).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' }) : '—' },
        { header: 'Hours', accessor: r => String(r.hours || 0), align: 'center' },
        { header: 'Tasks', accessor: r => String(r.tasksPerformed || '—') },
        { header: 'Skills', accessor: r => Array.isArray(r.skillsPracticed) ? (r.skillsPracticed as string[]).join(', ') : '—' },
        { header: 'Signed', accessor: r => r.supervisorSigned ? 'Yes' : 'No', align: 'center' },
      ],
      rows: logs as unknown as Record<string, unknown>[],
    });
  };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  const visiblePlacements = showAllPlacements ? filteredPlacements : filteredPlacements.slice(0, DEFAULT_ROWS);
  const visibleLogs = showAllLogs ? filteredLogs : filteredLogs.slice(0, DEFAULT_ROWS);

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">WIL Logbook</h1>
          <p className="text-sm text-muted-foreground">Work Integrated Learning placements, daily logs & supervisor sign-off</p>
        </div>
        <div className="flex gap-2">
          <button onClick={tab === 'placements' ? exportPlacementsPdf : exportLogsPdf} className="lumina-btn-secondary text-sm gap-1.5"><Download size={14} /> Export PDF</button>
          <button onClick={tab === 'placements' ? openAddPlacement : openAddLog} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> {tab === 'placements' ? 'New Placement' : 'New Log Entry'}</button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><Briefcase size={14} className="text-muted-foreground" /><p className="text-xs text-muted-foreground">Placements</p></div>
          <p className="text-2xl font-semibold tabular-nums text-foreground">{stats.totalPlacements}</p>
          <p className="text-[10px] text-muted-foreground">{stats.active} active · {stats.uniqueCompanies} companies</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><Clock size={14} className="text-blue-600" /><p className="text-xs text-muted-foreground">Hours Logged</p></div>
          <p className="text-2xl font-semibold tabular-nums text-blue-600">{stats.totalHours}h</p>
          <p className="text-[10px] text-muted-foreground">of {stats.totalRequired}h required</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><TrendingUp size={14} className="text-emerald-600" /><p className="text-xs text-muted-foreground">Completion</p></div>
          <p className="text-2xl font-semibold tabular-nums text-emerald-600">{stats.completionRate}%</p>
          <div className="w-full mt-1 bg-muted/30 rounded-full h-1.5"><div className="bg-emerald-500 rounded-full h-1.5 transition-all" style={{ width: `${stats.completionRate}%` }} /></div>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><CheckCircle2 size={14} className="text-purple-600" /><p className="text-xs text-muted-foreground">Signed Off</p></div>
          <p className="text-2xl font-semibold tabular-nums text-purple-600">{stats.signedOff}</p>
          <p className="text-[10px] text-muted-foreground">{stats.unsignedLogs} pending</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><Calendar size={14} className="text-muted-foreground" /><p className="text-xs text-muted-foreground">Log Entries</p></div>
          <p className="text-2xl font-semibold tabular-nums text-foreground">{stats.totalLogs}</p>
          <p className="text-[10px] text-muted-foreground">avg {stats.avgHoursPerDay}h/day</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <div className="flex items-center gap-2 mb-1"><AlertTriangle size={14} className="text-amber-600" /><p className="text-xs text-muted-foreground">At Risk</p></div>
          <p className="text-2xl font-semibold tabular-nums text-amber-600">{stats.atRisk}</p>
          <p className="text-[10px] text-muted-foreground">&lt;25% hours logged</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-border/40">
        <button onClick={() => { setTab('placements'); setSearch(''); setStatusFilter(''); }} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === 'placements' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}><Briefcase size={14} className="inline mr-1.5" />Placements ({placements.length})</button>
        <button onClick={() => { setTab('logbook'); setSearch(''); setStatusFilter(''); }} className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === 'logbook' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}><FileText size={14} className="inline mr-1.5" />Logbook ({logEntries.length})</button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={tab === 'placements' ? 'Search student or company...' : 'Search tasks or skills...'} className="lumina-input pl-9 py-2 text-sm w-full" />
        </div>
        {tab === 'placements' && (
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input py-2 text-sm">
            <option value="">All Statuses</option>
            {['pending', 'active', 'completed', 'withdrawn'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        )}
        {tab === 'logbook' && <select value={selectedPlacement} onChange={e => setSelectedPlacement(e.target.value)} className="lumina-input py-2 text-sm"><option value="">All Placements</option>{placements.map(p => { const st = students.find(s => s.id === p.studentId); return <option key={p.id} value={p.id}>{st?.name || 'Unknown'} — {p.companyName}</option>; })}</select>}
      </div>

      {/* Placements Tab */}
      {tab === 'placements' ? (
        <div className="bg-card border border-border/40 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Student</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Company</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Supervisor</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Period</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Hours</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Status</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr></thead>
              <tbody>
                {visiblePlacements.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-8 text-sm text-muted-foreground">No placements found.</td></tr>
                ) : visiblePlacements.map(p => {
                  const st = students.find(s => s.id === p.studentId);
                  const logged = logEntries.filter(l => l.placementId === p.id).reduce((sum, l) => sum + (l.hours || 0), 0);
                  const pct = p.totalHoursRequired > 0 ? Math.round((logged / p.totalHoursRequired) * 100) : 0;
                  const isAtRisk = p.status === 'active' && pct < 25 && p.totalHoursRequired > 0;
                  const placementLogs = logEntries.filter(l => l.placementId === p.id);
                  const signedCount = placementLogs.filter(l => l.supervisorSigned).length;
                  const isExpanded = expandedPlacement === p.id;
                  return (
                    <>
                      <tr key={p.id} className={`border-t border-border/30 transition-colors cursor-pointer ${isAtRisk ? 'bg-gray-100/40 dark:bg-gray-800/40' : ''}`} onClick={() => setExpandedPlacement(isExpanded ? null : p.id)}>
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-foreground">{st?.name || 'Unknown'}</p>
                          {isAtRisk && <span className="text-[10px] text-amber-600 flex items-center gap-0.5"><AlertTriangle size={10} /> At risk — low hours</span>}
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="text-foreground">{p.companyName}</p>
                          {p.companyAddress && <p className="text-[10px] text-muted-foreground flex items-center gap-0.5"><MapPin size={9} /> {p.companyAddress}</p>}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">
                          <p className="text-foreground text-sm">{p.supervisorName || '—'}</p>
                          {p.supervisorPhone && <p className="flex items-center gap-0.5"><Phone size={9} /> {p.supervisorPhone}</p>}
                          {p.supervisorEmail && <p className="flex items-center gap-0.5"><Mail size={9} /> {p.supervisorEmail}</p>}
                        </td>
                        <td className="px-4 py-2.5 text-center text-[10px] text-muted-foreground">
                          {p.startDate ? new Date(p.startDate).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}
                          <br />→ {p.endDate ? new Date(p.endDate).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: '2-digit' }) : 'ongoing'}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <span className="text-sm font-medium text-foreground">{Math.round(logged)}</span><span className="text-[10px] text-muted-foreground">/{p.totalHoursRequired}h</span>
                          <div className="w-20 mx-auto mt-1 bg-muted/30 rounded-full h-2"><div className={`rounded-full h-2 transition-all ${pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'bg-blue-500' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
                          <p className="text-[10px] text-muted-foreground">{pct}% · {signedCount}/{placementLogs.length} signed</p>
                        </td>
                        <td className="px-4 py-2.5 text-center"><span className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${statusColor[p.status] || 'bg-muted text-muted-foreground'}`}>{p.status}</span></td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                            <button onClick={() => setViewPlacement(p)} className="p-1 rounded hover:bg-muted/50 text-blue-500" title="View Details"><Eye size={14} /></button>
                            <button onClick={() => quickAddLog(p)} className="p-1 rounded hover:bg-muted/50 text-emerald-500" title="Quick Add Log"><PlusCircle size={14} /></button>
                            <button onClick={() => exportSinglePlacementPdf(p)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground" title="Export logbook PDF"><Download size={14} /></button>
                            <button onClick={() => openEditPlacement(p)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground" title="Edit"><Pencil size={14} /></button>
                            <button onClick={() => setDelId({ id: p.id, table: 'wil_placements' })} className="p-1 rounded hover:bg-muted/50 text-red-500" title="Delete"><Trash2 size={14} /></button>
                          </div>
                        </td>
                      </tr>
                      {/* Expanded detail: recent log entries for this placement */}
                      {isExpanded && (
                        <tr key={`${p.id}-detail`} className="bg-muted/5">
                          <td colSpan={7} className="px-4 py-3">
                            <div className="flex items-center justify-between mb-2">
                              <p className="text-xs font-medium text-muted-foreground">Recent Log Entries ({placementLogs.length} total)</p>
                              <button onClick={() => { setSelectedPlacement(p.id); setTab('logbook'); }} className="text-[10px] text-primary hover:underline">View all →</button>
                            </div>
                            {placementLogs.length === 0 ? (
                              <p className="text-xs text-muted-foreground italic">No log entries yet.</p>
                            ) : (
                              <div className="space-y-1.5">
                                {placementLogs.sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5).map(l => (
                                  <div key={l.id} className="flex items-center gap-3 text-xs bg-card rounded px-3 py-2 border border-border/20">
                                    <span className="text-muted-foreground w-20 shrink-0">{l.date ? new Date(l.date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' }) : '—'}</span>
                                    <span className="font-medium w-10 shrink-0">{l.hours}h</span>
                                    <span className="text-foreground flex-1 truncate">{l.tasksPerformed || '—'}</span>
                                    {l.supervisorSigned ? <CheckCircle2 size={12} className="text-emerald-500 shrink-0" /> : <Clock size={12} className="text-amber-500 shrink-0" />}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredPlacements.length > DEFAULT_ROWS && (
            <button onClick={() => setShowAllPlacements(!showAllPlacements)} className="w-full py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/20 border-t border-border/30 flex items-center justify-center gap-1 transition-colors">
              {showAllPlacements ? <><ChevronUp size={14} /> Show Less</> : <><ChevronDown size={14} /> Show More ({filteredPlacements.length - DEFAULT_ROWS} more)</>}
            </button>
          )}
        </div>
      ) : (
        /* Logbook Tab - Table view */
        <div className="bg-card border border-border/40 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Date</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Student / Company</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Hours</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Tasks Performed</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Skills</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Signed</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr></thead>
              <tbody>
                {visibleLogs.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-8 text-sm text-muted-foreground">No log entries found.</td></tr>
                ) : visibleLogs.map(l => {
                  const placement = placements.find(p => p.id === l.placementId);
                  const st = placement ? students.find(s => s.id === placement.studentId) : null;
                  return (
                    <tr key={l.id} className="border-t border-border/30 transition-colors">
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-foreground">{l.date ? new Date(l.date).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' }) : '—'}</p>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-foreground">{st?.name || 'Unknown'}</p>
                        <p className="text-[10px] text-muted-foreground">{placement?.companyName || '—'}</p>
                      </td>
                      <td className="px-4 py-2.5 text-center"><span className="font-medium text-foreground">{l.hours}h</span></td>
                      <td className="px-4 py-2.5 text-foreground max-w-[200px]">
                        <p className="truncate">{l.tasksPerformed || '—'}</p>
                        {l.studentReflection && <p className="text-[10px] text-muted-foreground italic truncate mt-0.5">"{l.studentReflection}"</p>}
                      </td>
                      <td className="px-4 py-2.5">
                        {l.skillsPracticed && l.skillsPracticed.length > 0 ? (
                          <div className="flex flex-wrap gap-1">{l.skillsPracticed.slice(0, 3).map(s => <span key={s} className="text-[10px] bg-muted/40 text-muted-foreground rounded px-1.5 py-0.5">{s}</span>)}{l.skillsPracticed.length > 3 && <span className="text-[10px] text-muted-foreground">+{l.skillsPracticed.length - 3}</span>}</div>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {l.supervisorSigned ? <CheckCircle2 size={16} className="text-emerald-500 mx-auto" /> : <Clock size={16} className="text-amber-500 mx-auto" />}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => setViewLog(l)} className="p-1 rounded hover:bg-muted/50 text-blue-500" title="View Details"><Eye size={14} /></button>
                          <button onClick={() => openEditLog(l)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground" title="Edit"><Pencil size={14} /></button>
                          <button onClick={() => setDelId({ id: l.id, table: 'wil_log_entries' })} className="p-1 rounded hover:bg-muted/50 text-red-500" title="Delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredLogs.length > DEFAULT_ROWS && (
            <button onClick={() => setShowAllLogs(!showAllLogs)} className="w-full py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/20 border-t border-border/30 flex items-center justify-center gap-1 transition-colors">
              {showAllLogs ? <><ChevronUp size={14} /> Show Less</> : <><ChevronDown size={14} /> Show More ({filteredLogs.length - DEFAULT_ROWS} more)</>}
            </button>
          )}
        </div>
      )}

      {/* Add/Edit Modal */}
      {(adding || editing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">{editing ? 'Edit' : 'New'} {tab === 'placements' ? 'Placement' : 'Log Entry'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            {tab === 'placements' ? (
              <div className="space-y-3">
                <div><label className="text-xs text-muted-foreground">Student</label><select value={String(form.student_id ?? '')} onChange={e => setForm({ ...form, student_id: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="">Select student</option>{students.filter(s => s.status === 'active').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                <div><label className="text-xs text-muted-foreground">Company Name</label><input value={String(form.company_name ?? '')} onChange={e => setForm({ ...form, company_name: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Company Address</label><input value={String(form.company_address ?? '')} onChange={e => setForm({ ...form, company_address: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div><label className="text-xs text-muted-foreground">Supervisor</label><input value={String(form.supervisor_name ?? '')} onChange={e => setForm({ ...form, supervisor_name: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                  <div><label className="text-xs text-muted-foreground">Phone</label><input value={String(form.supervisor_phone ?? '')} onChange={e => setForm({ ...form, supervisor_phone: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                  <div><label className="text-xs text-muted-foreground">Email</label><input value={String(form.supervisor_email ?? '')} onChange={e => setForm({ ...form, supervisor_email: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div><label className="text-xs text-muted-foreground">Start Date</label><input type="date" value={String(form.start_date ?? '')} onChange={e => setForm({ ...form, start_date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                  <div><label className="text-xs text-muted-foreground">End Date</label><input type="date" value={String(form.end_date ?? '')} onChange={e => setForm({ ...form, end_date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div><label className="text-xs text-muted-foreground">Total Hours Required</label><input type="number" value={String(form.total_hours_required ?? 200)} onChange={e => setForm({ ...form, total_hours_required: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
                  <div><label className="text-xs text-muted-foreground">Status</label><select value={String(form.status ?? 'active')} onChange={e => setForm({ ...form, status: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="pending">Pending</option><option value="active">Active</option><option value="completed">Completed</option><option value="withdrawn">Withdrawn</option></select></div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div><label className="text-xs text-muted-foreground">Placement</label><select value={String(form.placement_id ?? '')} onChange={e => setForm({ ...form, placement_id: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="">Select placement</option>{placements.map(p => { const st = students.find(s => s.id === p.studentId); return <option key={p.id} value={p.id}>{st?.name || 'Unknown'} — {p.companyName}</option>; })}</select></div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div><label className="text-xs text-muted-foreground">Date</label><input type="date" value={String(form.date ?? '')} onChange={e => setForm({ ...form, date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                  <div><label className="text-xs text-muted-foreground">Hours</label><input type="number" step={0.5} value={String(form.hours ?? 8)} onChange={e => setForm({ ...form, hours: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
                </div>
                <div><label className="text-xs text-muted-foreground">Tasks Performed</label><textarea value={String(form.tasks_performed ?? '')} onChange={e => setForm({ ...form, tasks_performed: e.target.value })} rows={3} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Skills Practiced (comma separated)</label><input value={Array.isArray(form.skills_practiced) ? (form.skills_practiced as string[]).join(', ') : ''} onChange={e => setForm({ ...form, skills_practiced: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Student Reflection</label><textarea value={String(form.student_reflection ?? '')} onChange={e => setForm({ ...form, student_reflection: e.target.value })} rows={2} className="lumina-input py-1.5 text-sm w-full" /></div>
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer"><input type="checkbox" checked={Boolean(form.supervisor_signed)} onChange={e => setForm({ ...form, supervisor_signed: e.target.checked })} className="rounded border-border" /> Supervisor Signed</label>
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
            <p className="text-sm font-medium text-foreground mb-1">Delete this {tab === 'placements' ? 'placement' : 'log entry'}?</p>
            <p className="text-xs text-muted-foreground mb-3">This action cannot be undone.</p>
            <div className="flex gap-2">
              <button onClick={remove} className="lumina-btn-primary bg-red-600 hover:bg-red-700 flex-1 text-sm py-2">Delete</button>
              <button onClick={() => setDelId({ id: '', table: '' })} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* View Placement Detail Modal */}
      {viewPlacement && (() => {
        const vp = viewPlacement;
        const st = students.find(s => s.id === vp.studentId);
        const vpLogs = logEntries.filter(l => l.placementId === vp.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        const logged = vpLogs.reduce((s, l) => s + (l.hours || 0), 0);
        const pct = vp.totalHoursRequired > 0 ? Math.round((logged / vp.totalHoursRequired) * 100) : 0;
        const signedCount = vpLogs.filter(l => l.supervisorSigned).length;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-card border border-border rounded-md p-5 w-full max-w-2xl mx-4 max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Placement Details</p>
                  <p className="text-xs text-muted-foreground">{st?.name || 'Unknown Student'} — {vp.companyName}</p>
                </div>
                <button onClick={() => setViewPlacement(null)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
              </div>

              {/* Info Grid */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Student</p>
                  <p className="text-sm font-medium text-foreground">{st?.name || 'Unknown'}</p>
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Status</p>
                  <span className={`text-xs font-medium rounded-full px-2 py-0.5 ${statusColor[vp.status] || 'bg-muted'}`}>{vp.status}</span>
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Company</p>
                  <p className="text-sm font-medium text-foreground">{vp.companyName}</p>
                  {vp.companyAddress && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><MapPin size={10} /> {vp.companyAddress}</p>}
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Supervisor</p>
                  <p className="text-sm font-medium text-foreground">{vp.supervisorName || '—'}</p>
                  {vp.supervisorPhone && <p className="text-xs text-muted-foreground flex items-center gap-1"><Phone size={10} /> {vp.supervisorPhone}</p>}
                  {vp.supervisorEmail && <p className="text-xs text-muted-foreground flex items-center gap-1"><Mail size={10} /> {vp.supervisorEmail}</p>}
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Period</p>
                  <p className="text-sm text-foreground">{vp.startDate ? new Date(vp.startDate).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'} → {vp.endDate ? new Date(vp.endDate).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Ongoing'}</p>
                </div>
                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Hours Progress</p>
                  <p className="text-sm font-medium text-foreground">{Math.round(logged)}h / {vp.totalHoursRequired}h ({pct}%)</p>
                  <div className="w-full mt-1 bg-muted/30 rounded-full h-2"><div className={`rounded-full h-2 transition-all ${pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'bg-blue-500' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{signedCount}/{vpLogs.length} entries signed off</p>
                </div>
              </div>

              {/* Activity Timeline */}
              <div className="border-t border-border/30 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-foreground">Activity Timeline ({vpLogs.length} entries)</p>
                  <button onClick={() => { quickAddLog(vp); setViewPlacement(null); }} className="text-xs text-primary hover:underline flex items-center gap-1"><PlusCircle size={12} /> Add Log Entry</button>
                </div>
                {vpLogs.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic py-4 text-center">No activity logged yet. Click "Add Log Entry" to start tracking.</p>
                ) : (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {vpLogs.map(l => (
                      <div key={l.id} className="bg-muted/10 border border-border/20 rounded-md px-3 py-2.5">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-foreground">{l.date ? new Date(l.date).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</span>
                            <span className="text-xs bg-blue-50 text-blue-700 rounded px-1.5 py-0.5 font-medium">{l.hours}h</span>
                          </div>
                          {l.supervisorSigned ? <span className="text-[10px] text-emerald-600 flex items-center gap-0.5"><CheckCircle2 size={10} /> Signed</span> : <span className="text-[10px] text-amber-600 flex items-center gap-0.5"><Clock size={10} /> Pending</span>}
                        </div>
                        <p className="text-xs text-foreground">{l.tasksPerformed || 'No tasks recorded'}</p>
                        {l.skillsPracticed && l.skillsPracticed.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">{l.skillsPracticed.map(s => <span key={s} className="text-[10px] bg-muted/40 text-muted-foreground rounded px-1.5 py-0.5">{s}</span>)}</div>
                        )}
                        {l.studentReflection && <p className="text-[10px] text-muted-foreground italic mt-1">"{l.studentReflection}"</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-3 border-t border-border/30 mt-3">
                <button onClick={() => { exportSinglePlacementPdf(vp); }} className="lumina-btn-secondary flex-1 text-sm py-2 gap-1"><Download size={14} /> Export PDF</button>
                <button onClick={() => setViewPlacement(null)} className="lumina-btn-secondary flex-1 text-sm py-2">Close</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* View Log Entry Detail Modal */}
      {viewLog && (() => {
        const vl = viewLog;
        const placement = placements.find(p => p.id === vl.placementId);
        const st = placement ? students.find(s => s.id === placement.studentId) : null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-card border border-border rounded-md p-5 w-full max-w-md mx-4 max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-foreground">Log Entry Details</p>
                  <p className="text-xs text-muted-foreground">{vl.date ? new Date(vl.date).toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'No date'}</p>
                </div>
                <button onClick={() => setViewLog(null)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Student</p>
                    <p className="text-sm font-medium text-foreground">{st?.name || 'Unknown'}</p>
                  </div>
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Company</p>
                    <p className="text-sm font-medium text-foreground">{placement?.companyName || '—'}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Hours Worked</p>
                    <p className="text-lg font-semibold text-blue-600">{vl.hours}h</p>
                  </div>
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-0.5">Supervisor Sign-off</p>
                    {vl.supervisorSigned ? <p className="text-sm text-emerald-600 flex items-center gap-1"><CheckCircle2 size={14} /> Signed</p> : <p className="text-sm text-amber-600 flex items-center gap-1"><Clock size={14} /> Pending</p>}
                  </div>
                </div>

                <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                  <p className="text-[10px] text-muted-foreground uppercase mb-1">Tasks Performed</p>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{vl.tasksPerformed || 'No tasks recorded'}</p>
                </div>

                {vl.skillsPracticed && vl.skillsPracticed.length > 0 && (
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-1">Skills Practiced</p>
                    <div className="flex flex-wrap gap-1.5">{vl.skillsPracticed.map(s => <span key={s} className="text-xs bg-blue-50 text-blue-700 rounded-full px-2 py-0.5">{s}</span>)}</div>
                  </div>
                )}

                {vl.studentReflection && (
                  <div className="bg-muted/10 border border-border/30 rounded px-3 py-2">
                    <p className="text-[10px] text-muted-foreground uppercase mb-1">Student Reflection</p>
                    <p className="text-sm text-foreground italic whitespace-pre-wrap">"{vl.studentReflection}"</p>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-3 mt-3 border-t border-border/30">
                <button onClick={() => { openEditLog(vl); setViewLog(null); }} className="lumina-btn-primary flex-1 text-sm py-2 gap-1"><Pencil size={14} /> Edit</button>
                <button onClick={() => setViewLog(null)} className="lumina-btn-secondary flex-1 text-sm py-2">Close</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export default function AdminWilLogbook() {
  return <DashboardLayout><WilLogbookPanel /></DashboardLayout>;
}
