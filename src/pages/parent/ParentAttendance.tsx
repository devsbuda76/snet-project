import { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  CalendarCheck, Loader2, Users, CheckCircle, XCircle, Clock, AlertTriangle,
  TrendingUp, TrendingDown, Flame, Target, Calendar, BarChart2, CalendarDays,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend, RadialBarChart, RadialBar,
} from 'recharts';
import type { Student, AttendanceRecord, Timetable } from '@/types';

function mapStudent(r: Record<string, unknown>): Student {
  return {
    id: String(r.id), schoolId: r.school_id ? String(r.school_id) : undefined,
    name: String(r.name), email: String(r.email),
    grade: String(r.grade ?? ''), status: r.status as Student['status'],
    attendance: Number(r.attendance ?? 0), averageGrade: Number(r.average_grade ?? 0),
    lastLogin: String(r.last_login ?? 'Never'), dateOfBirth: String(r.date_of_birth ?? ''),
    gender: String(r.gender ?? ''), idNumber: String(r.id_number ?? ''), phone: String(r.phone ?? ''),
    subjects: Array.isArray(r.subjects) ? (r.subjects as string[]) : [],
    homeLanguage: String(r.home_language ?? ''), parentId: r.parent_id ? String(r.parent_id) : undefined,
    parentName: String(r.parent_name ?? ''), parentEmail: String(r.parent_email ?? ''),
    parentPhone: String(r.parent_phone ?? ''), parentRelationship: String(r.parent_relationship ?? ''),
    address: String(r.address ?? ''), city: String(r.city ?? ''), province: String(r.province ?? ''),
    postalCode: String(r.postal_code ?? ''), medicalAid: String(r.medical_aid ?? ''), allergies: String(r.allergies ?? ''),
    photoUrl: r.photo_url ? String(r.photo_url) : undefined, cardColor: r.card_color ? String(r.card_color) : undefined,
  };
}

function mapRecord(r: Record<string, unknown>): AttendanceRecord {
  return {
    id: String(r.id), studentId: String(r.student_id), date: String(r.date),
    status: r.status as AttendanceRecord['status'], note: String(r.note ?? ''),
  };
}

const STATUS_CFG: Record<string, { label: string; icon: typeof CheckCircle; color: string; chartColor: string }> = {
  present: { label: 'Present', icon: CheckCircle, color: 'text-emerald-600 bg-emerald-100', chartColor: '#10b981' },
  absent: { label: 'Absent', icon: XCircle, color: 'text-red-600 bg-red-100', chartColor: '#ef4444' },
  late: { label: 'Late', icon: Clock, color: 'text-amber-600 bg-amber-100', chartColor: '#f59e0b' },
  excused: { label: 'Excused', icon: AlertTriangle, color: 'text-blue-600 bg-blue-100', chartColor: '#3b82f6' },
};

const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const CHILD_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#06b6d4'];

