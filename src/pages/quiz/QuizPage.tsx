import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useQuizQuestions } from '@/hooks/useAdminData';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  CheckCircle2, XCircle, Trophy, Loader2, Clock, AlertTriangle,
  Play, Shield, BookOpen, Timer, ChevronRight, Zap, Target,
  Sparkles, Brain, Award, BarChart3, ArrowRight,
} from 'lucide-react';
import type { QuizQuestion } from '@/types';

const SECONDS_PER_QUESTION = 30;

/* Subject color palette for visual variety */
const SUBJECT_COLORS = [
  { bg: 'from-violet-500 to-purple-600', light: 'bg-violet-100 dark:bg-violet-500/20', text: 'text-violet-600 dark:text-violet-400', ring: 'ring-violet-500/30' },
  { bg: 'from-blue-500 to-cyan-500', light: 'bg-blue-100 dark:bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400', ring: 'ring-blue-500/30' },
  { bg: 'from-emerald-500 to-teal-500', light: 'bg-emerald-100 dark:bg-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400', ring: 'ring-emerald-500/30' },
  { bg: 'from-orange-500 to-amber-500', light: 'bg-orange-100 dark:bg-orange-500/20', text: 'text-orange-600 dark:text-orange-400', ring: 'ring-orange-500/30' },
  { bg: 'from-pink-500 to-rose-500', light: 'bg-pink-100 dark:bg-pink-500/20', text: 'text-pink-600 dark:text-pink-400', ring: 'ring-pink-500/30' },
  { bg: 'from-indigo-500 to-blue-600', light: 'bg-indigo-100 dark:bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400', ring: 'ring-indigo-500/30' },
  { bg: 'from-fuchsia-500 to-pink-500', light: 'bg-fuchsia-100 dark:bg-fuchsia-500/20', text: 'text-fuchsia-600 dark:text-fuchsia-400', ring: 'ring-fuchsia-500/30' },
  { bg: 'from-teal-500 to-green-500', light: 'bg-teal-100 dark:bg-teal-500/20', text: 'text-teal-600 dark:text-teal-400', ring: 'ring-teal-500/30' },
];

function getSubjectColor(subject: string) {
  let hash = 0;
  for (let i = 0; i < subject.length; i++) hash = subject.charCodeAt(i) + ((hash << 5) - hash);
  return SUBJECT_COLORS[Math.abs(hash) % SUBJECT_COLORS.length];
}

const SUBJECT_ICONS = [BookOpen, Brain, Target, Zap, Sparkles, BarChart3, Award];
function getSubjectIcon(subject: string) {
  let hash = 0;
  for (let i = 0; i < subject.length; i++) hash = subject.charCodeAt(i) + ((hash << 5) - hash);
  return SUBJECT_ICONS[Math.abs(hash) % SUBJECT_ICONS.length];
}

/* ─── Circular Progress Ring ──────────────────────────────────── */
function ProgressRing({ pct, size = 120, strokeWidth = 8, color }: { pct: number; size?: number; strokeWidth?: number; color: string }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (pct / 100) * circumference;
  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="text-muted/20" />
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={strokeWidth}
        strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
        className="transition-all duration-1000 ease-out" />
    </svg>
  );
}

