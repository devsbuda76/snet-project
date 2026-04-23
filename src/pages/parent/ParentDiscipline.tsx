import { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { ShieldAlert, Loader2, Search, Eye, X, AlertTriangle, CheckCircle2, Clock, Users } from 'lucide-react';
import type { DisciplineIncident, Student } from '@/types';

function mapIncident(r: Record<string, unknown>): DisciplineIncident {
  return {
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id ?? ''),
    incidentType: (r.incident_type as DisciplineIncident['incidentType']) ?? 'other',
    severity: (r.severity as DisciplineIncident['severity']) ?? 'minor',
    description: String(r.description ?? ''),
    location: String(r.location ?? ''),
    dateOfIncident: String(r.date_of_incident ?? ''),
    witnesses: String(r.witnesses ?? ''),
    actionTaken: (r.action_taken as DisciplineIncident['actionTaken']) ?? 'none',
    demeritPoints: Number(r.demerit_points ?? 0),
    parentNotified: Boolean(r.parent_notified),
    parentNotifiedDate: r.parent_notified_date ? String(r.parent_notified_date) : undefined,
    followUpDate: r.follow_up_date ? String(r.follow_up_date) : undefined,
    followUpNotes: r.follow_up_notes ? String(r.follow_up_notes) : undefined,
    status: (r.status as DisciplineIncident['status']) ?? 'open',
    reportedBy: r.reported_by ? String(r.reported_by) : undefined,
    resolvedBy: r.resolved_by ? String(r.resolved_by) : undefined,
    resolvedAt: r.resolved_at ? String(r.resolved_at) : undefined,
    createdAt: String(r.created_at ?? ''),
  };
}

const INCIDENT_LABELS: Record<string, string> = {
  late_coming: 'Late Coming', bunking: 'Bunking / Truancy', fighting: 'Fighting',
  bullying: 'Bullying', vandalism: 'Vandalism', dress_code: 'Dress Code Violation',
  disruptive: 'Disruptive Behaviour', substance: 'Substance Abuse', theft: 'Theft',
  cheating: 'Cheating / Plagiarism', other: 'Other',
};

const SEVERITY_CFG: Record<string, { label: string; color: string }> = {
  minor: { label: 'Minor', color: 'text-blue-600 bg-blue-50 dark:bg-blue-500/10' },
  moderate: { label: 'Moderate', color: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10' },
  major: { label: 'Major', color: 'text-orange-600 bg-orange-50 dark:bg-orange-500/10' },
  critical: { label: 'Critical', color: 'text-red-600 bg-red-50 dark:bg-red-500/10' },
};

const STATUS_CFG: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  open: { label: 'Open', color: 'lumina-badge-blue', icon: Clock },
  resolved: { label: 'Resolved', color: 'lumina-badge-green', icon: CheckCircle2 },
  escalated: { label: 'Escalated', color: 'lumina-badge-red', icon: AlertTriangle },
  dismissed: { label: 'Dismissed', color: 'text-gray-500 bg-gray-100 dark:bg-gray-500/20 px-2 py-0.5 rounded-full text-[10px] font-semibold', icon: X },
};

const ACTION_LABELS: Record<string, string> = {
  none: 'No Action', verbal_warning: 'Verbal Warning', written_warning: 'Written Warning',
  detention: 'Detention', community_service: 'Community Service', parent_meeting: 'Parent Meeting',
  suspension: 'Suspension', expulsion_referral: 'Expulsion Referral', counseling: 'Counselling Referral',
};

