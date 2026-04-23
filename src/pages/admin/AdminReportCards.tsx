import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useStudents, useAcademicRecords } from '@/hooks/useAdminData';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { exportElementToPdf } from '@/lib/pdfExport';
import { supabase } from '@/lib/supabase';
import {
  FileText, Download, Search, Printer, ChevronDown, Loader2, GraduationCap, Award,
} from 'lucide-react';
import type { Student, AcademicRecord, School } from '@/types';

const ACHIEVEMENT_LABELS: Record<number, string> = {
  7: 'Outstanding (80-100%)',
  6: 'Meritorious (70-79%)',
  5: 'Substantial (60-69%)',
  4: 'Adequate (50-59%)',
  3: 'Moderate (40-49%)',
  2: 'Elementary (30-39%)',
  1: 'Not Achieved (0-29%)',
};

const TERMS = ['Term 1', 'Term 2', 'Term 3', 'Term 4'] as const;

interface SubjectSummary {
  subject: string;
  assessments: number;
  average: number;
  achievementLevel: number;
}

function computeSubjectSummaries(records: AcademicRecord[]): SubjectSummary[] {
  const bySubject: Record<string, AcademicRecord[]> = {};
  for (const r of records) {
    if (!bySubject[r.subject]) bySubject[r.subject] = [];
    bySubject[r.subject].push(r);
  }
  return Object.entries(bySubject)
    .map(([subject, recs]) => {
      const weightedSum = recs.reduce((s, r) => s + r.percentage * r.weight, 0);
      const totalWeight = recs.reduce((s, r) => s + r.weight, 0);
      const average = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
      const achievementLevel = average >= 80 ? 7 : average >= 70 ? 6 : average >= 60 ? 5 : average >= 50 ? 4 : average >= 40 ? 3 : average >= 30 ? 2 : 1;
      return { subject, assessments: recs.length, average, achievementLevel };
    })
    .sort((a, b) => a.subject.localeCompare(b.subject));
}

function levelColor(level: number): string {
  if (level >= 6) return 'text-emerald-600';
  if (level >= 4) return 'text-blue-600';
  if (level >= 3) return 'text-amber-600';
  return 'text-red-600';
}