const ParentAttendance = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'attendance' | 'timetable'>('attendance');
  const [children, setChildren] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChild, setSelectedChild] = useState<string>('');
  const [timetables, setTimetables] = useState<Timetable[]>([]);
  const DAYS: Timetable['dayOfWeek'][] = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  const fetchData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data: kids } = await supabase.from('students').select('*').eq('parent_id', user.id);
    const mapped = kids ? kids.map(r => mapStudent(r as Record<string, unknown>)) : [];
    setChildren(mapped);
    if (mapped.length > 0) {
      const ids = mapped.map(c => c.id);
      const firstKid = mapped[0];
      const attPromise = supabase.from('attendance_records').select('*').in('student_id', ids).order('date', { ascending: false });
      const ttPromise = firstKid.grade
        ? supabase.from('timetables').select('*').eq('grade', firstKid.grade).order('start_time')
        : Promise.resolve({ data: [] as any[] });
      const [{ data: att }, { data: ttData }] = await Promise.all([attPromise, ttPromise]);
      if (att) setRecords(att.map(r => mapRecord(r as Record<string, unknown>)));
      if (ttData) setTimetables(ttData.map((r: Record<string, unknown>) => ({
        id: String(r.id), schoolId: String(r.school_id ?? ''), grade: String(r.grade ?? ''),
        subject: String(r.subject ?? ''), teacherName: r.teacher_name ? String(r.teacher_name) : undefined,
        dayOfWeek: r.day_of_week as Timetable['dayOfWeek'],
        startTime: String(r.start_time ?? ''), endTime: String(r.end_time ?? ''),
        room: r.room ? String(r.room) : undefined, color: r.color ? String(r.color) : undefined,
      })));
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const child = selectedChild ? children.find(c => c.id === selectedChild) : children[0];
  const filtered = child ? records.filter(r => r.studentId === child.id) : records;

  const totalDays = filtered.length;
  const present = filtered.filter(r => r.status === 'present').length;
  const absent = filtered.filter(r => r.status === 'absent').length;
  const late = filtered.filter(r => r.status === 'late').length;
  const excused = filtered.filter(r => r.status === 'excused').length;
  const attendanceRate = totalDays > 0 ? Math.round(((present + late) / totalDays) * 100) : 0;

  // Current streak
  const currentStreak = useMemo(() => {
    const sorted = [...filtered].sort((a, b) => b.date.localeCompare(a.date));
    let streak = 0;
    for (const r of sorted) {
      if (r.status === 'present' || r.status === 'late') streak++;
      else break;
    }
    return streak;
  }, [filtered]);

  // Best streak
  const bestStreak = useMemo(() => {
    const sorted = [...filtered].sort((a, b) => a.date.localeCompare(b.date));
    let best = 0, cur = 0;
    for (const r of sorted) {
      if (r.status === 'present' || r.status === 'late') { cur++; best = Math.max(best, cur); }
      else cur = 0;
    }
    return best;
  }, [filtered]);

  // Pie chart data
  const pieData = useMemo(() => [
    { name: 'Present', value: present, color: '#10b981' },
    { name: 'Absent', value: absent, color: '#ef4444' },
    { name: 'Late', value: late, color: '#f59e0b' },
    { name: 'Excused', value: excused, color: '#3b82f6' },
  ].filter(d => d.value > 0), [present, absent, late, excused]);

  // Monthly trend
  const monthlyTrend = useMemo(() => {
    const groups: Record<string, { present: number; absent: number; late: number; excused: number; total: number }> = {};
    filtered.forEach(r => {
      const d = new Date(r.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!groups[key]) groups[key] = { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
      groups[key][r.status]++;
      groups[key].total++;
    });
    return Object.entries(groups)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, v]) => ({
        month: MONTHS_SHORT[parseInt(key.split('-')[1]) - 1],
        rate: v.total > 0 ? Math.round(((v.present + v.late) / v.total) * 100) : 0,
        present: v.present,
        absent: v.absent,
        late: v.late,
        excused: v.excused,
      }));
  }, [filtered]);

  // Weekly data (last 4 weeks)
  const weeklyData = useMemo(() => {
    const today = new Date();
    const weeks: { label: string; present: number; absent: number; late: number; excused: number }[] = [];
    for (let w = 3; w >= 0; w--) {
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - (w * 7 + today.getDay()));
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      const startStr = weekStart.toISOString().slice(0, 10);
      const endStr = weekEnd.toISOString().slice(0, 10);
      const weekRecords = filtered.filter(r => r.date >= startStr && r.date <= endStr);
      weeks.push({
        label: `${weekStart.getDate()} ${MONTHS_SHORT[weekStart.getMonth()]}`,
        present: weekRecords.filter(r => r.status === 'present').length,
        absent: weekRecords.filter(r => r.status === 'absent').length,
        late: weekRecords.filter(r => r.status === 'late').length,
        excused: weekRecords.filter(r => r.status === 'excused').length,
      });
    }
    return weeks;
  }, [filtered]);

  // Day of week analysis
  const dayOfWeekData = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const counts = days.map(d => ({ day: d, present: 0, absent: 0, total: 0 }));
    filtered.forEach(r => {
      const dayIdx = new Date(r.date + 'T00:00:00').getDay();
      if (dayIdx >= 1 && dayIdx <= 5) {
        const entry = counts[dayIdx - 1];
        entry.total++;
        if (r.status === 'present' || r.status === 'late') entry.present++;
        else if (r.status === 'absent') entry.absent++;
      }
    });
    return counts.map(c => ({ ...c, rate: c.total > 0 ? Math.round((c.present / c.total) * 100) : 0 }));
  }, [filtered]);

  // Multi-child comparison (radial bar)
  const childComparison = useMemo(() => {
    if (children.length <= 1) return [];
    return children.map((c, i) => {
      const cr = records.filter(r => r.studentId === c.id);
      const cp = cr.filter(r => r.status === 'present' || r.status === 'late').length;
      const pct = cr.length > 0 ? Math.round((cp / cr.length) * 100) : 0;
      return { name: c.name.split(' ')[0], rate: pct, fill: CHILD_COLORS[i % CHILD_COLORS.length], total: cr.length };
    });
  }, [children, records]);

  // Group by month for calendar tiles
  const monthlyGroups = useMemo(() => {
    const groups: Record<string, AttendanceRecord[]> = {};
    filtered.forEach(r => {
      const d = new Date(r.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    });
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [filtered]);

  // Trend indicator
  const trendUp = useMemo(() => {
    if (monthlyTrend.length < 2) return null;
    const last = monthlyTrend[monthlyTrend.length - 1].rate;
    const prev = monthlyTrend[monthlyTrend.length - 2].rate;
    return last >= prev;
  }, [monthlyTrend]);

  // Recent 5 records
  const recentRecords = filtered.slice(0, 5);

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-foreground">Attendance &amp; Timetable</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">{child ? `${child.name}'s attendance and class schedule` : 'No linked learners'}</p>
          </div>
          <div className="flex items-center gap-3">
            {activeTab === 'attendance' && trendUp !== null && (
              <div className={`flex items-center gap-1.5 text-sm font-semibold ${trendUp ? 'text-emerald-600' : 'text-red-500'}`}>
                {trendUp ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                {trendUp ? 'Improving' : 'Needs attention'}
              </div>
            )}
            {children.length > 1 && (
              <select value={selectedChild} onChange={e => setSelectedChild(e.target.value)} className="lumina-input text-sm py-1.5 max-w-[180px]">
                <option value="">First child</option>
                {children.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-xl w-fit">
          <button onClick={() => setActiveTab('attendance')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'attendance' ? 'bg-card shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
            <CalendarCheck size={16} /> Attendance
          </button>
          <button onClick={() => setActiveTab('timetable')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'timetable' ? 'bg-card shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
            <CalendarDays size={16} /> Timetable
          </button>
        </div>

        {activeTab === 'timetable' ? (
          <div className="space-y-3">
            {child && <p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{child.name}</span> — Grade {child.grade} schedule</p>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {DAYS.map(day => {
                const slots = timetables.filter(t => t.dayOfWeek === day).sort((a,b) => a.startTime.localeCompare(b.startTime));
                return (
                  <div key={day} className="lumina-card overflow-hidden">
                    <div className="bg-muted/40 px-3 py-2 border-b border-border">
                      <p className="text-xs font-bold text-foreground uppercase tracking-wider">{day}</p>
                    </div>
                    <div className="p-2 space-y-2 min-h-[100px]">
                      {slots.length === 0 && <p className="text-[11px] text-muted-foreground/50 text-center pt-3">No classes</p>}
                      {slots.map(slot => (
                        <div key={slot.id} className="rounded-lg p-2" style={{ background: (slot.color ?? '#6366f1') + '22', borderLeft: `3px solid ${slot.color ?? '#6366f1'}` }}>
                          <p className="text-xs font-bold text-foreground leading-tight">{slot.subject}</p>
                          <p className="text-[10px] text-muted-foreground">{slot.startTime.slice(0,5)}–{slot.endTime.slice(0,5)}</p>
                          {slot.teacherName && <p className="text-[10px] text-muted-foreground">{slot.teacherName}</p>}
                          {slot.room && <p className="text-[10px] text-muted-foreground/70">{slot.room}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            {timetables.length === 0 && (
              <div className="lumina-card p-10 text-center">
                <CalendarDays size={28} className="mx-auto text-muted-foreground/40 mb-2" />
                <p className="text-sm text-muted-foreground">No timetable published for {child?.name ?? 'this learner'}'s grade yet.</p>
              </div>
            )}
          </div>
        ) : child ? (
          <>
            {/* Hero Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="lumina-card p-4 text-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-transparent" />
                <div className="relative">
                  <p className={`text-3xl font-black ${attendanceRate >= 80 ? 'text-emerald-600' : attendanceRate >= 60 ? 'text-amber-600' : 'text-destructive'}`}>{attendanceRate}%</p>
                  <p className="text-[10px] font-medium text-muted-foreground mt-1 uppercase tracking-wider">Rate</p>
                </div>
              </div>
              <div className="lumina-card p-4 text-center">
                <p className="text-3xl font-black text-emerald-600">{present}</p>
                <p className="text-[10px] font-medium text-muted-foreground mt-1 uppercase tracking-wider">Present</p>
              </div>
              <div className="lumina-card p-4 text-center">
                <p className="text-3xl font-black text-red-600">{absent}</p>
                <p className="text-[10px] font-medium text-muted-foreground mt-1 uppercase tracking-wider">Absent</p>
              </div>
              <div className="lumina-card p-4 text-center">
                <p className="text-3xl font-black text-amber-600">{late}</p>
                <p className="text-[10px] font-medium text-muted-foreground mt-1 uppercase tracking-wider">Late</p>
              </div>
              <div className="lumina-card p-4 text-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-orange-500/10 to-transparent" />
                <div className="relative">
                  <Flame size={14} className="mx-auto text-orange-500 mb-0.5" />
                  <p className="text-2xl font-black text-orange-600">{currentStreak}</p>
                  <p className="text-[10px] font-medium text-muted-foreground mt-0.5 uppercase tracking-wider">Streak</p>
                </div>
              </div>
              <div className="lumina-card p-4 text-center">
                <Target size={14} className="mx-auto text-primary mb-0.5" />
                <p className="text-2xl font-black text-primary">{bestStreak}</p>
                <p className="text-[10px] font-medium text-muted-foreground mt-0.5 uppercase tracking-wider">Best Streak</p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="lumina-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <CalendarCheck size={16} className="text-primary" /> Attendance Overview
                </h2>
                <span className="text-xs text-muted-foreground">{present + late} of {totalDays} days</span>
              </div>
              <div className="h-5 rounded-full bg-muted/50 overflow-hidden flex">
                {totalDays > 0 && (
                  <>
                    <div className="h-full bg-emerald-500 transition-all duration-700" style={{ width: `${(present / totalDays) * 100}%` }} title={`Present: ${present}`} />
                    <div className="h-full bg-amber-500 transition-all duration-700" style={{ width: `${(late / totalDays) * 100}%` }} title={`Late: ${late}`} />
                    <div className="h-full bg-blue-500 transition-all duration-700" style={{ width: `${(excused / totalDays) * 100}%` }} title={`Excused: ${excused}`} />
                    <div className="h-full bg-red-500 transition-all duration-700" style={{ width: `${(absent / totalDays) * 100}%` }} title={`Absent: ${absent}`} />
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-4 mt-3 text-xs text-muted-foreground">
                {[['Present', 'bg-emerald-500', present], ['Late', 'bg-amber-500', late], ['Excused', 'bg-blue-500', excused], ['Absent', 'bg-red-500', absent]].map(([label, color, count]) => (
                  <span key={String(label)} className="flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${color}`} />
                    {label}: {count}
                  </span>
                ))}
              </div>
              {attendanceRate < 80 && totalDays > 0 && (
                <div className="mt-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                  <p className="text-sm text-amber-700 dark:text-amber-400">⚠️ Attendance is below the 80% minimum requirement. Please ensure consistent school attendance.</p>
                </div>
              )}
            </div>

            {/* Multi-child comparison cards */}
            {children.length > 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {children.map((c, i) => {
                  const cr = records.filter(r => r.studentId === c.id);
                  const cp = cr.filter(r => r.status === 'present' || r.status === 'late').length;
                  const pct = cr.length > 0 ? Math.round((cp / cr.length) * 100) : 0;
                  const cAbsent = cr.filter(r => r.status === 'absent').length;
                  const cLate = cr.filter(r => r.status === 'late').length;
                  const isSelected = (selectedChild || children[0]?.id) === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setSelectedChild(c.id)}
                      className={`lumina-card p-4 cursor-pointer transition-all hover:shadow-lg hover:-translate-y-0.5 ${isSelected ? 'ring-2 ring-primary shadow-md' : ''}`}
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm" style={{ backgroundColor: CHILD_COLORS[i % CHILD_COLORS.length] }}>
                          {c.name.charAt(0)}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-bold text-foreground">{c.name}</p>
                          <p className="text-xs text-muted-foreground">Grade {c.grade} · {cr.length} days</p>
                        </div>
                        <p className={`text-xl font-black ${pct >= 80 ? 'text-emerald-600' : pct >= 60 ? 'text-amber-600' : 'text-red-600'}`}>{pct}%</p>
                      </div>
                      <div className="h-2 rounded-full bg-muted/50 overflow-hidden flex">
                        {cr.length > 0 && (
                          <>
                            <div className="h-full bg-emerald-500" style={{ width: `${(cp / cr.length) * 100}%` }} />
                            <div className="h-full bg-amber-500" style={{ width: `${(cLate / cr.length) * 100}%` }} />
                            <div className="h-full bg-red-500" style={{ width: `${(cAbsent / cr.length) * 100}%` }} />
                          </>
                        )}
                      </div>
                      <div className="flex gap-3 mt-2 text-[10px] text-muted-foreground">
                        <span>{cp - cLate} present</span>
                        <span>{cLate} late</span>
                        <span>{cAbsent} absent</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Pie Chart */}
              <div className="lumina-card p-5">
                <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <BarChart2 size={14} className="text-primary" /> Status Breakdown
                </h2>
                {pieData.length > 0 ? (
                  <div className="flex items-center gap-4">
                    <div className="w-40 h-40 flex-shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={pieData} cx="50%" cy="50%" innerRadius={35} outerRadius={65} paddingAngle={3} dataKey="value" stroke="none">
                            {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                          </Pie>
                          <Tooltip formatter={(value: number) => [`${value} days`, '']}
                            contentStyle={{ background: 'var(--color-card, #fff)', border: '1px solid var(--color-border, #e5e7eb)', borderRadius: '8px', fontSize: '12px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-2 flex-1">
                      {pieData.map(d => (
                        <div key={d.name} className="flex items-center justify-between">
                          <span className="flex items-center gap-2 text-sm text-foreground">
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                            {d.name}
                          </span>
                          <span className="text-sm font-bold text-foreground">{d.value} <span className="text-muted-foreground font-normal text-xs">({totalDays > 0 ? Math.round((d.value / totalDays) * 100) : 0}%)</span></span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">No data yet</p>
                )}
              </div>

              {/* Day of Week Analysis */}
              <div className="lumina-card p-5">
                <h2 className="text-sm font-semibold text-foreground mb-4">Day of Week Analysis</h2>
                {dayOfWeekData.some(d => d.total > 0) ? (
                  <ResponsiveContainer width="100%" height={170}>
                    <BarChart data={dayOfWeekData} barSize={28}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #e5e7eb)" />
                      <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground, #6b7280)' }} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--color-muted-foreground, #6b7280)' }} unit="%" domain={[0, 100]} />
                      <Tooltip formatter={(value: number) => [`${value}%`, 'Rate']}
                        contentStyle={{ background: 'var(--color-card, #fff)', border: '1px solid var(--color-border, #e5e7eb)', borderRadius: '8px', fontSize: '12px' }} />
                      <Bar dataKey="rate" radius={[6, 6, 0, 0]}>
                        {dayOfWeekData.map((entry, i) => (
                          <Cell key={i} fill={entry.rate >= 80 ? '#10b981' : entry.rate >= 60 ? '#f59e0b' : '#ef4444'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">No data yet</p>
                )}
              </div>
            </div>

            {/* Monthly Trend */}
            {monthlyTrend.length > 0 && (
              <div className="lumina-card p-5">
                <h2 className="text-sm font-semibold text-foreground mb-4">Monthly Attendance Trend</h2>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={monthlyTrend}>
                    <defs>
                      <linearGradient id="parentRateGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #e5e7eb)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground, #6b7280)' }} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--color-muted-foreground, #6b7280)' }} unit="%" domain={[0, 100]} />
                    <Tooltip contentStyle={{ background: 'var(--color-card, #fff)', border: '1px solid var(--color-border, #e5e7eb)', borderRadius: '8px', fontSize: '12px' }} />
                    <Area type="monotone" dataKey="rate" stroke="#10b981" strokeWidth={2.5} fill="url(#parentRateGrad)" name="Attendance Rate" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Weekly Breakdown */}
            {weeklyData.some(w => w.present + w.absent + w.late + w.excused > 0) && (
              <div className="lumina-card p-5">
                <h2 className="text-sm font-semibold text-foreground mb-4">Last 4 Weeks</h2>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={weeklyData} barSize={20}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #e5e7eb)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground, #6b7280)' }} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--color-muted-foreground, #6b7280)' }} allowDecimals={false} />
                    <Tooltip contentStyle={{ background: 'var(--color-card, #fff)', border: '1px solid var(--color-border, #e5e7eb)', borderRadius: '8px', fontSize: '12px' }} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="present" stackId="a" fill="#10b981" name="Present" />
                    <Bar dataKey="late" stackId="a" fill="#f59e0b" name="Late" />
                    <Bar dataKey="excused" stackId="a" fill="#3b82f6" name="Excused" />
                    <Bar dataKey="absent" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} name="Absent" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Recent Activity + Monthly Calendar Tiles */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Recent Activity */}
              <div className="lumina-card p-5">
                <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Calendar size={14} className="text-primary" /> Recent Activity
                </h2>
                {recentRecords.length > 0 ? (
                  <div className="space-y-2">
                    {recentRecords.map(r => {
                      const cfg = STATUS_CFG[r.status];
                      const Icon = cfg.icon;
                      return (
                        <div key={r.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/30 transition-colors">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${cfg.color}`}>
                            <Icon size={14} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground capitalize">{r.status}</p>
                            <p className="text-[10px] text-muted-foreground">{new Date(r.date + 'T00:00:00').toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
                          </div>
                          {r.note && <p className="text-[10px] text-muted-foreground truncate max-w-[100px]">{r.note}</p>}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">No records yet</p>
                )}
              </div>

              {/* Monthly History Tiles */}
              <div className="lg:col-span-2 lumina-card p-5">
                <h2 className="text-sm font-semibold text-foreground mb-4">Monthly History</h2>
                {monthlyGroups.length > 0 ? (
                  <div className="space-y-5 max-h-[400px] overflow-y-auto pr-1">
                    {monthlyGroups.map(([month, items]) => {
                      const d = new Date(month + '-01');
                      const label = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
                      const mPresent = items.filter(r => r.status === 'present').length;
                      const mLate = items.filter(r => r.status === 'late').length;
                      const mRate = items.length > 0 ? Math.round(((mPresent + mLate) / items.length) * 100) : 0;
                      return (
                        <div key={month}>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-semibold text-foreground">{label}</span>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                              mRate >= 80 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400'
                            }`}>{mRate}%</span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {items.sort((a, b) => a.date.localeCompare(b.date)).map(r => {
                              const cfg = STATUS_CFG[r.status];
                              const day = new Date(r.date).getDate();
                              return (
                                <div
                                  key={r.id}
                                  title={`${r.date} — ${cfg.label}${r.note ? `: ${r.note}` : ''}`}
                                  className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold cursor-default transition-transform hover:scale-110 ${cfg.color}`}
                                >
                                  {day}
                                </div>
                              );
                            })}
                          </div>
                          <div className="flex flex-wrap gap-3 mt-2 text-[10px] text-muted-foreground">
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Present ({mPresent})</span>
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> Absent ({items.filter(r => r.status === 'absent').length})</span>
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Late ({mLate})</span>
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" /> Excused ({items.filter(r => r.status === 'excused').length})</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-6">No attendance records found yet.</p>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="lumina-card p-12 text-center">
            <Users size={32} className="mx-auto text-muted-foreground/40 mb-2" />
            <p className="text-sm text-muted-foreground">No linked learners found. Contact administration to link your child.</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ParentAttendance;