const ParentDiscipline = () => {
  const { user } = useAuth();
  const [children, setChildren] = useState<Pick<Student, 'id' | 'name' | 'grade'>[]>([]);
  const [incidents, setIncidents] = useState<DisciplineIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedChild, setSelectedChild] = useState<string>('');
  const [viewingId, setViewingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    // Fetch children linked to this parent
    const { data: kids } = await supabase.from('students').select('id, name, grade').eq('parent_id', user.id);
    const mapped = kids ?? [];
    setChildren(mapped.map(k => ({ id: String(k.id), name: String(k.name), grade: String(k.grade ?? '') })));
    if (mapped.length > 0) {
      const ids = mapped.map(k => k.id);
      const { data } = await supabase
        .from('discipline_incidents')
        .select('*')
        .in('student_id', ids)
        .order('date_of_incident', { ascending: false });
      if (data) setIncidents(data.map(r => mapIncident(r as Record<string, unknown>)));
    } else {
      setIncidents([]);
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const childMap = useMemo(() => new Map(children.map(c => [c.id, c])), [children]);

  const filtered = useMemo(() => {
    let list = incidents;
    if (selectedChild) list = list.filter(i => i.studentId === selectedChild);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(i =>
        (INCIDENT_LABELS[i.incidentType] ?? '').toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        (childMap.get(i.studentId)?.name ?? '').toLowerCase().includes(q) ||
        i.dateOfIncident.includes(q)
      );
    }
    return list;
  }, [incidents, selectedChild, search, childMap]);

  const totalDemerits = useMemo(() => {
    const list = selectedChild ? incidents.filter(i => i.studentId === selectedChild) : incidents;
    return list.reduce((s, i) => s + i.demeritPoints, 0);
  }, [incidents, selectedChild]);

  const openCount = useMemo(() => {
    const list = selectedChild ? incidents.filter(i => i.studentId === selectedChild) : incidents;
    return list.filter(i => i.status === 'open' || i.status === 'escalated').length;
  }, [incidents, selectedChild]);

  const viewing = viewingId ? incidents.find(i => i.id === viewingId) : null;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <ShieldAlert size={22} /> Discipline Records
          </h1>
          <p className="text-sm text-muted-foreground mt-1">View your child&apos;s discipline incidents and demerit points</p>
        </div>

        {/* Child Selector */}
        {children.length > 1 && (
          <div className="flex items-center gap-3">
            <Users size={16} className="text-muted-foreground" />
            <select
              value={selectedChild}
              onChange={e => setSelectedChild(e.target.value)}
              className="lumina-input text-sm w-auto"
            >
              <option value="">All Children</option>
              {children.map(c => (
                <option key={c.id} value={c.id}>{c.name} — Grade {c.grade}</option>
              ))}
            </select>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Incidents', val: filtered.length, color: 'text-foreground' },
            { label: 'Open Cases', val: openCount, color: openCount > 0 ? 'text-amber-600' : 'text-emerald-600' },
            { label: 'Total Demerits', val: totalDemerits, color: totalDemerits > 10 ? 'text-red-600' : 'text-foreground' },
            { label: 'Resolved', val: (selectedChild ? incidents.filter(i => i.studentId === selectedChild) : incidents).filter(i => i.status === 'resolved').length, color: 'text-emerald-600' },
          ].map(s => (
            <div key={s.label} className="lumina-card p-4">
              <p className="text-xs text-muted-foreground font-medium">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.val}</p>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search incidents…" className="lumina-input pl-9 text-sm" />
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>
        ) : filtered.length === 0 ? (
          <div className="lumina-card p-12 text-center">
            <ShieldAlert size={40} className="mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground font-medium">{incidents.length === 0 ? 'No discipline incidents on record' : 'No matching incidents'}</p>
          </div>
        ) : (
          <div className="lumina-card overflow-x-auto">
            <table className="lumina-table w-full">
              <thead><tr>
                {children.length > 1 && <th>Child</th>}
                <th>Date</th><th>Type</th><th>Severity</th><th>Action Taken</th><th>Demerits</th><th>Status</th><th></th>
              </tr></thead>
              <tbody>
                {filtered.map(inc => {
                  const sev = SEVERITY_CFG[inc.severity] ?? SEVERITY_CFG.minor;
                  const st = STATUS_CFG[inc.status] ?? STATUS_CFG.open;
                  const child = childMap.get(inc.studentId);
                  return (
                    <tr key={inc.id} className="hover:bg-muted/30">
                      {children.length > 1 && <td className="text-sm font-medium">{child?.name ?? '—'}</td>}
                      <td className="text-sm">{inc.dateOfIncident}</td>
                      <td className="text-sm font-medium">{INCIDENT_LABELS[inc.incidentType] ?? inc.incidentType}</td>
                      <td><span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${sev.color}`}>{sev.label}</span></td>
                      <td className="text-sm">{ACTION_LABELS[inc.actionTaken] ?? inc.actionTaken}</td>
                      <td className="text-sm font-semibold">{inc.demeritPoints}</td>
                      <td><span className={`${st.color} px-2 py-0.5 rounded-full text-[10px] font-semibold`}>{st.label}</span></td>
                      <td>
                        <button onClick={() => setViewingId(inc.id)} className="p-1 hover:bg-muted rounded"><Eye size={15} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Detail Modal */}
        {viewing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setViewingId(null)}>
            <div className="bg-card rounded-xl shadow-lg border border-border w-full max-w-lg mx-4 p-6 space-y-4" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">{INCIDENT_LABELS[viewing.incidentType] ?? viewing.incidentType}</h3>
                <button onClick={() => setViewingId(null)} className="p-1 hover:bg-muted rounded"><X size={18} /></button>
              </div>
              {children.length > 1 && (
                <p className="text-sm text-muted-foreground">Child: <span className="font-medium text-foreground">{childMap.get(viewing.studentId)?.name ?? '—'}</span></p>
              )}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">Date:</span> <span className="font-medium">{viewing.dateOfIncident}</span></div>
                <div><span className="text-muted-foreground">Severity:</span> <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${(SEVERITY_CFG[viewing.severity] ?? SEVERITY_CFG.minor).color}`}>{(SEVERITY_CFG[viewing.severity] ?? SEVERITY_CFG.minor).label}</span></div>
                <div><span className="text-muted-foreground">Action:</span> <span className="font-medium">{ACTION_LABELS[viewing.actionTaken] ?? viewing.actionTaken}</span></div>
                <div><span className="text-muted-foreground">Demerits:</span> <span className="font-bold">{viewing.demeritPoints}</span></div>
                <div><span className="text-muted-foreground">Status:</span> <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${(STATUS_CFG[viewing.status] ?? STATUS_CFG.open).color}`}>{(STATUS_CFG[viewing.status] ?? STATUS_CFG.open).label}</span></div>
                {viewing.location && <div><span className="text-muted-foreground">Location:</span> <span className="font-medium">{viewing.location}</span></div>}
              </div>
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-1">Description</p>
                <p className="text-sm bg-muted/50 rounded-lg p-3">{viewing.description || 'No description provided.'}</p>
              </div>
              {viewing.followUpNotes && (
                <div>
                  <p className="text-xs text-muted-foreground font-medium mb-1">Follow-up Notes</p>
                  <p className="text-sm bg-muted/50 rounded-lg p-3">{viewing.followUpNotes}</p>
                </div>
              )}
              {viewing.parentNotified && (
                <p className="text-xs text-muted-foreground">Parent notified{viewing.parentNotifiedDate ? ` on ${viewing.parentNotifiedDate}` : ''}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ParentDiscipline;
