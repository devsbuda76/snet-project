import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { CheckCircle, XCircle, Loader2, LogIn, GraduationCap } from 'lucide-react';

/**
 * Public-facing page opened when a student scans an attendance QR code.
 * URL: /mark-attendance?school=X&grade=Y&date=Z&session=S&token=T
 */
const MarkAttendance = () => {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const [status, setStatus] = useState<'loading' | 'success' | 'already' | 'error' | 'login'>('loading');
  const [message, setMessage] = useState('');
  const [studentName, setStudentName] = useState('');

  const school = params.get('school') || '';
  const grade = params.get('grade') || '';
  const date = params.get('date') || '';
  const session = params.get('session') || '';
  const token = params.get('token') || '';

  useEffect(() => {
    if (!user) {
      setStatus('login');
      return;
    }
    markAttendance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const markAttendance = async () => {
    setStatus('loading');

    // Validate token
    const expectedToken = btoa(`${school}-${grade}-${date}-${session}`);
    if (token !== expectedToken || !grade || !date) {
      setStatus('error');
      setMessage('Invalid QR code. Please ask your teacher to generate a new one.');
      return;
    }

    // Check date is today (allow 1 day tolerance)
    const qrDate = new Date(date);
    const today = new Date();
    const diffDays = Math.abs((today.getTime() - qrDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 1) {
      setStatus('error');
      setMessage('This QR code has expired. Please ask your teacher for today\'s code.');
      return;
    }

    try {
      // Find student by email
      const { data: studentData } = await supabase
        .from('students')
        .select('id, name, grade, school_id')
        .ilike('email', user!.email || '')
        .single();

      if (!studentData) {
        setStatus('error');
        setMessage('Student profile not found. Make sure you\'re logged in with your school email.');
        return;
      }

      setStudentName(studentData.name);

      // Verify same school and grade
      if (studentData.school_id !== school) {
        setStatus('error');
        setMessage('This QR code is for a different school.');
        return;
      }
      if (String(studentData.grade) !== String(grade)) {
        setStatus('error');
        setMessage(`This QR code is for Grade ${grade}, but you are in Grade ${studentData.grade}.`);
        return;
      }

      // Check if already marked
      const { data: existing } = await supabase
        .from('attendance_records')
        .select('id')
        .eq('student_id', studentData.id)
        .eq('date', date)
        .maybeSingle();

      if (existing) {
        setStatus('already');
        setMessage('Your attendance has already been recorded for today.');
        return;
      }

      // Mark present
      const { error } = await supabase.from('attendance_records').insert({
        student_id: studentData.id,
        school_id: school,
        date,
        status: 'present',
        note: `Marked via QR scan (${session} session)`,
      });

      if (error) throw error;

      setStatus('success');
      setMessage(`Attendance marked for ${new Date(date).toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`);
    } catch (err: unknown) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    }
  };

  const sessionLabel = session.charAt(0).toUpperCase() + session.slice(1);
  const dateLabel = date ? new Date(date).toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50 via-background to-blue-50 dark:from-violet-950/20 dark:via-background dark:to-blue-950/20 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
            <GraduationCap size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Attendance Check-In</h1>
          {grade && <p className="text-sm text-muted-foreground mt-1">Grade {grade} · {sessionLabel} Session</p>}
          {dateLabel && <p className="text-xs text-muted-foreground">{dateLabel}</p>}
        </div>

        {/* Status Card */}
        <div className="lumina-card p-8 text-center">
          {status === 'loading' && (
            <div className="space-y-4">
              <Loader2 size={48} className="mx-auto text-primary animate-spin" />
              <p className="text-sm text-muted-foreground">Marking your attendance...</p>
            </div>
          )}

          {status === 'success' && (
            <div className="space-y-4">
              <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                <CheckCircle size={40} className="text-emerald-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-emerald-700 dark:text-emerald-400">You're Checked In!</h2>
                {studentName && <p className="text-sm text-foreground mt-1 font-medium">{studentName}</p>}
                <p className="text-sm text-muted-foreground mt-2">{message}</p>
              </div>
            </div>
          )}

          {status === 'already' && (
            <div className="space-y-4">
              <div className="w-20 h-20 mx-auto rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <CheckCircle size={40} className="text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-blue-700 dark:text-blue-400">Already Checked In</h2>
                {studentName && <p className="text-sm text-foreground mt-1 font-medium">{studentName}</p>}
                <p className="text-sm text-muted-foreground mt-2">{message}</p>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4">
              <div className="w-20 h-20 mx-auto rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <XCircle size={40} className="text-red-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-red-700 dark:text-red-400">Unable to Check In</h2>
                <p className="text-sm text-muted-foreground mt-2">{message}</p>
              </div>
            </div>
          )}

          {status === 'login' && (
            <div className="space-y-4">
              <div className="w-20 h-20 mx-auto rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <LogIn size={40} className="text-amber-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground">Login Required</h2>
                <p className="text-sm text-muted-foreground mt-2">You need to log in with your school account to mark attendance.</p>
              </div>
              <Link
                to={`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`}
                className="lumina-btn-primary mt-4 inline-flex"
              >
                <LogIn size={16} /> Log In to Continue
              </Link>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="text-center mt-6">
          <Link to="/" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
            Snet Learning Hub
          </Link>
        </div>
      </div>
    </div>
  );
};

export default MarkAttendance;
