import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  CalendarCheck, Loader2, CheckCircle, XCircle, Clock, AlertTriangle,
  TrendingUp, TrendingDown, Flame, Target, Calendar, CalendarDays, ScanLine, Camera,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend,
} from 'recharts';
import { Html5Qrcode } from 'html5-qrcode';
import type { AttendanceRecord, Timetable } from '@/types';

function mapRecord(r: Record<string, unknown>): AttendanceRecord {
  return {
    id: String(r.id),
    studentId: String(r.student_id),
    date: String(r.date),
    status: r.status as AttendanceRecord['status'],
    note: String(r.note ?? ''),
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

const LearnerAttendance = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'attendance' | 'timetable' | 'scan'>('attendance');
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [timetables, setTimetables] = useState<Timetable[]>([]);
  const [studentGrade, setStudentGrade] = useState('');
  const [studentInfo, setStudentInfo] = useState<{ id: string; grade: string; school_id: string } | null>(null);

  // QR Scanner state
  const [scanning, setScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<'idle' | 'scanning' | 'success' | 'already' | 'error'>('idle');
  const [scanMessage, setScanMessage] = useState('');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanRegionId = 'qr-reader';

  const DAYS: Timetable['dayOfWeek'][] = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  const fetchRecords = useCallback(async () => {
    if (!user?.id || !user.email) return;
    setLoading(true);
    const { data: students } = await supabase.from('students').select('id, grade, school_id').ilike('email', user.email);
    if (students && students.length > 0) {
      const ids = students.map(s => s.id);
      const grade = String(students[0].grade ?? '');
      setStudentGrade(grade);
      setStudentInfo({ id: String(students[0].id), grade, school_id: String(students[0].school_id ?? '') });
      const attPromise = supabase.from('attendance_records').select('*').in('student_id', ids).order('date', { ascending: false });
      const ttPromise = grade
        ? supabase.from('timetables').select('*').eq('grade', grade).order('start_time')
        : Promise.resolve({ data: [] as any[] });
      const [{ data }, { data: ttData }] = await Promise.all([attPromise, ttPromise]);
      if (data) setRecords(data.map(r => mapRecord(r as Record<string, unknown>)));
      if (ttData) setTimetables(ttData.map((r: Record<string, unknown>) => ({
        id: String(r.id), schoolId: String(r.school_id ?? ''), grade: String(r.grade ?? ''),
        subject: String(r.subject ?? ''), teacherName: r.teacher_name ? String(r.teacher_name) : undefined,
        dayOfWeek: r.day_of_week as Timetable['dayOfWeek'],
        startTime: String(r.start_time ?? ''), endTime: String(r.end_time ?? ''),
        room: r.room ? String(r.room) : undefined, color: r.color ? String(r.color) : undefined,
      })));
    }
    setLoading(false);
  }, [user?.id, user?.email]);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  // ─── QR Scanner Logic ───
  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try { await scannerRef.current.stop(); } catch { /* already stopped */ }
      try { scannerRef.current.clear(); } catch { /* ignore */ }
      scannerRef.current = null;
    }
    setScanning(false);
  }, []);

  const processQrResult = useCallback(async (decodedText: string) => {
    await stopScanner();

    // Parse the URL from QR
    let url: URL;
    try {
      url = new URL(decodedText);
    } catch {
      setScanStatus('error');
      setScanMessage('Invalid QR code. This doesn\'t look like an attendance code.');
      return;
    }

    const schoolId = url.searchParams.get('school') || '';
    const grade = url.searchParams.get('grade') || '';
    const date = url.searchParams.get('date') || '';
    const session = url.searchParams.get('session') || '';
    const token = url.searchParams.get('token') || '';

    // Validate token
    const expectedToken = btoa(`${schoolId}-${grade}-${date}-${session}`);
    if (token !== expectedToken || !grade || !date) {
      setScanStatus('error');
      setScanMessage('Invalid QR code. Please ask your teacher to generate a new one.');
      return;
    }

    // Check date
    const qrDate = new Date(date);
    const today = new Date();
    const diffDays = Math.abs((today.getTime() - qrDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 1) {
      setScanStatus('error');
      setScanMessage('This QR code has expired. Ask your teacher for today\'s code.');
      return;
    }

    try {
      if (!studentInfo) {
        setScanStatus('error');
        setScanMessage('Student profile not loaded yet. Go back to the Attendance tab and try again.');
        return;
      }

      if (schoolId && studentInfo.school_id !== schoolId) {
        setScanStatus('error');
        setScanMessage('This QR code is for a different school.');
        return;
      }

      const effectiveSchoolId = schoolId || studentInfo.school_id;
      if (String(studentInfo.grade) !== String(grade)) {
        setScanStatus('error');
        setScanMessage(`This QR is for Grade ${grade}, but you are in Grade ${studentInfo.grade}.`);
        return;
      }

      const { data: existing } = await supabase
        .from('attendance_records')
        .select('id')
        .eq('student_id', studentInfo.id)
        .eq('date', date)
        .maybeSingle();

      if (existing) {
        setScanStatus('already');
        setScanMessage('Your attendance was already recorded for today.');
        return;
      }

      const { error } = await supabase.from('attendance_records').insert({
        student_id: studentInfo.id,
        school_id: effectiveSchoolId,
        date,
        status: 'present',
        note: `Marked via QR scan (${session} session)`,
      });

      if (error) throw error;

      setScanStatus('success');
      setScanMessage(`Attendance marked for ${new Date(date).toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}`);
      fetchRecords(); // refresh records
    } catch {
      setScanStatus('error');
      setScanMessage('Something went wrong. Please try again.');
    }
  }, [studentInfo, stopScanner, fetchRecords]);

  const startScanner = useCallback(async () => {
    setScanStatus('scanning');
    setScanMessage('');
    setScanning(true);

    // Give DOM time to render the container
    await new Promise(r => setTimeout(r, 300));

    try {
      const html5Qr = new Html5Qrcode(scanRegionId);
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => { processQrResult(decodedText); },
        () => { /* ignore scan failures */ },
      );
    } catch {
      setScanStatus('error');
      setScanMessage('Camera access denied. Please allow camera permission and try again.');
      setScanning(false);
    }
  }, [processQrResult]);

  // Cleanup on unmount or tab change
  useEffect(() => {
    if (activeTab !== 'scan') { stopScanner(); }
    return () => { stopScanner(); };
  }, [activeTab, stopScanner]);

  const totalDays = records.length;
  const present = records.filter(r => r.status === 'present').length;
  const absent = records.filter(r => r.status === 'absent').length;
  const late = records.filter(r => r.status === 'late').length;
  const excused = records.filter(r => r.status === 'excused').length;
  const attendanceRate = totalDays > 0 ? Math.round(((present + late) / totalDays) * 100) : 0;

  // Current streak calculation
  const currentStreak = useMemo(() => {
    const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
    let streak = 0;
    for (const r of sorted) {
      if (r.status === 'present' || r.status === 'late') streak++;
      else break;
    }
    return streak;
  }, [records]);

  // Best streak
  const bestStreak = useMemo(() => {
    const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
    let best = 0, cur = 0;
    for (const r of sorted) {
      if (r.status === 'present' || r.status === 'late') { cur++; best = Math.max(best, cur); }
      else cur = 0;
    }
    return best;
  }, [records]);

  // Pie chart data
  const pieData = useMemo(() => [
    { name: 'Present', value: present, color: '#10b981' },
    { name: 'Absent', value: absent, color: '#ef4444' },
    { name: 'Late', value: late, color: '#f59e0b' },
    { name: 'Excused', value: excused, color: '#3b82f6' },
  ].filter(d => d.value > 0), [present, absent, late, excused]);

  // Monthly trend data for area chart
  const monthlyTrend = useMemo(() => {
    const groups: Record<string, { present: number; absent: number; late: number; excused: number; total: number }> = {};
    records.forEach(r => {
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
  }, [records]);

  // Weekly bar chart (last 4 weeks)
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
      const weekRecords = records.filter(r => r.date >= startStr && r.date <= endStr);
      weeks.push({
        label: `${weekStart.getDate()} ${MONTHS_SHORT[weekStart.getMonth()]}`,
        present: weekRecords.filter(r => r.status === 'present').length,
        absent: weekRecords.filter(r => r.status === 'absent').length,
        late: weekRecords.filter(r => r.status === 'late').length,
        excused: weekRecords.filter(r => r.status === 'excused').length,
      });
    }
    return weeks;
  }, [records]);

  // Day of week analysis
  const dayOfWeekData = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const counts = days.map(d => ({ day: d, present: 0, absent: 0, total: 0 }));
    records.forEach(r => {
      const dayIdx = new Date(r.date + 'T00:00:00').getDay();
      if (dayIdx >= 1 && dayIdx <= 5) {
        const entry = counts[dayIdx - 1];
        entry.total++;
        if (r.status === 'present' || r.status === 'late') entry.present++;
        else if (r.status === 'absent') entry.absent++;
      }
    });
    return counts.map(c => ({ ...c, rate: c.total > 0 ? Math.round((c.present / c.total) * 100) : 0 }));
  }, [records]);

  // Group by month for calendar tiles
  const monthlyGroups = useMemo(() => {
    const groups: Record<string, AttendanceRecord[]> = {};
    records.forEach(r => {
      const d = new Date(r.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    });
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [records]);

  // Recent 5 records
  const recentRecords = records.slice(0, 5);

  // Trend indicator
  const trendUp = useMemo(() => {
    if (monthlyTrend.length < 2) return null;
    const last = monthlyTrend[monthlyTrend.length - 1].rate;
    const prev = monthlyTrend[monthlyTrend.length - 2].rate;
    return last >= prev;
  }, [monthlyTrend]);

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground">Attendance &amp; Timetable</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">Your attendance record and class schedule</p>
          </div>
          {activeTab === 'attendance' && trendUp !== null && (
            <div className={`flex items-center gap-1.5 text-sm font-semibold ${trendUp ? 'text-emerald-600' : 'text-red-500'}`}>
              {trendUp ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
              {trendUp ? 'Improving' : 'Needs attention'}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-xl w-fit">
          <button onClick={() => setActiveTab('scan')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'scan' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground hover:text-foreground'}`}>
            <ScanLine size={16} /> Scan QR
          </button>
          <button onClick={() => setActiveTab('attendance')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'attendance' ? 'bg-card shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
            <CalendarCheck size={16} /> Attendance
          </button>
          <button onClick={() => setActiveTab('timetable')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'timetable' ? 'bg-card shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
            <CalendarDays size={16} /> Timetable
          </button>
        </div>

        {activeTab === 'scan' ? (
          <div className="max-w-md mx-auto space-y-4">
            <div className="lumina-card p-6 text-center">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
                <ScanLine size={28} className="text-white" />
              </div>
              <h2 className="text-base font-bold text-foreground mb-1">Scan Attendance QR</h2>
              <p className="text-xs text-muted-foreground mb-5">Point your camera at the QR code displayed by your teacher</p>

              {/* Scanner viewport */}
              {scanning && scanStatus === 'scanning' && (
                <div className="mb-4 rounded-xl overflow-hidden border-2 border-primary/30 bg-black">
                  <div id={scanRegionId} style={{ width: '100%' }} />
                </div>
              )}

              {/* Start / Reset button */}
              {!scanning && scanStatus === 'idle' && (
                <button onClick={startScanner} className="lumina-btn-primary mx-auto text-sm">
                  <Camera size={18} /> Open Camera & Scan
                </button>
              )}

              {scanning && scanStatus === 'scanning' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-2 text-sm text-primary">
                    <Loader2 size={16} className="animate-spin" /> Looking for QR code...
                  </div>
                  <button onClick={stopScanner} className="lumina-btn-secondary mx-auto text-xs">
                    Cancel
                  </button>
                </div>
              )}

              {/* Success state */}
              {scanStatus === 'success' && (
                <div className="space-y-4 py-2">
                  <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                    <CheckCircle size={40} className="text-emerald-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-emerald-700 dark:text-emerald-400">You're Checked In!</h3>
                    <p className="text-sm text-muted-foreground mt-1">{scanMessage}</p>
                  </div>
                  <button onClick={() => { setScanStatus('idle'); setScanMessage(''); }} className="lumina-btn-secondary mx-auto text-xs mt-2">
                    Scan Again
                  </button>
                </div>
              )}

              {/* Already marked */}
              {scanStatus === 'already' && (
                <div className="space-y-4 py-2">
                  <div className="w-20 h-20 mx-auto rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                    <CheckCircle size={40} className="text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-blue-700 dark:text-blue-400">Already Checked In</h3>
                    <p className="text-sm text-muted-foreground mt-1">{scanMessage}</p>
                  </div>
                  <button onClick={() => { setScanStatus('idle'); setScanMessage(''); }} className="lumina-btn-secondary mx-auto text-xs mt-2">
                    Scan Again
                  </button>
                </div>
              )}

              {/* Error state */}
              {scanStatus === 'error' && (
                <div className="space-y-4 py-2">
                  <div className="w-20 h-20 mx-auto rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                    <XCircle size={40} className="text-red-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-red-700 dark:text-red-400">Scan Failed</h3>
                    <p className="text-sm text-muted-foreground mt-1">{scanMessage}</p>
                  </div>
                  <button onClick={() => { setScanStatus('idle'); setScanMessage(''); }} className="lumina-btn-primary mx-auto text-xs mt-2">
                    Try Again
                  </button>
                </div>
              )}
            </div>

            {/* How it works */}
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-2">How it works</p>
              <ol className="text-xs text-blue-700/80 dark:text-blue-400/80 space-y-1 list-decimal list-inside leading-relaxed">
                <li>Tap <strong>"Open Camera & Scan"</strong></li>
                <li>Allow camera access if prompted</li>
                <li>Point your camera at the QR code on the board or teacher's screen</li>
                <li>Your attendance is marked automatically</li>
              </ol>
            </div>
          </div>
        ) : activeTab === 'timetable' ? (
          <div className="space-y-3">
            {studentGrade && <p className="text-sm text-muted-foreground">Grade <span className="font-semibold text-foreground">{studentGrade}</span> schedule</p>}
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
                <p className="text-sm text-muted-foreground">No timetable published for your grade yet.</p>
              </div>
            )}
          </div>
        ) : (
          <>
        {/* Hero Stats Row */}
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
              <CalendarCheck size={16} className="text-primary" /> Attendance Progress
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
              <p className="text-sm text-amber-700 dark:text-amber-400">⚠️ Your attendance is below the 80% minimum requirement. Please aim for consistent attendance.</p>
            </div>
          )}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Pie Chart - Status Breakdown */}
          <div className="lumina-card p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Status Breakdown</h2>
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

        {/* Monthly Trend - Area Chart */}
        {monthlyTrend.length > 0 && (
          <div className="lumina-card p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Monthly Attendance Trend</h2>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={monthlyTrend}>
                <defs>
                  <linearGradient id="rateGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #e5e7eb)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--color-muted-foreground, #6b7280)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--color-muted-foreground, #6b7280)' }} unit="%" domain={[0, 100]} />
                <Tooltip contentStyle={{ background: 'var(--color-card, #fff)', border: '1px solid var(--color-border, #e5e7eb)', borderRadius: '8px', fontSize: '12px' }} />
                <Area type="monotone" dataKey="rate" stroke="#10b981" strokeWidth={2.5} fill="url(#rateGrad)" name="Attendance Rate" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Weekly Breakdown Bar Chart */}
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
                <Bar dataKey="present" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} name="Present" />
                <Bar dataKey="late" stackId="a" fill="#f59e0b" name="Late" />
                <Bar dataKey="excused" stackId="a" fill="#3b82f6" name="Excused" />
                <Bar dataKey="absent" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} name="Absent" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Recent Activity + Calendar Tiles */}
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

          {/* Monthly Calendar Tiles */}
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
        )}
      </div>
    </DashboardLayout>
  );
};

export default LearnerAttendance;
