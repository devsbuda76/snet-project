import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { AbuseReport } from '@/types';
import { useState, useEffect, useCallback } from 'react';
import { ShieldAlert, Clock, CheckCircle, Search, Eye, X, AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useI18n } from '@/contexts/I18nContext';

const reportTypeLabels: Record<string, string> = {
  bullying: 'Bullying',
  physical_abuse: 'Physical Abuse',
  verbal_abuse: 'Verbal Abuse',
  cyberbullying: 'Cyberbullying',
  sexual_harassment: 'Sexual Harassment',
  discrimination: 'Discrimination',
  other: 'Other',
};

const statusColors: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-600',
  investigating: 'bg-blue-500/10 text-blue-600',
  resolved: 'bg-emerald-500/10 text-emerald-600',
  dismissed: 'bg-red-500/10 text-red-600',
};

const mapReport = (r: any): AbuseReport => ({
  id: r.id,
  schoolId: r.school_id,
  studentId: r.student_id,
  studentName: r.student_name || '',
  reportType: r.report_type,
  description: r.description,
  location: r.location || '',
  dateOfIncident: r.date_of_incident || '',
  personsInvolved: r.persons_involved || '',
  anonymous: r.anonymous || false,
  status: r.status,
  adminNotes: r.admin_notes || '',
  resolvedBy: r.resolved_by,
  resolvedAt: r.resolved_at,
  createdAt: r.created_at,
});

