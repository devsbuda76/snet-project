import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useStudents, usePayments, useDisciplineIncidents, useAbsenceRequests } from '@/hooks/useAdminData';
import { useRealtimeTable } from '@/hooks/useRealtimeTable';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, AlertCircle, Info, CheckCircle2,
  Users, CreditCard, ShieldAlert, Gavel, CalendarOff,
  MessageSquarePlus, TrendingDown, Loader2, ChevronRight,
  Eye, RefreshCw, GraduationCap, Clock,
} from 'lucide-react';

/* ─── Types ─── */

type AlertSeverity = 'critical' | 'warning' | 'info';
type AlertCategory = 'attendance' | 'payments' | 'academic' | 'safety' | 'operations' | 'feedback';

interface SmartAlert {
  id: string;
  severity: AlertSeverity;
  category: AlertCategory;
  title: string;
  description: string;
  metric?: string;
  action: { label: string; path: string };
  timestamp: Date;
}

const SEVERITY_META: Record<AlertSeverity, { icon: typeof AlertTriangle; color: string; bg: string; border: string }> = {
  critical: { icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-500/10', border: 'border-red-500/30' },
  warning: { icon: AlertCircle, color: 'text-amber-600', bg: 'bg-amber-500/10', border: 'border-amber-500/30' },
  info: { icon: Info, color: 'text-blue-600', bg: 'bg-blue-500/10', border: 'border-blue-500/30' },
};

const CATEGORY_META: Record<AlertCategory, { label: string; icon: typeof Users; color: string }> = {
  attendance: { label: 'Attendance', icon: Users, color: 'text-purple-500 bg-purple-500/10' },
  payments: { label: 'Payments', icon: CreditCard, color: 'text-green-500 bg-green-500/10' },
  academic: { label: 'Academic', icon: GraduationCap, color: 'text-blue-500 bg-blue-500/10' },
  safety: { label: 'Safety', icon: ShieldAlert, color: 'text-red-500 bg-red-500/10' },
  operations: { label: 'Operations', icon: CalendarOff, color: 'text-amber-500 bg-amber-500/10' },
  feedback: { label: 'Feedback', icon: MessageSquarePlus, color: 'text-indigo-500 bg-indigo-500/10' },
};

/* ─── Feedback types for the hook ─── */

interface FeedbackRow {
  id: string;
  status: string;
  category: string;
  created_at: string;
}

const mapFeedback = (r: Record<string, unknown>): FeedbackRow => ({
  id: String(r.id),
  status: String(r.status ?? 'new'),
  category: String(r.category ?? 'other'),
  created_at: String(r.created_at ?? ''),
});

/* ─── Alert computation ─── */

function computeAlerts(
  students: { id: string; name: string; attendance: number; averageGrade: number; status: string; grade: string }[],
  payments: { id: string; status: string; amount: number; studentName?: string; date: string }[],
  discipline: { id: string; status: string; severity: string; studentId: string; createdAt: string }[],
  absenceRequests: { id: string; status: string; createdAt: string }[],
  feedbackRows: FeedbackRow[],
  abuseReportCount: number,
): SmartAlert[] {
  const alerts: SmartAlert[] = [];
  const now = new Date();

  // ─── ATTENDANCE ALERTS ───
  const activeStudents = students.filter(s => s.status === 'active');
  const lowAttendance = activeStudents.filter(s => s.attendance < 80 && s.attendance > 0);
  const criticalAttendance = activeStudents.filter(s => s.attendance < 60 && s.attendance > 0);

  if (criticalAttendance.length > 0) {
    alerts.push({
      id: 'att-critical',
      severity: 'critical',
      category: 'attendance',
      title: 'Critical: Students below 60% attendance',
      description: `${criticalAttendance.length} student${criticalAttendance.length > 1 ? 's have' : ' has'} attendance below 60%. This may affect their academic standing.`,
      metric: `${criticalAttendance.length} students`,
      action: { label: 'View Attendance', path: '/admin/academics' },
      timestamp: now,
    });
  }

  if (lowAttendance.length > criticalAttendance.length) {
    const warningCount = lowAttendance.length - criticalAttendance.length;
    alerts.push({
      id: 'att-warning',
      severity: 'warning',
      category: 'attendance',
      title: 'Low attendance detected',
      description: `${warningCount} additional student${warningCount > 1 ? 's have' : ' has'} attendance between 60-80%. Early intervention recommended.`,
      metric: `${warningCount} students`,
      action: { label: 'View Attendance', path: '/admin/academics' },
      timestamp: now,
    });
  }

  if (activeStudents.length > 0) {
    const avgAtt = Math.round(activeStudents.reduce((s, st) => s + st.attendance, 0) / activeStudents.length);
    if (avgAtt < 85 && avgAtt > 0) {
      alerts.push({
        id: 'att-avg',
        severity: avgAtt < 70 ? 'critical' : 'warning',
        category: 'attendance',
        title: 'School-wide attendance is below target',
        description: `Average attendance across all active students is ${avgAtt}%. Target is 85% or above.`,
        metric: `${avgAtt}% average`,
        action: { label: 'View Dashboard', path: '/admin' },
        timestamp: now,
      });
    }
  }

  // ─── PAYMENT ALERTS ───
  const overduePayments = payments.filter(p => p.status === 'overdue');
  const pendingPayments = payments.filter(p => p.status === 'pending');
  const overdueTotal = overduePayments.reduce((s, p) => s + p.amount, 0);
  const pendingTotal = pendingPayments.reduce((s, p) => s + p.amount, 0);

  if (overduePayments.length > 0) {
    alerts.push({
      id: 'pay-overdue',
      severity: 'critical',
      category: 'payments',
      title: 'Overdue payments require attention',
      description: `${overduePayments.length} payment${overduePayments.length > 1 ? 's are' : ' is'} overdue totalling R ${overdueTotal.toLocaleString('en-ZA')}.`,
      metric: `R ${overdueTotal.toLocaleString('en-ZA')}`,
      action: { label: 'View Payments', path: '/admin/operations' },
      timestamp: now,
    });
  }

  if (pendingPayments.length > 5) {
    alerts.push({
      id: 'pay-pending',
      severity: 'warning',
      category: 'payments',
      title: 'Pending payments building up',
      description: `${pendingPayments.length} payments pending totalling R ${pendingTotal.toLocaleString('en-ZA')}. Consider sending reminders.`,
      metric: `${pendingPayments.length} pending`,
      action: { label: 'View Payments', path: '/admin/operations' },
      timestamp: now,
    });
  }

  // ─── ACADEMIC ALERTS ───
  const failingStudents = activeStudents.filter(s => s.averageGrade > 0 && s.averageGrade < 50);
  const atRiskStudents = activeStudents.filter(s => s.averageGrade >= 50 && s.averageGrade < 60);

  if (failingStudents.length > 0) {
    alerts.push({
      id: 'acad-failing',
      severity: 'critical',
      category: 'academic',
      title: 'Students at risk of failing',
      description: `${failingStudents.length} student${failingStudents.length > 1 ? 's have' : ' has'} an average grade below 50%. Academic support is needed.`,
      metric: `${failingStudents.length} students`,
      action: { label: 'View Marks', path: '/admin/academics' },
      timestamp: now,
    });
  }

  if (atRiskStudents.length > 0) {
    alerts.push({
      id: 'acad-at-risk',
      severity: 'warning',
      category: 'academic',
      title: 'Students approaching failure threshold',
      description: `${atRiskStudents.length} student${atRiskStudents.length > 1 ? 's are' : ' is'} between 50-60% average. They may need extra support.`,
      metric: `${atRiskStudents.length} students`,
      action: { label: 'View Marks', path: '/admin/academics' },
      timestamp: now,
    });
  }

  // Grade-level performance issues
  const gradeGroups: Record<string, { total: number; sum: number }> = {};
  activeStudents.forEach(s => {
    if (!s.grade || s.averageGrade === 0) return;
    if (!gradeGroups[s.grade]) gradeGroups[s.grade] = { total: 0, sum: 0 };
    gradeGroups[s.grade].total++;
    gradeGroups[s.grade].sum += s.averageGrade;
  });
  const weakGrades = Object.entries(gradeGroups)
    .filter(([, g]) => g.total >= 3 && Math.round(g.sum / g.total) < 55)
    .map(([grade, g]) => ({ grade, avg: Math.round(g.sum / g.total) }));

  if (weakGrades.length > 0) {
    alerts.push({
      id: 'acad-grade-level',
      severity: 'warning',
      category: 'academic',
      title: 'Grade-level performance concerns',
      description: `Grade${weakGrades.length > 1 ? 's' : ''} ${weakGrades.map(g => g.grade).join(', ')} ${weakGrades.length > 1 ? 'have' : 'has'} low average performance (${weakGrades.map(g => `${g.grade}: ${g.avg}%`).join(', ')}).`,
      metric: `${weakGrades.length} grade${weakGrades.length > 1 ? 's' : ''}`,
      action: { label: 'View Reports', path: '/admin/reports' },
      timestamp: now,
    });
  }

  // ─── SAFETY ALERTS ───
  const openDiscipline = discipline.filter(d => d.status === 'open');
  const severeDiscipline = discipline.filter(d => d.severity === 'major' || d.severity === 'critical');

  if (abuseReportCount > 0) {
    alerts.push({
      id: 'safety-abuse',
      severity: 'critical',
      category: 'safety',
      title: 'Unresolved safety reports',
      description: `${abuseReportCount} safety report${abuseReportCount > 1 ? 's require' : ' requires'} immediate attention.`,
      metric: `${abuseReportCount} reports`,
      action: { label: 'View Safety Reports', path: '/admin/operations' },
      timestamp: now,
    });
  }

  if (openDiscipline.length > 0) {
    alerts.push({
      id: 'safety-discipline',
      severity: severeDiscipline.length > 0 ? 'critical' : 'warning',
      category: 'safety',
      title: 'Open discipline cases',
      description: `${openDiscipline.length} discipline case${openDiscipline.length > 1 ? 's are' : ' is'} still open${severeDiscipline.length > 0 ? ` (${severeDiscipline.length} severe)` : ''}.`,
      metric: `${openDiscipline.length} cases`,
      action: { label: 'View Discipline', path: '/admin/operations' },
      timestamp: now,
    });
  }

  // ─── OPERATIONS ALERTS ───
  const pendingAbsence = absenceRequests.filter(a => a.status === 'pending');

  if (pendingAbsence.length > 0) {
    alerts.push({
      id: 'ops-absence',
      severity: pendingAbsence.length > 5 ? 'warning' : 'info',
      category: 'operations',
      title: 'Pending absence requests',
      description: `${pendingAbsence.length} absence request${pendingAbsence.length > 1 ? 's are' : ' is'} waiting for review.`,
      metric: `${pendingAbsence.length} pending`,
      action: { label: 'Review Requests', path: '/admin/operations' },
      timestamp: now,
    });
  }

  // ─── FEEDBACK ALERTS ───
  const newFeedback = feedbackRows.filter(f => f.status === 'new');
  const bugReports = feedbackRows.filter(f => f.category === 'bug' && f.status !== 'resolved' && f.status !== 'dismissed');

  if (bugReports.length > 0) {
    alerts.push({
      id: 'fb-bugs',
      severity: bugReports.length > 3 ? 'warning' : 'info',
      category: 'feedback',
      title: 'Unresolved bug reports',
      description: `${bugReports.length} bug report${bugReports.length > 1 ? 's' : ''} from users still need attention.`,
      metric: `${bugReports.length} bugs`,
      action: { label: 'View Feedback', path: '/admin/communications' },
      timestamp: now,
    });
  }

  if (newFeedback.length > 0 && bugReports.length === 0) {
    alerts.push({
      id: 'fb-new',
      severity: 'info',
      category: 'feedback',
      title: 'New user feedback',
      description: `${newFeedback.length} new feedback submission${newFeedback.length > 1 ? 's' : ''} to review.`,
      metric: `${newFeedback.length} new`,
      action: { label: 'View Feedback', path: '/admin/communications' },
      timestamp: now,
    });
  }

  // ─── ALL CLEAR ───
  if (alerts.length === 0) {
    alerts.push({
      id: 'all-clear',
      severity: 'info',
      category: 'operations',
      title: 'All systems running smoothly',
      description: 'No issues detected. All attendance, payments, academics, and safety metrics are within healthy ranges.',
      action: { label: 'View Dashboard', path: '/admin' },
      timestamp: now,
    });
  }

  // Sort: critical first, then warning, then info
  const order: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

/* ─── Component ─── */

export function AlertsPanel() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const isSystemEngineer = role === 'system_engineer';

  // Existing hooks
  const { data: students, loading: loadingStudents } = useStudents();
  const { data: payments, loading: loadingPayments } = usePayments();
  const { data: discipline, loading: loadingDiscipline } = useDisciplineIncidents();
  const { data: absenceRequests, loading: loadingAbsence } = useAbsenceRequests();
  const { data: feedbackRows, loading: loadingFeedback } = useRealtimeTable<FeedbackRow>('user_feedback', mapFeedback);

  // Abuse reports count (no generic hook, query directly)
  const [abuseCount, setAbuseCount] = useState(0);
  const [loadingAbuse, setLoadingAbuse] = useState(true);

  useEffect(() => {
    (async () => {
      const { count } = await supabase
        .from('abuse_reports')
        .select('id', { count: 'exact', head: true })
        .in('status', ['submitted', 'under_review']);
      setAbuseCount(count ?? 0);
      setLoadingAbuse(false);
    })();
  }, []);

  const loading = loadingStudents || loadingPayments || loadingDiscipline || loadingAbsence || loadingFeedback || loadingAbuse;

  // Filters
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | ''>('');
  const [categoryFilter, setCategoryFilter] = useState<AlertCategory | ''>('');
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const alerts = useMemo(() =>
    computeAlerts(students, payments, discipline, absenceRequests, feedbackRows, abuseCount),
    [students, payments, discipline, absenceRequests, feedbackRows, abuseCount]
  );

  const filtered = alerts.filter(a => {
    if (dismissed.has(a.id)) return false;
    if (severityFilter && a.severity !== severityFilter) return false;
    if (categoryFilter && a.category !== categoryFilter) return false;
    return true;
  });

  const counts = {
    critical: alerts.filter(a => a.severity === 'critical').length,
    warning: alerts.filter(a => a.severity === 'warning').length,
    info: alerts.filter(a => a.severity === 'info').length,
    total: alerts.length,
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Smart Alerts</h1>
          <p className="text-sm text-muted-foreground">
            {isSystemEngineer ? 'Real-time insights across all schools' : 'Automated monitoring of key metrics'}
          </p>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1.5"
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Severity summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {([
              { key: 'critical' as const, label: 'Critical', color: 'text-red-600', count: counts.critical },
              { key: 'warning' as const, label: 'Warnings', color: 'text-amber-600', count: counts.warning },
              { key: 'info' as const, label: 'Info', color: 'text-blue-600', count: counts.info },
            ]).map(s => (
              <button
                key={s.key}
                onClick={() => setSeverityFilter(severityFilter === s.key ? '' : s.key)}
                className={`bg-card border rounded-md px-4 py-3 text-left transition-colors ${
                  severityFilter === s.key ? 'border-foreground/30' : 'border-border/40'
                }`}
              >
                <p className={`text-2xl font-semibold tabular-nums ${s.color}`}>{s.count}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </button>
            ))}
            <div className="bg-card border border-border/40 rounded-md px-4 py-3">
              <p className="text-2xl font-semibold tabular-nums text-foreground">{counts.total}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
          </div>

          {/* Category filters */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setCategoryFilter('')}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                !categoryFilter ? 'bg-foreground text-background' : 'bg-muted/50 text-muted-foreground hover:bg-muted'
              }`}
            >
              All
            </button>
            {(Object.entries(CATEGORY_META) as [AlertCategory, typeof CATEGORY_META[AlertCategory]][]).map(([key, meta]) => {
              const count = alerts.filter(a => a.category === key).length;
              if (count === 0) return null;
              return (
                <button
                  key={key}
                  onClick={() => setCategoryFilter(categoryFilter === key ? '' : key)}
                  className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                    categoryFilter === key ? 'bg-foreground text-background' : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Alert list */}
          <div className="space-y-2">
            {filtered.length === 0 && (
              <div className="bg-card border border-border/40 rounded-md p-6 text-center">
                <p className="text-sm text-muted-foreground">
                  {dismissed.size > 0 ? 'All visible alerts dismissed' : 'No alerts match your filters'}
                </p>
              </div>
            )}

            {filtered.map(alert => {
              const sevMeta = SEVERITY_META[alert.severity];
              const catMeta = CATEGORY_META[alert.category];
              const SevIcon = sevMeta.icon;

              return (
                <div
                  key={alert.id}
                  className={`bg-card border border-border/40 rounded-md border-l-[3px] ${sevMeta.border}`}
                >
                  <div className="flex items-start gap-3 px-4 py-3">
                    <SevIcon size={16} className={`${sevMeta.color} shrink-0 mt-0.5`} />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-0.5">
                        <span className="text-sm font-medium text-foreground">{alert.title}</span>
                        <span className="text-xs text-muted-foreground">{catMeta.label}</span>
                        {alert.metric && (
                          <span className="text-xs tabular-nums text-muted-foreground bg-muted/40 px-1.5 py-0.5 rounded">
                            {alert.metric}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{alert.description}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => navigate(alert.action.path)}
                        className="text-xs text-primary hover:underline flex items-center gap-0.5"
                      >
                        {alert.action.label}
                        <ChevronRight size={12} />
                      </button>
                      {alert.id !== 'all-clear' && (
                        <button
                          onClick={() => setDismissed(prev => new Set([...prev, alert.id]))}
                          title="Dismiss"
                          className="p-1 rounded hover:bg-muted/50 text-muted-foreground"
                        >
                          <Eye size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* At-risk students */}
          {(counts.critical > 0 && students.length > 0) && (() => {
            const atRisk = students
              .filter(s => s.status === 'active' && ((s.attendance > 0 && s.attendance < 70) || (s.averageGrade > 0 && s.averageGrade < 50)))
              .sort((a, b) => (a.attendance + a.averageGrade) - (b.attendance + b.averageGrade))
              .slice(0, 10);

            if (atRisk.length === 0) return null;

            return (
              <div className="bg-card border border-border/40 rounded-md overflow-hidden">
                <div className="px-4 py-3 border-b border-border/40">
                  <p className="text-sm font-medium text-foreground">
                    Students Needing Attention
                    <span className="text-xs text-muted-foreground ml-2">Top {atRisk.length} at-risk</span>
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-muted/20">
                        <th className="text-left px-4 py-2 text-muted-foreground font-medium">Student</th>
                        <th className="text-left px-4 py-2 text-muted-foreground font-medium">Grade</th>
                        <th className="text-center px-4 py-2 text-muted-foreground font-medium">Attendance</th>
                        <th className="text-center px-4 py-2 text-muted-foreground font-medium">Avg Mark</th>
                        <th className="text-center px-4 py-2 text-muted-foreground font-medium">Risk</th>
                      </tr>
                    </thead>
                    <tbody>
                      {atRisk.map(s => {
                        const riskScore = (s.attendance < 60 ? 2 : s.attendance < 80 ? 1 : 0) + (s.averageGrade < 50 ? 2 : s.averageGrade < 60 ? 1 : 0);
                        const risk = riskScore >= 3 ? 'High' : riskScore >= 2 ? 'Medium' : 'Low';
                        const riskColor = risk === 'High' ? 'text-red-600' : risk === 'Medium' ? 'text-amber-600' : 'text-blue-600';
                        return (
                          <tr key={s.id} className="border-t border-border/30">
                            <td className="px-4 py-2 font-medium text-foreground">{s.name}</td>
                            <td className="px-4 py-2 text-muted-foreground">{s.grade || '—'}</td>
                            <td className={`px-4 py-2 text-center tabular-nums ${s.attendance < 70 ? 'text-red-600 font-medium' : 'text-foreground'}`}>
                              {s.attendance > 0 ? `${s.attendance}%` : '—'}
                            </td>
                            <td className={`px-4 py-2 text-center tabular-nums ${s.averageGrade < 50 ? 'text-red-600 font-medium' : 'text-foreground'}`}>
                              {s.averageGrade > 0 ? `${s.averageGrade}%` : '—'}
                            </td>
                            <td className={`px-4 py-2 text-center font-medium ${riskColor}`}>
                              {risk}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* Footer stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-card border border-border/40 rounded-md px-4 py-3">
              <p className="text-lg font-semibold tabular-nums text-foreground">
                {students.filter(s => s.status === 'active').length}
              </p>
              <p className="text-xs text-muted-foreground">Active Students</p>
            </div>
            <div className="bg-card border border-border/40 rounded-md px-4 py-3">
              <p className="text-lg font-semibold tabular-nums text-foreground">
                R {payments.filter(p => p.status === 'paid').reduce((s, p) => s + p.amount, 0).toLocaleString('en-ZA')}
              </p>
              <p className="text-xs text-muted-foreground">Fees Collected</p>
            </div>
            <div className="bg-card border border-border/40 rounded-md px-4 py-3">
              <p className="text-sm font-medium text-foreground">
                {new Date().toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
              <p className="text-xs text-muted-foreground">Last Checked</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function AdminAlerts() {
  return <DashboardLayout><AlertsPanel /></DashboardLayout>;
}
