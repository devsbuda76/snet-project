import { useState, useEffect, useMemo, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  TrendingUp, BookOpen, Loader2, Filter,
  ChevronDown, ChevronRight, Award, BarChart3,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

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
  weight: number;
  date: string;
  notes: string | null;
}

const TERM_GROUPS = [
  { group: 'School', items: ['Term 1', 'Term 2', 'Term 3', 'Term 4'] },
  { group: 'TVET (NCV)', items: ['Semester 1', 'Semester 2'] },
  { group: 'TVET (NATED)', items: ['Trimester 1', 'Trimester 2', 'Trimester 3'] },
];
const ALL_TERMS = TERM_GROUPS.flatMap(g => g.items);

const ACHIEVEMENT_LABELS: Record<number, { label: string; color: string; bg: string }> = {
  7: { label: 'Outstanding', color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-500/20' },
  6: { label: 'Meritorious', color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-500/10' },
  5: { label: 'Substantial', color: 'text-blue-600', bg: 'bg-blue-100 dark:bg-blue-500/20' },
  4: { label: 'Adequate', color: 'text-sky-600', bg: 'bg-sky-100 dark:bg-sky-500/20' },
  3: { label: 'Moderate', color: 'text-amber-600', bg: 'bg-amber-100 dark:bg-amber-500/20' },
  2: { label: 'Elementary', color: 'text-orange-600', bg: 'bg-orange-100 dark:bg-orange-500/20' },
  1: { label: 'Not Achieved', color: 'text-red-600', bg: 'bg-red-100 dark:bg-red-500/20' },
};

const SUBJECT_COLORS = [
  '#6366f1', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6',
  '#ec4899', '#06b6d4', '#f97316', '#14b8a6', '#a855f7',
];
function subjectColor(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = s.charCodeAt(i) + ((h << 5) - h);
  return SUBJECT_COLORS[Math.abs(h) % SUBJECT_COLORS.length];
}

const LearnerPerformance = () => {
  const { user } = useAuth();
  const [marks, setMarks] = useState<AcademicMark[]>([]);
  const [loading, setLoading] = useState(true);
  const [termFilter, setTermFilter] = useState('');
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());

  const fetchMarks = useCallback(async () => {
    if (!user?.email) return;
    setLoading(true);
    // Get student ID by email
    const { data: student } = await supabase
      .from('students')
      .select('id')
      .eq('email', user.email)
      .single();
    if (!student) { setLoading(false); return; }

    const { data } = await supabase
      .from('academic_records')
      .select('*')
      .eq('student_id', student.id)
      .order('date', { ascending: false });
    if (data) setMarks(data as AcademicMark[]);
    setLoading(false);
  }, [user?.email]);

  useEffect(() => { fetchMarks(); }, [fetchMarks]);

  const filtered = useMemo(() => {
    if (!termFilter) return marks;
    return marks.filter(m => m.term === termFilter);
  }, [marks, termFilter]);

  // Group by subject
  const subjects = useMemo(() => {
    const map = new Map<string, AcademicMark[]>();
    for (const m of filtered) {
      if (!map.has(m.subject)) map.set(m.subject, []);
      map.get(m.subject)!.push(m);
    }
    return Array.from(map.entries())
      .map(([subject, records]) => {
        const avg = Math.round(records.reduce((s, r) => s + r.percentage, 0) / records.length);
        const lvl = avg >= 80 ? 7 : avg >= 70 ? 6 : avg >= 60 ? 5 : avg >= 50 ? 4 : avg >= 40 ? 3 : avg >= 30 ? 2 : 1;
        return { subject, records, avg, lvl };
      })
      .sort((a, b) => b.avg - a.avg);
  }, [filtered]);

  const toggleSubject = (s: string) => setExpandedSubjects(prev => {
    const next = new Set(prev);
    if (next.has(s)) next.delete(s); else next.add(s);
    return next;
  });

  // Overall stats
  const overallAvg = filtered.length > 0 ? Math.round(filtered.reduce((s, r) => s + r.percentage, 0) / filtered.length) : 0;
  const overallLvl = overallAvg >= 80 ? 7 : overallAvg >= 70 ? 6 : overallAvg >= 60 ? 5 : overallAvg >= 50 ? 4 : overallAvg >= 40 ? 3 : overallAvg >= 30 ? 2 : 1;
  const overallInfo = ACHIEVEMENT_LABELS[overallLvl];

  // Chart data
  const chartData = subjects.map(s => ({
    name: s.subject.length > 14 ? s.subject.slice(0, 14) + '…' : s.subject,
    avg: s.avg,
    fill: subjectColor(s.subject),
  }));

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-primary" size={32} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <TrendingUp size={20} className="text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Subject Performance</h1>
              <p className="text-sm text-muted-foreground">{filtered.length} assessment{filtered.length !== 1 ? 's' : ''} across {subjects.length} subject{subjects.length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <select value={termFilter} onChange={e => setTermFilter(e.target.value)} className="lumina-input text-sm py-2 min-w-[130px]">
            <option value="">All Terms</option>
            {TERM_GROUPS.map(g => <optgroup key={g.group} label={g.group}>{g.items.map(t => <option key={t} value={t}>{t}</option>)}</optgroup>)}
          </select>
        </div>

        {/* Overall Summary */}
        {filtered.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="lumina-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <BarChart3 size={18} className="text-primary" />
              </div>
              <div>
                <p className={`text-2xl font-bold ${overallInfo.color}`}>{overallAvg}%</p>
                <p className="text-xs text-muted-foreground">Overall Average</p>
              </div>
            </div>
            <div className="lumina-card p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${overallInfo.bg}`}>
                <Award size={18} className={overallInfo.color} />
              </div>
              <div>
                <p className={`text-2xl font-bold ${overallInfo.color}`}>Level {overallLvl}</p>
                <p className="text-xs text-muted-foreground">{overallInfo.label}</p>
              </div>
            </div>
            <div className="lumina-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
                <BookOpen size={18} className="text-violet-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{subjects.length}</p>
                <p className="text-xs text-muted-foreground">Subjects</p>
              </div>
            </div>
          </div>
        )}

        {/* Chart */}
        {chartData.length > 0 && (
          <div className="lumina-card p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Subject Averages</h2>
            <div style={{ height: Math.max(200, chartData.length * 40) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 16, top: 0, bottom: 0 }}>
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }}
                    formatter={(v: number) => [`${v}%`, 'Average']}
                    cursor={{ fill: 'hsl(var(--muted)/0.3)' }}
                  />
                  <Bar dataKey="avg" radius={[0, 6, 6, 0]} barSize={22}>
                    {chartData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Empty */}
        {filtered.length === 0 && (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
              <TrendingUp size={28} className="text-muted-foreground/40" />
            </div>
            <p className="text-lg font-semibold text-foreground">No academic records yet</p>
            <p className="text-sm text-muted-foreground mt-1">Your test, exam, and assignment marks will appear here.</p>
          </div>
        )}

        {/* Subject Breakdown */}
        <div className="space-y-3">
          {subjects.map(({ subject, records, avg, lvl }) => {
            const expanded = expandedSubjects.has(subject);
            const lvlInfo = ACHIEVEMENT_LABELS[lvl];

            // Group by term
            const byTerm = ALL_TERMS.map(t => {
              const termRecords = records.filter(r => r.term === t);
              if (termRecords.length === 0) return null;
              const termAvg = Math.round(termRecords.reduce((s, r) => s + r.percentage, 0) / termRecords.length);
              return { term: t, records: termRecords, avg: termAvg };
            }).filter(Boolean) as { term: string; records: AcademicMark[]; avg: number }[];

            return (
              <div key={subject} className="lumina-card overflow-hidden">
                <button type="button" onClick={() => toggleSubject(subject)} className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/20 transition-colors text-left">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: subjectColor(subject) + '18' }}>
                      <BookOpen size={18} style={{ color: subjectColor(subject) }} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground">{subject}</p>
                      <p className="text-xs text-muted-foreground">{records.length} assessment{records.length !== 1 ? 's' : ''}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className={`text-lg font-bold tabular-nums ${lvlInfo.color}`}>{avg}%</p>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${lvlInfo.bg} ${lvlInfo.color}`}>
                        Level {lvl} · {lvlInfo.label}
                      </span>
                    </div>
                    {expanded ? <ChevronDown size={16} className="text-muted-foreground" /> : <ChevronRight size={16} className="text-muted-foreground" />}
                  </div>
                </button>

                {expanded && (
                  <div className="border-t border-border">
                    {byTerm.map(({ term, records: termRecords, avg: termAvg }) => (
                      <div key={term}>
                        <div className="px-5 py-2 bg-muted/20 flex items-center justify-between">
                          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{term}</span>
                          <span className="text-xs font-bold text-foreground">{termAvg}%</span>
                        </div>
                        <div className="divide-y divide-border/30">
                          {termRecords.sort((a, b) => b.date.localeCompare(a.date)).map(r => {
                            const al = ACHIEVEMENT_LABELS[r.achievement_level] ?? ACHIEVEMENT_LABELS[1];
                            return (
                              <div key={r.id} className="px-5 py-3 flex items-center justify-between hover:bg-muted/10 transition-colors">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-foreground">{r.title}</p>
                                  <p className="text-[11px] text-muted-foreground capitalize">{r.assessment_type} · {r.date}</p>
                                </div>
                                <div className="flex items-center gap-4 shrink-0">
                                  <span className="text-sm font-semibold tabular-nums text-foreground">{r.marks_obtained}/{r.total_marks}</span>
                                  <span className={`text-sm font-bold tabular-nums ${al.color}`}>{r.percentage}%</span>
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${al.bg} ${al.color}`}>L{r.achievement_level}</span>
                                </div>
                              </div>
                            );
                          })}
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

export default LearnerPerformance;
