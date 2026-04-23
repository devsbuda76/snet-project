import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/shared/StatCard';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { useStudents, useAnnouncements, useCourses, usePayments, useTeachers } from '@/hooks/useAdminData';
import { useI18n } from '@/contexts/I18nContext';
import { Users, BookOpen, CreditCard, GraduationCap, TrendingUp, Activity, Loader2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  PieChart, Pie, Cell,
  AreaChart, Area,
  RadialBarChart, RadialBar,
  ResponsiveContainer,
} from 'recharts';

const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6', '#ec4899', '#14b8a6'];

const AdminDashboard = () => {
  const { t } = useI18n();
  const { data: students, loading: loadingStudents } = useStudents();
  const { data: teachers } = useTeachers();
  const { data: courses } = useCourses();
  const { data: payments } = usePayments();
  const { data: announcements } = useAnnouncements();

  const loading = loadingStudents;

  // ─── Derived analytics data ──────────────────────────────────

  const paid = payments.filter(p => p.status === 'paid');
  const totalCollected = paid.reduce((sum, p) => sum + p.amount, 0);
  const totalOutstanding = payments.filter(p => p.status !== 'paid').reduce((sum, p) => sum + p.amount, 0);
  const formatRand = (amount: number) => `R ${amount >= 1_000_000 ? (amount / 1_000_000).toFixed(1) + 'M' : amount.toLocaleString('en-ZA')}`;

  const activeStudents = students.filter(s => s.status === 'active').length;
  const avgAttendance = students.length ? Math.round(students.reduce((sum, s) => sum + s.attendance, 0) / students.length) : 0;
  const avgGrade = students.length ? Math.round(students.reduce((sum, s) => sum + s.averageGrade, 0) / students.length) : 0;

  // Students by grade
  const studentsByGrade = useMemo(() => {
    const counts: Record<string, number> = {};
    students.forEach(s => { counts[s.grade] = (counts[s.grade] || 0) + 1; });
    const allLabels = ['R','1','2','3','4','5','6','7','8','9','10','11','12','N1','N2','N3','N4','N5','N6','NCV L2','NCV L3','NCV L4'];
    return allLabels.map(g => ({ grade: g.startsWith('NCV') ? g : `Gr ${g}`, count: counts[g] || 0 }));
  }, [students]);

  // Student status distribution (pie)
  const statusDistribution = useMemo(() => {
    const active = students.filter(s => s.status === 'active').length;
    const suspended = students.filter(s => s.status === 'suspended').length;
    const inactive = students.filter(s => s.status === 'inactive').length;
    return [
      { name: 'Active', value: active, fill: '#22c55e' },
      { name: 'Suspended', value: suspended, fill: '#ef4444' },
      { name: 'Inactive', value: inactive, fill: '#f59e0b' },
    ].filter(d => d.value > 0);
  }, [students]);

  // Performance distribution (buckets)
  const performanceBuckets = useMemo(() => {
    const buckets = [
      { range: '0-29%', min: 0, max: 29, count: 0, fill: '#ef4444' },
      { range: '30-49%', min: 30, max: 49, count: 0, fill: '#f59e0b' },
      { range: '50-69%', min: 50, max: 69, count: 0, fill: '#06b6d4' },
      { range: '70-89%', min: 70, max: 89, count: 0, fill: '#6366f1' },
      { range: '90-100%', min: 90, max: 100, count: 0, fill: '#22c55e' },
    ];
    students.forEach(s => {
      const b = buckets.find(b => s.averageGrade >= b.min && s.averageGrade <= b.max);
      if (b) b.count++;
    });
    return buckets;
  }, [students]);

  // Courses by subject (bar)
  const coursesBySubject = useMemo(() => {
    const counts: Record<string, number> = {};
    courses.forEach(c => { counts[c.subject] = (counts[c.subject] || 0) + 1; });
    return Object.entries(counts).map(([subject, count]) => ({ subject, count })).sort((a, b) => b.count - a.count);
  }, [courses]);

  // Payment breakdown (pie)
  const paymentBreakdown = useMemo(() => [
    { name: 'Paid', value: payments.filter(p => p.status === 'paid').length, fill: '#22c55e' },
    { name: 'Pending', value: payments.filter(p => p.status === 'pending').length, fill: '#f59e0b' },
    { name: 'Overdue', value: payments.filter(p => p.status === 'overdue').length, fill: '#ef4444' },
  ].filter(d => d.value > 0), [payments]);

  // Attendance by grade (area)
  const attendanceByGrade = useMemo(() => {
    const gradeData: Record<string, { total: number; count: number }> = {};
    students.forEach(s => {
      if (!gradeData[s.grade]) gradeData[s.grade] = { total: 0, count: 0 };
      gradeData[s.grade].total += s.attendance;
      gradeData[s.grade].count++;
    });
    const allLabels = ['R','1','2','3','4','5','6','7','8','9','10','11','12','N1','N2','N3','N4','N5','N6','NCV L2','NCV L3','NCV L4'];
    return allLabels.map(g => {
      const d = gradeData[g];
      return { grade: g.startsWith('NCV') ? g : `Gr ${g}`, attendance: d ? Math.round(d.total / d.count) : 0 };
    });
  }, [students]);

  // KPI radials
  const radialData = useMemo(() => [
    { name: 'Attendance', value: avgAttendance, fill: '#6366f1' },
    { name: 'Avg Grade', value: avgGrade, fill: '#22c55e' },
  ], [avgAttendance, avgGrade]);

  // ─── Chart configs ───────────────────────────────────────────

  const gradeBarConfig = { count: { label: 'Students', color: '#6366f1' } };
  const perfBarConfig = { count: { label: 'Students', color: '#6366f1' } };
  const subjectBarConfig = { count: { label: 'Courses', color: '#8b5cf6' } };
  const areaConfig = { attendance: { label: 'Attendance %', color: '#6366f1' } };
  const statusPieConfig = { value: { label: 'Students', color: '#22c55e' } };
  const paymentPieConfig = { value: { label: 'Payments', color: '#22c55e' } };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl">
        {/* Header */}
        <div>
          <h1 className="text-xl font-semibold text-foreground">{t('nav.dashboard', 'Dashboard')}</h1>
          <p className="text-sm text-muted-foreground">{t('dashboard.subtitle', 'School overview')}</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="animate-spin text-muted-foreground" />
          </div>
        ) : (<>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <StatCard title={t('dashboard.totalStudents', 'Students')} value={students.length} icon={Users} change={`${activeStudents} active`} changeType="positive" />
          <StatCard title={t('dashboard.totalTeachers', 'Teachers')} value={teachers.length} icon={GraduationCap} />
          <StatCard title={t('dashboard.totalCourses', 'Courses')} value={courses.length} icon={BookOpen} change={`${courses.filter(c => c.enrolled).length} enrolled`} changeType="positive" />
          <StatCard title={t('dashboard.avgAttendance', 'Attendance')} value={`${avgAttendance}%`} icon={TrendingUp} changeType={avgAttendance >= 70 ? 'positive' : 'negative'} />
          <StatCard title={t('payments.title', 'Collected')} value={formatRand(totalCollected)} icon={CreditCard} changeType="positive" />
          <StatCard title={t('payments.subtitle', 'Outstanding')} value={formatRand(totalOutstanding)} icon={Activity} changeType="negative" />
        </div>

        {/* Charts row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-card border border-border/40 rounded-md p-4 lg:col-span-2">
            <p className="text-sm font-medium text-foreground mb-3">Students per Grade</p>
            <ChartContainer config={gradeBarConfig} className="h-[200px] w-full">
              <BarChart data={studentsByGrade} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border)/0.5)" />
                <XAxis dataKey="grade" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[3, 3, 0, 0]} fill="var(--color-count)" />
              </BarChart>
            </ChartContainer>
          </div>

          <div className="bg-card border border-border/40 rounded-md p-4">
            <p className="text-sm font-medium text-foreground mb-3">Student Status</p>
            <ChartContainer config={statusPieConfig} className="h-[200px] w-full">
              <PieChart>
                <Pie data={statusDistribution} cx="50%" cy="50%" innerRadius={45} outerRadius={72} dataKey="value" paddingAngle={2} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {statusDistribution.map((d, i) => <Cell key={i} fill={d.fill} />)}
                </Pie>
                <ChartTooltip content={<ChartTooltipContent />} />
              </PieChart>
            </ChartContainer>
          </div>
        </div>

        {/* Charts row 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-card border border-border/40 rounded-md p-4">
            <p className="text-sm font-medium text-foreground mb-3">Attendance by Grade</p>
            <ChartContainer config={areaConfig} className="h-[200px] w-full">
              <AreaChart data={attendanceByGrade} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border)/0.5)" />
                <XAxis dataKey="grade" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <defs>
                  <linearGradient id="attendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="attendance" stroke="var(--color-attendance)" fill="url(#attendGrad)" strokeWidth={1.5} />
              </AreaChart>
            </ChartContainer>
          </div>

          <div className="bg-card border border-border/40 rounded-md p-4">
            <p className="text-sm font-medium text-foreground mb-3">Performance Distribution</p>
            <ChartContainer config={perfBarConfig} className="h-[200px] w-full">
              <BarChart data={performanceBuckets} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border)/0.5)" />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                  {performanceBuckets.map((b, i) => <Cell key={i} fill={b.fill} />)}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>
        </div>

        {/* Bottom row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Courses by Subject */}
          <div className="bg-card border border-border/40 rounded-md p-4">
            <p className="text-sm font-medium text-foreground mb-3">Courses by Subject</p>
            <ChartContainer config={subjectBarConfig} className="h-[180px] w-full">
              <BarChart data={coursesBySubject} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border)/0.5)" />
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis type="category" dataKey="subject" tick={{ fontSize: 10 }} width={100} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[0, 3, 3, 0]} fill="var(--color-count)">
                  {coursesBySubject.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>

          {/* Payment Status */}
          <div className="bg-card border border-border/40 rounded-md p-4">
            <p className="text-sm font-medium text-foreground mb-3">Payment Status</p>
            <ChartContainer config={paymentPieConfig} className="h-[180px] w-full">
              <PieChart>
                <Pie data={paymentBreakdown} cx="50%" cy="50%" innerRadius={40} outerRadius={68} dataKey="value" paddingAngle={2} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {paymentBreakdown.map((d, i) => <Cell key={i} fill={d.fill} />)}
                </Pie>
                <ChartTooltip content={<ChartTooltipContent />} />
              </PieChart>
            </ChartContainer>
            <div className="flex items-center justify-center gap-4 mt-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Paid</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500" /> Pending</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500" /> Overdue</span>
            </div>
          </div>

          {/* Announcements */}
          <div className="bg-card border border-border/40 rounded-md p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-foreground">Announcements</p>
              <span className="text-xs text-muted-foreground">{announcements.length} total</span>
            </div>
            <div className="space-y-3 max-h-[200px] overflow-y-auto">
              {announcements.slice(0, 5).map(a => (
                <div key={a.id} className="flex gap-2.5">
                  <div className={`w-1.5 rounded-full shrink-0 mt-1 self-stretch ${a.priority === 'high' ? 'bg-red-400' : a.priority === 'medium' ? 'bg-amber-400' : 'bg-border'}`} />
                  <div className="min-w-0">
                    <p className="text-sm text-foreground leading-snug truncate">{a.title}</p>
                    <p className="text-xs text-muted-foreground line-clamp-1">{a.content}</p>
                    <p className="text-xs text-muted-foreground/70 mt-0.5">{a.date}</p>
                  </div>
                </div>
              ))}
              {announcements.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-6">No announcements yet</p>
              )}
            </div>
          </div>
        </div>

        {/* Key metrics + Top performers */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-card border border-border/40 rounded-md p-4">
            <p className="text-sm font-medium text-foreground mb-4">Key Metrics</p>
            <div className="grid grid-cols-2 gap-4">
              {radialData.map(d => (
                <div key={d.name} className="text-center">
                  <div className="h-[90px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadialBarChart cx="50%" cy="50%" innerRadius="60%" outerRadius="85%" startAngle={90} endAngle={-270} data={[d]} barSize={7}>
                        <RadialBar dataKey="value" cornerRadius={4} background={{ fill: 'hsl(var(--muted))' }} />
                      </RadialBarChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-lg font-semibold text-foreground -mt-1">{d.value}%</p>
                  <p className="text-xs text-muted-foreground">{d.name}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-card border border-border/40 rounded-md p-4 lg:col-span-2">
            <p className="text-sm font-medium text-foreground mb-3">Top Performing Students</p>
            <div className="overflow-x-auto -mx-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/60 text-left text-xs text-muted-foreground">
                    <th className="pl-4 pr-2 py-2 font-medium">#</th>
                    <th className="px-2 py-2 font-medium">Name</th>
                    <th className="px-2 py-2 font-medium">Grade</th>
                    <th className="px-2 py-2 font-medium">Avg</th>
                    <th className="px-2 pr-4 py-2 font-medium">Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {[...students].sort((a, b) => b.averageGrade - a.averageGrade).slice(0, 5).map((s, i) => (
                    <tr key={s.id} className="border-b border-border/20 last:border-0">
                      <td className="pl-4 pr-2 py-2 text-muted-foreground">{i + 1}</td>
                      <td className="px-2 py-2">
                        <span className="text-foreground">{s.name}</span>
                        <span className="block text-xs text-muted-foreground">{s.email}</span>
                      </td>
                      <td className="px-2 py-2 text-muted-foreground">Gr {s.grade}</td>
                      <td className="px-2 py-2">
                        <span className={`font-medium tabular-nums ${s.averageGrade >= 70 ? 'text-emerald-600' : 'text-foreground'}`}>{s.averageGrade}%</span>
                      </td>
                      <td className="px-2 pr-4 py-2">
                        <div className="flex items-center gap-2">
                          <div className="w-12 h-1 bg-muted rounded-full overflow-hidden">
                            <div className="h-full bg-primary rounded-full" style={{ width: `${s.attendance}%` }} />
                          </div>
                          <span className="text-xs tabular-nums text-muted-foreground">{s.attendance}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        </>)}
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
