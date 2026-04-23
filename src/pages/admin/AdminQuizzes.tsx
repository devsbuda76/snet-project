import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DeleteDialog } from '@/components/shared/FormModal';
import { useQuizQuestions } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import {
  FileText, Plus, Pencil, Trash2, Search, CheckCircle2,
  HelpCircle, ListOrdered, BookOpen, ChevronDown, ChevronRight,
  Trophy, BarChart3, Users, XCircle, Filter,
} from 'lucide-react';
import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import type { QuizQuestion } from '@/types';

/* ─── South African Subjects (Primary, High School, TVET) ──── */
const SA_SUBJECTS = [
  'Home Language', 'First Additional Language', 'Second Additional Language',
  'English', 'Afrikaans', 'IsiZulu', 'IsiXhosa', 'Sesotho', 'Setswana',
  'Sepedi', 'SiSwati', 'Tshivenda', 'Xitsonga', 'IsiNdebele',
  'Mathematics', 'Life Skills', 'Natural Sciences and Technology',
  'Social Sciences', 'Creative Arts', 'Technology',
  'Economic and Management Sciences',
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

function SubjectAutocomplete({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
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
        placeholder={placeholder ?? 'Start typing a subject...'}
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

/* ─── Custom form for quiz questions (options are dynamic) ───── */

interface QuizFormProps {
  open: boolean;
  onClose: () => void;
  title: string;
  initial: QuizFormData;
  onSubmit: (data: QuizFormData) => Promise<void>;
}

interface QuizFormData {
  subject: string;
  target_grade: string;
  question: string;
  options: string[];
  correct_answer: number;
  sort_order: number;
}

function QuizFormModal({ open, onClose, title, initial, onSubmit }: QuizFormProps) {
  const [form, setForm] = useState<QuizFormData>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) { setForm(initial); setError(''); }
  }, [open, initial]);

  const setField = <K extends keyof QuizFormData>(key: K, val: QuizFormData[K]) =>
    setForm(prev => ({ ...prev, [key]: val }));

  const setOption = (idx: number, val: string) => {
    const opts = [...form.options];
    opts[idx] = val;
    setForm(prev => ({ ...prev, options: opts }));
  };

  const addOption = () => setForm(prev => ({ ...prev, options: [...prev.options, ''] }));
  const removeOption = (idx: number) => {
    const opts = form.options.filter((_, i) => i !== idx);
    let correct = form.correct_answer;
    if (idx === correct) correct = 0;
    else if (idx < correct) correct--;
    setForm(prev => ({ ...prev, options: opts, correct_answer: correct }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.options.length < 2) { setError('Add at least 2 options'); return; }
    if (form.options.some(o => !o.trim())) { setError('All options must have text'); return; }
    setSaving(true);
    setError('');
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>{open && (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSubmit}>
            <div className="px-6 pt-6 pb-2">
              <h2 className="text-lg font-bold text-foreground">{title}</h2>
              <p className="text-sm text-muted-foreground mt-0.5">Define a multiple-choice question for a course quiz.</p>
            </div>

            <div className="px-6 py-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {/* Subject */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Subject</label>
                  <SubjectAutocomplete value={form.subject} onChange={v => setField('subject', v)} />
                </div>
                {/* Target Grade */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Target Grade</label>
                  <select value={form.target_grade} onChange={e => setField('target_grade', e.target.value)} required className="lumina-input mt-1 text-sm w-full">
                    <option value="">Select grade...</option>
                    {gradeOptions.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Question */}
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Question</label>
                <textarea
                  value={form.question}
                  onChange={e => setField('question', e.target.value)}
                  placeholder="e.g. What is the derivative of x²?"
                  required rows={2}
                  className="lumina-input mt-1 text-sm w-full"
                />
              </div>

              {/* Options */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Answer Options</label>
                  <button type="button" onClick={addOption} className="text-xs text-primary hover:underline flex items-center gap-1">
                    <Plus size={12} /> Add Option
                  </button>
                </div>
                <div className="space-y-2">
                  {form.options.map((opt, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setField('correct_answer', i)}
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                          form.correct_answer === i
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-border text-muted-foreground hover:border-muted-foreground'
                        }`}
                        title={form.correct_answer === i ? 'Correct answer' : 'Mark as correct'}
                      >
                        {form.correct_answer === i ? <CheckCircle2 size={14} /> : <span className="text-xs font-bold">{String.fromCharCode(65 + i)}</span>}
                      </button>
                      <input
                        value={opt}
                        onChange={e => setOption(i, e.target.value)}
                        placeholder={`Option ${String.fromCharCode(65 + i)}`}
                        className="lumina-input text-sm flex-1"
                        required
                      />
                      {form.options.length > 2 && (
                        <button type="button" onClick={() => removeOption(i)} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1.5">Click the circle to mark the correct answer (green = correct).</p>
              </div>

              {/* Sort Order */}
              <div className="max-w-[120px]">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Sort Order</label>
                <input
                  type="number"
                  value={form.sort_order}
                  onChange={e => setField('sort_order', Number(e.target.value))}
                  min={0}
                  className="lumina-input mt-1 text-sm w-full"
                />
              </div>

              {error && <p className="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{error}</p>}
            </div>

            <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
              <button type="button" onClick={onClose} className="lumina-btn-ghost text-sm" disabled={saving}>Cancel</button>
              <button type="submit" className="lumina-btn-primary text-sm" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}</>
  );
}

/* ─── Main Page ────────────────────────────────────────────────── */

const gradeOptions = [
  { label: 'Grade R', value: 'R' },
  ...Array.from({ length: 7 }, (_, i) => ({ label: `Grade ${i + 1}`, value: String(i + 1) })),
  ...Array.from({ length: 5 }, (_, i) => ({ label: `Grade ${i + 8}`, value: String(i + 8) })),
  ...['N1','N2','N3','N4','N5','N6'].map(g => ({ label: g, value: g })),
  ...['NCV L2','NCV L3','NCV L4'].map(g => ({ label: g, value: g })),
];

const emptyQuiz: QuizFormData = { subject: '', target_grade: '', question: '', options: ['', '', '', ''], correct_answer: 0, sort_order: 0 };

/* ─── Quiz Results sub-types ─────────────────────────────────── */
interface QuizResult {
  id: string;
  student_id: string;
  student_name: string;
  student_email: string;
  subject: string;
  target_grade: string;
  score: number;
  total: number;
  percentage: number;
  completed_at: string;
}

export const QuizzesPanel = () => {
  const { school } = useAuth();
  const [activeTab, setActiveTab] = useState<'questions' | 'results'>('questions');
  const [subjectFilter, setSubjectFilter] = useState('');
  const { data: allQuestions, refetch } = useQuizQuestions(subjectFilter || undefined);
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInit, setFormInit] = useState<QuizFormData>(emptyQuiz);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteQuizOpen, setDeleteQuizOpen] = useState(false);
  const [deletingQuiz, setDeletingQuiz] = useState<{ subject: string; grade: string; ids: string[] } | null>(null);

  /* ── Results state ── */
  const [results, setResults] = useState<QuizResult[]>([]);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultSearch, setResultSearch] = useState('');
  const [resultSubjectFilter, setResultSubjectFilter] = useState('');
  const [resultGradeFilter, setResultGradeFilter] = useState('');
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);

  const fetchResults = useCallback(async () => {
    setResultsLoading(true);
    let query = supabase
      .from('quiz_results')
      .select('id, student_id, subject, target_grade, score, total, percentage, completed_at')
      .order('completed_at', { ascending: false });

    if (school?.id) {
      query = query.eq('school_id', school.id);
    }

    const { data } = await query;
    if (data && data.length > 0) {
      const studentIds = [...new Set(data.map(r => r.student_id))];
      const { data: students } = await supabase.from('students').select('id, name, email').in('id', studentIds);
      const studentMap = new Map((students ?? []).map(s => [s.id, s]));
      setResults(data.map(r => ({
        ...r,
        student_name: studentMap.get(r.student_id)?.name ?? 'Unknown',
        student_email: studentMap.get(r.student_id)?.email ?? '',
      })));
    } else {
      setResults([]);
    }
    setResultsLoading(false);
  }, [school?.id]);

  useEffect(() => { if (activeTab === 'results') fetchResults(); }, [activeTab, fetchResults]);

  const resultSubjects = useMemo(() => [...new Set(results.map(r => r.subject))].sort(), [results]);
  const resultGrades = useMemo(() => [...new Set(results.map(r => r.target_grade).filter(Boolean))].sort(), [results]);
  const filteredResults = useMemo(() => {
    let f = results;
    if (resultSearch) { const q = resultSearch.toLowerCase(); f = f.filter(r => r.student_name.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q) || r.student_email.toLowerCase().includes(q)); }
    if (resultSubjectFilter) f = f.filter(r => r.subject === resultSubjectFilter);
    if (resultGradeFilter) f = f.filter(r => r.target_grade === resultGradeFilter);
    return f;
  }, [results, resultSearch, resultSubjectFilter, resultGradeFilter]);
  const groupedByStudent = useMemo(() => {
    const map = new Map<string, { name: string; email: string; results: QuizResult[] }>();
    for (const r of filteredResults) {
      if (!map.has(r.student_id)) map.set(r.student_id, { name: r.student_name, email: r.student_email, results: [] });
      map.get(r.student_id)!.results.push(r);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [filteredResults]);
  const rAvgScore = filteredResults.length > 0 ? Math.round(filteredResults.reduce((s, r) => s + r.percentage, 0) / filteredResults.length) : 0;
  const rUniqueStudents = new Set(filteredResults.map(r => r.student_id)).size;
  const rPassRate = filteredResults.length > 0 ? Math.round((filteredResults.filter(r => r.percentage >= 50).length / filteredResults.length) * 100) : 0;

  const openAdd = (prefillSubject?: string, prefillGrade?: string) => {
    setEditingId(null);
    setFormInit({ ...emptyQuiz, subject: prefillSubject ?? subjectFilter, target_grade: prefillGrade ?? '' });
    setFormOpen(true);
  };
  const openEdit = (q: QuizQuestion) => {
    setEditingId(q.id);
    setFormInit({
      subject: q.subject ?? '',
      target_grade: q.targetGrade ?? '',
      question: q.question,
      options: [...q.options],
      correct_answer: q.correctAnswer,
      sort_order: q.sortOrder ?? 0,
    });
    setFormOpen(true);
  };
  const openDelete = (id: string) => { setDeletingId(id); setDeleteOpen(true); };

  const handleSubmit = async (data: QuizFormData) => {
    const payload = {
      subject: data.subject,
      target_grade: data.target_grade,
      question: data.question,
      options: data.options,
      correct_answer: data.correct_answer,
      sort_order: data.sort_order,
    };
    if (editingId) await updateRow('quiz_questions', editingId, payload);
    else await insertRow('quiz_questions', payload, school?.id);
    await refetch();
  };

  const handleDelete = async () => {
    if (deletingId) await deleteRow('quiz_questions', deletingId);
    await refetch();
  };

  const openDeleteQuiz = (group: { subject: string; grade: string; questions: QuizQuestion[] }) => {
    setDeletingQuiz({ subject: group.subject, grade: group.grade, ids: group.questions.map(q => q.id) });
    setDeleteQuizOpen(true);
  };

  const handleDeleteQuiz = async () => {
    if (!deletingQuiz || deletingQuiz.ids.length === 0) return;
    await supabase.from('quiz_questions').delete().in('id', deletingQuiz.ids);
    setDeleteQuizOpen(false);
    setDeletingQuiz(null);
    await refetch();
  };

  // Filter by search
  const filtered = useMemo(() => {
    if (!search) return allQuestions;
    const q = search.toLowerCase();
    return allQuestions.filter(qq =>
      qq.question.toLowerCase().includes(q) ||
      (qq.subject?.toLowerCase().includes(q))
    );
  }, [allQuestions, search]);

  // Sort by sort_order
  const sorted = useMemo(() => [...filtered].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)), [filtered]);

  // Group by subject + grade to form quizzes
  const quizGroups = useMemo(() => {
    const map = new Map<string, { subject: string; grade: string; questions: typeof sorted }>();
    for (const q of sorted) {
      const key = `${q.subject ?? 'Unset'}|||${q.targetGrade ?? ''}`;
      if (!map.has(key)) map.set(key, { subject: q.subject ?? 'Unset', grade: q.targetGrade ?? '', questions: [] });
      map.get(key)!.questions.push(q);
    }
    return Array.from(map.values());
  }, [sorted]);

  const [expandedQuizzes, setExpandedQuizzes] = useState<Set<string>>(new Set());
  const toggleQuiz = (key: string) => setExpandedQuizzes(prev => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <FileText size={16} className="text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Quizzes</h1>
              <p className="text-[13px] text-muted-foreground">
                {allQuestions.length} question{allQuestions.length !== 1 ? 's' : ''}
                {subjectFilter && ` in ${subjectFilter}`}
              </p>
            </div>
          </div>
          {activeTab === 'questions' && (
            <button onClick={() => openAdd()} className="lumina-btn-primary">
              <Plus size={16} /> New Quiz Question
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-muted/50 rounded-lg w-fit">
          <button
            onClick={() => setActiveTab('questions')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'questions' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Questions
          </button>
          <button
            onClick={() => setActiveTab('results')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'results' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Results
          </button>
        </div>

        {/* ═══ Questions Tab ═══ */}
        {activeTab === 'questions' && (<>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
              <HelpCircle size={18} className="text-violet-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{allQuestions.length}</p>
              <p className="text-xs text-muted-foreground">Questions</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <BookOpen size={18} className="text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{new Set(allQuestions.map(q => q.subject).filter(Boolean)).size}</p>
              <p className="text-xs text-muted-foreground">Subjects</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <ListOrdered size={18} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{Math.round(allQuestions.reduce((s, q) => s + q.options.length, 0) / (allQuestions.length || 1))}</p>
              <p className="text-xs text-muted-foreground">Avg. Options</p>
            </div>
          </div>
        </div>

        {/* Filter & Search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search questions..."
              className="lumina-input pl-9 text-sm w-full"
            />
          </div>
          <div className="min-w-[200px]">
            <SubjectAutocomplete
              value={subjectFilter}
              onChange={v => setSubjectFilter(v)}
              placeholder="Filter by subject..."
            />
          </div>
        </div>

        {/* Empty State */}
        {sorted.length === 0 && (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
              <FileText size={28} className="text-muted-foreground/40" />
            </div>
            <p className="text-lg font-semibold text-foreground">No quiz questions</p>
            <p className="text-sm text-muted-foreground mt-1">Create questions for your course quizzes.</p>
            <button onClick={() => openAdd()} className="lumina-btn-primary mt-4 mx-auto">
              <Plus size={16} /> Create Question
            </button>
          </div>
        )}

        {/* Quizzes grouped by Subject + Grade */}
        <div className="space-y-4">
          {quizGroups.map(group => {
            const key = `${group.subject}|||${group.grade}`;
            const gradeName = group.grade ? (gradeOptions.find(g => g.value === group.grade)?.label ?? group.grade) : 'No grade';
            const isExpanded = expandedQuizzes.has(key);
            const estimatedTime = Math.ceil(group.questions.length * 30 / 60);

            return (
              <div key={key} className="lumina-card overflow-hidden">
                {/* Quiz header */}
                <button
                  type="button"
                  onClick={() => toggleQuiz(key)}
                  className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/30 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center shadow-md">
                      <FileText size={18} className="text-white" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground">{group.subject}</h3>
                      <p className="text-xs text-muted-foreground">
                        {gradeName} &middot; {group.questions.length} question{group.questions.length !== 1 ? 's' : ''} &middot; ~{estimatedTime} min
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium px-2 py-1 rounded-full bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-400">
                      {group.questions.length}Q
                    </span>
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); openDeleteQuiz(group); }}
                      className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete entire quiz"
                    >
                      <Trash2 size={14} />
                    </button>
                    {isExpanded ? <ChevronDown size={16} className="text-muted-foreground" /> : <ChevronRight size={16} className="text-muted-foreground" />}
                  </div>
                </button>

                {/* Expanded question list */}
                {isExpanded && (
                  <div className="border-t border-border">
                    <div className="divide-y divide-border">
                      {group.questions.map((q, idx) => (
                        <div key={q.id} className="px-5 py-3 group hover:bg-muted/20 transition-colors">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-violet-500/10 flex items-center justify-center shrink-0 text-xs font-bold text-violet-600">
                                {idx + 1}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold text-foreground">{q.question}</p>
                                <div className="flex flex-wrap gap-1.5 mt-1.5">
                                  {q.options.map((opt, i) => (
                                    <span
                                      key={i}
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${
                                        i === q.correctAnswer
                                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                                          : 'bg-muted/60 text-muted-foreground'
                                      }`}
                                    >
                                      {i === q.correctAnswer && <CheckCircle2 size={10} />}
                                      <span className="font-bold mr-0.5">{String.fromCharCode(65 + i)}.</span>
                                      {opt}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button onClick={() => openEdit(q)} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground transition-colors" title="Edit question">
                                <Pencil size={14} />
                              </button>
                              <button onClick={() => openDelete(q.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete question">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Add question to this quiz */}
                    <div className="px-5 py-3 border-t border-border bg-muted/10">
                      <button
                        type="button"
                        onClick={() => openAdd(group.subject, group.grade)}
                        className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 font-medium transition-colors"
                      >
                        <Plus size={14} /> Add question to this quiz
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        </>)}

        {/* ═══ Results Tab ═══ */}
        {activeTab === 'results' && (<>
          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="lumina-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <BarChart3 size={18} className="text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{rAvgScore}%</p>
                <p className="text-xs text-muted-foreground">Average Score</p>
              </div>
            </div>
            <div className="lumina-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <CheckCircle2 size={18} className="text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{rPassRate}%</p>
                <p className="text-xs text-muted-foreground">Pass Rate (≥50%)</p>
              </div>
            </div>
            <div className="lumina-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Users size={18} className="text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{rUniqueStudents}</p>
                <p className="text-xs text-muted-foreground">Students Attempted</p>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input value={resultSearch} onChange={e => setResultSearch(e.target.value)} placeholder="Search by student name or subject..." className="lumina-input pl-9 text-sm w-full" />
            </div>
            <select value={resultSubjectFilter} onChange={e => setResultSubjectFilter(e.target.value)} className="lumina-input text-sm py-2 min-w-[160px]">
              <option value="">All Subjects</option>
              {resultSubjects.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={resultGradeFilter} onChange={e => setResultGradeFilter(e.target.value)} className="lumina-input text-sm py-2 min-w-[140px]">
              <option value="">All Grades</option>
              {resultGrades.map(g => <option key={g} value={g}>Grade {g}</option>)}
            </select>
          </div>

          {/* Loading / Empty */}
          {resultsLoading ? (
            <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
          ) : filteredResults.length === 0 ? (
            <div className="text-center py-20">
              <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4"><Trophy size={28} className="text-muted-foreground/40" /></div>
              <p className="text-lg font-semibold text-foreground">No quiz results</p>
              <p className="text-sm text-muted-foreground mt-1">Results will appear here once students complete quizzes.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {groupedByStudent.map(([studentId, group]) => {
                const isExp = expandedStudent === studentId;
                const avgPct = Math.round(group.results.reduce((s, r) => s + r.percentage, 0) / group.results.length);
                const bestPct = Math.max(...group.results.map(r => r.percentage));
                return (
                  <div key={studentId} className="lumina-card overflow-hidden">
                    <button type="button" onClick={() => setExpandedStudent(isExp ? null : studentId)} className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/20 transition-colors text-left">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-bold">
                          {group.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-foreground">{group.name}</p>
                          <p className="text-xs text-muted-foreground">{group.email} &middot; {group.results.length} attempt{group.results.length !== 1 ? 's' : ''}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right hidden sm:block">
                          <p className={`text-sm font-bold ${avgPct >= 80 ? 'text-emerald-600' : avgPct >= 50 ? 'text-amber-600' : 'text-red-500'}`}>{avgPct}% avg</p>
                          <p className="text-[10px] text-muted-foreground">Best: {bestPct}%</p>
                        </div>
                        {isExp ? <ChevronDown size={16} className="text-muted-foreground" /> : <ChevronRight size={16} className="text-muted-foreground" />}
                      </div>
                    </button>
                    {isExp && (
                      <div className="border-t border-border divide-y divide-border">
                        {group.results.map(r => (
                          <div key={r.id} className="px-5 py-3 flex items-center justify-between hover:bg-muted/10 transition-colors">
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${r.percentage >= 80 ? 'bg-emerald-100 dark:bg-emerald-500/20' : r.percentage >= 50 ? 'bg-amber-100 dark:bg-amber-500/20' : 'bg-red-100 dark:bg-red-500/20'}`}>
                                {r.percentage >= 50 ? <CheckCircle2 size={14} className={r.percentage >= 80 ? 'text-emerald-600' : 'text-amber-600'} /> : <XCircle size={14} className="text-red-500" />}
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-foreground">{r.subject}</p>
                                <p className="text-[11px] text-muted-foreground">{r.target_grade ? `Grade ${r.target_grade}` : ''} &middot; {new Date(r.completed_at).toLocaleDateString()} at {new Date(r.completed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-sm text-muted-foreground">{r.score}/{r.total}</span>
                              <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${r.percentage >= 80 ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400' : r.percentage >= 50 ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400' : 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400'}`}>{r.percentage}%</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>)}
      </div>

      <QuizFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Question' : 'New Question'}
        initial={formInit}
        onSubmit={handleSubmit}
      />
      <DeleteDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete question?"
        description="This will permanently remove the quiz question. Students will no longer see it in their quizzes."
      />
      <DeleteDialog
        open={deleteQuizOpen}
        onClose={() => { setDeleteQuizOpen(false); setDeletingQuiz(null); }}
        onConfirm={handleDeleteQuiz}
        title="Delete entire quiz?"
        description={deletingQuiz ? `This will permanently delete all ${deletingQuiz.ids.length} question${deletingQuiz.ids.length !== 1 ? 's' : ''} in the ${deletingQuiz.subject}${deletingQuiz.grade ? ` (Grade ${deletingQuiz.grade})` : ''} quiz. This cannot be undone.` : ''}
      />
    </>
  );
};

const AdminQuizzes = () => (
  <DashboardLayout>
    <QuizzesPanel />
  </DashboardLayout>
);

export default AdminQuizzes;