/* ─── Pre-Quiz Warning Screen ─────────────────────────────────── */
function QuizIntro({ questions, subject, grade, onStart }: {
  questions: QuizQuestion[];
  subject: string;
  grade: string;
  onStart: () => void;
}) {
  const totalTime = Math.ceil((questions.length * SECONDS_PER_QUESTION) / 60);
  const color = getSubjectColor(subject);
  const Icon = getSubjectIcon(subject);

  return (
    <div className="max-w-lg mx-auto py-3 space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-card to-muted/30 border border-border p-5 text-center">
        <div className="absolute inset-0 opacity-5">
          <div className={`absolute -top-20 -right-20 w-60 h-60 rounded-full bg-gradient-to-br ${color.bg} blur-3xl`} />
          <div className={`absolute -bottom-20 -left-20 w-40 h-40 rounded-full bg-gradient-to-br ${color.bg} blur-3xl`} />
        </div>
        <div className="relative space-y-3">
          <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${color.bg} flex items-center justify-center mx-auto shadow-lg`}>
            <Icon size={26} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{subject}</h1>
            <p className="text-sm text-muted-foreground mt-1">{grade} &middot; Timed Quiz</p>
          </div>
          <div className="flex items-center justify-center gap-6">
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">{questions.length}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Questions</p>
            </div>
            <div className="w-px h-10 bg-border" />
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">30s</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Per Question</p>
            </div>
            <div className="w-px h-10 bg-border" />
            <div className="text-center">
              <p className="text-2xl font-bold text-foreground">~{totalTime}</p>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider">Minutes</p>
            </div>
          </div>
        </div>
      </div>

      {/* Rules */}
      <div className="space-y-2">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-500/5 border border-amber-500/20">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
            <Timer size={16} className="text-amber-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">30-second limit per question</p>
            <p className="text-xs text-muted-foreground">Auto-advances when time runs out</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-500/5 border border-blue-500/20">
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
            <Shield size={16} className="text-blue-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">Complete in one sitting</p>
            <p className="text-xs text-muted-foreground">No pausing or going back to previous questions</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
            <Zap size={16} className="text-emerald-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">Auto-marked instantly</p>
            <p className="text-xs text-muted-foreground">See your results as soon as you finish</p>
          </div>
        </div>
      </div>

      <button onClick={onStart} className={`w-full flex items-center justify-center gap-2 text-sm font-semibold py-3 rounded-xl text-white bg-gradient-to-r ${color.bg} shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200`}>
        <Play size={16} /> Start Quiz
      </button>
    </div>
  );
}

/* ─── Timer Bar (enhanced) ────────────────────────────────────── */
function TimerBar({ seconds, total }: { seconds: number; total: number }) {
  const pct = (seconds / total) * 100;
  const urgent = seconds <= 5;
  return (
    <div className="relative">
      <div className="flex items-center gap-3">
        <div className="flex-1 h-3 rounded-full bg-muted/30 overflow-hidden shadow-inner">
          <div
            className={`h-full rounded-full transition-all duration-1000 ease-linear ${urgent ? 'bg-gradient-to-r from-red-500 to-red-600 animate-pulse' : seconds <= 10 ? 'bg-gradient-to-r from-amber-400 to-amber-500' : 'bg-gradient-to-r from-emerald-400 to-emerald-500'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold tabular-nums ${urgent ? 'bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400 animate-pulse' : seconds <= 10 ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400' : 'bg-muted/40 text-muted-foreground'}`}>
          <Clock size={14} />
          {seconds}s
        </div>
      </div>
    </div>
  );
}

/* ─── Main QuizPage ───────────────────────────────────────────── */
const QuizPage = () => {
  const { user, school } = useAuth();
  const { data: allQuestions, loading } = useQuizQuestions();

  const [studentId, setStudentId] = useState<string | null>(null);
  const [studentGrade, setStudentGrade] = useState<string | null>(null);
  const [studentSchoolId, setStudentSchoolId] = useState<string | null>(null);
  const [loadingStudent, setLoadingStudent] = useState(true);

  // Past quiz results
  const [pastResults, setPastResults] = useState<Array<{
    id: string; subject: string; target_grade: string; score: number;
    total: number; percentage: number; completed_at: string;
  }>>([]);
  const [tab, setTab] = useState<'quizzes' | 'results'>('quizzes');

  // Group questions by subject+grade
  const [selectedQuiz, setSelectedQuiz] = useState<{ subject: string; grade: string } | null>(null);
  const [started, setStarted] = useState(false);
  const [currentQ, setCurrentQ] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_QUESTION);
  const [saving, setSaving] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fetch student info
  useEffect(() => {
    if (!user?.email) { setLoadingStudent(false); return; }
    supabase.from('students').select('id, grade, school_id').eq('email', user.email).maybeSingle()
      .then(({ data }) => {
        if (data) {
          setStudentId(data.id);
          setStudentGrade(data.grade);
          setStudentSchoolId(data.school_id);
        }
        setLoadingStudent(false);
      });
  }, [user?.email]);

  // Fetch past quiz results
  const fetchResults = useCallback(() => {
    if (!studentId) return;
    supabase.from('quiz_results').select('id, subject, target_grade, score, total, percentage, completed_at')
      .eq('student_id', studentId).order('completed_at', { ascending: false })
      .then(({ data }) => { if (data) setPastResults(data); });
  }, [studentId]);

  useEffect(() => { fetchResults(); }, [fetchResults]);

  // Filter questions for student's grade
  const gradeQuestions = allQuestions.filter(q => !q.targetGrade || q.targetGrade === studentGrade);

  // Group by subject
  const quizGroups = gradeQuestions.reduce<Record<string, QuizQuestion[]>>((acc, q) => {
    const key = q.subject ?? 'General';
    if (!acc[key]) acc[key] = [];
    acc[key].push(q);
    return acc;
  }, {});

  // Current quiz questions (sorted)
  const quizQuestions = selectedQuiz
    ? (quizGroups[selectedQuiz.subject] ?? []).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    : [];

  // Timer logic
  const moveToNext = useCallback(() => {
    const newAnswers = [...answers];
    newAnswers[currentQ] = selected;
    setAnswers(newAnswers);
    setSelected(null);

    if (currentQ < quizQuestions.length - 1) {
      setCurrentQ(prev => prev + 1);
      setTimeLeft(SECONDS_PER_QUESTION);
    } else {
      // Quiz complete — finalize
      setShowResults(true);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  }, [currentQ, selected, answers, quizQuestions.length]);

  useEffect(() => {
    if (!started || showResults) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          // Time's up — auto-advance
          moveToNext();
          return SECONDS_PER_QUESTION;
        }
        return prev - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [started, showResults, moveToNext]);

  // Auto-save results when quiz ends
  useEffect(() => {
    if (!showResults || saving || !studentId) return;
    const score = answers.reduce((acc, a, i) => a === quizQuestions[i]?.correctAnswer ? acc + 1 : acc, 0);
    const total = quizQuestions.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

    setSaving(true);
    supabase.from('quiz_results').insert({
      school_id: studentSchoolId || school?.id || null,
      student_id: studentId,
      subject: selectedQuiz?.subject ?? '',
      target_grade: selectedQuiz?.grade ?? studentGrade,
      score,
      total,
      percentage,
      answers: quizQuestions.map((q, i) => ({
        question_id: q.id,
        selected: answers[i],
        correct: q.correctAnswer,
        is_correct: answers[i] === q.correctAnswer,
      })),
    }).then(() => { setSaving(false); fetchResults(); });
  }, [showResults]);

  const handleAnswer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    moveToNext();
  };

  const backToList = () => {
    setSelectedQuiz(null);
    setStarted(false);
    setShowResults(false);
    setCurrentQ(0);
    setSelected(null);
    setAnswers([]);
    setTimeLeft(SECONDS_PER_QUESTION);
  };

  if (loading || loadingStudent) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  /* ─── Results Screen ───────────────────────────────────────── */
  if (showResults && selectedQuiz) {
    const score = answers.reduce((acc, a, i) => a === quizQuestions[i]?.correctAnswer ? acc + 1 : acc, 0);
    const pct = quizQuestions.length > 0 ? Math.round((score / quizQuestions.length) * 100) : 0;
    const color = getSubjectColor(selectedQuiz.subject);
    const ringColor = pct >= 80 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444';
    const emoji = pct >= 80 ? '🎉' : pct >= 50 ? '💪' : '📚';

    return (
      <DashboardLayout>
        <div className="max-w-xl mx-auto space-y-4 py-2 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {/* Score Hero Card */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-card to-muted/20 border border-border p-5 text-center">
            <div className="absolute inset-0 opacity-5">
              <div className={`absolute -top-20 -right-20 w-60 h-60 rounded-full bg-gradient-to-br ${color.bg} blur-3xl`} />
              <div className={`absolute -bottom-10 -left-10 w-40 h-40 rounded-full bg-gradient-to-br ${color.bg} blur-3xl`} />
            </div>
            <div className="relative space-y-3">
              {/* Score Ring */}
              <div className="relative w-[110px] h-[110px] mx-auto">
                <ProgressRing pct={pct} size={110} strokeWidth={8} color={ringColor} />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl">{emoji}</span>
                  <span className="text-xl font-black text-foreground">{pct}%</span>
                </div>
              </div>

              <div>
                <h1 className="text-2xl font-bold text-foreground">
                  {pct >= 80 ? 'Excellent Work!' : pct >= 50 ? 'Good Effort!' : 'Keep Practising!'}
                </h1>
                <p className="text-muted-foreground mt-1">
                  You scored <strong className="text-foreground">{score}</strong> out of <strong className="text-foreground">{quizQuestions.length}</strong>
                </p>
              </div>

              {/* Score Breakdown */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-emerald-500/10 p-3">
                  <p className="text-lg font-bold text-emerald-600">{score}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Correct</p>
                </div>
                <div className="rounded-xl bg-red-500/10 p-3">
                  <p className="text-lg font-bold text-red-500">{quizQuestions.length - score}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Wrong</p>
                </div>
                <div className="rounded-xl bg-blue-500/10 p-3">
                  <p className="text-lg font-bold text-blue-600">{answers.filter(a => a === null).length}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Skipped</p>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">{selectedQuiz.subject} &middot; {selectedQuiz.grade}</p>
            </div>
          </div>

          {/* Question-by-question review */}
          <div>
            <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              <BarChart3 size={14} className="text-primary" /> Question Review
            </h3>
            <div className="space-y-2">
              {quizQuestions.map((q, i) => {
                const correct = answers[i] === q.correctAnswer;
                const answered = answers[i] !== null;
                return (
                  <div key={q.id} className={`rounded-xl border p-4 transition-colors ${
                    correct
                      ? 'border-emerald-200 dark:border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-500/5'
                      : 'border-red-200 dark:border-red-500/20 bg-red-50/50 dark:bg-red-500/5'
                  }`}>
                    <div className="flex items-start gap-3">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                        correct ? 'bg-emerald-100 dark:bg-emerald-500/20' : 'bg-red-100 dark:bg-red-500/20'
                      }`}>
                        {correct
                          ? <CheckCircle2 size={14} className="text-emerald-600" />
                          : <XCircle size={14} className="text-red-500" />
                        }
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">Q{i + 1}. {q.question}</p>
                          <span className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${correct ? 'text-emerald-600' : 'text-red-500'}`}>
                            {correct ? 'Correct' : answered ? 'Wrong' : 'Timed out'}
                          </span>
                        </div>
                        {!correct && (
                          <div className="mt-2 space-y-1">
                            {answered && (
                              <p className="text-xs text-red-500/80 flex items-center gap-1.5">
                                <XCircle size={10} /> Your answer: {q.options[answers[i]!]}
                              </p>
                            )}
                            <p className="text-xs text-emerald-600 flex items-center gap-1.5">
                              <CheckCircle2 size={10} /> Correct: {q.options[q.correctAnswer]}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <button onClick={backToList} className={`w-full flex items-center justify-center gap-2 text-sm font-semibold py-3 rounded-xl text-white bg-gradient-to-r ${color.bg} shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200`}>
            <ArrowRight size={16} /> Back to Quizzes
          </button>
        </div>
      </DashboardLayout>
    );
  }

  /* ─── Quiz In Progress ─────────────────────────────────────── */
  if (started && selectedQuiz && quizQuestions.length > 0) {
    const question = quizQuestions[currentQ];
    const color = getSubjectColor(selectedQuiz.subject);
    const progressPct = Math.round(((currentQ) / quizQuestions.length) * 100);
    return (
      <DashboardLayout>
        <div className="max-w-2xl mx-auto space-y-3">
          {/* Header with progress */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${color.bg} flex items-center justify-center shadow-md`}>
                <Zap size={16} className="text-white" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-foreground">{selectedQuiz.subject}</h1>
                <p className="text-[11px] text-muted-foreground">{selectedQuiz.grade}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-lg font-black text-foreground tabular-nums">{currentQ + 1}<span className="text-muted-foreground font-normal text-sm">/{quizQuestions.length}</span></p>
              </div>
              <div className="relative w-10 h-10">
                <ProgressRing pct={progressPct} size={40} strokeWidth={3} color="hsl(var(--primary))" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[9px] font-bold text-muted-foreground">{progressPct}%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Timer */}
          <TimerBar seconds={timeLeft} total={SECONDS_PER_QUESTION} />

          {/* Progress dots */}
          <div className="flex gap-1.5 flex-wrap">
            {quizQuestions.map((_, i) => (
              <div
                key={i}
                className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                  i < currentQ
                    ? answers[i] !== null
                      ? `bg-gradient-to-br ${color.bg} shadow-sm`
                      : 'bg-muted-foreground/20'
                    : i === currentQ
                      ? `bg-gradient-to-br ${color.bg} ring-4 ${color.ring} scale-125`
                      : 'bg-muted/50'
                }`}
              />
            ))}
          </div>

          {/* Question Card */}
          <div className="relative overflow-hidden rounded-2xl bg-card border border-border shadow-lg">
            {/* Card accent bar */}
            <div className={`h-1 bg-gradient-to-r ${color.bg}`} />

            <div className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${color.light} ${color.text}`}>
                  <Target size={10} /> Question {currentQ + 1}
                </span>
              </div>

              <h2 className="text-lg font-bold text-foreground leading-snug mb-4">{question.question}</h2>

              <div className="space-y-2">
                {question.options.map((opt, i) => (
                  <button
                    key={i}
                    onClick={() => setSelected(i)}
                    className={`w-full text-left px-4 py-3 rounded-xl border-2 transition-all duration-200 group/opt ${
                      selected === i
                        ? `border-transparent bg-gradient-to-r ${color.bg} text-white shadow-lg scale-[1.02]`
                        : 'border-border hover:border-muted-foreground/30 hover:bg-muted/30 text-foreground hover:scale-[1.01]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                        selected === i
                          ? 'bg-white/20 text-white'
                          : 'bg-muted/50 text-muted-foreground group-hover/opt:bg-muted'
                      }`}>
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span className="text-sm font-medium">{opt}</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex justify-end mt-4">
                <button
                  onClick={handleAnswer}
                  disabled={selected === null}
                  className={`flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    selected !== null
                      ? `text-white bg-gradient-to-r ${color.bg} shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]`
                      : 'bg-muted text-muted-foreground cursor-not-allowed opacity-50'
                  }`}
                >
                  {currentQ === quizQuestions.length - 1 ? 'Submit Quiz' : 'Next Question'}
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  /* ─── Pre-Quiz: Intro or Quiz List ─────────────────────────── */
  if (selectedQuiz) {
    return (
      <DashboardLayout>
        <QuizIntro
          questions={quizQuestions}
          subject={selectedQuiz.subject}
          grade={selectedQuiz.grade}
          onStart={() => {
            setAnswers(new Array(quizQuestions.length).fill(null));
            setCurrentQ(0);
            setTimeLeft(SECONDS_PER_QUESTION);
            setStarted(true);
          }}
        />
      </DashboardLayout>
    );
  }

  /* ─── Quiz Selection List ──────────────────────────────────── */
  const subjects = Object.keys(quizGroups).sort();
  return (
    <DashboardLayout>
        <div className="max-w-2xl mx-auto space-y-4">
        {/* Header */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-card to-muted/20 border border-border p-4">
          <div className="absolute inset-0 opacity-5">
            <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full bg-gradient-to-br from-violet-500 to-purple-500 blur-3xl" />
          </div>
          <div className="relative flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg">
              <Brain size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">My Quizzes</h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                {subjects.length > 0
                  ? `${subjects.length} quiz${subjects.length !== 1 ? 'zes' : ''} available`
                  : 'No quizzes available yet'}
              </p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-xl bg-muted/30 border border-border">
          <button
            onClick={() => setTab('quizzes')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              tab === 'quizzes'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <BookOpen size={15} /> Available Quizzes
          </button>
          <button
            onClick={() => setTab('results')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              tab === 'results'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Trophy size={15} /> My Results
            {pastResults.length > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">{pastResults.length}</span>
            )}
          </button>
        </div>

        {/* Tab: Available Quizzes */}
        {tab === 'quizzes' && (
          <>
            {subjects.length === 0 && (
              <div className="text-center py-16">
                <div className="w-20 h-20 rounded-2xl bg-muted/30 flex items-center justify-center mx-auto mb-4">
                  <BookOpen size={32} className="text-muted-foreground/30" />
                </div>
                <p className="text-lg font-semibold text-foreground">No quizzes available</p>
                <p className="text-sm text-muted-foreground mt-1.5 max-w-xs mx-auto">Check back soon — your teachers are preparing quizzes for you.</p>
              </div>
            )}

            <div className="grid gap-3">
              {subjects.map(subj => {
                const qs = quizGroups[subj];
                const totalTime = Math.ceil((qs.length * SECONDS_PER_QUESTION) / 60);
                const grade = qs[0]?.targetGrade;
                const gradeLabel = grade ? `Grade ${grade}` : studentGrade ? `Grade ${studentGrade}` : '';
                const color = getSubjectColor(subj);
                const Icon = getSubjectIcon(subj);
                // Check if there's a past result for this subject
                const lastResult = pastResults.find(r => r.subject === subj);
                const alreadyTaken = !!lastResult;

                return (
                  <button
                    key={subj}
                    onClick={() => !alreadyTaken && setSelectedQuiz({ subject: subj, grade: gradeLabel })}
                    disabled={alreadyTaken}
                    className={`group relative overflow-hidden rounded-xl bg-card border border-border text-left transition-all duration-300 ${
                      alreadyTaken
                        ? 'opacity-70 cursor-not-allowed'
                        : 'hover:border-transparent hover:shadow-xl'
                    }`}
                  >
                    <div className={`absolute inset-0 bg-gradient-to-r ${color.bg} opacity-0 ${!alreadyTaken ? 'group-hover:opacity-[0.03]' : ''} transition-opacity duration-300`} />

                    <div className="relative flex items-center justify-between p-5">
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${alreadyTaken ? 'from-muted to-muted-foreground/20' : color.bg} flex items-center justify-center shadow-md transition-all duration-300`}>
                          {alreadyTaken
                            ? <CheckCircle2 size={22} className="text-white" />
                            : <Icon size={22} className="text-white" />
                          }
                        </div>
                        <div>
                          <p className="font-bold text-foreground text-base">{subj}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-muted-foreground flex items-center gap-1"><Target size={10} />{qs.length} questions</span>
                            <span className="text-muted-foreground/30">·</span>
                            <span className="text-xs text-muted-foreground flex items-center gap-1"><Clock size={10} />~{totalTime} min</span>
                            {gradeLabel && (
                              <>
                                <span className="text-muted-foreground/30">·</span>
                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${color.light} ${color.text}`}>{gradeLabel}</span>
                              </>
                            )}
                          </div>
                          {alreadyTaken ? (
                            <p className="text-[11px] mt-1 flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 size={10} />
                              Completed — {lastResult.percentage}% ({lastResult.score}/{lastResult.total})
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        alreadyTaken
                          ? 'bg-emerald-100 dark:bg-emerald-500/20'
                          : color.light
                      }`}>
                        {alreadyTaken
                          ? <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                          : <Play size={16} className={color.text} />
                        }
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* Tab: Past Results */}
        {tab === 'results' && (
          <>
            {pastResults.length === 0 ? (
              <div className="text-center py-16">
                <div className="w-20 h-20 rounded-2xl bg-muted/30 flex items-center justify-center mx-auto mb-4">
                  <Trophy size={32} className="text-muted-foreground/30" />
                </div>
                <p className="text-lg font-semibold text-foreground">No results yet</p>
                <p className="text-sm text-muted-foreground mt-1.5 max-w-xs mx-auto">Complete a quiz to see your results here.</p>
                <button onClick={() => setTab('quizzes')} className="lumina-btn-primary mt-4 mx-auto">
                  <Play size={14} /> Take a Quiz
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {pastResults.map(r => {
                  const color = getSubjectColor(r.subject);
                  const Icon = getSubjectIcon(r.subject);
                  const ringColor = r.percentage >= 80 ? '#10b981' : r.percentage >= 50 ? '#f59e0b' : '#ef4444';
                  return (
                    <div key={r.id} className="relative overflow-hidden rounded-xl bg-card border border-border p-4">
                      <div className="flex items-center gap-4">
                        {/* Score ring */}
                        <div className="relative w-14 h-14 shrink-0">
                          <ProgressRing pct={r.percentage} size={56} strokeWidth={5} color={ringColor} />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-xs font-black text-foreground">{r.percentage}%</span>
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <div className={`w-6 h-6 rounded-md bg-gradient-to-br ${color.bg} flex items-center justify-center`}>
                              <Icon size={12} className="text-white" />
                            </div>
                            <p className="font-bold text-sm text-foreground truncate">{r.subject}</p>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-muted-foreground">{r.score}/{r.total} correct</span>
                            <span className="text-muted-foreground/30">·</span>
                            <span className="text-xs text-muted-foreground">{r.target_grade}</span>
                            <span className="text-muted-foreground/30">·</span>
                            <span className="text-xs text-muted-foreground">{new Date(r.completed_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                          r.percentage >= 80 ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                          : r.percentage >= 50 ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400'
                          : 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400'
                        }`}>
                          {r.percentage >= 80 ? 'Excellent' : r.percentage >= 50 ? 'Pass' : 'Fail'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default QuizPage;
