import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/shared/StatCard';
import { useStudents, useTeachers, useCourses, usePayments } from '@/hooks/useAdminData';
import { useI18n } from '@/contexts/I18nContext';
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent } from '@/components/ui/chart';
import type { ChartConfig } from '@/components/ui/chart';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, AreaChart, Area,
  PieChart, Pie, Cell, RadarChart, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, Radar, RadialBarChart, RadialBar, Legend,
} from 'recharts';
import { BarChart3, TrendingUp, Users, GraduationCap, Loader2, BookOpen, CreditCard, Award, Boxes, Banknote } from 'lucide-react';
import { useMemo, useState } from 'react';
import InventoryTab from '@/components/shared/InventoryTab';
import PayrollTab from '@/components/shared/PayrollTab';

const COLORS = [
  'hsl(225, 65%, 50%)',   // primary blue
  'hsl(150, 60%, 45%)',   // emerald
  'hsl(45, 93%, 54%)',    // accent yellow
  'hsl(0, 84%, 60%)',     // red
  'hsl(280, 60%, 55%)',   // purple
  'hsl(200, 70%, 50%)',   // sky
  'hsl(30, 80%, 55%)',    // orange
  'hsl(170, 60%, 45%)',   // teal
];

const AdminReports = () => {
  const { t } = useI18n();
  const { data: students, loading: loadingStudents } = useStudents();
  const { data: teachers, loading: loadingTeachers } = useTeachers();
  const { data: courses, loading: loadingCourses } = useCourses();
  const { data: payments, loading: loadingPayments } = usePayments();

  const loading = loadingStudents || loadingTeachers || loadingCourses || loadingPayments;

  // ── Computed metrics ──
  const avgGrade = students.length ? Math.round(students.reduce((a, s) => a + s.averageGrade, 0) / students.length) : 0;
  const avgAttendance = students.length ? Math.round(students.reduce((a, s) => a + s.attendance, 0) / students.length) : 0;
  const topPerformer = students.length ? [...students].sort((a, b) => b.averageGrade - a.averageGrade)[0] : null;
  const totalRevenue = payments.reduce((a, p) => a + p.amount, 0);
  const paidAmount = payments.filter(p => p.status === 'paid').reduce((a, p) => a + p.amount, 0);

  // ── Data for charts ──
  const performanceData = useMemo(() => [
    { band: '80–100%', count: students.filter(s => s.averageGrade >= 80).length, fill: COLORS[1] },
    { band: '60–79%', count: students.filter(s => s.averageGrade >= 60 && s.averageGrade < 80).length, fill: COLORS[0] },
    { band: '40–59%', count: students.filter(s => s.averageGrade >= 40 && s.averageGrade < 60).length, fill: COLORS[2] },
    { band: '0–39%', count: students.filter(s => s.averageGrade < 40).length, fill: COLORS[3] },
  ], [students]);

  const gradeData = useMemo(() => {
    const counts: Record<string, number> = {};
    students.forEach(s => { counts[s.grade] = (counts[s.grade] || 0) + 1; });
    return Object.entries(counts)
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([grade, count]) => ({ grade: `Gr ${grade}`, count }));
  }, [students]);

  const statusData = useMemo(() => {
    const active = students.filter(s => s.status === 'active').length;
    const suspended = students.filter(s => s.status === 'suspended').length;
    const inactive = students.filter(s => s.status === 'inactive').length;
    return [
      { name: t('common.active', 'Active'), value: active, fill: COLORS[1] },
      { name: t('common.suspended', 'Suspended'), value: suspended, fill: COLORS[2] },
      { name: t('common.inactive', 'Inactive'), value: inactive, fill: COLORS[3] },
    ].filter(d => d.value > 0);
  }, [students, t]);

  const paymentStatusData = useMemo(() => {
    const paid = payments.filter(p => p.status === 'paid').length;
    const pending = payments.filter(p => p.status === 'pending').length;
    const overdue = payments.filter(p => p.status === 'overdue').length;
    return [
      { name: t('dashboard.paid', 'Paid'), value: paid, fill: COLORS[1] },
      { name: t('dashboard.pending', 'Pending'), value: pending, fill: COLORS[2] },
      { name: t('dashboard.overdue', 'Overdue'), value: overdue, fill: COLORS[3] },
    ].filter(d => d.value > 0);
  }, [payments, t]);

  const top5Students = useMemo(() =>
    [...students].sort((a, b) => b.averageGrade - a.averageGrade).slice(0, 5).map(s => ({
      name: s.name.split(' ')[0],
      grade: s.averageGrade,
      attendance: s.attendance,
      fill: COLORS[0],
    }))
  , [students]);

  const radarData = useMemo(() => {
    if (!students.length) return [];
    const grades = [...new Set(students.map(s => s.grade))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return grades.map(g => {
      const gradeStudents = students.filter(s => s.grade === g);
      const avgG = Math.round(gradeStudents.reduce((a, s) => a + s.averageGrade, 0) / gradeStudents.length);
      const avgA = Math.round(gradeStudents.reduce((a, s) => a + s.attendance, 0) / gradeStudents.length);
      return { grade: `Gr ${g}`, performance: avgG, attendance: avgA };
    });
  }, [students]);

  const courseProgress = useMemo(() =>
    courses.map(c => ({
      name: c.title.length > 15 ? c.title.slice(0, 15) + '…' : c.title,
      completed: c.completedLessons,
      remaining: Math.max(0, c.totalLessons - c.completedLessons),
    }))
  , [courses]);

  // ── Chart configs ──
  const perfConfig: ChartConfig = {
    count: { label: t('reports.students', 'Students'), color: COLORS[0] },
  };
  const gradeConfig: ChartConfig = {
    count: { label: t('reports.students', 'Students'), color: COLORS[0] },
  };
  const radarConfig: ChartConfig = {
    performance: { label: t('reports.performance', 'Performance'), color: COLORS[0] },
    attendance: { label: t('reports.attendance', 'Attendance'), color: COLORS[1] },
  };
  const courseConfig: ChartConfig = {
    completed: { label: t('reports.completed', 'Completed'), color: COLORS[1] },
    remaining: { label: t('reports.remaining', 'Remaining'), color: COLORS[0] },
  };
  const topConfig: ChartConfig = {
    grade: { label: t('reports.avgGrade', 'Avg Grade'), color: COLORS[0] },
    attendance: { label: t('reports.attendance', 'Attendance'), color: COLORS[5] },
  };

  const [activeTab, setActiveTab] = useState<'analytics' | 'inventory' | 'payroll'>('analytics');

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">{t('reports.title', 'Reports & Analytics')}</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">{t('reports.subtitle', 'Comprehensive school performance insights')}</p>
        </div>

        {/* ── Tab Bar ── */}
        <div className="flex items-center gap-1 border-b border-border">
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'analytics' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <BarChart3 size={16} /> {t('reports.analytics', 'Analytics')}
          </button>
          <button
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'inventory' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Boxes size={16} /> {t('reports.inventory', 'Inventory')}
          </button>
          <button
            onClick={() => setActiveTab('payroll')}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'payroll' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Banknote size={16} /> {t('reports.payroll', 'Payroll')}
          </button>
        </div>

        {activeTab === 'inventory' && <InventoryTab />}
        {activeTab === 'payroll' && <PayrollTab />}

        {activeTab === 'analytics' && (loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={28} className="animate-spin text-primary" />
          </div>
        ) : (<>

        {/* ── Stat Cards ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard title={t('reports.avgGrade', 'Avg Grade')} value={`${avgGrade}%`} icon={BarChart3} />
          <StatCard title={t('reports.avgAttendance', 'Avg Attendance')} value={`${avgAttendance}%`} icon={TrendingUp} />
          <StatCard title={t('reports.students', 'Students')} value={students.length} icon={Users} />
          <StatCard title={t('reports.teachers', 'Teachers')} value={teachers.length} icon={GraduationCap} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard title={t('reports.courses', 'Courses')} value={courses.length} icon={BookOpen} />
          <StatCard title={t('reports.revenue', 'Revenue')} value={`R${(totalRevenue / 1000).toFixed(1)}k`} icon={CreditCard} />
          <StatCard title={t('reports.collected', 'Collected')} value={`R${(paidAmount / 1000).toFixed(1)}k`} icon={CreditCard} subtitle={totalRevenue ? `${Math.round((paidAmount / totalRevenue) * 100)}% ${t('reports.collectedLabel', 'collected')}` : ''} />
          <StatCard title={t('reports.topPerformer', 'Top Performer')} value={topPerformer?.name.split(' ')[0] ?? '—'} icon={Award} subtitle={topPerformer ? `${topPerformer.averageGrade}%` : ''} />
        </div>

        {/* ── Row 1: Performance Bar + Student Status Pie ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 lumina-card p-5">
            <h2 className="text-sm font-bold text-foreground mb-1">{t('reports.performanceDistribution', 'Performance Distribution')}</h2>
            <p className="text-xs text-muted-foreground mb-4">{t('reports.performanceDistributionDesc', 'Students grouped by average grade range')}</p>
            <ChartContainer config={perfConfig} className="h-[280px] w-full">
              <BarChart data={performanceData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" />
                <YAxis type="category" dataKey="band" width={70} tick={{ fontSize: 12 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={28}>
                  {performanceData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>

          <div className="lumina-card p-5">
            <h2 className="text-sm font-bold text-foreground mb-1">{t('reports.studentStatus', 'Student Status')}</h2>
            <p className="text-xs text-muted-foreground mb-4">{t('reports.studentStatusDesc', 'Active vs suspended vs inactive')}</p>
            <ChartContainer config={perfConfig} className="h-[280px] w-full">
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={4} dataKey="value">
                  {statusData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} stroke="none" />
                  ))}
                </Pie>
                <ChartTooltip content={<ChartTooltipContent />} />
                <Legend
                  formatter={(value: string) => <span className="text-xs text-foreground">{value}</span>}
                  iconSize={8}
                />
              </PieChart>
            </ChartContainer>
          </div>
        </div>

        {/* ── Row 2: Students by Grade + Radar ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="lumina-card p-5">
            <h2 className="text-sm font-bold text-foreground mb-1">{t('reports.studentsByGrade', 'Students by Grade')}</h2>
            <p className="text-xs text-muted-foreground mb-4">{t('reports.studentsByGradeDesc', 'Enrollment distribution across grades')}</p>
            <ChartContainer config={gradeConfig} className="h-[300px] w-full">
              <BarChart data={gradeData} margin={{ left: -10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="grade" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <defs>
                  <linearGradient id="gradeGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS[0]} stopOpacity={0.9} />
                    <stop offset="100%" stopColor={COLORS[0]} stopOpacity={0.4} />
                  </linearGradient>
                </defs>
                <Bar dataKey="count" fill="url(#gradeGradient)" radius={[6, 6, 0, 0]} barSize={32} />
              </BarChart>
            </ChartContainer>
          </div>

          <div className="lumina-card p-5">
            <h2 className="text-sm font-bold text-foreground mb-1">{t('reports.gradeLevelAnalysis', 'Grade-Level Analysis')}</h2>
            <p className="text-xs text-muted-foreground mb-4">{t('reports.gradeLevelAnalysisDesc', 'Performance vs attendance per grade')}</p>
            <ChartContainer config={radarConfig} className="h-[300px] w-full">
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
                <PolarGrid strokeDasharray="3 3" />
                <PolarAngleAxis dataKey="grade" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar name="Performance" dataKey="performance" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.25} strokeWidth={2} />
                <Radar name="Attendance" dataKey="attendance" stroke={COLORS[1]} fill={COLORS[1]} fillOpacity={0.2} strokeWidth={2} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
              </RadarChart>
            </ChartContainer>
          </div>
        </div>

        {/* ── Row 3: Top 5 Area Chart + Payment Pie ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 lumina-card p-5">
            <h2 className="text-sm font-bold text-foreground mb-1">{t('reports.top5Students', 'Top 5 Students')}</h2>
            <p className="text-xs text-muted-foreground mb-4">{t('reports.top5StudentsDesc', 'Highest performing students by average grade & attendance')}</p>
            <ChartContainer config={topConfig} className="h-[280px] w-full">
              <AreaChart data={top5Students} margin={{ left: -10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <defs>
                  <linearGradient id="gradeArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS[0]} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={COLORS[0]} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="attendArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS[5]} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={COLORS[5]} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="grade" stroke={COLORS[0]} fill="url(#gradeArea)" strokeWidth={2.5} dot={{ r: 4, fill: COLORS[0] }} />
                <Area type="monotone" dataKey="attendance" stroke={COLORS[5]} fill="url(#attendArea)" strokeWidth={2.5} dot={{ r: 4, fill: COLORS[5] }} />
                <ChartLegend content={<ChartLegendContent />} />
              </AreaChart>
            </ChartContainer>
          </div>

          <div className="lumina-card p-5">
            <h2 className="text-sm font-bold text-foreground mb-1">{t('reports.paymentStatus', 'Payment Status')}</h2>
            <p className="text-xs text-muted-foreground mb-4">{t('reports.paymentStatusDesc', 'Breakdown of payment statuses')}</p>
            <ChartContainer config={perfConfig} className="h-[280px] w-full">
              <PieChart>
                <Pie data={paymentStatusData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={4} dataKey="value">
                  {paymentStatusData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} stroke="none" />
                  ))}
                </Pie>
                <ChartTooltip content={<ChartTooltipContent />} />
                <Legend
                  formatter={(value: string) => <span className="text-xs text-foreground">{value}</span>}
                  iconSize={8}
                />
              </PieChart>
            </ChartContainer>
          </div>
        </div>

        {/* ── Row 4: Course Progress Stacked Bar ── */}
        <div className="lumina-card p-5">
          <h2 className="text-sm font-bold text-foreground mb-1">{t('reports.courseProgress', 'Course Progress')}</h2>
          <p className="text-xs text-muted-foreground mb-4">{t('reports.courseProgressDesc', 'Completed vs remaining lessons per course')}</p>
          <ChartContainer config={courseConfig} className="h-[300px] w-full">
            <BarChart data={courseProgress} margin={{ left: -10, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={50} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="completed" stackId="a" fill={COLORS[1]} radius={[0, 0, 0, 0]} barSize={28} />
              <Bar dataKey="remaining" stackId="a" fill={COLORS[0]} radius={[6, 6, 0, 0]} barSize={28} />
              <ChartLegend content={<ChartLegendContent />} />
            </BarChart>
          </ChartContainer>
        </div>

        {/* ── Row 5: Attendance Leaderboard ── */}
        <div className="lumina-card p-5">
          <h2 className="text-sm font-bold text-foreground mb-1">{t('reports.attendanceLeaderboard', 'Attendance Leaderboard')}</h2>
          <p className="text-xs text-muted-foreground mb-4">{t('reports.attendanceLeaderboardDesc', 'Top students by attendance rate')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[...students].sort((a, b) => b.attendance - a.attendance).slice(0, 9).map((s, i) => (
              <div key={s.id} className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:bg-muted/30 transition-colors">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                  i < 3 ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'
                }`}>
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{t('common.grade', 'Grade')} {s.grade}</p>
                </div>
                <div className="text-right">
                  <span className={`text-sm font-bold tabular-nums ${
                    s.attendance >= 90 ? 'text-emerald-600' : s.attendance >= 70 ? 'text-primary' : 'text-destructive'
                  }`}>{s.attendance}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        </>))}
      </div>
    </DashboardLayout>
  );
};

export default AdminReports;
