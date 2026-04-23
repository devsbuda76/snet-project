import { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AnnouncementFeed } from '@/components/shared/AnnouncementFeed';
import { useAuth } from '@/contexts/AuthContext';
import { useCourses, useAnnouncements } from '@/hooks/useAdminData';
import { supabase } from '@/lib/supabase';
import {
  BookOpenCheck, TrendingUp, CalendarDays, Megaphone, Loader2,
  CreditCard, AlertTriangle, Bell, Info, Pin, ArrowRight,
  ClipboardList, Trophy, GraduationCap, Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  RadialBarChart, RadialBar, PieChart, Pie, Cell,
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts';
import type { Student, Payment } from '@/types';

function mapStudent(r: Record<string, unknown>): Student {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    grade: String(r.grade ?? ''),
    status: r.status as Student['status'],
    attendance: Number(r.attendance ?? 0),
    averageGrade: Number(r.average_grade ?? 0),
    lastLogin: String(r.last_login ?? 'Never'),
    dateOfBirth: String(r.date_of_birth ?? ''),
    gender: String(r.gender ?? ''),
    idNumber: String(r.id_number ?? ''),
    phone: String(r.phone ?? ''),
    subjects: Array.isArray(r.subjects) ? (r.subjects as string[]) : [],
    homeLanguage: String(r.home_language ?? ''),
    parentId: r.parent_id ? String(r.parent_id) : undefined,
    parentName: String(r.parent_name ?? ''),
    parentEmail: String(r.parent_email ?? ''),
    parentPhone: String(r.parent_phone ?? ''),
    parentRelationship: String(r.parent_relationship ?? ''),
    address: String(r.address ?? ''),
    city: String(r.city ?? ''),
    province: String(r.province ?? ''),
    postalCode: String(r.postal_code ?? ''),
    medicalAid: String(r.medical_aid ?? ''),
    allergies: String(r.allergies ?? ''),
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    cardColor: r.card_color ? String(r.card_color) : undefined,
  };
}

interface QuizResult {
  id: string;
  subject: string;
  target_grade: string;
  score: number;
  total: number;
  percentage: number;
  completed_at: string;
}

