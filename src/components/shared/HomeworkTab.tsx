import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useHomework, useHomeworkSubmissions } from '@/hooks/useAdminData';
import type { Homework, HomeworkQuestion, HomeworkSubmission } from '@/types';
import {
  BookOpen, Plus, X, ChevronLeft, Loader2, Trash2, Eye, Pencil,
  CheckCircle2, AlertCircle, Users, GraduationCap, ListChecks,
} from 'lucide-react';

// ─── Constants ────────────────────────────────────────────────────────────────

const GRADE_OPTIONS = [
  { label: 'Grade R', value: 'R' },
  ...Array.from({ length: 12 }, (_, i) => ({ label: `Grade ${i + 1}`, value: String(i + 1) })),
  ...['N1', 'N2', 'N3', 'N4', 'N5', 'N6'].map(g => ({ label: g, value: g })),
  ...['NCV L2', 'NCV L3', 'NCV L4'].map(g => ({ label: g, value: g })),
];

const TERM_OPTIONS = [
  'Term 1', 'Term 2', 'Term 3', 'Term 4',
  'Trimester 1', 'Trimester 2', 'Trimester 3',
  'Semester 1', 'Semester 2',
];

const Q_TYPES: { value: HomeworkQuestion['type']; label: string }[] = [
  { value: 'multiple_choice', label: 'Multiple Choice' },
  { value: 'true_false', label: 'True / False' },
  { value: 'short_answer', label: 'Short Answer' },
  { value: 'essay', label: 'Essay' },
];

const SA_SUBJECTS = [
  // Primary School (Grade R–7)
  'Home Language', 'First Additional Language', 'Second Additional Language',
  'English', 'Afrikaans', 'IsiZulu', 'IsiXhosa', 'Sesotho', 'Setswana',
  'Sepedi', 'SiSwati', 'Tshivenda', 'Xitsonga', 'IsiNdebele',
  'Mathematics', 'Life Skills', 'Natural Sciences and Technology',
  'Social Sciences', 'Creative Arts', 'Technology',
  'Economic and Management Sciences', 'Life Orientation',
  // High School (Grade 8–12)
  'Mathematical Literacy', 'Physical Sciences', 'Life Sciences',
  'Accounting', 'Business Studies', 'Economics', 'Geography', 'History',
  'Information Technology', 'Computer Applications Technology',
  'Consumer Studies', 'Tourism', 'Hospitality Studies',
  'Engineering Graphics and Design', 'Civil Technology',
  'Electrical Technology', 'Mechanical Technology',
  'Agricultural Sciences', 'Agricultural Technology', 'Agricultural Management Practices',
  'Visual Arts', 'Design', 'Dramatic Arts', 'Dance Studies', 'Music',
  'Religion Studies', 'Sport and Exercise Science',
  'Marine Sciences', 'Technical Mathematics', 'Technical Sciences',
  // TVET College (N1–N6 / NCV)
  'Engineering Science', 'Mathematics (TVET)',
  'Industrial Electronics', 'Electrotechnology', 'Digital Electronics',
  'Electrical Trade Theory', 'Electric Principles',
  'Mechanotechnology', 'Mechanical Drawing',
  'Fitting and Machining', 'Motor Trade Theory',
  'Building Science', 'Building Drawing', 'Building and Structural Construction',
  'Plumbing Theory', 'Carpentry and Roofing Theory',
  'Platers Theory', 'Welding Theory',
  'Supervisory Management', 'Personnel Management',
  'Entrepreneurship', 'Management Communication',
  'Financial Accounting', 'Cost and Management Accounting',
  'Computerised Financial Systems', 'Public Administration',
  'Public Finance', 'Municipal Administration',
  'Office Practice', 'Office Data Processing',
  'Information Processing', 'Communication and Computer Studies',
  'Introduction to Systems', 'Systems Analysis and Design',
  'Programming', 'Data Communication and Networking',
  'Safety in Society', 'Criminal Justice', 'Applied Policing',
  'Primary Health', 'Pharmacology', 'Community Nursing',
  'Early Childhood Development', 'Life Orientation (TVET)',
  'New Venture Creation', 'Project Management',
  'Sustainable Tourism', 'Client Services and Human Relations',
  'Food Preparation', 'Applied Accounting',
  'Transport Economics', 'Transport Management',
];

// ─── Subject Autocomplete ─────────────────────────────────────────────────────

