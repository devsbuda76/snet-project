import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DeleteDialog } from '@/components/shared/FormModal';
import { useAcademicRecords, useStudents, useTeachers, useAssetLoans, useStaffLeave } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { supabase } from '@/lib/supabase';
import {
  exportMarksCsv, downloadMarksImportTemplate, parseMarksCsvFile,
} from '@/lib/csvUtils';
import {
  ClipboardCheck, Plus, Pencil, Trash2, Search,
  ChevronDown, ChevronRight, BookOpen, TrendingUp, Users, Filter,
  Download, Upload, FileDown, AlertCircle, CheckCircle2, X,
  Package, CalendarOff, Loader2,
} from 'lucide-react';
import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import type { AcademicRecord, AssetLoan, StaffLeave } from '@/types';

/* â”€â”€â”€ SA Subjects â”€â”€ */
const SA_SUBJECTS = [
  'Home Language','First Additional Language','Second Additional Language',
  'English','Afrikaans','IsiZulu','IsiXhosa','Sesotho','Setswana',
  'Sepedi','SiSwati','Tshivenda','Xitsonga','IsiNdebele',
  'Mathematics','Life Skills','Natural Sciences and Technology',
  'Social Sciences','Creative Arts','Technology',
  'Economic and Management Sciences',
  'Mathematical Literacy','Physical Sciences','Life Sciences',
  'Accounting','Business Studies','Economics','Geography','History',
  'Information Technology','Computer Applications Technology',
  'Consumer Studies','Tourism','Hospitality Studies',
  'Engineering Graphics and Design','Civil Technology',
  'Electrical Technology','Mechanical Technology',
  'Agricultural Sciences','Agricultural Technology','Agricultural Management Practices',
  'Visual Arts','Design','Dramatic Arts','Dance Studies','Music',
  'Religion Studies','Sport and Exercise Science',
  'Marine Sciences','Technical Mathematics','Technical Sciences',
  'Engineering Science','Mathematics (TVET)',
  'Industrial Electronics','Electrotechnology','Digital Electronics',
  'Electrical Trade Theory','Electric Principles',
  'Mechanotechnology','Mechanical Drawing',
  'Fitting and Machining','Motor Trade Theory',
  'Building Science','Building Drawing','Building and Structural Construction',
  'Plumbing Theory','Carpentry and Roofing Theory',
  'Platers Theory','Welding Theory',
  'Supervisory Management','Personnel Management',
  'Entrepreneurship','Management Communication',
  'Financial Accounting','Cost and Management Accounting',
  'Computerised Financial Systems','Public Administration',
  'Public Finance','Municipal Administration',
  'Office Practice','Office Data Processing',
  'Information Processing','Communication and Computer Studies',
  'Introduction to Systems','Systems Analysis and Design',
  'Programming','Data Communication and Networking',
  'Safety in Society','Criminal Justice','Applied Policing',
  'Primary Health','Pharmacology','Community Nursing',
  'Early Childhood Development','Life Orientation (TVET)',
  'New Venture Creation','Project Management',
  'Sustainable Tourism','Client Services and Human Relations',
  'Food Preparation','Applied Accounting',
  'Transport Economics','Transport Management',
];

