import { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { HomeworkTab } from '@/components/shared/HomeworkTab';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { TrendingUp, Loader2, Users, Trophy, CheckCircle2, XCircle, BarChart3, BookOpen, Award, ChevronDown, ChevronRight } from 'lucide-react';
import type { Student } from '@/types';

interface QuizResult {
  id: string;
  subject: string;
  target_grade: string;
  score: number;
  total: number;
  percentage: number;
  completed_at: string;
}

interface AcademicMark {
  id: string;
  subject: string;
  assessment_type: string;
  title: string;
  term: string;
  marks_obtained: number;
  total_marks: number;
  percentage: number;
  achievement_level: number;
  date: string;
}

const ACHIEVEMENT_LABELS: Record<number, { label: string; color: string; bg: string }> = {
  7: { label: 'Outstanding', color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-500/20' },
  6: { label: 'Meritorious', color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-500/10' },
  5: { label: 'Substantial', color: 'text-blue-600', bg: 'bg-blue-100 dark:bg-blue-500/20' },
  4: { label: 'Adequate', color: 'text-sky-600', bg: 'bg-sky-100 dark:bg-sky-500/20' },
  3: { label: 'Moderate', color: 'text-amber-600', bg: 'bg-amber-100 dark:bg-amber-500/20' },
  2: { label: 'Elementary', color: 'text-orange-600', bg: 'bg-orange-100 dark:bg-orange-500/20' },
  1: { label: 'Not Achieved', color: 'text-red-600', bg: 'bg-red-100 dark:bg-red-500/20' },
};

function mapStudent(r: Record<string, unknown>): Student {
  return {
    id: String(r.id), name: String(r.name), email: String(r.email),
    grade: String(r.grade ?? ''), status: r.status as Student['status'],
    attendance: Number(r.attendance ?? 0), averageGrade: Number(r.average_grade ?? 0),
    lastLogin: String(r.last_login ?? 'Never'), dateOfBirth: String(r.date_of_birth ?? ''),
    gender: String(r.gender ?? ''), idNumber: String(r.id_number ?? ''), phone: String(r.phone ?? ''),
    subjects: Array.isArray(r.subjects) ? (r.subjects as string[]) : [],
    homeLanguage: String(r.home_language ?? ''), parentId: r.parent_id ? String(r.parent_id) : undefined,
    parentName: String(r.parent_name ?? ''), parentEmail: String(r.parent_email ?? ''),
    parentPhone: String(r.parent_phone ?? ''), parentRelationship: String(r.parent_relationship ?? ''),
    address: String(r.address ?? ''),
    city: String(r.city ?? ''), province: String(r.province ?? ''),
    postalCode: String(r.postal_code ?? ''), medicalAid: String(r.medical_aid ?? ''),
    allergies: String(r.allergies ?? ''),
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    cardColor: r.card_color ? String(r.card_color) : undefined,
  };
}

const ParentPerformance = () => {
  const { user } = useAuth();
  const [children, setChildren] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChild, setSelectedChild] = useState<string>('');
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [academicRecords, setAcademicRecords] = useState<AcademicMark[]>([]);
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());
  const [childAuthIds, setChildAuthIds] = useState<Record<string, string>>({});

  const fetchChildren = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data } = await supabase.from('students').select('*').eq('parent_id', user.id);
    if (data) {
      const mapped = data.map(r => mapStudent(r as Record<string, unknown>));
      setChildren(mapped);
      // Resolve each child's auth profile ID by email for homework lookups
      const emails = mapped.map(c => c.email).filter(Boolean);
      if (emails.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, email')
          .in('email', emails);
        if (profiles) {
          const map: Record<string, string> = {};
          profiles.forEach((p: { id: string; email: string }) => {
            const student = mapped.find(c => c.email === p.email);
            if (student) map[student.id] = p.id;
          });
          setChildAuthIds(map);
        }
      }
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchChildren(); }, [fetchChildren]);

  const child = selectedChild ? children.find(c => c.id === selectedChild) : children[0];

  // Fetch quiz results + academic records for selected child
  useEffect(() => {
    if (!child?.id) { setQuizResults([]); setAcademicRecords([]); return; }
    supabase.from('quiz_results')
      .select('id, subject, target_grade, score, total, percentage, completed_at')
      .eq('student_id', child.id)
      .order('completed_at', { ascending: false })
      .then(({ data }) => { if (data) setQuizResults(data); });
    supabase.from('academic_records')
      .select('id, subject, assessment_type, title, term, marks_obtained, total_marks, percentage, achievement_level, date')
      .eq('student_id', child.id)
      .order('date', { ascending: false })
      .then(({ data }) => { if (data) setAcademicRecords(data as AcademicMark[]); });
  }, [child?.id]);

  const toggleSubject = (s: string) => setExpandedSubjects(prev => {
    const next = new Set(prev);
    if (next.has(s)) next.delete(s); else next.add(s);
    return next;
  });

  // Group academic records by subject
  const subjectPerformance = useMemo(() => {
    const map = new Map<string, AcademicMark[]>();
    for (const r of academicRecords) {
      if (!map.has(r.subject)) map.set(r.subject, []);
      map.get(r.subject)!.push(r);
    }
    return Array.from(map.entries())
      .map(([subject, records]) => {
        const avg = Math.round(records.reduce((s, r) => s + r.percentage, 0) / records.length);
        const lvl = avg >= 80 ? 7 : avg >= 70 ? 6 : avg >= 60 ? 5 : avg >= 50 ? 4 : avg >= 40 ? 3 : avg >= 30 ? 2 : 1;
        return { subject, records, avg, lvl };
      })
      .sort((a, b) => b.avg - a.avg);
  }, [academicRecords]);

  const overallAvg = academicRecords.length > 0
    ? Math.round(academicRecords.reduce((s, r) => s + r.percentage, 0) / academicRecords.length)
    : child?.averageGrade ?? 0;

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground">Academic Performance</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">{child ? `${child.name}'s subject performance` : 'No linked learners'}</p>
          </div>
          {children.length > 1 && (
            <select value={selectedChild} onChange={e => setSelectedChild(e.target.value)} className="lumina-input text-sm py-1.5 max-w-[180px]">
              <option value="">First child</option>
              {children.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
        </div>

        {child ? (
          <>
            {/* Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="lumina-card p-4 text-center">
                <p className="text-3xl font-bold text-foreground">{overallAvg}%</p>
                <p className="text-xs text-muted-foreground mt-1">Average Grade</p>
              </div>
              <div className="lumina-card p-4 text-center">
                <p className="text-3xl font-bold text-foreground">{subjectPerformance.length || child.subjects.length}</p>
                <p className="text-xs text-muted-foreground mt-1">Subjects</p>
              </div>
              <div className="lumina-card p-4 text-center">
                <p className="text-3xl font-bold text-foreground">Grade {child.grade}</p>
                <p className="text-xs text-muted-foreground mt-1">Current Grade</p>
              </div>
            </div>

            {/* Subjects */}
            <div className="lumina-card p-5">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <BookOpen size={18} className="text-primary" /> Subject Performance
              </h2>
              {subjectPerformance.length > 0 ? (
                <div className="space-y-2">
                  {subjectPerformance.map(({ subject, records, avg, lvl }) => {
                    const expanded = expandedSubjects.has(subject);
                    const info = ACHIEVEMENT_LABELS[lvl];
                    return (
                      <div key={subject} className="border border-border rounded-xl overflow-hidden">
                        <button onClick={() => toggleSubject(subject)} className="w-full flex items-center gap-3 p-3 hover:bg-muted/10 transition-colors">
                          {expanded ? <ChevronDown size={14} className="text-muted-foreground" /> : <ChevronRight size={14} className="text-muted-foreground" />}
                          <span className="text-sm font-medium text-foreground w-40 text-left shrink-0">{subject}</span>
                          <div className="flex-1 lumina-progress-track">
                            <div className="lumina-progress-bar" style={{ width: `${avg}%`, backgroundColor: avg >= 80 ? 'hsl(var(--accent))' : avg >= 60 ? 'hsl(var(--primary))' : 'hsl(var(--destructive))' }} />
                          </div>
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${info.bg} ${info.color}`}>L{lvl}</span>
                          <span className={`text-sm font-bold tabular-nums w-12 text-right ${avg >= 70 ? 'text-emerald-600' : avg >= 50 ? 'text-amber-600' : 'text-destructive'}`}>{avg}%</span>
                        </button>
                        {expanded && (
                          <div className="border-t border-border bg-muted/5 p-3 space-y-1.5">
                            {records.map(r => (
                              <div key={r.id} className="flex items-center justify-between text-xs py-1">
                                <div className="flex items-center gap-2">
                                  <Award size={12} className="text-muted-foreground" />
                                  <span className="text-foreground font-medium">{r.title}</span>
                                  <span className="text-muted-foreground capitalize">({r.assessment_type})</span>
                                  <span className="text-muted-foreground">{r.term}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-muted-foreground">{r.marks_obtained}/{r.total_marks}</span>
                                  <span className={`font-bold ${r.percentage >= 70 ? 'text-emerald-600' : r.percentage >= 50 ? 'text-amber-600' : 'text-destructive'}`}>{r.percentage}%</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : child.subjects.length > 0 ? (
                <p className="text-sm text-muted-foreground">No academic records yet for {child.name}.</p>
              ) : (
                <p className="text-sm text-muted-foreground">No subjects enrolled yet.</p>
              )}
            </div>

            {/* Quiz Results */}
            <div className="lumina-card p-5">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Trophy size={18} className="text-amber-500" /> Quiz Results
              </h2>
              {quizResults.length > 0 ? (
                <>
                  {/* Summary stats */}
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="rounded-xl bg-muted/30 p-3 text-center">
                      <p className="text-xl font-bold text-foreground">{quizResults.length}</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Quizzes Taken</p>
                    </div>
                    <div className="rounded-xl bg-muted/30 p-3 text-center">
                      <p className="text-xl font-bold text-foreground">{Math.round(quizResults.reduce((s, r) => s + r.percentage, 0) / quizResults.length)}%</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Average</p>
                    </div>
                    <div className="rounded-xl bg-muted/30 p-3 text-center">
                      <p className="text-xl font-bold text-foreground">{Math.round((quizResults.filter(r => r.percentage >= 50).length / quizResults.length) * 100)}%</p>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Pass Rate</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {quizResults.map(r => (
                      <div key={r.id} className="flex items-center justify-between p-3 rounded-xl border border-border hover:bg-muted/10 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            r.percentage >= 80 ? 'bg-emerald-100 dark:bg-emerald-500/20'
                            : r.percentage >= 50 ? 'bg-amber-100 dark:bg-amber-500/20'
                            : 'bg-red-100 dark:bg-red-500/20'
                          }`}>
                            {r.percentage >= 50
                              ? <CheckCircle2 size={14} className={r.percentage >= 80 ? 'text-emerald-600' : 'text-amber-600'} />
                              : <XCircle size={14} className="text-red-500" />
                            }
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-foreground">{r.subject}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {r.target_grade ? `Grade ${r.target_grade}` : ''} &middot; {new Date(r.completed_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">{r.score}/{r.total}</span>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            r.percentage >= 80 ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                            : r.percentage >= 50 ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400'
                            : 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400'
                          }`}>
                            {r.percentage}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No quiz results yet.</p>
              )}
            </div>
            {/* Homework Results */}
            <HomeworkTab role="parent" studentId={childAuthIds[child.id] ?? child.id} />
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

export default ParentPerformance;