const SUBJECT_COLORS = [
  '#6366f1', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#14b8a6', '#a855f7',
];
function subjectColor(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = s.charCodeAt(i) + ((h << 5) - h);
  return SUBJECT_COLORS[Math.abs(h) % SUBJECT_COLORS.length];
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const LearnerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: courses, loading: coursesLoading } = useCourses();
  const { data: announcements, loading: annLoading } = useAnnouncements();

  const [student, setStudent] = useState<Student | null>(null);
  const [studentLoading, setStudentLoading] = useState(true);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [academicRecords, setAcademicRecords] = useState<{ subject: string; percentage: number }[]>([]);

  const fetchStudent = useCallback(async () => {
    if (!user?.email) return;
    setStudentLoading(true);
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('email', user.email)
      .single();
    if (!error && data) {
      const mapped = mapStudent(data as Record<string, unknown>);
      setStudent(mapped);
      const { data: payData } = await supabase
        .from('payments')
        .select('*')
        .eq('student_id', mapped.id)
        .order('created_at', { ascending: false });
      if (payData) {
        setPayments(payData.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          description: String(r.description),
          amount: Number(r.amount),
          date: String(r.date),
          status: r.status as Payment['status'],
        })));
      }
      const { data: qrData } = await supabase
        .from('quiz_results')
        .select('*')
        .eq('student_id', mapped.id)
        .order('completed_at', { ascending: false })
        .limit(10);
      if (qrData) setQuizResults(qrData as QuizResult[]);
      // Fetch academic records for subject chart
      const { data: arData } = await supabase
        .from('academic_records')
        .select('subject, percentage')
        .eq('student_id', mapped.id);
      if (arData) setAcademicRecords(arData as { subject: string; percentage: number }[]);
    }
    setStudentLoading(false);
  }, [user?.email]);

  useEffect(() => { fetchStudent(); }, [fetchStudent]);

  const enrolledCourses = courses.filter(c => c.enrolled);
  const loading = studentLoading || coursesLoading || annLoading;

  const avgGrade = student?.averageGrade ?? 0;
  const attendance = student?.attendance ?? 0;
  const outstandingBalance = payments.filter(p => p.status !== 'paid').reduce((s, p) => s + p.amount, 0);

  // Quiz stats
  const quizAvg = quizResults.length > 0
    ? Math.round(quizResults.reduce((s, q) => s + q.percentage, 0) / quizResults.length)
    : 0;

  // Grade gauge data
  const gradeGaugeData = [{ value: avgGrade, fill: avgGrade >= 70 ? '#10b981' : avgGrade >= 50 ? '#f59e0b' : '#ef4444' }];

  // Attendance donut
  const attendanceDonut = [
    { name: 'Present', value: attendance, fill: '#10b981' },
    { name: 'Absent', value: 100 - attendance, fill: '#e5e7eb' },
  ];

  // Subject bar chart data — computed from real academic records
  const subjectBarData = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const r of academicRecords) {
      if (!map.has(r.subject)) map.set(r.subject, []);
      map.get(r.subject)!.push(r.percentage);
    }
    return Array.from(map.entries())
      .map(([subject, percs]) => ({
        name: subject.length > 12 ? subject.slice(0, 12) + '…' : subject,
        grade: Math.round(percs.reduce((a, b) => a + b, 0) / percs.length),
        fill: subjectColor(subject),
      }))
      .sort((a, b) => b.grade - a.grade);
  }, [academicRecords]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-muted-foreground" size={24} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-5 max-w-7xl">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="text-sm text-muted-foreground">{getGreeting()}</p>
            <h1 className="text-xl font-semibold text-foreground">
              {user?.name?.split(' ')[0] || 'Learner'}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {student?.grade ? `Grade ${student.grade}` : 'Student'} · {enrolledCourses.length} course{enrolledCourses.length !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={() => navigate('/learner/courses')}
            className="text-sm text-primary hover:underline flex items-center gap-1"
          >
            Continue Learning <ArrowRight size={14} />
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-card border border-border/40 rounded-md px-4 py-3">
            <p className="text-xs text-muted-foreground mb-1">Avg Grade</p>
            <p className="text-2xl font-semibold text-foreground tabular-nums">{avgGrade}%</p>
          </div>
          <div className="bg-card border border-border/40 rounded-md px-4 py-3">
            <p className="text-xs text-muted-foreground mb-1">Attendance</p>
            <p className="text-2xl font-semibold text-foreground tabular-nums">{attendance}%</p>
          </div>
          <div className="bg-card border border-border/40 rounded-md px-4 py-3">
            <p className="text-xs text-muted-foreground mb-1">Quiz Avg</p>
            <p className="text-2xl font-semibold text-foreground tabular-nums">{quizResults.length > 0 ? `${quizAvg}%` : '—'}</p>
            <p className="text-xs text-muted-foreground">{quizResults.length} completed</p>
          </div>
          <div className="bg-card border border-border/40 rounded-md px-4 py-3">
            <p className="text-xs text-muted-foreground mb-1">Balance</p>
            <p className={`text-2xl font-semibold tabular-nums ${outstandingBalance > 0 ? 'text-foreground' : 'text-emerald-600'}`}>R {outstandingBalance.toLocaleString('en-ZA')}</p>
            {payments.some(p => p.status === 'overdue') && (
              <p className="text-xs text-red-500 font-medium">Overdue</p>
            )}
          </div>
        </div>

        {/* Two-column content */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

          {/* Left — Performance */}
          <div className="lg:col-span-3 space-y-4">
            {/* Subject Performance */}
            {subjectBarData.length > 0 && (
              <div className="bg-card border border-border/40 rounded-md p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium text-foreground">Subject Performance</p>
                  <span className="text-xs text-muted-foreground">Average grade</span>
                </div>
                <div style={{ height: Math.max(160, subjectBarData.length * 32) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subjectBarData} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}>
                      <XAxis type="number" domain={[0, 100]} hide />
                      <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 6, fontSize: 12 }}
                        formatter={(v: number) => [`${v}%`, 'Grade']}
                        cursor={{ fill: 'hsl(var(--muted)/0.2)' }}
                      />
                      <Bar dataKey="grade" radius={[0, 4, 4, 0]} barSize={18}>
                        {subjectBarData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Recent Quiz Results */}
            {quizResults.length > 0 && (
              <div className="bg-card border border-border/40 rounded-md overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
                  <p className="text-sm font-medium text-foreground">Recent Quizzes</p>
                  <button onClick={() => navigate('/learner/quizzes')} className="text-xs text-primary hover:underline">View all</button>
                </div>
                <div className="divide-y divide-border/30">
                  {quizResults.slice(0, 5).map(qr => (
                    <div key={qr.id} className="px-4 py-2.5 flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground truncate">{qr.subject}</p>
                        <p className="text-xs text-muted-foreground">{qr.target_grade} · {new Date(qr.completed_at).toLocaleDateString('en-ZA')}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className={`text-sm font-medium tabular-nums ${qr.percentage >= 70 ? 'text-emerald-600' : qr.percentage >= 50 ? 'text-amber-600' : 'text-red-500'}`}>
                          {qr.percentage}%
                        </span>
                        <p className="text-xs text-muted-foreground">{qr.score}/{qr.total}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tuition Status */}
            {payments.length > 0 && (
              <div className="bg-card border border-border/40 rounded-md overflow-hidden">
                <div className="px-4 py-3 border-b border-border/40">
                  <p className="text-sm font-medium text-foreground">Tuition</p>
                </div>
                <div className="divide-y divide-border/30">
                  {payments.map(p => (
                    <div key={p.id} className="px-4 py-2.5 flex items-center justify-between">
                      <div>
                        <p className="text-sm text-foreground">{p.description}</p>
                        <p className="text-xs text-muted-foreground">{p.date}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium tabular-nums text-foreground">R {p.amount.toLocaleString('en-ZA')}</p>
                        <span className={`text-xs ${p.status === 'paid' ? 'text-emerald-600' : p.status === 'overdue' ? 'text-red-500' : 'text-amber-600'}`}>
                          {p.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="px-4 py-2.5 bg-muted/20 flex items-center justify-between border-t border-border/40">
                  <span className="text-sm text-muted-foreground">Outstanding</span>
                  <span className="text-sm font-medium text-foreground">R {outstandingBalance.toLocaleString('en-ZA')}</span>
                </div>
              </div>
            )}
          </div>

          {/* Right — Actions + Courses + Announcements */}
          <div className="lg:col-span-2 space-y-4">
            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Quizzes', icon: Trophy, path: '/learner/quizzes' },
                { label: 'Coursework', icon: ClipboardList, path: '/learner/assignments' },
                { label: 'Attendance', icon: CalendarDays, path: '/learner/attendance' },
                { label: 'Courses', icon: GraduationCap, path: '/learner/courses' },
              ].map(a => (
                <button
                  key={a.label}
                  onClick={() => navigate(a.path)}
                  className="bg-card border border-border/40 rounded-md p-3 flex items-center gap-2.5 hover:bg-muted/20 transition-colors text-left"
                >
                  <a.icon size={16} className="text-muted-foreground shrink-0" />
                  <span className="text-sm text-foreground">{a.label}</span>
                </button>
              ))}
            </div>

            {/* My Courses */}
            {enrolledCourses.length > 0 && (
              <div className="bg-card border border-border/40 rounded-md overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
                  <p className="text-sm font-medium text-foreground">My Courses</p>
                  <button onClick={() => navigate('/learner/courses')} className="text-xs text-primary hover:underline">View all</button>
                </div>
                <div className="divide-y divide-border/30">
                  {enrolledCourses.slice(0, 4).map(course => (
                    <button
                      key={course.id}
                      onClick={() => navigate(`/course/${course.id}`)}
                      className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-muted/20 transition-colors text-left"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground truncate">{course.title}</p>
                        <p className="text-xs text-muted-foreground">{course.subject}</p>
                      </div>
                      <div className="w-12 shrink-0">
                        <div className="h-1 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${course.progress ?? 0}%` }} />
                        </div>
                        <p className="text-xs text-muted-foreground text-right mt-0.5">{course.progress ?? 0}%</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Announcements Feed */}
            <AnnouncementFeed maxItems={4} showHeader={true} />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default LearnerDashboard;
