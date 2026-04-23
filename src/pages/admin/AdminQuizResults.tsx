import { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  Trophy, Search, Loader2, BarChart3, Users, Target,
  CheckCircle2, XCircle, ChevronDown, ChevronRight, Filter,
} from 'lucide-react';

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

const AdminQuizResults = () => {
  const { school } = useAuth();
  const [results, setResults] = useState<QuizResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);

  const fetchResults = useCallback(async () => {
    if (!school?.id) return;
    setLoading(true);
    const { data } = await supabase
      .from('quiz_results')
      .select('id, student_id, subject, target_grade, score, total, percentage, completed_at')
      .eq('school_id', school.id)
      .order('completed_at', { ascending: false });

    if (data && data.length > 0) {
      // Fetch student names
      const studentIds = [...new Set(data.map(r => r.student_id))];
      const { data: students } = await supabase
        .from('students')
        .select('id, name, email')
        .in('id', studentIds);

      const studentMap = new Map((students ?? []).map(s => [s.id, s]));
      setResults(data.map(r => ({
        ...r,
        student_name: studentMap.get(r.student_id)?.name ?? 'Unknown',
        student_email: studentMap.get(r.student_id)?.email ?? '',
      })));
    } else {
      setResults([]);
    }
    setLoading(false);
  }, [school?.id]);

  useEffect(() => { fetchResults(); }, [fetchResults]);

  // Unique subjects and grades for filters
  const subjects = useMemo(() => [...new Set(results.map(r => r.subject))].sort(), [results]);
  const grades = useMemo(() => [...new Set(results.map(r => r.target_grade).filter(Boolean))].sort(), [results]);

  // Filter
  const filtered = useMemo(() => {
    let f = results;
    if (search) {
      const q = search.toLowerCase();
      f = f.filter(r => r.student_name.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q) || r.student_email.toLowerCase().includes(q));
    }
    if (subjectFilter) f = f.filter(r => r.subject === subjectFilter);
    if (gradeFilter) f = f.filter(r => r.target_grade === gradeFilter);
    return f;
  }, [results, search, subjectFilter, gradeFilter]);

  // Group by student
  const groupedByStudent = useMemo(() => {
    const map = new Map<string, { name: string; email: string; results: QuizResult[] }>();
    for (const r of filtered) {
      if (!map.has(r.student_id)) map.set(r.student_id, { name: r.student_name, email: r.student_email, results: [] });
      map.get(r.student_id)!.results.push(r);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [filtered]);

  // Stats
  const avgScore = filtered.length > 0 ? Math.round(filtered.reduce((s, r) => s + r.percentage, 0) / filtered.length) : 0;
  const uniqueStudents = new Set(filtered.map(r => r.student_id)).size;
  const passRate = filtered.length > 0 ? Math.round((filtered.filter(r => r.percentage >= 50).length / filtered.length) * 100) : 0;

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-md shadow-amber-500/20">
              <Trophy size={16} className="text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Quiz Results</h1>
              <p className="text-[13px] text-muted-foreground">{results.length} result{results.length !== 1 ? 's' : ''} from {uniqueStudents} student{uniqueStudents !== 1 ? 's' : ''}</p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <BarChart3 size={18} className="text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{avgScore}%</p>
              <p className="text-xs text-muted-foreground">Average Score</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle2 size={18} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{passRate}%</p>
              <p className="text-xs text-muted-foreground">Pass Rate (≥50%)</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Users size={18} className="text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{uniqueStudents}</p>
              <p className="text-xs text-muted-foreground">Students Attempted</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by student name or subject..."
              className="lumina-input pl-9 text-sm w-full"
            />
          </div>
          <select value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)} className="lumina-input text-sm py-2 min-w-[160px]">
            <option value="">All Subjects</option>
            {subjects.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)} className="lumina-input text-sm py-2 min-w-[140px]">
            <option value="">All Grades</option>
            {grades.map(g => <option key={g} value={g}>Grade {g}</option>)}
          </select>
        </div>

        {/* Empty state */}
        {filtered.length === 0 && (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
              <Trophy size={28} className="text-muted-foreground/40" />
            </div>
            <p className="text-lg font-semibold text-foreground">No quiz results</p>
            <p className="text-sm text-muted-foreground mt-1">Quiz results will appear here once students complete quizzes.</p>
          </div>
        )}

        {/* Results grouped by student */}
        <div className="space-y-3">
          {groupedByStudent.map(([studentId, group]) => {
            const isExpanded = expandedStudent === studentId;
            const avgPct = Math.round(group.results.reduce((s, r) => s + r.percentage, 0) / group.results.length);
            const bestPct = Math.max(...group.results.map(r => r.percentage));

            return (
              <div key={studentId} className="lumina-card overflow-hidden">
                {/* Student header */}
                <button
                  type="button"
                  onClick={() => setExpandedStudent(isExpanded ? null : studentId)}
                  className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/20 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-white text-sm font-bold">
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
                    {isExpanded ? <ChevronDown size={16} className="text-muted-foreground" /> : <ChevronRight size={16} className="text-muted-foreground" />}
                  </div>
                </button>

                {/* Expanded results */}
                {isExpanded && (
                  <div className="border-t border-border divide-y divide-border">
                    {group.results.map(r => (
                      <div key={r.id} className="px-5 py-3 flex items-center justify-between hover:bg-muted/10 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            r.percentage >= 80 ? 'bg-emerald-100 dark:bg-emerald-500/20' : r.percentage >= 50 ? 'bg-amber-100 dark:bg-amber-500/20' : 'bg-red-100 dark:bg-red-500/20'
                          }`}>
                            {r.percentage >= 50
                              ? <CheckCircle2 size={14} className={r.percentage >= 80 ? 'text-emerald-600' : 'text-amber-600'} />
                              : <XCircle size={14} className="text-red-500" />
                            }
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-foreground">{r.subject}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {r.target_grade ? `Grade ${r.target_grade}` : ''} &middot; {new Date(r.completed_at).toLocaleDateString()} at {new Date(r.completed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">{r.score}/{r.total}</span>
                          <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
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
                )}
              </div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminQuizResults;