/* ─── Report Card Print Layout ─── */
const ReportCardPrint = ({
  student, school, term, summaries, overallAvg, overallLevel, year,
}: {
  student: Student; school: School | null; term: string;
  summaries: SubjectSummary[]; overallAvg: number; overallLevel: number; year: string;
}) => {
  const { t } = useI18n();

  const achievementLabel = (level: number): string => {
    const labels: Record<number, string> = {
      7: t('reportCards.outstanding', 'Outstanding (80-100%)'),
      6: t('reportCards.meritorious', 'Meritorious (70-79%)'),
      5: t('reportCards.substantial', 'Substantial (60-69%)'),
      4: t('reportCards.adequate', 'Adequate (50-59%)'),
      3: t('reportCards.moderate', 'Moderate (40-49%)'),
      2: t('reportCards.elementary', 'Elementary (30-39%)'),
      1: t('reportCards.notAchieved', 'Not Achieved (0-29%)'),
    };
    return labels[level] || '';
  };

  const termLabel = (tm: string) => {
    const idx = TERMS.indexOf(tm as typeof TERMS[number]);
    return idx >= 0 ? t(`reportCards.term${idx + 1}` as any, tm) : tm;
  };

  return (
  <div className="bg-white text-black p-8 max-w-[210mm] mx-auto" style={{ fontFamily: 'Arial, sans-serif' }}>
    {/* Header */}
    <div className="border-b-4 border-emerald-600 pb-4 mb-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          {school?.logoUrl && (
            <img src={school.logoUrl} alt="Logo" className="w-16 h-16 object-contain" />
          )}
          <div>
            <h1 className="text-2xl font-bold text-emerald-800">{school?.name || 'School Name'}</h1>
            {school?.address && <p className="text-xs text-gray-500">{school.address}{school.city ? `, ${school.city}` : ''}</p>}
            {school?.phone && <p className="text-xs text-gray-500">Tel: {school.phone}</p>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-emerald-700">{t('reportCards.progressReport', 'PROGRESS REPORT')}</p>
          <p className="text-sm text-gray-600">{termLabel(term)} — {year}</p>
        </div>
      </div>
    </div>

    {/* Student Info */}
    <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-gray-50 rounded-lg border">
      <div>
        <p className="text-xs text-gray-400 uppercase tracking-wider">{t('reportCards.learnerName', 'Learner Name')}</p>
        <p className="font-semibold">{student.name}</p>
      </div>
      <div>
        <p className="text-xs text-gray-400 uppercase tracking-wider">{t('common.grade', 'Grade')}</p>
        <p className="font-semibold">{student.grade || '—'}</p>
      </div>
      <div>
        <p className="text-xs text-gray-400 uppercase tracking-wider">{t('reportCards.idNumber', 'ID Number')}</p>
        <p className="font-semibold">{student.idNumber || '—'}</p>
      </div>
      <div>
        <p className="text-xs text-gray-400 uppercase tracking-wider">{t('reportCards.attendance', 'Attendance')}</p>
        <p className="font-semibold">{student.attendance ?? 0}%</p>
      </div>
    </div>

    {/* Marks Table */}
    <table className="w-full border-collapse mb-6">
      <thead>
        <tr className="bg-emerald-700 text-white">
          <th className="border border-emerald-800 px-3 py-2 text-left text-xs uppercase">{t('common.subject', 'Subject')}</th>
          <th className="border border-emerald-800 px-3 py-2 text-center text-xs uppercase w-20">{t('reportCards.assessments', 'Assessments')}</th>
          <th className="border border-emerald-800 px-3 py-2 text-center text-xs uppercase w-20">{t('reportCards.markPercent', 'Mark (%)')}</th>
          <th className="border border-emerald-800 px-3 py-2 text-center text-xs uppercase w-16">{t('reportCards.level', 'Level')}</th>
          <th className="border border-emerald-800 px-3 py-2 text-left text-xs uppercase">{t('reportCards.achievement', 'Achievement')}</th>
        </tr>
      </thead>
      <tbody>
        {summaries.map((s, i) => (
          <tr key={s.subject} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
            <td className="border border-gray-300 px-3 py-2 text-sm font-medium">{s.subject}</td>
            <td className="border border-gray-300 px-3 py-2 text-sm text-center">{s.assessments}</td>
            <td className="border border-gray-300 px-3 py-2 text-sm text-center font-bold">{s.average}%</td>
            <td className={`border border-gray-300 px-3 py-2 text-sm text-center font-bold ${levelColor(s.achievementLevel)}`}>{s.achievementLevel}</td>
            <td className="border border-gray-300 px-3 py-2 text-xs text-gray-600">{achievementLabel(s.achievementLevel)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="bg-emerald-50 font-bold">
          <td className="border border-gray-300 px-3 py-2 text-sm" colSpan={2}>{t('reportCards.overallAverage', 'OVERALL AVERAGE')}</td>
          <td className="border border-gray-300 px-3 py-2 text-sm text-center">{overallAvg}%</td>
          <td className={`border border-gray-300 px-3 py-2 text-sm text-center ${levelColor(overallLevel)}`}>{overallLevel}</td>
          <td className="border border-gray-300 px-3 py-2 text-xs text-gray-600">{achievementLabel(overallLevel)}</td>
        </tr>
      </tfoot>
    </table>

    {/* Achievement Scale */}
    <div className="mb-6 p-4 bg-gray-50 rounded-lg border">
      <p className="text-xs font-bold uppercase tracking-wider mb-2 text-gray-500">{t('reportCards.nationalScale', 'SA National Achievement Scale')}</p>
      <div className="grid grid-cols-4 gap-2 text-xs">
        {[7, 6, 5, 4, 3, 2, 1].map(k => (
          <div key={k} className="flex items-center gap-1">
            <span className="font-bold w-4 text-center">{k}</span>
            <span className="text-gray-600">– {achievementLabel(k).split(' (')[0]}</span>
          </div>
        ))}
      </div>
    </div>

    {/* Signatures */}
    <div className="grid grid-cols-3 gap-8 mt-8 pt-4 border-t">
      <div>
        <div className="border-b border-gray-400 mb-1 h-8" />
        <p className="text-xs text-gray-500">{t('reportCards.classTeacher', 'Class Teacher')}</p>
      </div>
      <div>
        <div className="border-b border-gray-400 mb-1 h-8" />
        <p className="text-xs text-gray-500">{school?.principalName ? `${t('reportCards.principal', 'Principal')}: ${school.principalName}` : t('reportCards.principal', 'Principal')}</p>
      </div>
      <div>
        <div className="border-b border-gray-400 mb-1 h-8" />
        <p className="text-xs text-gray-500">{t('reportCards.parentGuardian', 'Parent / Guardian')}</p>
      </div>
    </div>

    {/* Footer */}
    <div className="mt-6 text-center text-[10px] text-gray-400">
      {t('reportCards.generatedBy', 'Generated by Snet Learning Hub')} — {new Date().toLocaleDateString('en-ZA')}
    </div>
  </div>
  );
};

/* ─── Main Page ─── */
export const ReportCardsPanel = () => {
  const { t } = useI18n();
  const { user, school, role } = useAuth();
  const { data: allStudents } = useStudents();
  const { data: records } = useAcademicRecords();
  const { school: fullSchool } = useSchoolProfile(school?.id);

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedTerm, setSelectedTerm] = useState<string>(TERMS[0]);
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const [myChildIds, setMyChildIds] = useState<string[]>([]);
  const [myStudentId, setMyStudentId] = useState<string | null>(null);
  const [roleLoading, setRoleLoading] = useState(role === 'parent' || role === 'learner');

  const reportRef = useRef<HTMLDivElement>(null);
  const currentYear = new Date().getFullYear().toString();

  const isStaff = role === 'admin' || role === 'system_engineer' || role === 'teacher';

  // Parent: fetch child IDs
  const fetchChildren = useCallback(async () => {
    if (role !== 'parent' || !user?.id) return;
    setRoleLoading(true);
    const { data } = await supabase.from('students').select('id').eq('parent_id', user.id);
    const ids = (data || []).map((r: { id: string }) => r.id);
    setMyChildIds(ids);
    if (ids.length === 1) setSelectedStudentId(ids[0]);
    setRoleLoading(false);
  }, [role, user?.id]);

  // Learner: find own student record
  const fetchSelf = useCallback(async () => {
    if (role !== 'learner' || !user?.email) return;
    setRoleLoading(true);
    const { data } = await supabase.from('students').select('id').eq('email', user.email).single();
    if (data) {
      setMyStudentId(data.id);
      setSelectedStudentId(data.id);
    }
    setRoleLoading(false);
  }, [role, user?.email]);

  useEffect(() => { fetchChildren(); }, [fetchChildren]);
  useEffect(() => { fetchSelf(); }, [fetchSelf]);

  // Scope the student list by role
  const students = useMemo(() => {
    if (role === 'learner') return allStudents.filter(s => s.id === myStudentId);
    if (role === 'parent') return allStudents.filter(s => myChildIds.includes(s.id));
    return allStudents;
  }, [allStudents, role, myStudentId, myChildIds]);

  const filteredStudents = useMemo(() => {
    if (!search) return students;
    const q = search.toLowerCase();
    return students.filter(s =>
      s.name.toLowerCase().includes(q) || s.grade.toLowerCase().includes(q) || s.email.toLowerCase().includes(q),
    );
  }, [students, search]);

  const selectedStudent = students.find(s => s.id === selectedStudentId);

  const studentRecords = useMemo(() =>
    records.filter(r => r.studentId === selectedStudentId && r.term === selectedTerm),
    [records, selectedStudentId, selectedTerm],
  );

  const summaries = useMemo(() => computeSubjectSummaries(studentRecords), [studentRecords]);

  const overallAvg = summaries.length > 0 ? Math.round(summaries.reduce((s, x) => s + x.average, 0) / summaries.length) : 0;
  const overallLevel = overallAvg >= 80 ? 7 : overallAvg >= 70 ? 6 : overallAvg >= 60 ? 5 : overallAvg >= 50 ? 4 : overallAvg >= 40 ? 3 : overallAvg >= 30 ? 2 : 1;

  const handleExportPdf = async () => {
    if (!reportRef.current || !selectedStudent) return;
    setExporting(true);
    try {
      await exportElementToPdf(
        reportRef.current,
        `Report-Card-${selectedStudent.name.replace(/\s+/g, '-')}-${selectedTerm.replace(/\s+/g, '-')}-${currentYear}`,
      );
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    if (!reportRef.current) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html><head><title>Report Card</title>
      <style>
        body { margin: 0; font-family: Arial, sans-serif; }
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      </style>
      <link href="https://cdn.jsdelivr.net/npm/tailwindcss@2/dist/tailwind.min.css" rel="stylesheet">
      </head><body>${reportRef.current.innerHTML}</body></html>
    `);
    printWindow.document.close();
    printWindow.onload = () => { printWindow.print(); printWindow.close(); };
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
              <GraduationCap size={20} className="text-primary" /> {t('reportCards.title', 'Report Cards')}
            </h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">{t('reportCards.subtitle', 'Generate and download SA-standard progress reports')}</p>
          </div>
        </div>

        {/* Filters */}
        {roleLoading ? (
          <div className="lumina-card p-8 text-center">
            <Loader2 size={24} className="mx-auto animate-spin text-primary mb-2" />
            <p className="text-sm text-muted-foreground">{t('reportCards.loading', 'Loading your records...')}</p>
          </div>
        ) : (
        <div className="lumina-card p-4">
          <div className={`grid grid-cols-1 gap-4 ${role === 'learner' ? 'sm:grid-cols-1 max-w-xs' : isStaff ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            {/* Student Search + Select — admin/teacher only */}
            {isStaff && (
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">{t('reportCards.learner', 'Learner')}</label>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder={t('reportCards.searchLearner', 'Search learner...')}
                  className="lumina-input text-sm w-full pl-9"
                />
              </div>
              {search && filteredStudents.length > 0 && !selectedStudentId && (
                <div className="mt-1 bg-background border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto z-10">
                  {filteredStudents.slice(0, 10).map(s => (
                    <button
                      key={s.id}
                      onClick={() => { setSelectedStudentId(s.id); setSearch(s.name); }}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors flex items-center justify-between"
                    >
                      <span>{s.name}</span>
                      <span className="text-xs text-muted-foreground">{t('common.grade', 'Grade')} {s.grade}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            )}

            {/* Student Dropdown — admin/teacher/parent (parent sees only their children) */}
            {role !== 'learner' && (
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">
                {role === 'parent' ? t('reportCards.selectChild', 'Select Child') : t('reportCards.selectLearner', 'Select Learner')}
              </label>
              <div className="relative">
                <select
                  value={selectedStudentId}
                  onChange={e => {
                    setSelectedStudentId(e.target.value);
                    const s = students.find(x => x.id === e.target.value);
                    if (s) setSearch(s.name);
                  }}
                  className="lumina-input text-sm w-full appearance-none pr-8"
                >
                  <option value="">{role === 'parent' ? t('reportCards.chooseChild', '— Choose Child —') : t('reportCards.chooseLearner', '— Choose Learner —')}</option>
                  {students
                    .slice()
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map(s => (
                      <option key={s.id} value={s.id}>{s.name} — {t('common.grade', 'Grade')} {s.grade}</option>
                    ))}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              </div>
            </div>
            )}

            {/* Term */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">{t('reportCards.term', 'Term')}</label>
              <div className="relative">
                <select
                  value={selectedTerm}
                  onChange={e => setSelectedTerm(e.target.value)}
                  className="lumina-input text-sm w-full appearance-none pr-8"
                >
                  {TERMS.map((tm, i) => <option key={tm} value={tm}>{t(`reportCards.term${i + 1}`, tm)}</option>)}
                </select>
                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Actions */}
        {selectedStudent && summaries.length > 0 && (
          <div className="flex gap-3">
            <button
              onClick={handleExportPdf}
              disabled={exporting}
              className="lumina-btn-primary text-sm flex items-center gap-2"
            >
              {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              {exporting ? t('reportCards.generating', 'Generating...') : t('reportCards.downloadPdf', 'Download PDF')}
            </button>
            <button
              onClick={handlePrint}
              className="lumina-btn-secondary text-sm flex items-center gap-2"
            >
              <Printer size={14} /> {t('reportCards.print', 'Print')}
            </button>
          </div>
        )}

        {/* Report Card Preview */}
        {selectedStudent ? (
          summaries.length > 0 ? (
            <div className="lumina-card overflow-hidden">
              <div ref={reportRef}>
                <ReportCardPrint
                  student={selectedStudent}
                  school={fullSchool}
                  term={selectedTerm}
                  summaries={summaries}
                  overallAvg={overallAvg}
                  overallLevel={overallLevel}
                  year={currentYear}
                />
              </div>
            </div>
          ) : (
            <div className="lumina-card p-12 text-center">
              <Award size={40} className="mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-sm text-muted-foreground">
                {t('reportCards.noRecords', 'No academic records found')} — <strong>{selectedStudent.name}</strong> ({selectedTerm})
              </p>
              <p className="text-xs text-muted-foreground mt-1">{t('reportCards.captureFirst', 'Capture marks in the Marks section first.')}</p>
            </div>
          )
        ) : (
          <div className="lumina-card p-12 text-center">
            <FileText size={40} className="mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">
              {role === 'learner'
                ? t('reportCards.selectTermPrompt', 'Select a term above to view your report card.')
                : role === 'parent'
                ? t('reportCards.selectChildPrompt', 'Select a child and term to view their report card.')
                : t('reportCards.selectLearnerPrompt', 'Select a learner and term to generate their report card.')}
            </p>
          </div>
        )}
      </div>
    </>
  );
};

const AdminReportCards = () => (
  <DashboardLayout>
    <ReportCardsPanel />
  </DashboardLayout>
);

export default AdminReportCards;