function SubjectAutocomplete({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setQuery(value); }, [value]);
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false); };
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
      <input value={query} onChange={e => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder={placeholder ?? 'Start typing a subject...'} className="lumina-input mt-1 text-sm w-full" autoComplete="off" />
      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-popover border border-border rounded-lg shadow-lg py-1">
          {suggestions.map(s => (
            <li key={s} onClick={() => pick(s)} className={`px-3 py-1.5 text-sm cursor-pointer transition-colors ${s === value ? 'bg-primary/10 text-primary font-medium' : 'text-foreground hover:bg-muted/60'}`}>{s}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* â”€â”€â”€ Constants â”€â”€ */
const gradeOptions = [
  { label: 'Grade R', value: 'R' },
  ...Array.from({ length: 12 }, (_, i) => ({ label: `Grade ${i + 1}`, value: String(i + 1) })),
  ...['N1','N2','N3','N4','N5','N6'].map(g => ({ label: g, value: g })),
  ...['NCV L2','NCV L3','NCV L4'].map(g => ({ label: g, value: g })),
];

const ASSESSMENT_TYPES = [
  { value: 'test', label: 'Test' },
  { value: 'exam', label: 'Exam' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'project', label: 'Project' },
  { value: 'practical', label: 'Practical' },
  { value: 'oral', label: 'Oral' },
  { value: 'investigation', label: 'Investigation' },
];

const TERM_GROUPS = [
  { group: 'School', items: ['Term 1', 'Term 2', 'Term 3', 'Term 4'] },
  { group: 'TVET (NCV)', items: ['Semester 1', 'Semester 2'] },
  { group: 'TVET (NATED)', items: ['Trimester 1', 'Trimester 2', 'Trimester 3'] },
];

const ACHIEVEMENT_LABELS: Record<number, { label: string; color: string }> = {
  7: { label: 'Outstanding', color: 'text-emerald-600' },
  6: { label: 'Meritorious', color: 'text-emerald-500' },
  5: { label: 'Substantial', color: 'text-blue-600' },
  4: { label: 'Adequate', color: 'text-sky-600' },
  3: { label: 'Moderate', color: 'text-amber-600' },
  2: { label: 'Elementary', color: 'text-orange-600' },
  1: { label: 'Not Achieved', color: 'text-red-600' },
};

interface MarkFormData {
  student_id: string;
  subject: string;
  assessment_type: string;
  title: string;
  term: string;
  marks_obtained: number;
  total_marks: number;
  weight: number;
  date: string;
  notes: string;
}

const emptyMark: MarkFormData = {
  student_id: '', subject: '', assessment_type: 'test', title: '',
  term: 'Term 1', marks_obtained: 0, total_marks: 100, weight: 1,
  date: new Date().toISOString().slice(0, 10), notes: '',
};

interface SubjectRow {
  subject: string;
  marks_obtained: number;
  total_marks: number;
  weight: number;
}

/* â”€â”€â”€ Bulk Form Modal (landscape) â”€â”€ */
function MarkFormModal({ open, onClose, title, initial, onSubmit, students, allStudents }: {
  open: boolean; onClose: () => void; title: string; initial: MarkFormData;
  onSubmit: (data: MarkFormData) => Promise<void>;
  students: { id: string; name: string; grade: string }[];
  allStudents: { id: string; subjects: string[] }[];
}) {
  const isEdit = !!initial.subject;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [studentId, setStudentId] = useState(initial.student_id);
  const [assessmentType, setAssessmentType] = useState(initial.assessment_type);
  const [assessTitle, setAssessTitle] = useState(initial.title);
  const [term, setTerm] = useState(initial.term);
  const [date, setDate] = useState(initial.date);
  const [subjectRows, setSubjectRows] = useState<SubjectRow[]>([]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setStudentSearch('');
    setStudentId(initial.student_id);
    setAssessmentType(initial.assessment_type);
    setAssessTitle(initial.title);
    setTerm(initial.term);
    setDate(initial.date);
    if (isEdit) {
      setSubjectRows([{ subject: initial.subject, marks_obtained: initial.marks_obtained, total_marks: initial.total_marks, weight: initial.weight }]);
    } else {
      setSubjectRows([]);
    }
  }, [open, initial, isEdit]);

  // When student changes, populate their registered subjects
  useEffect(() => {
    if (isEdit || !studentId) return;
    const st = allStudents.find(s => s.id === studentId);
    if (st && st.subjects.length > 0) {
      setSubjectRows(st.subjects.map(sub => ({ subject: sub, marks_obtained: 0, total_marks: 100, weight: 1 })));
    } else {
      setSubjectRows([{ subject: '', marks_obtained: 0, total_marks: 100, weight: 1 }]);
    }
  }, [studentId, allStudents, isEdit]);

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return students.slice(0, 20);
    const q = studentSearch.toLowerCase();
    return students.filter(s => s.name.toLowerCase().includes(q) || s.grade.toLowerCase().includes(q)).slice(0, 20);
  }, [students, studentSearch]);

  const updateRow = (i: number, field: keyof SubjectRow, val: string | number) =>
    setSubjectRows(prev => prev.map((r, idx) => idx === i ? { ...r, [field]: val } : r));

  const addRow = () => setSubjectRows(prev => [...prev, { subject: '', marks_obtained: 0, total_marks: 100, weight: 1 }]);
  const removeRow = (i: number) => setSubjectRows(prev => prev.filter((_, idx) => idx !== i));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) { setError('Select a student'); return; }
    if (!assessTitle.trim()) { setError('Enter a title'); return; }
    const valid = subjectRows.filter(r => r.subject.trim());
    if (valid.length === 0) { setError('Add at least one subject'); return; }
    setSaving(true); setError('');
    try {
      for (const row of valid) {
        await onSubmit({
          student_id: studentId,
          subject: row.subject,
          assessment_type: assessmentType,
          title: assessTitle,
          term, date,
          marks_obtained: row.marks_obtained,
          total_marks: row.total_marks,
          weight: row.weight,
          notes: '',
        });
      }
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Something went wrong'); }
    finally { setSaving(false); }
  };

  return (
    <>{open && (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-4xl mx-4 max-h-[90vh] overflow-hidden flex flex-col">
          <form onSubmit={handleSubmit} className="flex flex-col h-full max-h-[90vh]">
            {/* Header */}
            <div className="px-5 pt-4 pb-2 border-b border-border shrink-0">
              <h2 className="text-base font-bold text-foreground">{title}</h2>
            </div>

            {/* Body: left + right */}
            <div className="flex flex-1 overflow-hidden">
              {/* Left â€” student & assessment info */}
              <div className="w-64 shrink-0 border-r border-border p-4 space-y-3 overflow-y-auto">
                {/* Student */}
                <div className="relative">
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Student</label>
                  <input value={studentSearch} onChange={e => { setStudentSearch(e.target.value); setStudentId(''); }} placeholder="Search student..." className="lumina-input text-xs mt-1 py-1.5 w-full" autoComplete="off" />
                  {studentSearch.trim() && !studentId && filteredStudents.length > 0 && (
                    <ul className="absolute z-50 top-full left-0 right-0 mt-1 max-h-32 overflow-y-auto bg-popover border border-border rounded-lg shadow-lg py-0.5">
                      {filteredStudents.map(s => (
                        <li key={s.id} onClick={() => { setStudentId(s.id); setStudentSearch(s.name); }} className="px-2 py-1 text-xs cursor-pointer hover:bg-muted/60">
                          <span className="font-medium">{s.name}</span> <span className="text-muted-foreground">{s.grade}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Type */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Type</label>
                  <select value={assessmentType} onChange={e => setAssessmentType(e.target.value)} className="lumina-input text-xs mt-1 py-1.5 w-full">
                    {ASSESSMENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>

                {/* Title */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Title</label>
                  <input value={assessTitle} onChange={e => setAssessTitle(e.target.value)} placeholder="e.g. Test 1" className="lumina-input text-xs mt-1 py-1.5 w-full" />
                </div>

                {/* Term */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Term</label>
                  <select value={term} onChange={e => setTerm(e.target.value)} className="lumina-input text-xs mt-1 py-1.5 w-full">
                    {TERM_GROUPS.map(g => <optgroup key={g.group} label={g.group}>{g.items.map(t => <option key={t} value={t}>{t}</option>)}</optgroup>)}
                  </select>
                </div>

                {/* Date */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Date</label>
                  <input type="date" value={date} onChange={e => setDate(e.target.value)} className="lumina-input text-xs mt-1 py-1.5 w-full" />
                </div>
              </div>

              {/* Right â€” subjects marks grid */}
              <div className="flex-1 p-4 overflow-y-auto">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Subjects & Marks</label>
                  {!isEdit && <button type="button" onClick={addRow} className="text-[10px] font-semibold text-primary hover:underline">+ Add Subject</button>}
                </div>

                {/* Grid header */}
                <div className="grid grid-cols-12 gap-2 px-1 pb-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  <span className="col-span-5">Subject</span>
                  <span className="col-span-2 text-center">Obtained</span>
                  <span className="col-span-2 text-center">Total</span>
                  <span className="col-span-1 text-center">Wt</span>
                  <span className="col-span-1 text-center">%</span>
                  <span className="col-span-1"></span>
                </div>

                <div className="space-y-1.5">
                  {subjectRows.map((row, i) => {
                    const pct = row.total_marks > 0 ? Math.round((row.marks_obtained / row.total_marks) * 100) : 0;
                    return (
                      <div key={i} className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-5">
                          {isEdit ? (
                            <span className="text-xs font-medium text-foreground">{row.subject}</span>
                          ) : (
                            <SubjectAutocomplete value={row.subject} onChange={v => updateRow(i, 'subject', v)} placeholder="Subject..." />
                          )}
                        </div>
                        <input type="number" value={row.marks_obtained} onChange={e => updateRow(i, 'marks_obtained', Number(e.target.value))} min={0} className="col-span-2 lumina-input text-xs py-1.5 text-center" />
                        <input type="number" value={row.total_marks} onChange={e => updateRow(i, 'total_marks', Number(e.target.value))} min={1} className="col-span-2 lumina-input text-xs py-1.5 text-center" />
                        <input type="number" value={row.weight} onChange={e => updateRow(i, 'weight', Number(e.target.value))} min={0.1} step={0.1} className="col-span-1 lumina-input text-xs py-1.5 text-center" />
                        <span className={`col-span-1 text-xs font-bold text-center tabular-nums ${pct >= 50 ? 'text-emerald-600' : pct >= 30 ? 'text-amber-600' : 'text-red-500'}`}>{pct}%</span>
                        <div className="col-span-1 flex justify-center">
                          {!isEdit && subjectRows.length > 1 && (
                            <button type="button" onClick={() => removeRow(i)} className="text-muted-foreground hover:text-destructive p-0.5"><Trash2 size={12} /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {subjectRows.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-6">Select a student to populate their subjects</p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-border flex items-center justify-between shrink-0">
              <div>{error && <p className="text-xs text-destructive">{error}</p>}</div>
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="lumina-btn-ghost text-xs py-1.5 px-3" disabled={saving}>Cancel</button>
                <button type="submit" className="lumina-btn-primary text-xs py-1.5 px-4" disabled={saving}>{saving ? 'Saving...' : isEdit ? 'Update' : `Save ${subjectRows.filter(r => r.subject.trim()).length} Mark${subjectRows.filter(r => r.subject.trim()).length !== 1 ? 's' : ''}`}</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    )}</>
  );
}

/* â”€â”€â”€ Marks Import Modal â”€â”€ */
function MarksImportModal({
  open,
  onClose,
  students,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  students: { id: string; name: string }[];
  onImport: (rows: Record<string, unknown>[]) => Promise<void>;
}) {
  const [parseResult, setParseResult] = useState<ReturnType<typeof parseMarksCsvFile> | null>(null);
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState<{ imported: number; skipped: number } | null>(null);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) { setParseResult(null); setDone(null); setError(''); }
  }, [open]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const text = ev.target?.result as string;
      setParseResult(parseMarksCsvFile(text));
      setDone(null);
      setError('');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleImport = async () => {
    if (!parseResult) return;
    setImporting(true);
    setError('');
    const validRows = parseResult.rows.filter(r => r.errors.length === 0);
    try {
      // Resolve student names to IDs
      const resolved = validRows.map(r => {
        const name = (r.data.student_name as string).trim().toLowerCase();
        const match = students.find(s => s.name.toLowerCase() === name);
        return match ? { ...r.data, student_id: match.id } : null;
      }).filter(Boolean) as Record<string, unknown>[];

      const skipped = validRows.length - resolved.length;
      await onImport(resolved);
      setDone({ imported: resolved.length, skipped: parseResult.totalInvalid + skipped });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[85vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Upload size={18} className="text-primary" />
            <h2 className="text-sm font-bold text-foreground">Import Results from CSV</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted/60 text-muted-foreground"><X size={16} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Template download */}
          <div className="flex items-center justify-between rounded-lg bg-muted/40 border border-border px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-foreground">Need a template?</p>
              <p className="text-xs text-muted-foreground">Download the CSV template with column headers and an example row.</p>
            </div>
            <button
              onClick={downloadMarksImportTemplate}
              className="lumina-btn-ghost text-xs py-1.5 px-3 flex items-center gap-1.5 shrink-0"
            >
              <FileDown size={14} /> Template
            </button>
          </div>

          {/* File picker */}
          {!done && (
            <div>
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFile} />
              <button
                onClick={() => fileRef.current?.click()}
                className="w-full border-2 border-dashed border-border rounded-lg py-8 flex flex-col items-center gap-2 text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
              >
                <Upload size={24} />
                <span className="text-sm font-medium">Click to select CSV file</span>
                <span className="text-xs">Comma, semicolon, or tab-delimited</span>
              </button>
            </div>
          )}

          {/* Parse results summary */}
          {parseResult && !done && (
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 text-xs text-emerald-600 font-semibold">
                  <CheckCircle2 size={13} /> {parseResult.totalValid} valid rows
                </span>
                {parseResult.totalInvalid > 0 && (
                  <span className="flex items-center gap-1 text-xs text-destructive font-semibold">
                    <AlertCircle size={13} /> {parseResult.totalInvalid} invalid rows
                  </span>
                )}
              </div>

              {/* Preview table */}
              {parseResult.rows.length > 0 && (
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="overflow-x-auto max-h-48">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Row</th>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Student</th>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Subject</th>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Title</th>
                          <th className="px-3 py-2 text-right text-muted-foreground font-semibold">Marks</th>
                          <th className="px-3 py-2 text-left text-muted-foreground font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {parseResult.rows.map(r => (
                          <tr key={r.rowNum} className={r.errors.length > 0 ? 'bg-destructive/5' : ''}>
                            <td className="px-3 py-1.5 text-muted-foreground">{r.rowNum}</td>
                            <td className="px-3 py-1.5 font-medium text-foreground">{String(r.data.student_name ?? '')}</td>
                            <td className="px-3 py-1.5 text-foreground">{String(r.data.subject ?? '')}</td>
                            <td className="px-3 py-1.5 text-foreground">{String(r.data.title ?? '')}</td>
                            <td className="px-3 py-1.5 text-right tabular-nums text-foreground">
                              {r.data.marks_obtained != null ? `${r.data.marks_obtained}/${r.data.total_marks}` : 'â€”'}
                            </td>
                            <td className="px-3 py-1.5">
                              {r.errors.length === 0 ? (
                                <span className="text-emerald-600 font-semibold">âœ“ OK</span>
                              ) : (
                                <span className="text-destructive" title={r.errors.join('; ')}>âš  {r.errors[0]}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Done state */}
          {done && (
            <div className="flex flex-col items-center gap-3 py-6">
              <CheckCircle2 size={40} className="text-emerald-600" />
              <p className="text-base font-bold text-foreground">Import Complete</p>
              <p className="text-sm text-muted-foreground">
                <span className="text-emerald-600 font-semibold">{done.imported} records imported</span>
                {done.skipped > 0 && <span> Â· {done.skipped} skipped (errors or unmatched students)</span>}
              </p>
              <button onClick={onClose} className="lumina-btn-primary text-sm py-2 px-5">Close</button>
            </div>
          )}

          {error && <p className="text-xs text-destructive flex items-center gap-1"><AlertCircle size={13} /> {error}</p>}
        </div>

        {/* Footer */}
        {!done && (
          <div className="px-5 py-3 border-t border-border flex items-center justify-end gap-2 shrink-0">
            <button onClick={onClose} className="lumina-btn-ghost text-xs py-1.5 px-3" disabled={importing}>Cancel</button>
            <button
              onClick={handleImport}
              className="lumina-btn-primary text-xs py-1.5 px-4"
              disabled={importing || !parseResult || parseResult.totalValid === 0}
            >
              {importing ? 'Importing...' : `Import ${parseResult?.totalValid ?? 0} Records`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* â”€â”€â”€ Asset Lending Tab â”€â”€ */
const ASSET_TYPES = [
  { value: 'textbook', label: 'Textbook' },
  { value: 'tablet', label: 'Tablet' },
  { value: 'laptop', label: 'Laptop' },
  { value: 'calculator', label: 'Calculator' },
  { value: 'lab_equipment', label: 'Lab Equipment' },
  { value: 'sports_equipment', label: 'Sports Equipment' },
  { value: 'other', label: 'Other' },
] as const;

const CONDITIONS = ['new', 'good', 'fair', 'damaged'] as const;
const RETURN_CONDITIONS = ['good', 'fair', 'damaged', 'lost'] as const;

function AssetLendingTab() {
  const { school, user } = useAuth();
  const { data: loans, refetch } = useAssetLoans();
  const { data: students } = useStudents();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    student_id: '', asset_name: '', asset_type: 'textbook' as string,
    serial_number: '', borrowed_date: new Date().toISOString().slice(0, 10),
    due_date: '', condition_out: 'good' as string, notes: '',
  });

  const studentMap = useMemo(() => new Map(students.map(s => [s.id, s.name])), [students]);

  const resetForm = () => {
    setForm({
      student_id: '', asset_name: '', asset_type: 'textbook',
      serial_number: '', borrowed_date: new Date().toISOString().slice(0, 10),
      due_date: '', condition_out: 'good', notes: '',
    });
    setEditingId(null);
    setShowForm(false);
  };

  const openEdit = (l: AssetLoan) => {
    setEditingId(l.id);
    setForm({
      student_id: l.studentId, asset_name: l.assetName, asset_type: l.assetType,
      serial_number: l.serialNumber, borrowed_date: l.borrowedDate,
      due_date: l.dueDate, condition_out: l.conditionOut, notes: l.notes,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.student_id || !form.asset_name) return;
    setSaving(true);
    try {
      const payload = { ...form, created_by: user?.id };
      if (editingId) await updateRow('asset_loans', editingId, payload);
      else await insertRow('asset_loans', payload, school?.id);
      await refetch();
      resetForm();
    } finally { setSaving(false); }
  };

  const handleReturn = async (id: string, conditionIn: string) => {
    await updateRow('asset_loans', id, {
      returned_date: new Date().toISOString().slice(0, 10),
      condition_in: conditionIn,
    });
    await refetch();
  };

  const handleDelete = async () => {
    if (deleting) { await deleteRow('asset_loans', deleting); await refetch(); }
    setDeleting(null);
  };

  const filtered = useMemo(() => {
    if (!search) return loans;
    const q = search.toLowerCase();
    return loans.filter(l =>
      l.assetName.toLowerCase().includes(q) ||
      (studentMap.get(l.studentId) ?? '').toLowerCase().includes(q) ||
      l.assetType.toLowerCase().includes(q)
    );
  }, [loans, search, studentMap]);

  const activeLoans = filtered.filter(l => !l.returnedDate);
  const returnedLoans = filtered.filter(l => l.returnedDate);
  const overdue = activeLoans.filter(l => l.dueDate && new Date(l.dueDate) < new Date());

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="lumina-card p-4 text-center">
          <p className="text-2xl font-bold text-foreground">{activeLoans.length}</p>
          <p className="text-xs text-muted-foreground">Active Loans</p>
        </div>
        <div className="lumina-card p-4 text-center">
          <p className="text-2xl font-bold text-amber-600">{overdue.length}</p>
          <p className="text-xs text-muted-foreground">Overdue</p>
        </div>
        <div className="lumina-card p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600">{returnedLoans.length}</p>
          <p className="text-xs text-muted-foreground">Returned</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search assets..." className="lumina-input pl-9 text-sm w-full" />
        </div>
        <button onClick={() => { resetForm(); setShowForm(true); }} className="lumina-btn-primary text-sm">
          <Plus size={15} /> Lend Asset
        </button>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="lumina-card p-5 space-y-4 border-primary/30">
          <h3 className="text-sm font-bold text-foreground">{editingId ? 'Edit Loan' : 'New Asset Loan'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Student</label>
              <select value={form.student_id} onChange={e => setForm(p => ({ ...p, student_id: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                <option value="">â€” Select â€”</option>
                {students.sort((a, b) => a.name.localeCompare(b.name)).map(s => (
                  <option key={s.id} value={s.id}>{s.name} â€” Grade {s.grade}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Asset Name</label>
              <input value={form.asset_name} onChange={e => setForm(p => ({ ...p, asset_name: e.target.value }))} className="lumina-input text-sm w-full mt-1" placeholder="e.g. Mathematics Textbook" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Type</label>
              <select value={form.asset_type} onChange={e => setForm(p => ({ ...p, asset_type: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                {ASSET_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Serial / Code</label>
              <input value={form.serial_number} onChange={e => setForm(p => ({ ...p, serial_number: e.target.value }))} className="lumina-input text-sm w-full mt-1" placeholder="Optional" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Borrowed Date</label>
              <input type="date" value={form.borrowed_date} onChange={e => setForm(p => ({ ...p, borrowed_date: e.target.value }))} className="lumina-input text-sm w-full mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Due Date</label>
              <input type="date" value={form.due_date} onChange={e => setForm(p => ({ ...p, due_date: e.target.value }))} className="lumina-input text-sm w-full mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Condition Out</label>
              <select value={form.condition_out} onChange={e => setForm(p => ({ ...p, condition_out: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                {CONDITIONS.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Notes</label>
              <input value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} className="lumina-input text-sm w-full mt-1" placeholder="Optional notes" />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleSave} disabled={saving || !form.student_id || !form.asset_name} className="lumina-btn-primary text-sm disabled:opacity-50">
              {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : editingId ? 'Update Loan' : 'Create Loan'}
            </button>
            <button onClick={resetForm} className="lumina-btn-ghost text-sm">Cancel</button>
          </div>
        </div>
      )}

      {/* Active Loans */}
      <div className="space-y-2">
        {activeLoans.length === 0 && !showForm && (
          <div className="lumina-card p-8 text-center text-sm text-muted-foreground">
            <Package size={32} className="mx-auto mb-2 text-muted-foreground/40" />
            No active asset loans. Click "Lend Asset" to get started.
          </div>
        )}
        {activeLoans.map(l => {
          const isOverdue = l.dueDate && new Date(l.dueDate) < new Date();
          return (
            <div key={l.id} className={`lumina-card p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${isOverdue ? 'border-amber-500/40' : ''}`}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-foreground">{l.assetName}</span>
                  <span className="lumina-badge-blue text-[10px]">{l.assetType.replace('_', ' ')}</span>
                  {isOverdue && <span className="lumina-badge-red text-[10px]">Overdue</span>}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {studentMap.get(l.studentId) ?? 'Unknown'} Â· Lent {l.borrowedDate}
                  {l.dueDate ? ` Â· Due ${l.dueDate}` : ''}
                  {l.serialNumber ? ` Â· S/N: ${l.serialNumber}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  defaultValue=""
                  onChange={e => { if (e.target.value) handleReturn(l.id, e.target.value); e.target.value = ''; }}
                  className="lumina-input text-xs py-1.5 w-28"
                >
                  <option value="" disabled>Return as...</option>
                  {RETURN_CONDITIONS.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
                </select>
                <button onClick={() => openEdit(l)} className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                <button onClick={() => setDeleting(l.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 size={14} /></button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Returned */}
      {returnedLoans.length > 0 && (
        <div className="lumina-card">
          <div className="px-4 py-3 border-b border-border/30">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Returned ({returnedLoans.length})</h3>
          </div>
          <div className="divide-y divide-border/30 max-h-64 overflow-y-auto">
            {returnedLoans.map(l => (
              <div key={l.id} className="px-4 py-2.5 flex items-center gap-3 text-sm">
                <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                <span className="font-medium">{l.assetName}</span>
                <span className="text-muted-foreground">â†’ {studentMap.get(l.studentId)}</span>
                <span className="text-xs text-muted-foreground ml-auto">
                  Returned {l.returnedDate} Â· {l.conditionIn || 'â€”'}
                </span>
                <button onClick={() => setDeleting(l.id)} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 size={12} /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={handleDelete} title="Delete loan record?" description="This will permanently remove this asset loan." />
    </div>
  );
}

/* â”€â”€â”€ Staff Leave Tab â”€â”€ */
const LEAVE_TYPES = [
  { value: 'sick', label: 'Sick Leave' },
  { value: 'annual', label: 'Annual Leave' },
  { value: 'family', label: 'Family Responsibility' },
  { value: 'study', label: 'Study Leave' },
  { value: 'unpaid', label: 'Unpaid Leave' },
  { value: 'maternity', label: 'Maternity Leave' },
  { value: 'paternity', label: 'Paternity Leave' },
  { value: 'other', label: 'Other' },
] as const;

function StaffLeaveTab() {
  const { school, user, role } = useAuth();
  const { data: leaves, refetch } = useStaffLeave();
  const { data: teachers } = useTeachers();
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState({
    teacher_id: '', leave_type: 'sick' as string,
    start_date: '', end_date: '', reason: '', substitute_id: '',
  });

  const teacherMap = useMemo(() => new Map(teachers.map(t => [t.id, t.name])), [teachers]);

  const resetForm = () => {
    setForm({ teacher_id: '', leave_type: 'sick', start_date: '', end_date: '', reason: '', substitute_id: '' });
    setEditingId(null);
    setShowForm(false);
  };

  const openEdit = (l: StaffLeave) => {
    setEditingId(l.id);
    setForm({
      teacher_id: l.teacherId, leave_type: l.leaveType,
      start_date: l.startDate, end_date: l.endDate,
      reason: l.reason, substitute_id: l.substituteId ?? '',
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.teacher_id || !form.start_date || !form.end_date) return;
    setSaving(true);
    try {
      const payload = { ...form, substitute_id: form.substitute_id || null };
      if (editingId) await updateRow('staff_leave', editingId, payload);
      else await insertRow('staff_leave', payload, school?.id);
      await refetch();
      resetForm();
    } finally { setSaving(false); }
  };

  const handleStatusChange = async (id: string, status: string) => {
    await updateRow('staff_leave', id, {
      status,
      reviewed_by: user?.id,
      reviewed_at: new Date().toISOString(),
    });
    await refetch();
  };

  const handleDelete = async () => {
    if (deleting) { await deleteRow('staff_leave', deleting); await refetch(); }
    setDeleting(null);
  };

  const filtered = useMemo(() => {
    let f = leaves;
    if (search) {
      const q = search.toLowerCase();
      f = f.filter(l =>
        (teacherMap.get(l.teacherId) ?? '').toLowerCase().includes(q) ||
        l.leaveType.toLowerCase().includes(q) ||
        l.reason.toLowerCase().includes(q)
      );
    }
    if (statusFilter) f = f.filter(l => l.status === statusFilter);
    return f.sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [leaves, search, statusFilter, teacherMap]);

  const pending = leaves.filter(l => l.status === 'pending').length;
  const approved = leaves.filter(l => l.status === 'approved').length;

  const statusColor = (s: string) =>
    s === 'approved' ? 'lumina-badge-green' : s === 'rejected' ? 'lumina-badge-red' : s === 'cancelled' ? 'text-gray-500 bg-gray-100 dark:bg-gray-500/20 px-2 py-0.5 rounded-full text-[10px] font-semibold' : 'lumina-badge-blue';

  const daysBetween = (a: string, b: string) => {
    const d = (new Date(b).getTime() - new Date(a).getTime()) / 86400000;
    return Math.max(1, Math.round(d) + 1);
  };

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="lumina-card p-4 text-center">
          <p className="text-2xl font-bold text-foreground">{leaves.length}</p>
          <p className="text-xs text-muted-foreground">Total Requests</p>
        </div>
        <div className="lumina-card p-4 text-center">
          <p className="text-2xl font-bold text-amber-600">{pending}</p>
          <p className="text-xs text-muted-foreground">Pending</p>
        </div>
        <div className="lumina-card p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600">{approved}</p>
          <p className="text-xs text-muted-foreground">Approved</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-2">
        <div className="relative max-w-xs flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search staff..." className="lumina-input pl-9 text-sm w-full" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input text-sm py-2 w-32">
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button onClick={() => { resetForm(); setShowForm(true); }} className="lumina-btn-primary text-sm">
          <Plus size={15} /> Apply Leave
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="lumina-card p-5 space-y-4 border-primary/30">
          <h3 className="text-sm font-bold text-foreground">{editingId ? 'Edit Leave' : 'New Leave Request'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Staff Member</label>
              <select value={form.teacher_id} onChange={e => setForm(p => ({ ...p, teacher_id: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                <option value="">â€” Select â€”</option>
                {teachers.sort((a, b) => a.name.localeCompare(b.name)).map(t => (
                  <option key={t.id} value={t.id}>{t.name} â€” {t.employeeType}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Leave Type</label>
              <select value={form.leave_type} onChange={e => setForm(p => ({ ...p, leave_type: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                {LEAVE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Start Date</label>
              <input type="date" value={form.start_date} onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))} className="lumina-input text-sm w-full mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">End Date</label>
              <input type="date" value={form.end_date} onChange={e => setForm(p => ({ ...p, end_date: e.target.value }))} className="lumina-input text-sm w-full mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Substitute (optional)</label>
              <select value={form.substitute_id} onChange={e => setForm(p => ({ ...p, substitute_id: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                <option value="">â€” None â€”</option>
                {teachers.filter(t => t.id !== form.teacher_id).sort((a, b) => a.name.localeCompare(b.name)).map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Reason</label>
              <input value={form.reason} onChange={e => setForm(p => ({ ...p, reason: e.target.value }))} className="lumina-input text-sm w-full mt-1" placeholder="Brief reason..." />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleSave} disabled={saving || !form.teacher_id || !form.start_date || !form.end_date} className="lumina-btn-primary text-sm disabled:opacity-50">
              {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : editingId ? 'Update Leave' : 'Submit Request'}
            </button>
            <button onClick={resetForm} className="lumina-btn-ghost text-sm">Cancel</button>
          </div>
        </div>
      )}

      {/* Leave List */}
      {filtered.length === 0 && !showForm ? (
        <div className="lumina-card p-8 text-center text-sm text-muted-foreground">
          <CalendarOff size={32} className="mx-auto mb-2 text-muted-foreground/40" />
          No leave requests found.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(l => (
            <div key={l.id} className="lumina-card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-foreground">{teacherMap.get(l.teacherId) ?? 'Unknown'}</span>
                  <span className={statusColor(l.status) + ' text-[10px]'}>{l.status}</span>
                  <span className="lumina-badge-blue text-[10px]">{LEAVE_TYPES.find(t => t.value === l.leaveType)?.label ?? l.leaveType}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {l.startDate} â†’ {l.endDate} Â· {daysBetween(l.startDate, l.endDate)} day(s)
                  {l.substituteId ? ` Â· Sub: ${teacherMap.get(l.substituteId) ?? 'â€”'}` : ''}
                  {l.reason ? ` Â· ${l.reason}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {l.status === 'pending' && (role === 'admin' || role === 'system_engineer') && (
                  <>
                    <button onClick={() => handleStatusChange(l.id, 'approved')} className="lumina-btn-primary text-xs py-1 px-2.5">Approve</button>
                    <button onClick={() => handleStatusChange(l.id, 'rejected')} className="lumina-btn-ghost text-xs py-1 px-2.5 text-destructive">Reject</button>
                  </>
                )}
                <button onClick={() => openEdit(l)} className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                <button onClick={() => setDeleting(l.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={handleDelete} title="Delete leave request?" description="This will permanently remove this leave record." />
    </div>
  );
}

/* ─── Main Page ── */
type TabId = 'marks' | 'assets' | 'leave';

export const MarksPanel = () => {
  const { school, user, role } = useAuth();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabId>('marks');
  const { data: records, refetch } = useAcademicRecords();
  const { data: students } = useStudents();
  const { data: teachers } = useTeachers();

  /* filters */
  const [search, setSearch] = useState('');
  const [filterGrade, setFilterGrade] = useState('');
  const [filterTerm, setFilterTerm] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);

  /* form */
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<MarkFormData>(emptyMark);
  const [deleting, setDeleting] = useState<string | null>(null);

  /* import */
  const [importOpen, setImportOpen] = useState(false);

  const openAdd = () => { setEditingId(null); setEditData(emptyMark); setFormOpen(true); };
  const openEdit = (r: AcademicRecord) => {
    setEditingId(r.id);
    setEditData({
      student_id: r.studentId, subject: r.subject, assessment_type: r.assessmentType,
      title: r.title, term: r.term, marks_obtained: r.marksObtained, total_marks: r.totalMarks,
      weight: r.weight, date: r.date, notes: r.notes ?? '',
    });
    setFormOpen(true);
  };

  const handleSubmit = async (data: MarkFormData) => {
    const payload = {
      school_id: school?.id, student_id: data.student_id,
      subject: data.subject, assessment_type: data.assessment_type, title: data.title,
      term: data.term, marks_obtained: data.marks_obtained, total_marks: data.total_marks,
      weight: data.weight, date: data.date,
      notes: data.notes, recorded_by: user?.id,
    };
    if (editingId) {
      await updateRow('academic_records', editingId, payload);
    } else {
      await insertRow('academic_records', payload);
    }
    refetch();
    setFormOpen(false);
  };

  const handleDelete = async () => {
    if (deleting) { await deleteRow('academic_records', deleting); refetch(); setDeleting(null); }
  };

  const handleImport = async (rows: Record<string, string>[]) => {
    for (const row of rows) {
      await insertRow('academic_records', {
        school_id: school?.id, student_id: row.student_id,
        subject: row.subject, assessment_type: row.assessment_type ?? 'test', title: row.title ?? '',
        term: row.term ?? 'Term 1', marks_obtained: Number(row.marks_obtained), total_marks: Number(row.total_marks),
        weight: Number(row.weight ?? 1),
        date: row.date ?? new Date().toISOString().slice(0, 10), notes: row.notes ?? '', recorded_by: user?.id,
      });
    }
    refetch();
    setImportOpen(false);
  };

  /* filtered + grouped */
  const filtered = useMemo(() => {
    let r = records;
    if (search) { const q = search.toLowerCase(); r = r.filter(m => (m.studentName ?? '').toLowerCase().includes(q) || m.subject.toLowerCase().includes(q) || m.title.toLowerCase().includes(q)); }
    if (filterGrade) r = r.filter(m => m.subject.includes(filterGrade)); // grade stored in subject context
    if (filterTerm) r = r.filter(m => m.term === filterTerm);
    if (filterSubject) r = r.filter(m => m.subject === filterSubject);
    return r;
  }, [records, search, filterGrade, filterTerm, filterSubject]);

  const grouped = useMemo(() => {
    const map: Record<string, { name: string; records: AcademicRecord[] }> = {};
    filtered.forEach(r => {
      if (!map[r.studentId]) map[r.studentId] = { name: r.studentName ?? 'Unknown', records: [] };
      map[r.studentId].records.push(r);
    });
    return Object.entries(map).sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [filtered]);

  const subjects = useMemo(() => [...new Set(records.map(r => r.subject))].sort(), [records]);

  /* stats */
  const avgPct = filtered.length > 0 ? Math.round(filtered.reduce((s, r) => s + r.percentage, 0) / filtered.length) : 0;
  const passed = filtered.filter(r => r.percentage >= 30).length;
  const uniqueStudents = new Set(filtered.map(r => r.studentId)).size;

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold flex items-center gap-2"><BookOpen size={20} /> {t('marks.title')}</h1>
            <p className="text-[13px] text-muted-foreground mt-1">{t('marks.subtitle')}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => exportMarksCsv(filtered)} className="lumina-btn-secondary text-xs"><Download size={14} /> {t('marks.exportCsv')}</button>
            <button onClick={() => downloadMarksImportTemplate()} className="lumina-btn-secondary text-xs"><FileDown size={14} /> {t('marks.template')}</button>
            <button onClick={() => setImportOpen(true)} className="lumina-btn-secondary text-xs"><Upload size={14} /> {t('marks.import')}</button>
            <button onClick={openAdd} className="lumina-btn-primary">
              <Plus size={16} /> {t('marks.recordMark')}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="inline-flex gap-1 p-1 bg-muted/50 rounded-xl">
          {([
            { id: 'marks' as TabId, label: t('marks.academicRecords'), icon: ClipboardCheck },
            { id: 'assets' as TabId, label: t('marks.assetLending'), icon: Package },
            { id: 'leave' as TabId, label: t('marks.staffLeave'), icon: CalendarOff },
          ]).map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── TAB: Academic Records ── */}
        {activeTab === 'marks' && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="lumina-card p-4"><div className="text-xs text-muted-foreground">{t('marks.totalRecords')}</div><div className="text-2xl font-bold">{filtered.length}</div></div>
              <div className="lumina-card p-4"><div className="text-xs text-muted-foreground">{t('marks.avgPercent')}</div><div className="text-2xl font-bold">{avgPct}%</div></div>
              <div className="lumina-card p-4"><div className="text-xs text-muted-foreground">{t('marks.passRate')}</div><div className="text-2xl font-bold">{filtered.length > 0 ? Math.round((passed / filtered.length) * 100) : 0}%</div></div>
              <div className="lumina-card p-4"><div className="text-xs text-muted-foreground">{t('marks.students')}</div><div className="text-2xl font-bold">{uniqueStudents}</div></div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 max-w-xs">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('marks.searchPlaceholder')} className="lumina-input pl-9 h-9 text-sm w-full" />
              </div>
              <select value={filterTerm} onChange={e => setFilterTerm(e.target.value)} className="lumina-input h-9 text-sm w-32">
                <option value="">{t('marks.allTerms')}</option>
                {TERM_GROUPS.flatMap(g => g.items).map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <select value={filterSubject} onChange={e => setFilterSubject(e.target.value)} className="lumina-input h-9 text-sm w-44">
                <option value="">{t('marks.allSubjects')}</option>
                {subjects.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              {(search || filterTerm || filterSubject) && (
                <button onClick={() => { setSearch(''); setFilterTerm(''); setFilterSubject(''); }} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                  <X size={14} /> Clear
                </button>
              )}
            </div>

            {/* Grouped by student */}
            {grouped.length === 0 ? (
              <div className="lumina-card p-12 text-center text-muted-foreground">
                <ClipboardCheck size={40} className="mx-auto mb-3 opacity-40" />
                <p className="font-medium">{t('marks.noRecords')}</p>
                <p className="text-sm mt-1">{t('marks.addFirst')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {grouped.map(([sid, { name, records: recs }]) => {
                  const expanded = expandedStudent === sid;
                  const sAvg = Math.round(recs.reduce((s, r) => s + r.percentage, 0) / recs.length);
                  return (
                    <div key={sid} className="lumina-card overflow-hidden">
                      <button onClick={() => setExpandedStudent(expanded ? null : sid)} className="w-full flex items-center justify-between p-4 hover:bg-muted/30 transition-colors">
                        <div className="flex items-center gap-3">
                          {expanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                          <div className="text-left">
                            <span className="font-medium">{name}</span>
                            <span className="text-xs text-muted-foreground ml-2">{recs.length} record{recs.length !== 1 && 's'}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-sm font-semibold ${sAvg >= 50 ? 'text-emerald-600' : sAvg >= 30 ? 'text-amber-600' : 'text-red-600'}`}>{sAvg}%</span>
                          <TrendingUp size={16} className="text-muted-foreground" />
                        </div>
                      </button>
                      {expanded && (
                        <div className="border-t">
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="bg-muted/30">
                                <tr>
                                  <th className="px-4 py-2 text-left font-medium">Subject</th>
                                  <th className="px-4 py-2 text-left font-medium">Title</th>
                                  <th className="px-4 py-2 text-left font-medium">Type</th>
                                  <th className="px-4 py-2 text-left font-medium">Term</th>
                                  <th className="px-4 py-2 text-center font-medium">Marks</th>
                                  <th className="px-4 py-2 text-center font-medium">%</th>
                                  <th className="px-4 py-2 text-center font-medium">Level</th>
                                  <th className="px-4 py-2 text-center font-medium">Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {recs.map(r => {
                                  const ach = ACHIEVEMENT_LABELS[r.achievementLevel] ?? ACHIEVEMENT_LABELS[1];
                                  return (
                                    <tr key={r.id} className="border-t hover:bg-muted/20">
                                      <td className="px-4 py-2">{r.subject}</td>
                                      <td className="px-4 py-2">{r.title}</td>
                                      <td className="px-4 py-2 capitalize">{r.assessmentType}</td>
                                      <td className="px-4 py-2">{r.term}</td>
                                      <td className="px-4 py-2 text-center">{r.marksObtained}/{r.totalMarks}</td>
                                      <td className="px-4 py-2 text-center font-semibold">{r.percentage}%</td>
                                      <td className={`px-4 py-2 text-center text-xs font-semibold ${ach.color}`}>L{r.achievementLevel} – {ach.label}</td>
                                      <td className="px-4 py-2 text-center">
                                        <div className="flex items-center justify-center gap-1">
                                          <button onClick={() => openEdit(r)} className="p-1 hover:bg-muted rounded"><Pencil size={14} /></button>
                                          <button onClick={() => setDeleting(r.id)} className="p-1 hover:bg-red-100 text-red-600 rounded"><Trash2 size={14} /></button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ── TAB: Asset Lending ── */}
        {activeTab === 'assets' && <AssetLendingTab />}

        {/* ── TAB: Staff Leave ── */}
        {activeTab === 'leave' && <StaffLeaveTab />}

      </div>

      <MarkFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Mark' : 'Record Marks'}
        initial={editData}
        onSubmit={handleSubmit}
        students={students.map(s => ({ id: s.id, name: s.name, grade: s.grade }))}
        allStudents={students.map(s => ({ id: s.id, subjects: s.subjects ?? [] }))}
      />

      <MarksImportModal open={importOpen} onClose={() => setImportOpen(false)} students={students.map(s => ({ id: s.id, name: s.name }))} onImport={handleImport} />

      <DeleteDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={handleDelete} title="Delete academic record?" description="This mark will be permanently removed." />
    </>
  );
};

const AdminMarks = () => (
  <DashboardLayout>
    <MarksPanel />
  </DashboardLayout>
);

export default AdminMarks;