export const SafetyReportsPanel = () => {
  const { school } = useAuth();
  const { toast } = useToast();
  const { t } = useI18n();
  const [reports, setReports] = useState<AbuseReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewReport, setViewReport] = useState<AbuseReport | null>(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Update form state
  const [updatingStatus, setUpdatingStatus] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchReports = useCallback(async () => {
    if (!school) return;
    setLoading(true);
    const { data } = await supabase
      .from('abuse_reports')
      .select('*')
      .eq('school_id', school.id)
      .order('created_at', { ascending: false });
    setReports((data || []).map(mapReport));
    setLoading(false);
  }, [school]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  const openReport = (r: AbuseReport) => {
    setViewReport(r);
    setUpdatingStatus(r.status);
    setAdminNotes(r.adminNotes);
  };

  const handleUpdate = async () => {
    if (!viewReport) return;
    setSaving(true);
    const updates: Record<string, any> = {
      status: updatingStatus,
      admin_notes: adminNotes.trim(),
    };
    if (updatingStatus === 'resolved' && viewReport.status !== 'resolved') {
      updates.resolved_at = new Date().toISOString();
    }
    const { error } = await supabase
      .from('abuse_reports')
      .update(updates)
      .eq('id', viewReport.id);
    setSaving(false);
    if (error) {
      toast({ title: t('common.error', 'Error'), description: t('abuse.errorUpdate', 'Failed to update report.'), variant: 'destructive' });
    } else {
      toast({ title: t('common.updated', 'Updated'), description: t('abuse.updated', 'Report has been updated.') });
      setViewReport(null);
      fetchReports();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t('abuse.confirmDelete', 'Are you sure you want to delete this report? This cannot be undone.'))) return;
    const { error } = await supabase.from('abuse_reports').delete().eq('id', id);
    if (error) {
      toast({ title: t('common.error', 'Error'), description: t('abuse.errorDelete', 'Failed to delete report.'), variant: 'destructive' });
    } else {
      toast({ title: t('common.deleted', 'Deleted'), description: t('abuse.deleted', 'Report has been deleted.') });
      fetchReports();
    }
  };

  const filtered = reports.filter(r => {
    if (filterStatus !== 'all' && r.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!r.studentName.toLowerCase().includes(q) && !r.description.toLowerCase().includes(q) && !reportTypeLabels[r.reportType].toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const pending = reports.filter(r => r.status === 'pending').length;
  const investigating = reports.filter(r => r.status === 'investigating').length;
  const resolved = reports.filter(r => r.status === 'resolved').length;
  const total = reports.length;

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">{t('abuse.title', 'Abuse & Bullying Reports')}</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">{t('abuse.subtitle', 'Review and manage student safety reports')}</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><ShieldAlert size={20} className="text-primary" /></div>
            <div><p className="text-2xl font-bold text-foreground">{total}</p><p className="text-xs text-muted-foreground">{t('abuse.total', 'Total')}</p></div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center"><Clock size={20} className="text-amber-600" /></div>
            <div><p className="text-2xl font-bold text-foreground">{pending}</p><p className="text-xs text-muted-foreground">{t('abuse.pending', 'Pending')}</p></div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center"><Search size={20} className="text-blue-600" /></div>
            <div><p className="text-2xl font-bold text-foreground">{investigating}</p><p className="text-xs text-muted-foreground">{t('abuse.investigating', 'Investigating')}</p></div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center"><CheckCircle size={20} className="text-emerald-600" /></div>
            <div><p className="text-2xl font-bold text-foreground">{resolved}</p><p className="text-xs text-muted-foreground">{t('abuse.resolved', 'Resolved')}</p></div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder={t('abuse.searchPlaceholder', 'Search reports...')} className="lumina-input pl-9 py-2" />
          </div>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="lumina-input w-auto py-2">
            <option value="all">{t('abuse.allStatuses', 'All Statuses')}</option>
            <option value="pending">{t('abuse.pending', 'Pending')}</option>
            <option value="investigating">{t('abuse.investigating', 'Investigating')}</option>
            <option value="resolved">{t('abuse.resolved', 'Resolved')}</option>
            <option value="dismissed">{t('abuse.dismissed', 'Dismissed')}</option>
          </select>
        </div>

        {/* Report detail/update modal */}
        {viewReport && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setViewReport(null)}>
            <div className="bg-card rounded-2xl w-full max-w-4xl shadow-2xl max-h-[90vh] overflow-y-auto border border-border/50" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-5 bg-gradient-to-r from-primary/5 to-transparent border-b border-border/50">
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center"><ShieldAlert size={18} className="text-primary" /></div>
                  {t('abuse.reviewReport', 'Review Report')}
                </h2>
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColors[viewReport.status]}`}>{t(`abuse.${viewReport.status}`, viewReport.status)}</span>
                  {viewReport.anonymous && <span className="text-xs px-2.5 py-1 rounded-full bg-muted text-muted-foreground font-medium">{t('abuse.anonymous', 'Anonymous')}</span>}
                  <button onClick={() => setViewReport(null)} className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground transition-colors ml-1"><X size={18} /></button>
                </div>
              </div>
              <div className="p-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left: Report details */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-foreground/70 uppercase tracking-wider">{t('abuse.reportInfo', 'Report Information')}</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{t('abuse.student', 'Student')}</p>
                        <p className="text-sm text-foreground font-medium">{viewReport.anonymous ? t('abuse.anonymous', 'Anonymous') : viewReport.studentName}</p>
                      </div>
                      <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{t('abuse.type', 'Type')}</p>
                        <p className="text-sm text-foreground font-medium">{t(`abuse.type.${viewReport.reportType}`, reportTypeLabels[viewReport.reportType])}</p>
                      </div>
                    </div>
                    {(viewReport.location || viewReport.dateOfIncident) && (
                      <div className="grid grid-cols-2 gap-3">
                        {viewReport.location && (
                          <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Location</p>
                            <p className="text-sm text-foreground">{viewReport.location}</p>
                          </div>
                        )}
                        {viewReport.dateOfIncident && (
                          <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Date</p>
                            <p className="text-sm text-foreground">{viewReport.dateOfIncident}</p>
                          </div>
                        )}
                      </div>
                    )}
                    {viewReport.personsInvolved && (
                      <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{t('abuse.personsInvolved', 'Persons Involved')}</p>
                        <p className="text-sm text-foreground">{viewReport.personsInvolved}</p>
                      </div>
                    )}
                    <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{t('abuse.description', 'Description')}</p>
                      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed min-h-[100px]">{viewReport.description}</p>
                    </div>
                    <p className="text-xs text-muted-foreground">{t('abuse.submittedOn', 'Submitted on')} {new Date(viewReport.createdAt).toLocaleDateString()}</p>
                  </div>

                  {/* Right: Admin actions */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-foreground/70 uppercase tracking-wider">{t('abuse.adminActions', 'Admin Actions')}</h3>
                    <div>
                      <label className="text-sm font-medium text-foreground block mb-1.5">{t('abuse.updateStatus', 'Update Status')}</label>
                      <select value={updatingStatus} onChange={e => setUpdatingStatus(e.target.value)} className="lumina-input py-2.5 rounded-lg">
                        <option value="pending">{t('abuse.pending', 'Pending')}</option>
                        <option value="investigating">{t('abuse.investigating', 'Investigating')}</option>
                        <option value="resolved">{t('abuse.resolved', 'Resolved')}</option>
                        <option value="dismissed">{t('abuse.dismissed', 'Dismissed')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground block mb-1.5">{t('abuse.adminNotes', 'Admin Notes / Response')}</label>
                      <textarea value={adminNotes} onChange={e => setAdminNotes(e.target.value)} rows={7} placeholder={t('abuse.adminNotesPlaceholder', 'Add notes or response...')} className="lumina-input py-2.5 rounded-lg resize-none" />
                    </div>

                    {updatingStatus === 'dismissed' && (
                      <div className="lumina-card p-3.5 rounded-xl border-dashed bg-red-500/5">
                        <p className="text-xs text-red-600 flex items-start gap-2">
                          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                          {t('abuse.dismissWarning', 'Dismissing a report means no further action will be taken. Make sure this is appropriate.')}
                        </p>
                      </div>
                    )}

                    <div className="flex gap-3 pt-2">
                      <button type="button" onClick={() => setViewReport(null)} className="lumina-btn-outline flex-1 py-2.5 rounded-lg">{t('common.cancel', 'Cancel')}</button>
                      <button onClick={handleUpdate} disabled={saving} className="lumina-btn-primary flex-1 py-2.5 rounded-lg">
                        {saving ? <Loader2 size={16} className="animate-spin mr-1.5" /> : null} {t('abuse.updateReport', 'Update Report')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Reports table */}
        {loading ? (
          <div className="flex items-center justify-center h-40"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <ShieldAlert size={28} className="text-primary" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">{t('abuse.noReports', 'No reports found')}</h2>
            <p className="text-sm text-muted-foreground mt-1">
              {reports.length === 0 ? t('abuse.noReportsYet', 'No abuse or bullying reports have been submitted yet.') : t('abuse.noReportsFilter', 'No reports match your current filter.')}
            </p>
          </div>
        ) : (
          <div className="lumina-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">{t('common.date', 'Date')}</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">{t('abuse.student', 'Student')}</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">{t('abuse.type', 'Type')}</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">{t('abuse.description', 'Description')}</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">{t('common.status', 'Status')}</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">{t('common.action', 'Action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(r => (
                    <tr key={r.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{new Date(r.createdAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{r.anonymous ? <span className="italic text-muted-foreground">{t('abuse.anonymous', 'Anonymous')}</span> : r.studentName}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{t(`abuse.type.${r.reportType}`, reportTypeLabels[r.reportType])}</td>
                      <td className="px-4 py-3 text-xs text-foreground/70 max-w-[200px] truncate">{r.description}</td>
                      <td className="px-4 py-3">
                        <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${statusColors[r.status]}`}>{t(`abuse.${r.status}`, r.status)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => openReport(r)} className="text-xs text-primary hover:underline flex items-center gap-1"><Eye size={12} /> {t('abuse.review', 'Review')}</button>
                          <button onClick={() => handleDelete(r.id)} className="text-xs text-red-600 hover:underline flex items-center gap-1"><Trash2 size={12} /> {t('common.delete', 'Delete')}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

const AdminAbuseReports = () => (
  <DashboardLayout>
    <SafetyReportsPanel />
  </DashboardLayout>
);

export default AdminAbuseReports;
