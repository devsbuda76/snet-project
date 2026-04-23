import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { HomeworkTab } from '@/components/shared/HomeworkTab';
import { useAssignments } from '@/hooks/useAdminData';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { ClipboardList, Clock, CheckCircle2, Send, AlertTriangle, Loader2, FileText, Download } from 'lucide-react';
import { useState, useEffect } from 'react';
import type { Assignment } from '@/types';

const statusConfig = {
  pending: { label: 'Pending', icon: Clock, badge: 'lumina-badge-yellow', color: 'text-amber-600' },
  submitted: { label: 'Submitted', icon: Send, badge: 'lumina-badge-blue', color: 'text-blue-600' },
  graded: { label: 'Graded', icon: CheckCircle2, badge: 'lumina-badge-green', color: 'text-emerald-600' },
};

const LearnerAssignments = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'assignments' | 'homework'>('assignments');
  const [filter, setFilter] = useState('');
  const [studentGrade, setStudentGrade] = useState<string | undefined>();
  const [studentDbId, setStudentDbId] = useState<string | undefined>();
  const [studentDbName, setStudentDbName] = useState<string | undefined>();
  const [loadingStudent, setLoadingStudent] = useState(true);

  useEffect(() => {
    if (!user?.email) { setLoadingStudent(false); return; }
    supabase.from('students').select('id, grade, name').eq('email', user.email).maybeSingle()
      .then(({ data }) => {
        if (data?.grade) setStudentGrade(data.grade);
        if (data?.id) setStudentDbId(String(data.id));
        if (data?.name) setStudentDbName(String(data.name));
        setLoadingStudent(false);
      });
  }, [user?.email]);

  const { data: assignments, loading: assLoading } = useAssignments(undefined, studentGrade);
  const loading = loadingStudent || assLoading;

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  const filtered2 = filter
    ? assignments.filter(a => a.status === filter)
    : assignments;

  const pending = assignments.filter(a => a.status === 'pending').length;
  const submitted = assignments.filter(a => a.status === 'submitted').length;
  const graded = assignments.filter(a => a.status === 'graded').length;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-foreground">My Coursework</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">Track and manage your work</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex rounded-lg border border-border overflow-hidden w-fit">
          {(['assignments', 'homework'] as const).map(t => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`px-4 py-2 text-sm font-medium transition-colors capitalize ${
                activeTab === t
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              {t === 'assignments' ? 'Assignments' : 'Homework'}
            </button>
          ))}
        </div>

        {activeTab === 'homework' && (
          <HomeworkTab
            role="learner"
            studentId={user?.id}
            studentName={studentDbName}
            targetGrade={studentGrade}
          />
        )}

        {activeTab === 'assignments' && <>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-amber-600">{pending}</p>
            <p className="text-xs text-muted-foreground mt-1">Pending</p>
          </div>
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-blue-600">{submitted}</p>
            <p className="text-xs text-muted-foreground mt-1">Submitted</p>
          </div>
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">{graded}</p>
            <p className="text-xs text-muted-foreground mt-1">Graded</p>
          </div>
        </div>

        {/* Filter */}
        <div className="flex gap-2">
          {['', 'pending', 'submitted', 'graded'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border-2 transition-all ${
                filter === f ? 'border-primary bg-primary/5 text-primary' : 'border-border text-muted-foreground hover:border-muted-foreground/30'
              }`}
            >
              {f ? f.charAt(0).toUpperCase() + f.slice(1) : 'All'}
            </button>
          ))}
        </div>

        {/* Assignments List */}
        <div className="space-y-3">
          {filtered2.map(a => {
            const cfg = statusConfig[a.status];
            const Icon = cfg.icon;
            const isOverdue = a.status === 'pending' && new Date(a.dueDate) < new Date();
            return (
              <div key={a.id} className="lumina-card p-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    a.status === 'graded' ? 'bg-emerald-500/10' : a.status === 'submitted' ? 'bg-blue-500/10' : 'bg-amber-500/10'
                  }`}>
                    <Icon size={18} className={cfg.color} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{a.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{a.course}{a.term ? ` · ${a.term}` : ''}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-muted-foreground">Due: {a.dueDate}</span>
                      {isOverdue && (
                        <span className="flex items-center gap-0.5 text-[10px] font-bold text-destructive">
                          <AlertTriangle size={10} /> Overdue
                        </span>
                      )}
                    </div>
                    {a.attachmentUrl && (
                      <a href={a.attachmentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 mt-1.5 text-xs text-primary hover:underline">
                        <FileText size={12} /> <span className="max-w-[120px] truncate">{a.attachmentName ?? 'Attachment'}</span> <Download size={10} />
                      </a>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className={cfg.badge}>{cfg.label}</span>
                  {a.grade !== undefined && (
                    <p className="text-lg font-bold text-foreground mt-1">{a.grade}%</p>
                  )}
                </div>
              </div>
            );
          })}
          {filtered2.length === 0 && (
            <div className="text-center py-12">
              <ClipboardList size={32} className="mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No assignments in this category</p>
            </div>
          )}
        </div>
          </>
        }
      </div>
    </DashboardLayout>
  );
};

export default LearnerAssignments;