function SubjectAutocomplete({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(value); }, [value]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const suggestions = useMemo(() => {
    if (!query.trim()) return SA_SUBJECTS.slice(0, 15);
    const q = query.toLowerCase();
    return SA_SUBJECTS.filter(s => s.toLowerCase().includes(q)).slice(0, 15);
  }, [query]);

  const pick = (subj: string) => { onChange(subj); setQuery(subj); setOpen(false); };

  return (
    <div ref={wrapRef} className="relative">
      <input
        value={query}
        onChange={e => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder="Start typing a subject…"
        required
        className="lumina-input mt-1 text-sm w-full"
        autoComplete="off"
      />
      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-popover border border-border rounded-lg shadow-lg py-1">
          {suggestions.map(s => (
            <li
              key={s}
              onClick={() => pick(s)}
              className={`px-3 py-1.5 text-sm cursor-pointer transition-colors ${
                s === value ? 'bg-primary/10 text-primary font-medium' : 'text-foreground hover:bg-muted/60'
              }`}
            >
              {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ─── Local types ──────────────────────────────────────────────────────────────

interface QDraft {
  tempId: string;
  type: HomeworkQuestion['type'];
  questionText: string;
  options: { label: string; value: string }[];
  correctAnswer: string;
  marks: number;
}

interface HwFormState {
  title: string;
  subject: string;
  targetGrade: string;
  term: string;
  dueDate: string;
  timeLimitMinutes: string;
  instructions: string;
  status: Homework['status'];
}

export interface HomeworkTabProps {
  role: 'admin' | 'learner' | 'parent';
  /** Student's DB id — required for learner & parent views */
  studentId?: string;
  /** Student's display name — stored in submission for admin readability */
  studentName?: string;
  /** Learner's grade — used to filter homework for the learner view */
  targetGrade?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function defaultQ(): QDraft {
  return {
    tempId: crypto.randomUUID(),
    type: 'multiple_choice',
    questionText: '',
    options: [
      { label: 'A', value: '' },
      { label: 'B', value: '' },
      { label: 'C', value: '' },
      { label: 'D', value: '' },
    ],
    correctAnswer: 'A',
    marks: 2,
  };
}

function emptyHwForm(): HwFormState {
  return {
    title: '', subject: '', targetGrade: '', term: '',
    dueDate: '', timeLimitMinutes: '', instructions: '', status: 'active',
  };
}

function autoMark(questions: HomeworkQuestion[], answers: Record<string, string>): number {
  return questions.reduce((score, q) => {
    if (
      (q.type === 'multiple_choice' || q.type === 'true_false') &&
      answers[q.id] === q.correctAnswer
    ) {
      return score + q.marks;
    }
    return score;
  }, 0);
}

function getGradeLabel(val: string) {
  return GRADE_OPTIONS.find(g => g.value === val)?.label ?? `Grade ${val}`;
}

function mapSubmissionRow(r: Record<string, unknown>): HomeworkSubmission {
  return {
    id: String(r.id),
    homeworkId: String(r.homework_id),
    studentId: String(r.student_id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentName: r.student_name ? String(r.student_name) : undefined,
    answers: (r.answers as Record<string, string>) ?? {},
    autoScore: r.auto_score != null ? Number(r.auto_score) : undefined,
    maxScore: r.max_score != null ? Number(r.max_score) : undefined,
    percentage: r.percentage != null ? Number(r.percentage) : undefined,
    status: (r.status as HomeworkSubmission['status']) ?? 'submitted',
    submittedAt: String(r.submitted_at ?? ''),
    createdAt: String(r.created_at ?? ''),
  };
}

function mapQuestionRow(r: Record<string, unknown>): HomeworkQuestion {
  return {
    id: String(r.id),
    homeworkId: String(r.homework_id),
    order: Number(r.question_order ?? 0),
    type: (r.question_type ?? r.type) as HomeworkQuestion['type'],
    questionText: String(r.question_text ?? ''),
    options: Array.isArray(r.options) ? (r.options as { label: string; value: string }[]) : undefined,
    correctAnswer: r.correct_answer ? String(r.correct_answer) : undefined,
    marks: Number(r.marks ?? 1),
  };
}

// ─── Status badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: Homework['status'] }) {
  const cls = {
    draft: 'bg-gray-100 dark:bg-gray-500/20 text-gray-600 dark:text-gray-400',
    active: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400',
    closed: 'bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400',
  }[status];
  return (
    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${cls}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

// ─── Score colour helper ──────────────────────────────────────────────────────

function scoreColor(pct: number) {
  if (pct >= 70) return 'text-emerald-600';
  if (pct >= 50) return 'text-amber-500';
  return 'text-red-500';
}

function scoreBg(pct: number) {
  if (pct >= 70) return 'bg-emerald-500/10';
  if (pct >= 50) return 'bg-amber-500/10';
  return 'bg-red-500/10';
}

// ─── Question Editor (admin create form) ─────────────────────────────────────

function QuestionEditor({
  q, idx, onChange, onDelete,
}: {
  q: QDraft;
  idx: number;
  onChange: (u: QDraft) => void;
  onDelete: () => void;
}) {
  const set = <K extends keyof QDraft>(k: K, v: QDraft[K]) => onChange({ ...q, [k]: v });

  const changeType = (type: QDraft['type']) => {
    const up: QDraft = { ...q, type };
    if (type === 'true_false') {
      up.options = [{ label: 'True', value: 'True' }, { label: 'False', value: 'False' }];
      up.correctAnswer = 'True';
    } else if (type === 'multiple_choice') {
      up.options = [
        { label: 'A', value: '' }, { label: 'B', value: '' },
        { label: 'C', value: '' }, { label: 'D', value: '' },
      ];
      up.correctAnswer = 'A';
    } else {
      up.options = [];
      up.correctAnswer = '';
    }
    onChange(up);
  };

  return (
    <div className="border border-border rounded-xl p-4 space-y-3 bg-muted/10">
      {/* Row 1: question number, type, marks, delete */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-muted-foreground shrink-0">Q{idx + 1}</span>
        <select
          value={q.type}
          onChange={e => changeType(e.target.value as QDraft['type'])}
          className="lumina-input text-xs py-1 flex-1"
        >
          {Q_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <input
          type="number"
          value={q.marks}
          onChange={e => set('marks', Math.max(1, Number(e.target.value)))}
          min={1} max={100}
          className="lumina-input text-xs py-1 w-16 text-center"
          title="Marks for this question"
        />
        <span className="text-xs text-muted-foreground shrink-0">mk</span>
        <button
          type="button" onClick={onDelete}
          className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {/* Question text */}
      <textarea
        value={q.questionText}
        onChange={e => set('questionText', e.target.value)}
        placeholder={`Question ${idx + 1}...`}
        rows={2}
        required
        className="lumina-input text-sm w-full resize-none"
      />

      {/* MCQ options */}
      {q.type === 'multiple_choice' && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {q.options.map((opt, i) => (
              <div key={opt.label} className="flex items-center gap-1.5">
                <span className="text-xs font-bold w-4 text-muted-foreground shrink-0">{opt.label}.</span>
                <input
                  value={opt.value}
                  onChange={e => {
                    const opts = [...q.options];
                    opts[i] = { ...opts[i], value: e.target.value };
                    set('options', opts);
                  }}
                  placeholder={`Option ${opt.label}`}
                  required
                  className="lumina-input text-xs py-1 flex-1"
                />
              </div>
            ))}
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">
              Correct Answer
            </label>
            <select
              value={q.correctAnswer}
              onChange={e => set('correctAnswer', e.target.value)}
              className="lumina-input text-xs py-1 mt-0.5 w-full"
            >
              {q.options.map(o => (
                <option key={o.label} value={o.label}>
                  {o.label}{o.value ? `: ${o.value}` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* True / False */}
      {q.type === 'true_false' && (
        <div>
          <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">
            Correct Answer
          </label>
          <select
            value={q.correctAnswer}
            onChange={e => set('correctAnswer', e.target.value)}
            className="lumina-input text-xs py-1 mt-0.5 w-full"
          >
            <option value="True">True</option>
            <option value="False">False</option>
          </select>
        </div>
      )}

      {/* Short answer / essay */}
      {(q.type === 'short_answer' || q.type === 'essay') && (
        <p className="text-xs text-muted-foreground italic flex items-center gap-1">
          <AlertCircle size={11} /> Teacher-marked — not auto-scored.
        </p>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function HomeworkTab({ role, studentId, studentName, targetGrade }: HomeworkTabProps) {
  const { school, user } = useAuth();
  // For submissions, always use auth uid so RLS INSERT policy passes
  const authStudentId = role === 'learner' ? (user?.id ?? studentId) : studentId;

  // Homework list — filtered by grade for learner, school-wide for admin/parent
  const gradeFilter = role === 'learner' ? targetGrade : undefined;
  const { data: homeworks, refetch } = useHomework(gradeFilter);

  // My submissions (learner / parent) — or school-wide when studentId is undefined (admin)
  const { data: mySubmissions, refetch: refetchSubs } = useHomeworkSubmissions(undefined, authStudentId);

  // ── Admin: quiz creation state ────────────────────────────────────────────
  const [showCreate, setShowCreate] = useState(false);
  const [hwForm, setHwForm] = useState<HwFormState>(emptyHwForm());
  const [questions, setQuestions] = useState<QDraft[]>([defaultQ()]);
  const [activeQIdx, setActiveQIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Admin: view submissions for a specific homework
  const [viewSubs, setViewSubs] = useState<Homework | null>(null);
  const [adminSubs, setAdminSubs] = useState<HomeworkSubmission[]>([]);
  const [loadingAdminSubs, setLoadingAdminSubs] = useState(false);

  // Admin: mark a specific submission
  const [markingSub, setMarkingSub] = useState<HomeworkSubmission | null>(null);
  const [markingQuestions, setMarkingQuestions] = useState<HomeworkQuestion[]>([]);
  const [manualMarks, setManualMarks] = useState<Record<string, number>>({});
  const [savingMarks, setSavingMarks] = useState(false);

  // Admin list filters
  const [adminGradeFilter, setAdminGradeFilter] = useState('');
  const [adminStatusFilter, setAdminStatusFilter] = useState('');

  // ── Learner: quiz-taking state ────────────────────────────────────────────
  const [activeHw, setActiveHw] = useState<Homework | null>(null);
  const [hwQuestions, setHwQuestions] = useState<HomeworkQuestion[]>([]);
  const [loadingQ, setLoadingQ] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; max: number; percentage: number } | null>(null);
  const [submittedLocal, setSubmittedLocal] = useState<Set<string>>(new Set());

  // ── Computed ──────────────────────────────────────────────────────────────
  const submittedIds = useMemo(
    () => new Set([...mySubmissions.map(s => s.homeworkId), ...submittedLocal]),
    [mySubmissions, submittedLocal],
  );

  const gradesInData = useMemo(() => {
    const set = new Set<string>();
    homeworks.forEach(h => { if (h.targetGrade) set.add(h.targetGrade); });
    return Array.from(set).sort();
  }, [homeworks]);

  const filteredHw = useMemo(() => {
    let list = homeworks;
    if (adminGradeFilter) list = list.filter(h => h.targetGrade === adminGradeFilter);
    if (adminStatusFilter) list = list.filter(h => h.status === adminStatusFilter as Homework['status']);
    return list;
  }, [homeworks, adminGradeFilter, adminStatusFilter]);

  // ── Admin: fetch submissions for a specific homework ──────────────────────
  const openSubmissions = useCallback(async (hw: Homework) => {
    setViewSubs(hw);
    setLoadingAdminSubs(true);
    const { data } = await supabase
      .from('homework_submissions')
      .select('*')
      .eq('homework_id', hw.id)
      .order('submitted_at', { ascending: false });
    setAdminSubs(data ? data.map(r => mapSubmissionRow(r as Record<string, unknown>)) : []);
    setLoadingAdminSubs(false);
  }, []);

  // ── Admin: open a submission for marking ──────────────────────────────────
  const openMarking = useCallback(async (sub: HomeworkSubmission) => {
    setMarkingSub(sub);
    // Fetch questions for this homework
    const { data } = await supabase
      .from('homework_questions')
      .select('*')
      .eq('homework_id', sub.homeworkId)
      .order('question_order');
    const qs = data ? data.map(r => mapQuestionRow(r as Record<string, unknown>)) : [];
    setMarkingQuestions(qs);
    // Pre-fill manual marks: auto-marked questions get their marks, others start at 0
    const marks: Record<string, number> = {};
    qs.forEach(q => {
      if ((q.type === 'multiple_choice' || q.type === 'true_false') && sub.answers[q.id] === q.correctAnswer) {
        marks[q.id] = q.marks;
      } else if (q.type === 'multiple_choice' || q.type === 'true_false') {
        marks[q.id] = sub.answers[q.id] === q.correctAnswer ? q.marks : 0;
      } else {
        marks[q.id] = 0; // short_answer/essay — admin will fill in
      }
    });
    setManualMarks(marks);
  }, []);

  // ── Admin: save marks for a submission ────────────────────────────────────
  const saveMarks = useCallback(async () => {
    if (!markingSub) return;
    setSavingMarks(true);
    const totalScore = Object.values(manualMarks).reduce((s, v) => s + v, 0);
    const maxScore = markingQuestions.reduce((s, q) => s + q.marks, 0);
    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    await supabase
      .from('homework_submissions')
      .update({ auto_score: totalScore, max_score: maxScore, percentage, status: 'marked' })
      .eq('id', markingSub.id);
    // Update local state
    setAdminSubs(prev => prev.map(s =>
      s.id === markingSub.id
        ? { ...s, autoScore: totalScore, maxScore: maxScore, percentage, status: 'marked' as const }
        : s
    ));
    setMarkingSub(null);
    setSavingMarks(false);
  }, [markingSub, manualMarks, markingQuestions]);

  // ── Admin: save homework + questions ─────────────────────────────────────
  const saveHomework = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (questions.length === 0) { setSaveError('Add at least one question.'); return; }
    setSaving(true);
    setSaveError('');
    try {
      const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
      const { data: hwData, error: hwErr } = await supabase
        .from('homework')
        .insert({
          school_id: school?.id ?? null,
          title: hwForm.title,
          subject: hwForm.subject,
          target_grade: hwForm.targetGrade,
          term: hwForm.term,
          due_date: hwForm.dueDate || null,
          time_limit_minutes: hwForm.timeLimitMinutes ? Number(hwForm.timeLimitMinutes) : null,
          instructions: hwForm.instructions || null,
          status: hwForm.status,
          total_marks: totalMarks,
          question_count: questions.length,
        })
        .select('id')
        .single();
      if (hwErr) throw hwErr;

      const qRows = questions.map((q, i) => ({
        homework_id: hwData.id,
        question_order: i + 1,
        question_type: q.type,
        question_text: q.questionText,
        options: (q.type === 'multiple_choice' || q.type === 'true_false') ? q.options : null,
        correct_answer: q.correctAnswer || null,
        marks: q.marks,
      }));
      const { error: qErr } = await supabase.from('homework_questions').insert(qRows);
      if (qErr) throw qErr;

      await refetch();
      setShowCreate(false);
      setHwForm(emptyHwForm());
      setQuestions([defaultQ()]);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save homework');
    } finally {
      setSaving(false);
    }
  }, [hwForm, questions, school?.id, refetch]);

  // ── Admin: delete homework ────────────────────────────────────────────────
  const deleteHomework = useCallback(async (id: string) => {
    if (!window.confirm('Delete this homework and all submissions?')) return;
    await supabase.from('homework').delete().eq('id', id);
    await refetch();
  }, [refetch]);

  // ── Learner: start homework (fetch questions) ─────────────────────────────
  const startHomework = useCallback(async (hw: Homework) => {
    if (submittedIds.has(hw.id)) return;   // already submitted — block retry
    setActiveHw(hw);
    setAnswers({});
    setResult(null);
    setLoadingQ(true);
    const { data } = await supabase
      .from('homework_questions')
      .select('*')
      .eq('homework_id', hw.id)
      .order('question_order');
    setHwQuestions(data ? data.map(r => mapQuestionRow(r as Record<string, unknown>)) : []);
    setLoadingQ(false);
  }, [submittedIds]);

  // ── Learner: submit answers ───────────────────────────────────────────────
  const submitHomework = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHw || !authStudentId) return;
    setSubmitting(true);
    const score = autoMark(hwQuestions, answers);
    const max = hwQuestions.reduce((s, q) => s + q.marks, 0);
    const percentage = max > 0 ? Math.round((score / max) * 100) : 0;
    try {
      const row: Record<string, unknown> = {
        homework_id: activeHw.id,
        student_id: authStudentId,
        school_id: school?.id ?? null,
        answers,
        auto_score: score,
        max_score: max,
        percentage,
        status: 'submitted',
        submitted_at: new Date().toISOString(),
      };
      const { error } = await supabase.from('homework_submissions').insert(row);
      if (error) {
        console.error('Submit homework error:', error);
        return;
      }
      // Mark locally so the Start button hides instantly
      setSubmittedLocal(prev => new Set([...prev, activeHw.id]));
      refetchSubs();                       // also refresh from server
      setResult({ score, max, percentage });
    } catch (err) {
      console.error('Submit homework error:', err);
    } finally {
      setSubmitting(false);
    }
  }, [activeHw, hwQuestions, answers, authStudentId, studentName, school?.id, refetchSubs]);

  // ══ RENDER: Learner – quiz taking ══════════════════════════════════════════
  if (role === 'learner' && activeHw && !result) {
    if (loadingQ) {
      return (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="animate-spin text-primary" size={28} />
        </div>
      );
    }
    return (
      <div className="space-y-4">
        {/* Back + title */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveHw(null)}
            className="p-2 rounded-lg hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft size={18} />
          </button>
          <div>
            <h2 className="text-lg font-bold text-foreground">{activeHw.title}</h2>
            <p className="text-xs text-muted-foreground">
              {activeHw.subject} &middot; {activeHw.questionCount} questions &middot; {activeHw.totalMarks} marks
              {activeHw.timeLimitMinutes ? ` · ${activeHw.timeLimitMinutes} min` : ''}
            </p>
          </div>
        </div>

        <div className="lumina-card p-3 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-lg flex items-center gap-2">
          <AlertCircle size={15} className="shrink-0" />
          You can only attempt this homework once. Make sure you are ready before submitting.
        </div>

        {activeHw.instructions && (
          <div className="lumina-card p-4 text-sm text-muted-foreground border-l-4 border-primary/40">
            {activeHw.instructions}
          </div>
        )}

        <form onSubmit={submitHomework}>
          <div className="space-y-4">
            {hwQuestions.map((q, i) => (
              <div key={q.id} className="lumina-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-muted-foreground uppercase">
                    Question {i + 1} of {hwQuestions.length}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {q.marks} mark{q.marks !== 1 ? 's' : ''}
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground">{q.questionText}</p>

                {/* Multiple choice */}
                {q.type === 'multiple_choice' && q.options && (
                  <div className="space-y-2">
                    {q.options.map(opt => (
                      <label
                        key={opt.label}
                        className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          answers[q.id] === opt.label
                            ? 'border-primary bg-primary/5'
                            : 'border-border hover:bg-muted/30'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          value={opt.label}
                          checked={answers[q.id] === opt.label}
                          onChange={() => setAnswers(prev => ({ ...prev, [q.id]: opt.label }))}
                          required
                          className="sr-only"
                        />
                        <span className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 text-xs font-bold transition-colors ${
                          answers[q.id] === opt.label
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border text-muted-foreground'
                        }`}>
                          {opt.label}
                        </span>
                        <span className="text-sm text-foreground">{opt.value}</span>
                      </label>
                    ))}
                  </div>
                )}

                {/* True / False */}
                {q.type === 'true_false' && (
                  <div className="flex gap-3">
                    {['True', 'False'].map(v => (
                      <label
                        key={v}
                        className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-lg border cursor-pointer transition-all ${
                          answers[q.id] === v ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/30'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          value={v}
                          checked={answers[q.id] === v}
                          onChange={() => setAnswers(prev => ({ ...prev, [q.id]: v }))}
                          required
                          className="sr-only"
                        />
                        <span className={`text-sm font-semibold ${answers[q.id] === v ? 'text-primary' : 'text-foreground'}`}>
                          {v}
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                {/* Short answer */}
                {q.type === 'short_answer' && (
                  <input
                    type="text"
                    value={answers[q.id] ?? ''}
                    onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Your answer..."
                    required
                    className="lumina-input text-sm w-full"
                  />
                )}

                {/* Essay */}
                {q.type === 'essay' && (
                  <textarea
                    value={answers[q.id] ?? ''}
                    onChange={e => setAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Write your answer here..."
                    rows={5}
                    required
                    className="lumina-input text-sm w-full resize-none"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <button type="submit" disabled={submitting} className="lumina-btn-primary">
              {submitting
                ? <><Loader2 size={14} className="animate-spin" /> Submitting…</>
                : 'Submit Homework'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ══ RENDER: Learner – result screen ════════════════════════════════════════
  if (role === 'learner' && result) {
    const pct = result.percentage;
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-6 text-center">
        <div className={`w-24 h-24 rounded-full flex items-center justify-center shadow-lg ${scoreBg(pct)}`}>
          {pct >= 50
            ? <CheckCircle2 size={40} className={scoreColor(pct)} />
            : <AlertCircle size={40} className="text-red-500" />}
        </div>
        <div>
          <p className="text-5xl font-bold text-foreground">{pct}%</p>
          <p className="text-lg font-semibold mt-1 text-foreground">{result.score} / {result.max} marks</p>
          <p className="text-sm text-muted-foreground mt-1">
            {pct >= 80 ? 'Outstanding!' : pct >= 70 ? 'Well done!' : pct >= 50 ? 'Keep it up!' : 'Keep practicing!'}
          </p>
          {hwQuestions.some(q => q.type === 'short_answer' || q.type === 'essay') && (
            <p className="text-xs text-muted-foreground mt-2 italic">
              Written answers will be marked by your teacher.
            </p>
          )}
        </div>
        <button
          onClick={() => { setActiveHw(null); setResult(null); }}
          className="lumina-btn-primary"
        >
          Back to Homework
        </button>
      </div>
    );
  }

  // ══ RENDER: Parent view ════════════════════════════════════════════════════
  if (role === 'parent') {
    const hwMap = new Map(homeworks.map(h => [h.id, h]));
    return (
      <div className="lumina-card p-5 space-y-4">
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <BookOpen size={18} className="text-primary" /> Homework Results
        </h2>

        {mySubmissions.length === 0 ? (
          <div className="text-center py-10">
            <BookOpen size={28} className="mx-auto text-muted-foreground/30 mb-2" />
            <p className="text-sm text-muted-foreground">No homework submitted yet.</p>
          </div>
        ) : (
          <>
            {/* Parent summary row */}
            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  label: 'Submitted',
                  val: mySubmissions.length,
                  color: 'text-foreground',
                },
                {
                  label: 'Average',
                  val: `${Math.round(mySubmissions.reduce((s, r) => s + (r.percentage ?? 0), 0) / mySubmissions.length)}%`,
                  color: scoreColor(
                    Math.round(mySubmissions.reduce((s, r) => s + (r.percentage ?? 0), 0) / mySubmissions.length)
                  ),
                },
                {
                  label: 'Pass Rate',
                  val: `${Math.round((mySubmissions.filter(s => (s.percentage ?? 0) >= 50).length / mySubmissions.length) * 100)}%`,
                  color: 'text-foreground',
                },
              ].map(stat => (
                <div key={stat.label} className="rounded-xl bg-muted/30 p-3 text-center">
                  <p className={`text-xl font-bold ${stat.color}`}>{stat.val}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              {mySubmissions.map(s => {
                const hw = hwMap.get(s.homeworkId);
                const pct = s.percentage ?? 0;
                return (
                  <div key={s.id} className="flex items-center justify-between p-3 rounded-xl border border-border hover:bg-muted/10 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${scoreBg(pct)}`}>
                        {pct >= 50
                          ? <CheckCircle2 size={15} className={scoreColor(pct)} />
                          : <AlertCircle size={15} className="text-red-500" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {hw?.title ?? 'Homework'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hw?.subject ?? ''}{hw?.targetGrade ? ` · Grade ${hw.targetGrade}` : ''}{hw?.term ? ` · ${hw.term}` : ''}
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {s.submittedAt ? new Date(s.submittedAt).toLocaleDateString() : '—'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-4">
                      <p className={`text-xl font-bold ${scoreColor(pct)}`}>{pct}%</p>
                      <p className="text-xs text-muted-foreground">{s.autoScore ?? '?'} / {s.maxScore ?? '?'}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  // ══ RENDER: Learner – homework list ════════════════════════════════════════
  if (role === 'learner') {
    const activeHomeworks = homeworks.filter(h => h.status === 'active');
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">My Homework</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {activeHomeworks.length} active assignment{activeHomeworks.length !== 1 ? 's' : ''}
          </p>
        </div>

        {activeHomeworks.length === 0 ? (
          <div className="text-center py-16">
            <BookOpen size={28} className="mx-auto text-muted-foreground/30 mb-2" />
            <p className="text-sm text-muted-foreground">No active homework at the moment.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeHomeworks.map(hw => {
              const submitted = submittedIds.has(hw.id);
              const sub = mySubmissions.find(s => s.homeworkId === hw.id);
              const isOverdue = hw.dueDate && new Date(hw.dueDate) < new Date() && !submitted;
              return (
                <div key={hw.id} className="lumina-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-lg shrink-0 flex items-center justify-center ${submitted ? 'bg-emerald-500/10' : 'bg-primary/10'}`}>
                        {submitted
                          ? <CheckCircle2 size={17} className="text-emerald-600" />
                          : <BookOpen size={17} className="text-primary" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{hw.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {hw.subject} &middot; {hw.questionCount} question{hw.questionCount !== 1 ? 's' : ''} &middot; {hw.totalMarks} marks
                        </p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {hw.term && <span className="text-xs text-muted-foreground">{hw.term}</span>}
                          {hw.dueDate && <span className="text-xs text-muted-foreground">Due: {hw.dueDate}</span>}
                          {isOverdue && <span className="text-[10px] font-bold text-destructive">Overdue</span>}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {submitted && sub ? (
                        <div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full">
                            <CheckCircle2 size={9} /> Done
                          </span>
                          {sub.percentage != null && (
                            <p className={`text-sm font-bold mt-1 ${scoreColor(sub.percentage)}`}>
                              {sub.percentage}%
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col items-end gap-1">
                          <button
                            onClick={() => startHomework(hw)}
                            className="lumina-btn-primary text-xs px-3 py-1.5"
                          >
                            Start
                          </button>
                          <span className="text-[9px] text-amber-600 dark:text-amber-400 font-medium">One attempt only</span>
                        </div>
                      )}
                    </div>
                  </div>
                  {hw.instructions && (
                    <p className="mt-2 text-xs text-muted-foreground line-clamp-2 pl-12">
                      {hw.instructions}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ══ RENDER: Admin view ═════════════════════════════════════════════════════
  return (
    <>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">{homeworks.length} homework{homeworks.length !== 1 ? 's' : ''} created</p>
          </div>
          <button
            onClick={() => { setShowCreate(true); setHwForm(emptyHwForm()); setQuestions([defaultQ()]); setSaveError(''); }}
            className="lumina-btn-primary text-sm"
          >
            <Plus size={15} /> Create Homework
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={adminGradeFilter}
            onChange={e => setAdminGradeFilter(e.target.value)}
            className="lumina-input text-xs py-1.5 w-auto max-w-[120px]"
          >
            <option value="">All Grades</option>
            {gradesInData.map(g => <option key={g} value={g}>{getGradeLabel(g)}</option>)}
          </select>
          <div className="flex rounded-lg border border-border overflow-hidden">
            {[
              { v: '', l: 'All' }, { v: 'draft', l: 'Draft' },
              { v: 'active', l: 'Active' }, { v: 'closed', l: 'Closed' },
            ].map(f => (
              <button
                key={f.v}
                onClick={() => setAdminStatusFilter(f.v)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  adminStatusFilter === f.v
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                }`}
              >
                {f.l}
              </button>
            ))}
          </div>
        </div>

        {/* Empty state */}
        {filteredHw.length === 0 ? (
          <div className="text-center py-20">
            <BookOpen size={28} className="mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-base font-semibold text-foreground">No homework found</p>
            <p className="text-sm text-muted-foreground mt-1">
              Create online homework with automatic marking for your students.
            </p>
          </div>
        ) : (
          <div className="lumina-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Title</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Grade</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Subject</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Term</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Questions</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHw.map(hw => (
                    <tr key={hw.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{hw.title}</p>
                        {hw.dueDate && <p className="text-[10px] text-muted-foreground">Due: {hw.dueDate}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-primary/10 text-primary">
                          <GraduationCap size={10} /> {getGradeLabel(hw.targetGrade)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{hw.subject}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{hw.term}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-xs text-foreground">
                          <ListChecks size={12} className="text-muted-foreground" />
                          {hw.questionCount} &middot; {hw.totalMarks} marks
                        </span>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={hw.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openSubmissions(hw)}
                            className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground transition-colors"
                            title="View Submissions"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            onClick={() => deleteHomework(hw.id)}
                            className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ── Create Homework Modal ─────────────────────────────────────────── */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowCreate(false)} />
          <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-4xl mx-4 max-h-[85vh] overflow-y-auto">
            <form onSubmit={saveHomework}>
              {/* Modal header */}
              <div className="px-5 pt-4 pb-1 flex items-center justify-between sticky top-0 bg-card border-b border-border/60 z-10">
                <div>
                  <h2 className="text-base font-bold text-foreground">Create Homework</h2>
                  <p className="text-xs text-muted-foreground">Online homework with auto-marking</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Homework details */}
              <div className="px-5 py-3 grid grid-cols-1 sm:grid-cols-3 gap-x-3 gap-y-2">
                <div className="sm:col-span-3">
                  <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Title</label>
                  <input
                    value={hwForm.title}
                    onChange={e => setHwForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="e.g. Term 1 Mathematics Homework"
                    required
                    className="lumina-input mt-0.5 text-xs py-1.5 w-full"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Subject</label>
                  <SubjectAutocomplete
                    value={hwForm.subject}
                    onChange={v => setHwForm(f => ({ ...f, subject: v }))}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Target Grade</label>
                  <select
                    value={hwForm.targetGrade}
                    onChange={e => setHwForm(f => ({ ...f, targetGrade: e.target.value }))}
                    required
                    className="lumina-input mt-0.5 text-xs py-1.5 w-full"
                  >
                    <option value="">Select grade…</option>
                    {GRADE_OPTIONS.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Term</label>
                  <select
                    value={hwForm.term}
                    onChange={e => setHwForm(f => ({ ...f, term: e.target.value }))}
                    required
                    className="lumina-input mt-0.5 text-xs py-1.5 w-full"
                  >
                    <option value="">Select term…</option>
                    {TERM_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Due Date</label>
                  <input
                    type="date"
                    value={hwForm.dueDate}
                    onChange={e => setHwForm(f => ({ ...f, dueDate: e.target.value }))}
                    className="lumina-input mt-0.5 text-xs py-1.5 w-full"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    Time Limit (min)
                  </label>
                  <input
                    type="number"
                    value={hwForm.timeLimitMinutes}
                    onChange={e => setHwForm(f => ({ ...f, timeLimitMinutes: e.target.value }))}
                    min={0}
                    max={60}
                    placeholder="Optional (max 60)"
                    className="lumina-input mt-0.5 text-xs py-1.5 w-full"
                  />
                  <p className="text-[10px] text-muted-foreground mt-0.5">Max 1 hour. Learners get one attempt only.</p>
                </div>
                <div>
                  <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Status</label>
                  <select
                    value={hwForm.status}
                    onChange={e => setHwForm(f => ({ ...f, status: e.target.value as Homework['status'] }))}
                    className="lumina-input mt-0.5 text-xs py-1.5 w-full"
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    Instructions (optional)
                  </label>
                  <textarea
                    value={hwForm.instructions}
                    onChange={e => setHwForm(f => ({ ...f, instructions: e.target.value }))}
                    rows={2}
                    placeholder="Instructions for students…"
                    className="lumina-input mt-0.5 text-xs py-1.5 w-full"
                  />
                </div>
              </div>

              {/* Question builder */}
              <div className="px-5 pb-4 border-t border-border/60 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Questions</p>
                    <p className="text-xs text-muted-foreground">
                      {questions.length} question{questions.length !== 1 ? 's' : ''} &middot;&nbsp;
                      {questions.reduce((s, q) => s + q.marks, 0)} total marks
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setQuestions(prev => [...prev, defaultQ()]); setActiveQIdx(questions.length); }}
                    className="lumina-btn-ghost text-xs"
                  >
                    <Plus size={13} /> Add Question
                  </button>
                </div>

                {/* Compact question strip list */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {questions.map((q, i) => {
                    const typeLabel = Q_TYPES.find(t => t.value === q.type)?.label ?? q.type;
                    return (
                      <button
                        key={q.tempId}
                        type="button"
                        onClick={() => setActiveQIdx(i)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                          activeQIdx === i
                            ? 'border-primary bg-primary/10 text-primary shadow-sm'
                            : q.questionText.trim()
                              ? 'border-border bg-muted/20 text-foreground hover:border-primary/40'
                              : 'border-dashed border-border bg-muted/10 text-muted-foreground hover:border-primary/40'
                        }`}
                      >
                        <span className="font-bold">Q{i + 1}</span>
                        <span className="text-[10px] opacity-70">{typeLabel}</span>
                        <span className="text-[10px] opacity-60">{q.marks}mk</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active question editor */}
                {questions[activeQIdx] && (
                  <QuestionEditor
                    key={questions[activeQIdx].tempId}
                    q={questions[activeQIdx]}
                    idx={activeQIdx}
                    onChange={updated =>
                      setQuestions(prev => prev.map((x, i) => i === activeQIdx ? updated : x))
                    }
                    onDelete={() => {
                      setQuestions(prev => prev.filter((_, i) => i !== activeQIdx));
                      setActiveQIdx(prev => Math.max(0, prev - 1));
                    }}
                  />
                )}
              </div>

              {saveError && (
                <div className="mx-5 mb-2 text-xs text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                  {saveError}
                </div>
              )}

              <div className="px-5 py-3 border-t border-border flex justify-end gap-2">
                <button
                  type="button" onClick={() => setShowCreate(false)}
                  className="lumina-btn-ghost text-xs" disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || questions.length === 0}
                  className="lumina-btn-primary text-xs"
                >
                  {saving ? <><Loader2 size={13} className="animate-spin" /> Saving…</> : 'Save Homework'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Submissions Modal ─────────────────────────────────────────────── */}
      {viewSubs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setViewSubs(null)} />
          <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col">
            <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-border/60 shrink-0">
              <div>
                <h2 className="text-base font-bold text-foreground">Submissions</h2>
                <p className="text-xs text-muted-foreground">{viewSubs.title}</p>
              </div>
              <button
                onClick={() => setViewSubs(null)}
                className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              {loadingAdminSubs ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="animate-spin text-primary" size={24} />
                </div>
              ) : adminSubs.length === 0 ? (
                <div className="text-center py-10">
                  <Users size={24} className="mx-auto text-muted-foreground/30 mb-2" />
                  <p className="text-sm text-muted-foreground">No submissions yet.</p>
                </div>
              ) : (
                <>
                  {/* Summary */}
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    <div className="rounded-xl bg-muted/30 p-3 text-center">
                      <p className="text-lg font-bold text-foreground">{adminSubs.length}</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Submitted</p>
                    </div>
                    <div className="rounded-xl bg-muted/30 p-3 text-center">
                      <p className="text-lg font-bold text-foreground">
                        {Math.round(adminSubs.reduce((s, r) => s + (r.percentage ?? 0), 0) / adminSubs.length)}%
                      </p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Average</p>
                    </div>
                    <div className="rounded-xl bg-muted/30 p-3 text-center">
                      <p className="text-lg font-bold text-foreground">
                        {Math.round((adminSubs.filter(s => (s.percentage ?? 0) >= 50).length / adminSubs.length) * 100)}%
                      </p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Pass Rate</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {adminSubs.map(s => {
                      const pct = s.percentage ?? 0;
                      return (
                        <div
                          key={s.id}
                          onClick={() => openMarking(s)}
                          className="flex items-center justify-between p-3 rounded-xl border border-border hover:bg-muted/10 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center ${scoreBg(pct)}`}>
                              {pct >= 50
                                ? <CheckCircle2 size={13} className={scoreColor(pct)} />
                                : <AlertCircle size={13} className="text-red-500" />}
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-foreground">
                                {s.studentName ?? s.studentId}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {s.submittedAt ? new Date(s.submittedAt).toLocaleDateString() : '—'}
                                {s.status === 'marked' && <span className="ml-1 text-emerald-600 font-medium">· Marked</span>}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className={`text-sm font-bold ${scoreColor(pct)}`}>{pct}%</p>
                              <p className="text-[10px] text-muted-foreground">
                                {s.autoScore ?? '?'} / {s.maxScore ?? '?'}
                              </p>
                            </div>
                            <Pencil size={13} className="text-muted-foreground" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Marking Modal ──────────────────────────────────────────────────── */}
      {markingSub && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMarkingSub(null)} />
          <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-3xl mx-4 max-h-[85vh] flex flex-col">
            <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-border/60 shrink-0">
              <div>
                <h2 className="text-base font-bold text-foreground">Mark Submission</h2>
                <p className="text-xs text-muted-foreground">
                  {markingSub.studentName ?? markingSub.studentId}
                </p>
              </div>
              <button
                onClick={() => setMarkingSub(null)}
                className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {markingQuestions.length === 0 ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="animate-spin text-primary" size={24} />
                </div>
              ) : (
                markingQuestions.map((q, idx) => {
                  const studentAnswer = markingSub.answers[q.id] ?? '';
                  const isAutoMarked = q.type === 'multiple_choice' || q.type === 'true_false';
                  const isCorrect = isAutoMarked && studentAnswer === q.correctAnswer;
                  return (
                    <div key={q.id} className="rounded-xl border border-border p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <p className="text-xs font-bold text-foreground">
                            Q{idx + 1}. {q.questionText}
                          </p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">
                            {q.type.replace('_', ' ')} · {q.marks} mark{q.marks !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>

                      {/* Student's answer */}
                      <div className={`rounded-lg p-3 text-sm ${isAutoMarked ? (isCorrect ? 'bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20' : 'bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20') : 'bg-muted/30 border border-border'}`}>
                        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-1">Student's Answer</p>
                        <p className="text-sm text-foreground whitespace-pre-wrap">
                          {studentAnswer || <span className="italic text-muted-foreground">No answer</span>}
                        </p>
                        {isAutoMarked && q.correctAnswer && (
                          <p className="text-[10px] mt-1.5 text-muted-foreground">
                            Correct answer: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{q.correctAnswer}</span>
                            {isCorrect ? ' ✓' : ' ✗'}
                          </p>
                        )}
                      </div>

                      {/* Marks input */}
                      <div className="flex items-center gap-2">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                          Marks:
                        </label>
                        {isAutoMarked ? (
                          <span className={`text-sm font-bold ${isCorrect ? 'text-emerald-600' : 'text-red-500'}`}>
                            {manualMarks[q.id] ?? 0} / {q.marks}
                          </span>
                        ) : (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={q.marks}
                              value={manualMarks[q.id] ?? 0}
                              onChange={e => {
                                const v = Math.min(q.marks, Math.max(0, Number(e.target.value) || 0));
                                setManualMarks(prev => ({ ...prev, [q.id]: v }));
                              }}
                              className="lumina-input text-sm py-1 w-16 text-center"
                            />
                            <span className="text-sm text-muted-foreground">/ {q.marks}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer with total & save */}
            {markingQuestions.length > 0 && (
              <div className="px-5 py-3 border-t border-border/60 flex items-center justify-between shrink-0">
                <div className="text-sm text-foreground">
                  <span className="font-bold">
                    Total: {Object.values(manualMarks).reduce((s, v) => s + v, 0)}
                  </span>
                  <span className="text-muted-foreground"> / {markingQuestions.reduce((s, q) => s + q.marks, 0)}</span>
                  <span className="ml-2 text-muted-foreground">
                    ({markingQuestions.reduce((s, q) => s + q.marks, 0) > 0
                      ? Math.round((Object.values(manualMarks).reduce((s, v) => s + v, 0) / markingQuestions.reduce((s, q) => s + q.marks, 0)) * 100)
                      : 0}%)
                  </span>
                </div>
                <button
                  onClick={saveMarks}
                  disabled={savingMarks}
                  className="lumina-btn-primary text-xs px-4 py-2"
                >
                  {savingMarks ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : 'Save Marks'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
