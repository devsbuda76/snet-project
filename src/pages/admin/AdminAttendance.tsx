import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/shared/StatCard';
import { useAttendance, useStudents, useTimetables, useTeachers } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import {
  CalendarCheck, Loader2, Users, CheckCircle, XCircle, Clock, AlertTriangle,
  ChevronLeft, ChevronRight, Save, Trash2, Eraser, CheckCircle2, AlertCircle,
  CalendarDays, Plus, Edit2, X, QrCode, Download, Printer,
} from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { AttendanceRecord, Student, Timetable } from '@/types';

const STATUS_OPTIONS: { value: AttendanceRecord['status']; label: string; icon: typeof CheckCircle; color: string }[] = [
  { value: 'present', label: 'Present', icon: CheckCircle, color: 'text-emerald-600 bg-emerald-100' },
  { value: 'absent', label: 'Absent', icon: XCircle, color: 'text-red-600 bg-red-100' },
  { value: 'late', label: 'Late', icon: Clock, color: 'text-amber-600 bg-amber-100' },
  { value: 'excused', label: 'Excused', icon: AlertTriangle, color: 'text-blue-600 bg-blue-100' },
];

/* ─── QR Code Attendance Tab Component ─── */

function QRCodeAttendanceTab({ grades, schoolId, schoolName }: { grades: string[]; schoolId?: string; schoolName?: string }) {
  const [qrGrade, setQrGrade] = useState(grades[0] ?? '');
  const [qrDate, setQrDate] = useState(formatDateISO(new Date()));
  const [qrSession, setQrSession] = useState('morning');
  const qrRef = useRef<HTMLDivElement>(null);

  const safeSchoolId = schoolId || '';
  const qrToken = btoa(`${safeSchoolId}-${qrGrade}-${qrDate}-${qrSession}`);
  const qrPayload = `https://snetlearninghub.site/mark-attendance?school=${encodeURIComponent(safeSchoolId)}&grade=${encodeURIComponent(qrGrade)}&date=${encodeURIComponent(qrDate)}&session=${encodeURIComponent(qrSession)}&token=${encodeURIComponent(qrToken)}`;

  const handlePrint = () => {
    if (!qrRef.current) return;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>Attendance QR - Grade ${qrGrade}</title>
<style>body{font-family:sans-serif;text-align:center;padding:40px}h1{font-size:24px;margin-bottom:8px}p{color:#666;font-size:14px;margin:4px 0}
.qr{margin:30px auto}@media print{button{display:none}}</style></head><body>
<h1>${schoolName || 'Snet Learning Hub'}</h1>
<p>Attendance QR Code</p>
<p><strong>Grade ${qrGrade}</strong> &middot; ${new Date(qrDate).toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} &middot; ${qrSession.charAt(0).toUpperCase() + qrSession.slice(1)} Session</p>
<div class="qr">${qrRef.current.innerHTML}</div>
<p style="margin-top:24px;font-size:12px;color:#999;">Scan this code with your phone to mark attendance</p>
<button onclick="window.print()" style="margin-top:16px;padding:8px 24px;border:1px solid #ccc;border-radius:6px;cursor:pointer;">Print</button>
</body></html>`);
    w.document.close();
  };

  const handleDownload = () => {
    const svg = qrRef.current?.querySelector('svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 600;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      ctx?.drawImage(img, 0, 0, 600, 600);
      const link = document.createElement('a');
      link.download = `attendance-qr-grade${qrGrade}-${qrDate}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
  };

  return (
    <div className="space-y-6">
      <div className="lumina-card p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
            <QrCode size={20} className="text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">QR Code Attendance</h2>
            <p className="text-xs text-muted-foreground">Generate a QR code for students to scan and mark attendance</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Settings */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Grade</label>
              <select
                value={qrGrade}
                onChange={e => setQrGrade(e.target.value)}
                className="lumina-input text-sm w-full"
              >
                {grades.map(g => (
                  <option key={g} value={g}>Grade {g}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Date</label>
              <input
                type="date"
                value={qrDate}
                onChange={e => setQrDate(e.target.value)}
                className="lumina-input text-sm w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Session</label>
              <div className="flex gap-2">
                {['morning', 'afternoon'].map(s => (
                  <button
                    key={s}
                    onClick={() => setQrSession(s)}
                    className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium border transition-all ${
                      qrSession === s
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'border-border text-muted-foreground hover:border-primary/50'
                    }`}
                  >
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-4">
              <button onClick={handlePrint} className="lumina-btn-secondary flex items-center gap-2 text-sm flex-1">
                <Printer size={15} /> Print QR
              </button>
              <button onClick={handleDownload} className="lumina-btn-primary flex items-center gap-2 text-sm flex-1">
                <Download size={15} /> Download
              </button>
            </div>

            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
              <p className="text-xs text-blue-700 dark:text-blue-400 leading-relaxed">
                <strong>How it works:</strong> Print or display this QR code in class. Students scan it with their phone camera to confirm their attendance for the day.
              </p>
            </div>
          </div>

          {/* QR Preview */}
          <div className="flex flex-col items-center justify-center">
            <div className="bg-white p-6 rounded-2xl shadow-lg border border-border/60" ref={qrRef}>
              <QRCodeSVG
                value={qrPayload}
                size={220}
                level="H"
                includeMargin
                bgColor="#ffffff"
                fgColor="#000000"
              />
            </div>
            <div className="mt-4 text-center">
              <p className="text-sm font-semibold text-foreground">Grade {qrGrade}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(qrDate).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                {' · '}{qrSession.charAt(0).toUpperCase() + qrSession.slice(1)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatDateISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const AttendancePanel = () => {
  const { school, user } = useAuth();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'register' | 'timetable' | 'qrcode'>('register');
  const [selectedDate, setSelectedDate] = useState(formatDateISO(new Date()));
  const [gradeFilter, setGradeFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  // Feedback toast state
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 3500);
  };

  // Confirm dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    description: string;
    variant: 'danger' | 'warning';
    onConfirm: () => void;
  }>({ open: false, title: '', description: '', variant: 'danger', onConfirm: () => {} });

  const { data: allAttendance, loading: attLoading, refetch } = useAttendance();
  const { data: students, loading: studLoading } = useStudents();
  const { data: timetables, loading: ttLoading, refetch: refetchTT } = useTimetables();
  const { data: teachers } = useTeachers();
  const loading = attLoading || studLoading;

  // Local draft state keyed by studentId
  const [draft, setDraft] = useState<Record<string, { status: AttendanceRecord['status']; note: string }>>({});

  const grades = useMemo(() => {
    const g = new Set(students.filter(s => s.status === 'active').map(s => s.grade).filter(Boolean));
    return Array.from(g).sort((a, b) => parseInt(a) - parseInt(b));
  }, [students]);

  const activeStudents = useMemo(() => {
    let list = students.filter(s => s.status === 'active');
    if (gradeFilter) list = list.filter(s => s.grade === gradeFilter);
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [students, gradeFilter]);

  // Records for the selected date
  const dayRecords = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    allAttendance
      .filter(a => a.date === selectedDate)
      .forEach(a => map.set(a.studentId, a));
    return map;
  }, [allAttendance, selectedDate]);

  // Sync draft when date, grade filter, or loaded records change
  useEffect(() => {
    const d: Record<string, { status: AttendanceRecord['status']; note: string }> = {};
    activeStudents.forEach(s => {
      const rec = dayRecords.get(s.id);
      d[s.id] = rec
        ? { status: rec.status, note: rec.note }
        : { status: 'present', note: '' };
    });
    setDraft(d);
  }, [activeStudents, dayRecords]);

  // Check if there are any unsaved changes (new records or modified records)
  const hasUnsaved = useMemo(() => {
    return activeStudents.some(s => {
      const d = draft[s.id];
      if (!d) return false;
      const existing = dayRecords.get(s.id);
      if (!existing) return true; // new record that doesn't exist in DB
      return existing.status !== d.status || existing.note !== d.note;
    });
  }, [activeStudents, draft, dayRecords]);

  // ─── Timetable state ───────────────────────────────────────────
  const DAYS: Timetable['dayOfWeek'][] = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const SLOT_COLORS = ['#6366f1','#0ea5e9','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899','#f97316'];

  const GRADE_GROUPS: { label: string; grades: { label: string; value: string }[] }[] = [
    {
      label: 'Primary School',
      grades: [
        { label: 'Grade R', value: 'R' },
        { label: 'Grade 1', value: '1' }, { label: 'Grade 2', value: '2' }, { label: 'Grade 3', value: '3' },
        { label: 'Grade 4', value: '4' }, { label: 'Grade 5', value: '5' }, { label: 'Grade 6', value: '6' },
        { label: 'Grade 7', value: '7' },
      ],
    },
    {
      label: 'High School',
      grades: [
        { label: 'Grade 8', value: '8' }, { label: 'Grade 9', value: '9' },
        { label: 'Grade 10', value: '10' }, { label: 'Grade 11', value: '11' }, { label: 'Grade 12', value: '12' },
      ],
    },
    {
      label: 'TVET – NCV',
      grades: [
        { label: 'NCV Level 2', value: 'NCV Level 2' },
        { label: 'NCV Level 3', value: 'NCV Level 3' },
        { label: 'NCV Level 4', value: 'NCV Level 4' },
      ],
    },
    {
      label: 'TVET – NATED',
      grades: [
        { label: 'N1', value: 'N1' }, { label: 'N2', value: 'N2' }, { label: 'N3', value: 'N3' },
        { label: 'N4', value: 'N4' }, { label: 'N5', value: 'N5' }, { label: 'N6', value: 'N6' },
      ],
    },
  ];

  const getSubjectSuggestions = (grade: string): string[] => {
    if (!grade) return [];

    // ── Foundation Phase: Grade R – 3 ──────────────────────────
    if (grade === 'R' || ['1','2','3'].includes(grade))
      return [
        'Home Language',
        'First Additional Language',
        'Mathematics',
        'Life Skills',
        'Physical Education (Life Skills)',
        'Beginning Knowledge (Life Skills)',
        'Creative Arts (Life Skills)',
        'Personal & Social Well-being (Life Skills)',
      ];

    // ── Intermediate Phase: Grade 4 – 6 ───────────────────────
    if (['4','5','6'].includes(grade))
      return [
        'Home Language',
        'First Additional Language',
        'Mathematics',
        'Natural Sciences & Technology',
        'Social Sciences',
        'Life Skills',
        'Arts & Culture',
        'Economic & Management Sciences',
        'Physical Education',
        'Religious Education',
      ];

    // ── Senior Phase: Grade 7 ──────────────────────────────────
    if (grade === '7')
      return [
        'Home Language',
        'First Additional Language',
        'Mathematics',
        'Natural Sciences',
        'Technology',
        'Social Sciences',
        'Life Orientation',
        'Economic & Management Sciences',
        'Arts & Culture',
        'Physical Education',
        'Religious Education',
      ];

    // ── Senior Phase: Grade 8 – 9 ──────────────────────────────
    if (['8','9'].includes(grade))
      return [
        'Home Language',
        'First Additional Language',
        'Mathematics',
        'Natural Sciences',
        'Technology',
        'Social Sciences',
        'Life Orientation',
        'Economic & Management Sciences',
        'Creative Arts',
        'Physical Education',
        'Religious Education',
      ];

    // ── FET Phase: Grade 10 – 12 ───────────────────────────────
    if (['10','11','12'].includes(grade))
      return [
        // Compulsory
        'Life Orientation',
        'Home Language',
        'First Additional Language',
        // Mathematics
        'Mathematics',
        'Mathematical Literacy',
        'Technical Mathematics',
        // Sciences
        'Physical Sciences',
        'Technical Sciences',
        'Life Sciences',
        // Technology & Computing
        'Information Technology (IT)',
        'Computer Applications Technology (CAT)',
        // Engineering
        'Engineering Graphics & Design (EGD)',
        'Civil Technology',
        'Electrical Technology',
        'Mechanical Technology',
        // Commerce
        'Accounting',
        'Business Studies',
        'Economics',
        // Humanities
        'Geography',
        'History',
        'Religion Studies',
        // Languages (2nd Additional)
        'Second Additional Language',
        'IsiZulu Home Language',
        'IsiZulu First Additional Language',
        'IsiXhosa Home Language',
        'IsiXhosa First Additional Language',
        'Afrikaans Home Language',
        'Afrikaans First Additional Language',
        'English Home Language',
        'English First Additional Language',
        'Sepedi Home Language',
        'Setswana Home Language',
        'Sesotho Home Language',
        'Xitsonga Home Language',
        'Tshivenda Home Language',
        'SiSwati Home Language',
        'IsiNdebele Home Language',
        // Arts
        'Visual Arts',
        'Dramatic Arts',
        'Music',
        'Dance Studies',
        // Agricultural & Consumer
        'Agricultural Sciences',
        'Agricultural Management Practices',
        'Agricultural Technology',
        'Consumer Studies',
        'Hospitality Studies',
        'Tourism',
        // Other
        'Sport & Exercise Science',
        'Marine Sciences',
        'Nautical Science',
        'Sign Language',
        'Latin',
        'Greek',
      ];

    // ── TVET: NCV Level 2 / 3 / 4 ─────────────────────────────
    if (grade.startsWith('NCV'))
      return [
        // Compulsory
        'Life Orientation',
        'Mathematics',
        'Communication in English',
        // Business
        'New Venture Creation',
        'Financial Management',
        'Office Administration',
        'Customer Care & Sales',
        'Management Communication',
        'Project Management',
        'Business Practice',
        'Retail Business Finance',
        'Applied Accounting',
        // IT / Computing
        'Computer Hardware & Software',
        'Systems Analysis & Design',
        'Introductory Communication Networks',
        'IT Systems Development',
        'Web Development',
        'Programming',
        'Database Administration',
        'Network Administration',
        'Technical Support',
        // Engineering & Construction
        'Electrical Infrastructure Construction',
        'Fitting & Machining Theory',
        'Automotive Repair & Maintenance',
        'Civil Construction',
        'Building & Civil Technology',
        'Plumbing',
        'Bricklaying & Plastering',
        'Carpentry & Roofwork',
        'Welding & Metalwork',
        // Hospitality & Tourism
        'Hospitality Generics',
        'Food Preparation',
        'Food & Beverage Services',
        'Tourism Operations',
        'Travel Assistance',
        // Agriculture
        'Agricultural Business Management',
        'Animal Production',
        'Plant Production',
        // Health & Education
        'Education & Development',
        'Early Childhood Development',
        'Community Development',
        'Health Promotion',
        'Primary Health Care',
      ];

    // ── TVET: NATED N1 – N6 ───────────────────────────────────
    if (['N1','N2','N3','N4','N5','N6'].includes(grade))
      return [
        // Engineering (N1–N3)
        'Engineering Science',
        'Mathematics',
        'Industrial Electronics',
        'Electrical Trade Theory',
        'Motor Trade Theory',
        'Platers Theory',
        'Fitting & Machining Theory',
        'Boilermakers Theory',
        'Diesel Mechanics Theory',
        'Auto Electrical Theory',
        'Millwrights Theory',
        'Instrument Mechanics Theory',
        'Refrigeration & Air-Conditioning Theory',
        // Engineering (N4–N6)
        'Logic Systems',
        'Electrotechnology',
        'Power Machines',
        'Strength of Materials & Structures',
        'Building Drawing',
        'Building Science',
        'Supervision in Industry',
        'Industrial Organisation & Planning',
        // Business (N4–N6)
        'Communication',
        'Report Writing',
        'Entrepreneurship & Business Management',
        'Personnel Management',
        'Sales Management',
        'Marketing Management',
        'Public Relations',
        'Financial Accounting',
        'Cost & Management Accounting',
        'Income Tax',
        'Auditing',
        'Computer Practice',
        'Economic & Management Sciences',
        'Office Practice',
        'Data Processing',
        'Legal Office Procedures',
        'Hospital Secretary',
      ];

    return [];
  };
  const [ttGradeFilter, setTtGradeFilter] = useState('');
  const [ttForm, setTtForm] = useState<Partial<Timetable> & { open: boolean; editId?: string }>({ open: false });
  const [ttDeleting, setTtDeleting] = useState<string | null>(null);

  const filteredTT = useMemo(() => {
    let list = timetables;
    if (ttGradeFilter) list = list.filter(t => t.grade === ttGradeFilter);
    return list;
  }, [timetables, ttGradeFilter]);

  const ttByDay = useMemo(() => {
    const map = new Map<string, Timetable[]>();
    DAYS.forEach(d => map.set(d, []));
    filteredTT.forEach(t => {
      const arr = map.get(t.dayOfWeek) ?? [];
      arr.push(t);
      arr.sort((a, b) => a.startTime.localeCompare(b.startTime));
      map.set(t.dayOfWeek, arr);
    });
    return map;
  }, [filteredTT]);

  const openTTForm = (slot?: Timetable) => {
    if (slot) {
      setTtForm({ open: true, editId: slot.id, grade: slot.grade, subject: slot.subject, teacherName: slot.teacherName, dayOfWeek: slot.dayOfWeek, startTime: slot.startTime, endTime: slot.endTime, room: slot.room, color: slot.color });
    } else {
      setTtForm({ open: true, grade: ttGradeFilter || '', subject: '', teacherName: '', dayOfWeek: 'Monday', startTime: '08:00', endTime: '09:00', room: '', color: SLOT_COLORS[0] });
    }
  };

  const saveTTSlot = async () => {
    if (!ttForm.grade || !ttForm.subject || !ttForm.dayOfWeek) return;
    const payload = {
      school_id: school?.id,
      grade: ttForm.grade,
      subject: ttForm.subject,
      teacher_name: ttForm.teacherName || null,
      day_of_week: ttForm.dayOfWeek,
      start_time: ttForm.startTime,
      end_time: ttForm.endTime,
      room: ttForm.room || null,
      color: ttForm.color || SLOT_COLORS[0],
    };
    if (ttForm.editId) {
      await updateRow('timetables', ttForm.editId, payload);
    } else {
      await insertRow('timetables', payload, school?.id);
    }
    refetchTT();
    setTtForm({ open: false });
  };

  const deleteTTSlot = async (id: string) => {
    setTtDeleting(id);
    await deleteRow('timetables', id);
    refetchTT();
    setTtDeleting(null);
  };
  // ──────────────────────────────────────────────────────────────

  const setStudentStatus = (studentId: string, status: AttendanceRecord['status']) => {
    setDraft(prev => ({ ...prev, [studentId]: { ...prev[studentId], status } }));
  };

  const setStudentNote = (studentId: string, note: string) => {
    setDraft(prev => ({ ...prev, [studentId]: { ...prev[studentId], note } }));
  };

  const markAllAs = (status: AttendanceRecord['status']) => {
    setDraft(prev => {
      const next = { ...prev };
      activeStudents.forEach(s => {
        next[s.id] = { ...next[s.id], status };
      });
      return next;
    });
  };

  const handleSave = async () => {
    if (!user?.id) return;
    setSaving(true);
    setSaveMsg('');
    try {
      for (const student of activeStudents) {
        const d = draft[student.id];
        if (!d) continue;
        const existing = dayRecords.get(student.id);
        if (existing) {
          // Only update if changed
          if (existing.status !== d.status || existing.note !== d.note) {
            await updateRow('attendance_records', existing.id, { status: d.status, note: d.note });
          }
        } else {
          // Use the student's school_id, falling back to admin's school
          const schoolId = student.schoolId ?? school?.id;
          await insertRow('attendance_records', {
            student_id: student.id,
            date: selectedDate,
            status: d.status,
            note: d.note,
            marked_by: user.id,
            school_id: schoolId,
          });
        }
      }
      await refetch();
      showFeedback('success', 'Register saved successfully!');
    } catch (err) {
      showFeedback('error', err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (studentId: string) => {
    const existing = dayRecords.get(studentId);
    if (!existing) return;
    const studentName = activeStudents.find(s => s.id === studentId)?.name ?? 'this student';
    setConfirmDialog({
      open: true,
      title: 'Delete Attendance Record',
      description: `Are you sure you want to delete the attendance record for ${studentName} on ${dayLabel}? This action cannot be undone.`,
      variant: 'danger',
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, open: false }));
        setSaving(true);
        try {
          await deleteRow('attendance_records', existing.id);
          await refetch();
          showFeedback('success', `Attendance record for ${studentName} deleted`);
        } catch (err) {
          showFeedback('error', err instanceof Error ? err.message : 'Delete failed');
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const handleClearDay = async () => {
    const records = Array.from(dayRecords.values());
    if (records.length === 0) return;
    setConfirmDialog({
      open: true,
      title: 'Clear Day Records',
      description: `This will permanently delete all ${records.length} attendance record${records.length !== 1 ? 's' : ''} for ${dayLabel}. This cannot be undone.`,
      variant: 'warning',
      onConfirm: async () => {
        setConfirmDialog(prev => ({ ...prev, open: false }));
        setSaving(true);
        try {
          for (const rec of records) {
            await deleteRow('attendance_records', rec.id);
          }
          await refetch();
          showFeedback('success', `All ${records.length} records for ${dayLabel} cleared`);
        } catch (err) {
          showFeedback('error', err instanceof Error ? err.message : 'Clear failed');
        } finally {
          setSaving(false);
        }
      },
    });
  };

  const shiftDate = (days: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + days);
    setSelectedDate(formatDateISO(d));
  };

  const isToday = selectedDate === formatDateISO(new Date());
  const dayLabel = new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const isWeekend = [0, 6].includes(new Date(selectedDate + 'T00:00:00').getDay());

  // Stats for selected date
  const dateStats = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0, unmarked: 0 };
    activeStudents.forEach(s => {
      const d = draft[s.id];
      if (d) {
        counts[d.status]++;
      } else {
        counts.unmarked++;
      }
    });
    return counts;
  }, [activeStudents, draft]);

  const totalMarked = dayRecords.size;
  const attendanceRate = activeStudents.length > 0
    ? Math.round(((dateStats.present + dateStats.late) / activeStudents.length) * 100)
    : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Header + Tabs */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-foreground">{t('attendance.title', 'Attendance & Timetables')}</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">{t('attendance.subtitle', 'Mark daily attendance and manage class schedules')}</p>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-lg w-fit">
          <button onClick={() => setActiveTab('register')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'register' ? 'bg-card shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
            <CalendarCheck size={16} /> Register
          </button>
          <button onClick={() => setActiveTab('timetable')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'timetable' ? 'bg-card shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
            <CalendarDays size={16} /> Timetable
          </button>
          <button onClick={() => setActiveTab('qrcode')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'qrcode' ? 'bg-card shadow text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
            <QrCode size={16} /> QR Code
          </button>
        </div>

        {activeTab === 'timetable' ? (
          <div className="space-y-4">
            {/* Timetable toolbar */}
            <div className="flex flex-wrap items-center gap-3">
              <select value={ttGradeFilter} onChange={e => setTtGradeFilter(e.target.value)} className="lumina-input text-sm py-1.5">
                <option value="">All Grades</option>
                {GRADE_GROUPS.map(grp => (
                  <optgroup key={grp.label} label={grp.label}>
                    {grp.grades.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                  </optgroup>
                ))}
              </select>
              <button onClick={() => openTTForm()} className="lumina-btn-primary flex items-center gap-1.5 text-sm py-1.5">
                <Plus size={15} /> Add Slot
              </button>
            </div>

            {/* Add/Edit Modal – landscape two-panel */}
            {ttForm.open && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 backdrop-blur-sm p-4">
                <div className="bg-card rounded-2xl shadow-2xl w-full max-w-3xl border border-border overflow-hidden flex flex-col">

                  {/* ── Modal header ── */}
                  <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: (ttForm.color ?? '#6366f1') + '33' }}>
                        <CalendarDays size={16} style={{ color: ttForm.color ?? '#6366f1' }} />
                      </div>
                      <div>
                        <h2 className="text-base font-semibold text-foreground leading-tight">{ttForm.editId ? 'Edit Class Slot' : 'New Class Slot'}</h2>
                        <p className="text-xs text-muted-foreground">Fill in the details for this timetable entry</p>
                      </div>
                    </div>
                    <button onClick={() => setTtForm({ open: false })} className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground transition-colors"><X size={18} /></button>
                  </div>

                  {/* ── Two-panel body ── */}
                  <div className="flex flex-col sm:flex-row flex-1 min-h-0">

                    {/* LEFT – Class info */}
                    <div className="flex-1 p-5 space-y-4 border-b sm:border-b-0 sm:border-r border-border">
                      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Class Details</p>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground">Grade <span className="text-red-500">*</span></label>
                        <select
                          value={ttForm.grade ?? ''}
                          onChange={e => setTtForm(f => ({ ...f, grade: e.target.value, subject: '' }))}
                          className="lumina-input text-sm w-full"
                        >
                          <option value="">Select grade…</option>
                          {GRADE_GROUPS.map(grp => (
                            <optgroup key={grp.label} label={grp.label}>
                              {grp.grades.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                            </optgroup>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground">Subject <span className="text-red-500">*</span></label>
                        <input
                          list="tt-subject-suggestions"
                          value={ttForm.subject ?? ''}
                          onChange={e => setTtForm(f => ({ ...f, subject: e.target.value }))}
                          placeholder={ttForm.grade ? 'Type or choose a subject…' : 'Select a grade first'}
                          disabled={!ttForm.grade}
                          className="lumina-input text-sm w-full disabled:opacity-50"
                        />
                        <datalist id="tt-subject-suggestions">
                          {getSubjectSuggestions(ttForm.grade ?? '').map(s => <option key={s} value={s} />)}
                        </datalist>
                        {ttForm.grade && getSubjectSuggestions(ttForm.grade).length > 0 && (
                          <p className="text-[10px] text-muted-foreground/70">{getSubjectSuggestions(ttForm.grade).length} suggestions available — start typing to filter</p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground">Teacher</label>
                        <input
                          list="tt-teacher-suggestions"
                          value={ttForm.teacherName ?? ''}
                          onChange={e => setTtForm(f => ({ ...f, teacherName: e.target.value }))}
                          placeholder="Type or pick a teacher…"
                          className="lumina-input text-sm w-full"
                        />
                        <datalist id="tt-teacher-suggestions">
                          {teachers.map(t => <option key={t.id} value={t.name} />)}
                        </datalist>
                        {teachers.length > 0 && (
                          <p className="text-[10px] text-muted-foreground/70">{teachers.length} teacher{teachers.length !== 1 ? 's' : ''} on record — start typing to filter</p>
                        )}
                      </div>

                      {/* Live slot preview */}
                      {(ttForm.subject || ttForm.grade) && (
                        <div className="rounded-xl p-3 mt-2" style={{ background: (ttForm.color ?? '#6366f1') + '18', borderLeft: `4px solid ${ttForm.color ?? '#6366f1'}` }}>
                          <p className="text-xs font-bold text-foreground">{ttForm.subject || '—'}</p>
                          <p className="text-[10px] text-muted-foreground">{ttForm.startTime?.slice(0,5) ?? '--:--'} – {ttForm.endTime?.slice(0,5) ?? '--:--'} &nbsp;·&nbsp; {ttForm.dayOfWeek ?? 'Day'}</p>
                          {ttForm.teacherName && <p className="text-[10px] text-muted-foreground truncate">{ttForm.teacherName}</p>}
                          {ttForm.room && <p className="text-[10px] text-muted-foreground/70">Room {ttForm.room}</p>}
                          {ttForm.grade && <p className="text-[9px] font-semibold uppercase tracking-wide mt-0.5" style={{ color: ttForm.color ?? '#6366f1' }}>Grade {ttForm.grade}</p>}
                        </div>
                      )}
                    </div>

                    {/* RIGHT – Schedule + colour */}
                    <div className="flex-1 p-5 space-y-4">
                      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Schedule & Appearance</p>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground">Day <span className="text-red-500">*</span></label>
                        <div className="flex gap-1.5 flex-wrap">
                          {DAYS.map(d => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setTtForm(f => ({ ...f, dayOfWeek: d }))}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${ttForm.dayOfWeek === d ? 'text-white border-transparent shadow-sm' : 'text-muted-foreground border-border bg-muted/30 hover:border-primary/50'}`}
                              style={ttForm.dayOfWeek === d ? { background: ttForm.color ?? '#6366f1', borderColor: ttForm.color ?? '#6366f1' } : {}}
                            >
                              {d.slice(0, 3)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-muted-foreground">Start Time</label>
                          <input type="time" value={ttForm.startTime ?? '08:00'} onChange={e => setTtForm(f => ({ ...f, startTime: e.target.value }))} className="lumina-input text-sm w-full" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-muted-foreground">End Time</label>
                          <input type="time" value={ttForm.endTime ?? '09:00'} onChange={e => setTtForm(f => ({ ...f, endTime: e.target.value }))} className="lumina-input text-sm w-full" />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground">Room / Venue</label>
                        <input value={ttForm.room ?? ''} onChange={e => setTtForm(f => ({ ...f, room: e.target.value }))} placeholder="e.g. B203 or Online" className="lumina-input text-sm w-full" />
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">Slot Colour</label>
                        <div className="flex gap-2 flex-wrap">
                          {SLOT_COLORS.map(c => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setTtForm(f => ({ ...f, color: c }))}
                              title={c}
                              className={`w-8 h-8 rounded-full border-[3px] transition-all hover:scale-110 ${ttForm.color === c ? 'border-foreground scale-110 shadow-md' : 'border-transparent'}`}
                              style={{ background: c }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ── Footer actions ── */}
                  <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-border bg-muted/20">
                    <p className="text-xs text-muted-foreground/70">Fields marked <span className="text-red-500">*</span> are required</p>
                    <div className="flex gap-2">
                      <button onClick={() => setTtForm({ open: false })} className="lumina-btn-secondary text-sm px-5">Cancel</button>
                      <button
                        onClick={saveTTSlot}
                        disabled={!ttForm.grade || !ttForm.subject || !ttForm.dayOfWeek}
                        className="lumina-btn-primary text-sm px-6 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {ttForm.editId ? 'Update Slot' : 'Add to Timetable'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Weekly grid */}
            {ttLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="animate-spin text-primary" size={28} /></div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {DAYS.map(day => (
                  <div key={day} className="lumina-card overflow-hidden">
                    <div className="bg-muted/40 px-3 py-2 border-b border-border">
                      <p className="text-xs font-bold text-foreground uppercase tracking-wider">{day}</p>
                    </div>
                    <div className="p-2 space-y-2 min-h-[120px]">
                      {(ttByDay.get(day) ?? []).length === 0 && (
                        <p className="text-[11px] text-muted-foreground/50 text-center pt-3">No classes</p>
                      )}
                      {(ttByDay.get(day) ?? []).map(slot => (
                        <div key={slot.id} className="rounded-lg p-2 relative group" style={{ background: (slot.color ?? '#6366f1') + '22', borderLeft: `3px solid ${slot.color ?? '#6366f1'}` }}>
                          <p className="text-xs font-bold text-foreground leading-tight">{slot.subject}</p>
                          <p className="text-[10px] text-muted-foreground">{slot.startTime.slice(0,5)}–{slot.endTime.slice(0,5)}</p>
                          {slot.teacherName && <p className="text-[10px] text-muted-foreground truncate">{slot.teacherName}</p>}
                          {slot.room && <p className="text-[10px] text-muted-foreground/70">{slot.room}</p>}
                          <p className="text-[9px] font-semibold uppercase tracking-wide mt-0.5" style={{ color: slot.color ?? '#6366f1' }}>Gr {slot.grade}</p>
                          <div className="absolute top-1 right-1 hidden group-hover:flex gap-0.5">
                            <button onClick={() => openTTForm(slot)} className="p-0.5 rounded bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground"><Edit2 size={11} /></button>
                            <button onClick={() => deleteTTSlot(slot.id)} disabled={ttDeleting === slot.id} className="p-0.5 rounded bg-card/80 hover:bg-red-100 text-muted-foreground hover:text-red-600">
                              {ttDeleting === slot.id ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === 'qrcode' ? (
          <QRCodeAttendanceTab grades={grades} schoolId={school?.id} schoolName={school?.name} />
        ) : (
          <>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <button onClick={() => shiftDate(-1)} className="p-2 rounded-lg hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors">
              <ChevronLeft size={18} />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="lumina-input text-sm py-1.5"
            />
            <button onClick={() => shiftDate(1)} className="p-2 rounded-lg hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors">
              <ChevronRight size={18} />
            </button>
            {!isToday && (
              <button onClick={() => setSelectedDate(formatDateISO(new Date()))} className="text-xs text-primary hover:underline ml-1">
                Today
              </button>
            )}
          </div>
          <span className="text-sm font-medium text-foreground">{dayLabel}</span>
          {isWeekend && <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">Weekend</span>}
          <div className="ml-auto">
            <select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)} className="lumina-input text-sm py-1.5 max-w-[180px]">
              <option value="">All Grades ({students.filter(s => s.status === 'active').length})</option>
              {grades.map(g => (
                <option key={g} value={g}>Grade {g} ({students.filter(s => s.status === 'active' && s.grade === g).length})</option>
              ))}
            </select>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard title={t('attendance.present', 'Present')} value={dateStats.present} icon={CheckCircle} changeType="positive" />
          <StatCard title={t('attendance.absent', 'Absent')} value={dateStats.absent} icon={XCircle} changeType="negative" />
          <StatCard title={t('attendance.late', 'Late')} value={dateStats.late} icon={Clock} changeType="neutral" />
          <StatCard title={t('attendance.excused', 'Excused')} value={dateStats.excused} icon={AlertTriangle} changeType="neutral" />
          <StatCard title={t('attendance.attendanceRate', 'Attendance Rate')} value={`${attendanceRate}%`} icon={CalendarCheck} changeType={attendanceRate >= 80 ? 'positive' : 'negative'} />
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider mr-1">Quick Mark:</span>
          {STATUS_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => markAllAs(opt.value)}
              className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors hover:opacity-80 ${opt.color}`}
            >
              Mark All {opt.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            {totalMarked > 0 && (
              <button
                onClick={handleClearDay}
                disabled={saving}
                className="text-xs font-medium px-3 py-1.5 rounded-full border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 transition-colors disabled:opacity-50"
              >
                <Eraser size={12} className="inline mr-1" />
                Clear Day
              </button>
            )}
            <button
              onClick={handleSave}
              disabled={saving || activeStudents.length === 0}
              className="lumina-btn-primary text-sm disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {saving ? 'Saving...' : !hasUnsaved && totalMarked > 0 ? 'Saved' : 'Save Register'}
            </button>
          </div>
        </div>

        {/* Register Table */}
        {activeStudents.length > 0 ? (
          <div className="lumina-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/30">
                    <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground uppercase w-8">#</th>
                    <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground uppercase">Student</th>
                    <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground uppercase">Grade</th>
                    <th className="text-center py-3 px-4 text-xs font-medium text-muted-foreground uppercase">Status</th>
                    <th className="text-left py-3 px-4 text-xs font-medium text-muted-foreground uppercase">Note</th>
                    <th className="text-center py-3 px-4 text-xs font-medium text-muted-foreground uppercase w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {activeStudents.map((student, idx) => {
                    const d = draft[student.id] ?? { status: 'present', note: '' };
                    const existing = dayRecords.get(student.id);
                    const statusOpt = STATUS_OPTIONS.find(o => o.value === d.status)!;
                    const Icon = statusOpt.icon;
                    return (
                      <tr key={student.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-2.5 px-4 text-xs text-muted-foreground">{idx + 1}</td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                              d.status === 'present' ? 'bg-emerald-100 text-emerald-700' :
                              d.status === 'absent' ? 'bg-red-100 text-red-700' :
                              d.status === 'late' ? 'bg-amber-100 text-amber-700' :
                              'bg-blue-100 text-blue-700'
                            }`}>
                              {student.name.charAt(0)}
                            </div>
                            <div>
                              <span className="font-medium text-foreground">{student.name}</span>
                              <span className="block text-xs text-muted-foreground">{student.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-muted-foreground">{student.grade}</td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center justify-center gap-1">
                            {STATUS_OPTIONS.map(opt => {
                              const active = d.status === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setStudentStatus(student.id, opt.value)}
                                  title={opt.label}
                                  className={`p-1.5 rounded-lg transition-all ${
                                    active
                                      ? `${opt.color} ring-2 ring-offset-1 ring-current scale-110`
                                      : 'text-muted-foreground/40 hover:text-muted-foreground hover:bg-muted/50'
                                  }`}
                                >
                                  <opt.icon size={16} />
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            type="text"
                            value={d.note}
                            onChange={e => setStudentNote(student.id, e.target.value)}
                            placeholder={d.status !== 'present' ? "Reason..." : ""}
                            className="lumina-input text-xs py-1 max-w-[200px]"
                          />
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          {existing && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRecord(student.id)}
                              disabled={saving}
                              title="Delete record"
                              className="p-1.5 rounded-lg text-muted-foreground/40 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between p-3 border-t border-border/50 bg-muted/20">
              <span className="text-xs text-muted-foreground">{activeStudents.length} student{activeStudents.length !== 1 ? 's' : ''}</span>
              {totalMarked > 0 && !hasUnsaved && (
                <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                  <CheckCircle size={12} /> Register marked for {dayLabel}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="lumina-card p-12 text-center">
            <Users size={32} className="mx-auto text-muted-foreground/40 mb-2" />
            <p className="text-sm text-muted-foreground">
              {gradeFilter ? `No active students in Grade ${gradeFilter}` : 'No active students found'}
            </p>
          </div>
        )}
        </>
        )}
      </div>

      {/* Confirmation Dialog */}
      <AlertDialog open={confirmDialog.open} onOpenChange={open => setConfirmDialog(prev => ({ ...prev, open }))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                confirmDialog.variant === 'danger' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
              }`}>
                {confirmDialog.variant === 'danger' ? <Trash2 size={20} /> : <AlertTriangle size={20} />}
              </div>
              <AlertDialogTitle>{confirmDialog.title}</AlertDialogTitle>
            </div>
            <AlertDialogDescription>{confirmDialog.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDialog.onConfirm}
              className={confirmDialog.variant === 'danger'
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-amber-600 hover:bg-amber-700 text-white'
              }
            >
              {confirmDialog.variant === 'danger' ? 'Delete' : 'Clear All'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Feedback Toast */}
      {feedback && (
        <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-4 fade-in duration-300">
          <div className={`flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-lg border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
          }`}>
            {feedback.type === 'success'
              ? <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
              : <AlertCircle size={18} className="text-red-600 dark:text-red-400 flex-shrink-0" />
            }
            <span className="text-sm font-medium">{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="ml-2 p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10">
              <XCircle size={14} />
            </button>
          </div>
        </div>
      )}
    </>
  );
};

const AdminAttendance = () => (
  <DashboardLayout>
    <AttendancePanel />
  </DashboardLayout>
);

export default AdminAttendance;
