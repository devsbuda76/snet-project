import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { AbuseReport } from '@/types';
import { useState, useEffect, useCallback } from 'react';
import { ShieldAlert, Plus, Clock, CheckCircle, Search as SearchIcon, AlertTriangle, Eye, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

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

const LearnerReportAbuse = () => {
  const { user, school } = useAuth();
  const { toast } = useToast();
  const [reports, setReports] = useState<AbuseReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [viewReport, setViewReport] = useState<AbuseReport | null>(null);

  // Form state
  const [reportType, setReportType] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [dateOfIncident, setDateOfIncident] = useState('');
  const [personsInvolved, setPersonsInvolved] = useState('');
  const [anonymous, setAnonymous] = useState(false);

  const fetchReports = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('abuse_reports')
      .select('*')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false });
    setReports((data || []).map(mapReport));
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  const resetForm = () => {
    setReportType(''); setDescription(''); setLocation('');
    setDateOfIncident(''); setPersonsInvolved(''); setAnonymous(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !school || !reportType || !description.trim()) return;
    setSubmitting(true);
    const { error } = await supabase.from('abuse_reports').insert({
      school_id: school.id,
      student_id: user.id,
      student_name: anonymous ? 'Anonymous' : user.name,
      report_type: reportType,
      description: description.trim(),
      location: location.trim(),
      date_of_incident: dateOfIncident,
      persons_involved: personsInvolved.trim(),
      anonymous,
    });
    setSubmitting(false);
    if (error) {
      toast({ title: 'Error', description: 'Failed to submit report. Please try again.', variant: 'destructive' });
    } else {
      toast({ title: 'Report Submitted', description: 'Your report has been submitted. An admin will review it.' });
      resetForm();
      setShowForm(false);
      fetchReports();
    }
  };

  const pending = reports.filter(r => r.status === 'pending').length;
  const investigating = reports.filter(r => r.status === 'investigating').length;
  const resolved = reports.filter(r => r.status === 'resolved').length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-lg font-bold text-foreground">Report Abuse / Bullying</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">Report any incidents safely and confidentially</p>
          </div>
          <button onClick={() => { resetForm(); setShowForm(true); }} className="lumina-btn-primary px-4 py-2">
            <Plus size={16} className="mr-1.5" /> New Report
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center"><Clock size={20} className="text-amber-600" /></div>
            <div><p className="text-2xl font-bold text-foreground">{pending}</p><p className="text-xs text-muted-foreground">Pending</p></div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center"><SearchIcon size={20} className="text-blue-600" /></div>
            <div><p className="text-2xl font-bold text-foreground">{investigating}</p><p className="text-xs text-muted-foreground">Investigating</p></div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center"><CheckCircle size={20} className="text-emerald-600" /></div>
            <div><p className="text-2xl font-bold text-foreground">{resolved}</p><p className="text-xs text-muted-foreground">Resolved</p></div>
          </div>
        </div>

        {/* Submit form modal */}
        {showForm && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
            <div className="bg-card rounded-2xl w-full max-w-3xl shadow-2xl max-h-[90vh] overflow-y-auto border border-border/50" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-5 bg-gradient-to-r from-primary/5 to-transparent border-b border-border/50">
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center"><ShieldAlert size={18} className="text-primary" /></div>
                  Report an Incident
                </h2>
                <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground transition-colors"><X size={18} /></button>
              </div>
              <form onSubmit={handleSubmit} className="p-5 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-5">
                    <div>
                      <label className="text-sm font-medium text-foreground block mb-1.5">Type of Incident *</label>
                      <select value={reportType} onChange={e => setReportType(e.target.value)} required className="lumina-input py-2.5 rounded-lg">
                        <option value="">Select type...</option>
                        {Object.entries(reportTypeLabels).map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground block mb-1.5">Where did it happen?</label>
                      <input value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Classroom, playground" className="lumina-input py-2.5 rounded-lg" />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground block mb-1.5">Date of Incident</label>
                      <input type="date" value={dateOfIncident} onChange={e => setDateOfIncident(e.target.value)} className="lumina-input py-2.5 rounded-lg" />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground block mb-1.5">Person(s) involved</label>
                      <input value={personsInvolved} onChange={e => setPersonsInvolved(e.target.value)} placeholder="Names of people involved (optional)" className="lumina-input py-2.5 rounded-lg" />
                    </div>
                  </div>
                  <div className="space-y-5">
                    <div className="flex-1">
                      <label className="text-sm font-medium text-foreground block mb-1.5">What happened? *</label>
                      <textarea value={description} onChange={e => setDescription(e.target.value)} required rows={8} placeholder="Describe the incident in detail — feel free to write as much as you need..." className="lumina-input py-2.5 rounded-lg resize-none" />
                    </div>
                    <label className="flex items-start gap-2.5 cursor-pointer lumina-card p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors">
                      <input type="checkbox" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} className="rounded border-border mt-0.5" />
                      <div>
                        <span className="text-sm font-medium text-foreground block">Submit anonymously</span>
                        <span className="text-xs text-muted-foreground">Your name will be hidden from the report</span>
                      </div>
                    </label>
                  </div>
                </div>
                <div className="flex gap-3 pt-1 border-t border-border/50">
                  <button type="button" onClick={() => setShowForm(false)} className="lumina-btn-outline flex-1 py-2.5 rounded-lg">Cancel</button>
                  <button type="submit" disabled={submitting || !reportType || !description.trim()} className="lumina-btn-primary flex-1 py-2.5 rounded-lg">
                    {submitting ? 'Submitting...' : 'Submit Report'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* View report modal */}
        {viewReport && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setViewReport(null)}>
            <div className="bg-card rounded-2xl w-full max-w-3xl shadow-2xl max-h-[90vh] overflow-y-auto border border-border/50" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-5 bg-gradient-to-r from-primary/5 to-transparent border-b border-border/50">
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center"><Eye size={18} className="text-primary" /></div>
                  Report Details
                </h2>
                <button onClick={() => setViewReport(null)} className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground transition-colors"><X size={18} /></button>
              </div>
              <div className="p-5">
                <div className="flex items-center gap-2 mb-5">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColors[viewReport.status]}`}>{viewReport.status}</span>
                  <span className="text-xs text-muted-foreground">{new Date(viewReport.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-4">
                    <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Type</p>
                      <p className="text-sm text-foreground font-medium">{reportTypeLabels[viewReport.reportType]}</p>
                    </div>
                    {viewReport.location && (
                      <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Location</p>
                        <p className="text-sm text-foreground">{viewReport.location}</p>
                      </div>
                    )}
                    {viewReport.dateOfIncident && (
                      <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Date of Incident</p>
                        <p className="text-sm text-foreground">{viewReport.dateOfIncident}</p>
                      </div>
                    )}
                    {viewReport.personsInvolved && (
                      <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Persons Involved</p>
                        <p className="text-sm text-foreground">{viewReport.personsInvolved}</p>
                      </div>
                    )}
                  </div>
                  <div className="space-y-4">
                    <div className="lumina-card p-3.5 rounded-xl bg-muted/20">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Description</p>
                      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed min-h-[120px]">{viewReport.description}</p>
                    </div>
                    {viewReport.adminNotes && (
                      <div className="lumina-card p-3.5 rounded-xl bg-blue-500/5 border-blue-200/30">
                        <p className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider mb-1">Admin Response</p>
                        <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{viewReport.adminNotes}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Reports list */}
        {loading ? (
          <div className="flex items-center justify-center h-40"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>
        ) : reports.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <ShieldAlert size={28} className="text-primary" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">No reports yet</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
              If you or someone you know is being bullied or abused, click "New Report" to let the school know. You can report anonymously.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map(r => (
              <div key={r.id} className="lumina-card p-4 flex items-center gap-4 cursor-pointer hover:border-primary/30 transition-colors" onClick={() => setViewReport(r)}>
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  r.status === 'pending' ? 'bg-amber-500/10' : r.status === 'investigating' ? 'bg-blue-500/10' : r.status === 'resolved' ? 'bg-emerald-500/10' : 'bg-red-500/10'
                }`}>
                  <ShieldAlert size={18} className={
                    r.status === 'pending' ? 'text-amber-600' : r.status === 'investigating' ? 'text-blue-600' : r.status === 'resolved' ? 'text-emerald-600' : 'text-red-600'
                  } />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{reportTypeLabels[r.reportType]}</h3>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${statusColors[r.status]}`}>{r.status}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{r.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString()}</p>
                  <button className="text-xs text-primary mt-1 flex items-center gap-1"><Eye size={11} /> View</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default LearnerReportAbuse;
