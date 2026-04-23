import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/shared/StatCard';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { useAuth } from '@/contexts/AuthContext';
import { useStudents, useCourses, useAssignments, useAcademicRecords, useAttendance, useAnnouncements } from '@/hooks/useAdminData';
import { Users, BookOpen, ClipboardList, TrendingUp, CalendarCheck, Megaphone, Loader2 } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  PieChart, Pie, Cell,
  ResponsiveContainer,
} from 'recharts';

const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#06b6d4', '#8b5cf6'];

const TeacherDashboard = () => {
  const { user, school } = useAuth();
  const navigate = useNavigate();
  const { data: students, loading } = useStudents();
  const { data: courses } = useCourses();
  const { data: assignments } = useAssignments();
  const { data: records } = useAcademicRecords();
  const { data: attendance } = useAttendance();
  const { data: announcements } = useAnnouncements();

  const activeStudents = students.filter(s => s.status === 'active');
  const totalStudents = activeStudents.length;

  const avgAttendance = useMemo(() => {
    if (!students.length) return 0;
    return Math.round(students.reduce((s, st) => s + st.attendance, 0) / students.length);
  }, [students]);

  const pendingAssignments = assignments.filter(a => a.status === 'pending').length;
  const gradedAssignments = assignments.filter(a => a.status === 'graded').length;

  // Students by grade
  const studentsByGrade = useMemo(() => {
    const counts: Record<string, number> = {};
    activeStudents.forEach(s => { counts[s.grade] = (counts[s.grade] || 0) + 1; });
    return Object.entries(counts)
      .map(([grade, count]) => ({ grade: grade.startsWith('NCV') ? grade : `Gr ${grade}`, count }))
      .sort((a, b) => a.grade.localeCompare(b.grade));
  }, [activeStudents]);

  // Assignment status breakdown
  const assignmentBreakdown = useMemo(() => [
    { name: 'Pending', value: assignments.filter(a => a.status === 'pending').length, fill: '#f59e0b' },
    { name: 'Submitted', value: assignments.filter(a => a.status === 'submitted').length, fill: '#06b6d4' },
    { name: 'Graded', value: assignments.filter(a => a.status === 'graded').length, fill: '#22c55e' },
  ].filter(d => d.value > 0), [assignments]);

  // Performance buckets
  const performanceBuckets = useMemo(() => {
    const buckets = [
      { range: '0-29%', count: 0, fill: '#ef4444' },
      { range: '30-49%', count: 0, fill: '#f59e0b' },
      { range: '50-69%', count: 0, fill: '#06b6d4' },
      { range: '70-89%', count: 0, fill: '#6366f1' },
      { range: '90-100%', count: 0, fill: '#22c55e' },
    ];
    activeStudents.forEach(s => {
      if (s.averageGrade < 30) buckets[0].count++;
      else if (s.averageGrade < 50) buckets[1].count++;
      else if (s.averageGrade < 70) buckets[2].count++;
      else if (s.averageGrade < 90) buckets[3].count++;
      else buckets[4].count++;
    });
    return buckets;
  }, [activeStudents]);

  // Recent announcements
  const recentAnnouncements = announcements.slice(0, 3);

  const gradeBarConfig = { count: { label: 'Students', color: '#6366f1' } };
  const perfBarConfig = { count: { label: 'Students', color: '#6366f1' } };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl">
        <div>
          <h1 className="text-xl font-semibold text-foreground">
            Welcome back, {user?.name?.split(' ')[0] || 'Teacher'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {school?.name || 'Your School'}
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <StatCard title="My Students" value={totalStudents} icon={Users} />
              <StatCard title="Courses" value={courses.length} icon={BookOpen} />
              <StatCard title="Pending Work" value={pendingAssignments} icon={ClipboardList} changeType={pendingAssignments > 0 ? 'negative' : 'positive'} />
              <StatCard title="Graded" value={gradedAssignments} icon={TrendingUp} changeType="positive" />
              <StatCard title="Attendance" value={`${avgAttendance}%`} icon={CalendarCheck} changeType={avgAttendance >= 70 ? 'positive' : 'negative'} />
              <StatCard title="Announcements" value={announcements.length} icon={Megaphone} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Students by Grade */}
              <div className="bg-card border border-border/40 rounded-md p-4">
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

              {/* Assignment Breakdown */}
              <div className="bg-card border border-border/40 rounded-md p-4">
                <p className="text-sm font-medium text-foreground mb-3">Assignment Status</p>
                {assignmentBreakdown.length > 0 ? (
                  <ChartContainer config={{ value: { label: 'Assignments', color: '#6366f1' } }} className="h-[200px] w-full">
                    <PieChart>
                      <Pie data={assignmentBreakdown} cx="50%" cy="50%" innerRadius={45} outerRadius={72} dataKey="value" paddingAngle={2} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                        {assignmentBreakdown.map((d, i) => <Cell key={i} fill={d.fill} />)}
                      </Pie>
                      <ChartTooltip content={<ChartTooltipContent />} />
                    </PieChart>
                  </ChartContainer>
                ) : (
                  <div className="flex items-center justify-center h-[200px] text-muted-foreground text-sm">No assignments yet</div>
                )}
              </div>

              {/* Performance Distribution */}
              <div className="bg-card border border-border/40 rounded-md p-4">
                <p className="text-sm font-medium text-foreground mb-3">Student Performance</p>
                <ChartContainer config={perfBarConfig} className="h-[200px] w-full">
                  <BarChart data={performanceBuckets} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border)/0.5)" />
                    <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                      {performanceBuckets.map((d, i) => <Cell key={i} fill={d.fill} />)}
                    </Bar>
                  </BarChart>
                </ChartContainer>
              </div>

              {/* Recent Announcements */}
              <div className="bg-card border border-border/40 rounded-md p-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium text-foreground">Announcements</p>
                  <button onClick={() => navigate('/teacher/announcements')} className="text-xs text-primary hover:underline">View all</button>
                </div>
                <div className="space-y-3">
                  {recentAnnouncements.length === 0 && <p className="text-sm text-muted-foreground">No announcements</p>}
                  {recentAnnouncements.map(a => (
                    <div key={a.id} className="flex gap-2.5">
                      <div className={`w-1 rounded-full shrink-0 self-stretch ${a.priority === 'high' ? 'bg-red-400' : a.priority === 'medium' ? 'bg-amber-400' : 'bg-border'}`} />
                      <div>
                        <p className="text-sm text-foreground">{a.title}</p>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{a.content}</p>
                        <p className="text-xs text-muted-foreground/70 mt-0.5">{a.date} — {a.author}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-card border border-border/40 rounded-md p-4">
              <p className="text-sm font-medium text-foreground mb-3">Quick Actions</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Mark Attendance', path: '/teacher/attendance', icon: CalendarCheck },
                  { label: 'Record Marks', path: '/teacher/marks', icon: TrendingUp },
                  { label: 'Manage Coursework', path: '/teacher/assignments', icon: ClipboardList },
                  { label: 'View Students', path: '/teacher/students', icon: Users },
                ].map(action => (
                  <button
                    key={action.path}
                    onClick={() => navigate(action.path)}
                    className="flex items-center gap-3 p-3 rounded-md border border-border/50 hover:bg-muted/30 transition-colors text-left"
                  >
                    <action.icon size={16} className="text-muted-foreground shrink-0" />
                    <span className="text-sm text-foreground">{action.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TeacherDashboard;
