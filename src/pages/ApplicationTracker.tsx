import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import {
  Search, ArrowLeft, Clock, CheckCircle2, XCircle, Loader2,
  BookOpen, User, GraduationCap, Phone, Mail,
} from 'lucide-react';

interface TrackedApp {
  id: string;
  status: string;
  name: string;
  email: string;
  grade: string;
  id_number: string;
  created_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
  schools: { name: string } | { name: string }[] | null;
}

const ApplicationTracker = () => {
  const navigate = useNavigate();
  const [idNumber, setIdNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<TrackedApp[] | null>(null);
  const [error, setError] = useState('');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = idNumber.trim();
    if (!trimmed) {
      setError('Please enter your ID number.');
      return;
    }
    setLoading(true);
    setError('');
    setResults(null);

    const { data, error: err } = await supabase
      .from('school_applications')
      .select('id, status, name, email, grade, id_number, created_at, reviewed_at, rejection_reason, schools:school_id(name)')
      .eq('id_number', trimmed)
      .order('created_at', { ascending: false });

    if (err) {
      setError('Something went wrong. Please try again.');
      console.error(err);
    } else if (!data || data.length === 0) {
      setResults([]);
    } else {
      setResults(data as TrackedApp[]);
    }
    setLoading(false);
  };

  const statusConfig = {
    pending: { icon: Clock, color: 'text-amber-600', bg: 'bg-amber-500/10 border-amber-500/20', label: 'Pending Review' },
    approved: { icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-500/10 border-emerald-500/20', label: 'Approved' },
    rejected: { icon: XCircle, color: 'text-destructive', bg: 'bg-destructive/10 border-destructive/20', label: 'Rejected' },
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground">
              <ArrowLeft size={18} />
            </button>
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
              <BookOpen size={18} className="text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Track Application</h1>
              <p className="text-xs text-muted-foreground">Check your application status</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Search form */}
        <div className="lumina-card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-foreground">Enter your ID Number</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Use the SA ID number or birth certificate number you provided during application.
          </p>

          <form onSubmit={handleSearch} className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={idNumber}
                onChange={e => setIdNumber(e.target.value)}
                placeholder="e.g. 0801015800080"
                className="lumina-input !pl-9 w-full"
                autoFocus
              />
            </div>
            <button type="submit" disabled={loading} className="lumina-btn-primary text-sm shrink-0 flex items-center gap-2">
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
              Search
            </button>
          </form>

          {error && (
            <p className="mt-3 text-sm text-destructive">{error}</p>
          )}
        </div>

        {/* Results */}
        {results !== null && (
          <div className="mt-6 space-y-4">
            {results.length === 0 ? (
              <div className="lumina-card p-8 text-center">
                <Search size={32} className="mx-auto text-muted-foreground/40 mb-3" />
                <p className="text-sm font-medium text-foreground">No applications found</p>
                <p className="text-xs text-muted-foreground mt-1">
                  No application matches that ID number. Please check and try again.
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {results.length} application{results.length > 1 ? 's' : ''} found
                </p>
                {results.map(app => {
                  const cfg = statusConfig[app.status as keyof typeof statusConfig] ?? statusConfig.pending;
                  const Icon = cfg.icon;
                  return (
                    <div key={app.id} className="lumina-card p-5">
                      {/* Status banner */}
                      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${cfg.bg} mb-4`}>
                        <Icon size={18} className={cfg.color} />
                        <span className={`text-sm font-semibold ${cfg.color}`}>{cfg.label}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
                        <div className="flex items-center gap-2">
                          <User size={14} className="text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Applicant</p>
                            <p className="font-medium text-foreground">{app.name}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Mail size={14} className="text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Email</p>
                            <p className="text-foreground">{app.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <GraduationCap size={14} className="text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Grade</p>
                            <p className="text-foreground">{app.grade}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <BookOpen size={14} className="text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">School</p>
                            <p className="text-foreground">{Array.isArray(app.schools) ? app.schools[0]?.name : app.schools?.name ?? '—'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Applied</p>
                            <p className="text-foreground">{new Date(app.created_at).toLocaleDateString('en-ZA')}</p>
                          </div>
                        </div>
                        {app.reviewed_at && (
                          <div className="flex items-center gap-2">
                            <CheckCircle2 size={14} className="text-muted-foreground shrink-0" />
                            <div>
                              <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Reviewed</p>
                              <p className="text-foreground">{new Date(app.reviewed_at).toLocaleDateString('en-ZA')}</p>
                            </div>
                          </div>
                        )}
                      </div>

                      {app.status === 'rejected' && app.rejection_reason && (
                        <div className="mt-4 p-3 rounded-lg bg-destructive/5 border border-destructive/15 text-sm">
                          <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-medium mb-1">Reason</p>
                          <p className="text-foreground">{app.rejection_reason}</p>
                        </div>
                      )}

                      {app.status === 'pending' && (
                        <p className="mt-4 text-xs text-muted-foreground italic">
                          Your application is being reviewed. You will be contacted via email once a decision is made.
                        </p>
                      )}

                      {app.status === 'approved' && (
                        <p className="mt-4 text-xs text-emerald-600 font-medium">
                          Congratulations! Your application has been approved. Please check your email for next steps.
                        </p>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ApplicationTracker;
