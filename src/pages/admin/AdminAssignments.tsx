import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DeleteDialog } from '@/components/shared/FormModal';
import { HomeworkTab } from '@/components/shared/HomeworkTab';
import { useAssignments } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  ClipboardList, Plus, Pencil, Trash2, Clock, Send, CheckCircle2,
  AlertTriangle, Search, Upload, FileText, X, Download, Loader2, Calendar,
  GraduationCap, BookOpen,
} from 'lucide-react';
import { useState, useMemo, useRef, useEffect } from 'react';
import type { Assignment } from '@/types';

const statusConfig: Record<string, { label: string; icon: typeof Clock; color: string; bg: string; badgeBg: string; badge: string }> = {
  pending: { label: 'Pending', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-500/10', badgeBg: 'bg-amber-100 dark:bg-amber-500/20', badge: 'text-amber-700 dark:text-amber-400' },
  submitted: { label: 'Submitted', icon: Send, color: 'text-blue-600', bg: 'bg-blue-500/10', badgeBg: 'bg-blue-100 dark:bg-blue-500/20', badge: 'text-blue-700 dark:text-blue-400' },
  graded: { label: 'Graded', icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-500/10', badgeBg: 'bg-emerald-100 dark:bg-emerald-500/20', badge: 'text-emerald-700 dark:text-emerald-400' },
};

const gradeOptions = [
  { label: 'Grade R', value: 'R' },
  ...Array.from({ length: 7 }, (_, i) => ({ label: `Grade ${i + 1}`, value: String(i + 1) })),
  ...Array.from({ length: 5 }, (_, i) => ({ label: `Grade ${i + 8}`, value: String(i + 8) })),
  ...['N1','N2','N3','N4','N5','N6'].map(g => ({ label: g, value: g })),
  ...['NCV L2','NCV L3','NCV L4'].map(g => ({ label: g, value: g })),
];

const termOptions = [
  { label: 'Term 1', value: 'Term 1' },
  { label: 'Term 2', value: 'Term 2' },
  { label: 'Term 3', value: 'Term 3' },
  { label: 'Term 4', value: 'Term 4' },
  { label: 'Trimester 1', value: 'Trimester 1' },
  { label: 'Trimester 2', value: 'Trimester 2' },
  { label: 'Trimester 3', value: 'Trimester 3' },
  { label: 'Semester 1', value: 'Semester 1' },
  { label: 'Semester 2', value: 'Semester 2' },
];

const ACCEPTED_TYPES = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.rtf,.csv,.png,.jpg,.jpeg,.gif,.zip';

/* ─── South African Subjects (Primary, High School, TVET) ──── */
const SA_SUBJECTS = [
  // Primary School (Grade R–7)
  'Home Language', 'First Additional Language', 'Second Additional Language',
  'English', 'Afrikaans', 'IsiZulu', 'IsiXhosa', 'Sesotho', 'Setswana',
  'Sepedi', 'SiSwati', 'Tshivenda', 'Xitsonga', 'IsiNdebele',
  'Mathematics', 'Life Skills', 'Natural Sciences and Technology',
  'Social Sciences', 'Creative Arts', 'Technology',
  'Economic and Management Sciences',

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

/* ─── Custom Form Modal with File Upload ───────────────────── */

interface AssignmentFormData {
  target_grade: string;
  term: string;
  title: string;
  course: string;
  due_date: string;
  status: string;
  total_marks: string;
  description: string;
}

const emptyForm: AssignmentFormData = {
  target_grade: '', term: '', title: '', course: '',
  due_date: new Date().toISOString().slice(0, 10), status: 'pending',
  total_marks: '', description: '',
};

/* ─── Subject Autocomplete Component ─────────────────────── */
function SubjectAutocomplete({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(value); }, [value]);

  // Close on outside click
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

  const pick = (subj: string) => {
    onChange(subj);
    setQuery(subj);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <input
        value={query}
        onChange={e => { setQuery(e.target.value); onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder="Start typing a subject..."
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

interface AssignmentFormModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  initial: AssignmentFormData;
  existingAttachment?: { name: string; url: string } | null;
  onSubmit: (data: AssignmentFormData, file: File | null) => Promise<void>;
}

function AssignmentFormModal({ open, onClose, title, initial, existingAttachment, onSubmit }: AssignmentFormModalProps) {
  const [form, setForm] = useState<AssignmentFormData>(initial);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) { setForm(initial); setFile(null); setError(''); }
  }, [open, initial]);

  const set = (key: keyof AssignmentFormData, val: string) => setForm(prev => ({ ...prev, [key]: val }));

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) { setError('File must be under 25 MB'); return; }
    setFile(f);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit(form, file);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-xl mx-4 max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <div className="px-5 pt-4 pb-1">
            <h2 className="text-base font-bold text-foreground">{title}</h2>
            <p className="text-xs text-muted-foreground">Assign to all students in a grade &amp; subject.</p>
          </div>

          <div className="px-5 py-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
            {/* Target Grade */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Target Grade</label>
              <select value={form.target_grade} onChange={e => set('target_grade', e.target.value)} required className="lumina-input mt-1 text-sm w-full">
                <option value="">Select grade...</option>
                {gradeOptions.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
              </select>
            </div>

            {/* Subject / Course */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Subject / Course</label>
              <SubjectAutocomplete value={form.course} onChange={v => set('course', v)} />
            </div>

            {/* Term / Period */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Term / Period</label>
              <select value={form.term} onChange={e => set('term', e.target.value)} required className="lumina-input mt-1 text-sm w-full">
                <option value="">Select period...</option>
                {termOptions.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>

            {/* Due Date */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Due Date</label>
              <input type="date" value={form.due_date} onChange={e => set('due_date', e.target.value)} required className="lumina-input mt-1 text-sm w-full" />
            </div>

            {/* Title */}
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Title</label>
              <input value={form.title} onChange={e => set('title', e.target.value)} required placeholder="e.g. Term 1 Mathematics Worksheet" className="lumina-input mt-1 text-sm w-full" />
            </div>

            {/* Status */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</label>
              <select value={form.status} onChange={e => set('status', e.target.value)} required className="lumina-input mt-1 text-sm w-full">
                <option value="pending">Pending</option>
                <option value="submitted">Submitted</option>
                <option value="graded">Graded</option>
              </select>
            </div>

            {/* Total Marks */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Marks</label>
              <input type="number" value={form.total_marks} onChange={e => set('total_marks', e.target.value)} min={0} placeholder="e.g. 100" className="lumina-input mt-1 text-sm w-full" />
            </div>

            {/* Description */}
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Description / Instructions</label>
              <textarea value={form.description} onChange={e => set('description', e.target.value)} rows={2} placeholder="Assignment details, instructions..." className="lumina-input mt-1 text-sm w-full" />
            </div>

            {/* File Upload */}
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Attachment</label>

              {/* Existing or selected file */}
              {(existingAttachment && !file) ? (
                <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-border bg-muted/20 mt-1 text-xs">
                  <FileText size={13} className="text-primary shrink-0" />
                  <span className="truncate flex-1">{existingAttachment.name}</span>
                  <span className="text-muted-foreground">Current</span>
                </div>
              ) : file ? (
                <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-primary/30 bg-primary/5 mt-1 text-xs">
                  <FileText size={13} className="text-primary shrink-0" />
                  <span className="truncate flex-1">{file.name}</span>
                  <span className="text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</span>
                  <button type="button" onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ''; }} className="p-0.5 hover:bg-muted rounded">
                    <X size={12} className="text-muted-foreground" />
                  </button>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-dashed border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-xs text-muted-foreground hover:text-foreground w-full justify-center mt-1"
              >
                <Upload size={13} />
                {file ? 'Change' : 'Upload Document'}
              </button>
              <input ref={fileRef} type="file" accept={ACCEPTED_TYPES} onChange={handleFile} className="hidden" />
            </div>

            {error && <p className="sm:col-span-2 text-xs text-destructive bg-destructive/10 rounded-md px-3 py-1.5">{error}</p>}
          </div>

          <div className="px-5 py-3 border-t border-border flex justify-end gap-2">
            <button type="button" onClick={onClose} className="lumina-btn-ghost text-xs" disabled={saving}>Cancel</button>
            <button type="submit" className="lumina-btn-primary text-xs" disabled={saving}>
              {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Main Page ────────────────────────────────────────────────── */

export const CourseworkPanel = () => {
  const { school } = useAuth();
  const { data: assignments, refetch } = useAssignments();

  const [activeTab, setActiveTab] = useState<'assignments' | 'homework'>('assignments');
  const [filter, setFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInit, setFormInit] = useState<AssignmentFormData>(emptyForm);
  const [editAttachment, setEditAttachment] = useState<{ name: string; url: string } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openAdd = () => { setEditingId(null); setFormInit(emptyForm); setEditAttachment(null); setFormOpen(true); };
  const openEdit = (a: Assignment) => {
    setEditingId(a.id);
    setFormInit({
      target_grade: a.targetGrade ?? '',
      term: a.term ?? '',
      title: a.title,
      course: a.course,
      due_date: a.dueDate,
      status: a.status,
      total_marks: a.totalMarks != null ? String(a.totalMarks) : '',
      description: a.description ?? '',
    });
    setEditAttachment(a.attachmentUrl ? { name: a.attachmentName ?? 'attachment', url: a.attachmentUrl } : null);
    setFormOpen(true);
  };
  const openDelete = (id: string) => { setDeletingId(id); setDeleteOpen(true); };

  const uploadFile = async (file: File): Promise<{ url: string; name: string }> => {
    const ext = file.name.split('.').pop() ?? '';
    const path = `${school?.id ?? 'global'}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from('assignments').upload(path, file);
    if (error) throw new Error(`Upload failed: ${error.message}`);
    const { data: urlData } = supabase.storage.from('assignments').getPublicUrl(path);
    return { url: urlData.publicUrl, name: file.name };
  };

  const handleSubmit = async (data: AssignmentFormData, file: File | null) => {
    const payload: Record<string, unknown> = {
      target_grade: data.target_grade,
      term: data.term,
      title: data.title,
      course: data.course,
      due_date: data.due_date,
      status: data.status,
      student_id: null, // grade-based, not individual
    };
    if (data.total_marks) payload.total_marks = Number(data.total_marks);
    else payload.total_marks = null;
    if (data.description) payload.description = data.description;
    else payload.description = null;

    // Handle file upload
    if (file) {
      const uploaded = await uploadFile(file);
      payload.attachment_url = uploaded.url;
      payload.attachment_name = uploaded.name;
    }

    if (editingId) await updateRow('assignments', editingId, payload);
    else await insertRow('assignments', payload, school?.id);
    await refetch();
  };

  const handleDelete = async () => {
    if (deletingId) await deleteRow('assignments', deletingId);
    await refetch();
  };

  // Filter & search
  const filtered = useMemo(() => {
    let list = assignments;
    if (filter) list = list.filter(a => a.status === filter);
    if (gradeFilter) list = list.filter(a => a.targetGrade === gradeFilter);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(a =>
        a.title.toLowerCase().includes(q) ||
        a.course.toLowerCase().includes(q) ||
        (a.term ?? '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [assignments, filter, gradeFilter, search]);

  const pending = assignments.filter(a => a.status === 'pending').length;
  const submitted = assignments.filter(a => a.status === 'submitted').length;
  const graded = assignments.filter(a => a.status === 'graded').length;

  // Unique grades in data for filter
  const gradesInData = useMemo(() => {
    const set = new Set<string>();
    assignments.forEach(a => { if (a.targetGrade) set.add(a.targetGrade); });
    return Array.from(set).sort();
  }, [assignments]);

  const getGradeLabel = (val: string) => {
    const opt = gradeOptions.find(g => g.value === val);
    return opt?.label ?? val;
  };

  const getFileIcon = (name: string) => {
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
    if (['pdf'].includes(ext)) return 'text-red-500';
    if (['doc','docx'].includes(ext)) return 'text-blue-500';
    if (['xls','xlsx','csv'].includes(ext)) return 'text-emerald-500';
    if (['ppt','pptx'].includes(ext)) return 'text-orange-500';
    if (['png','jpg','jpeg','gif'].includes(ext)) return 'text-purple-500';
    return 'text-muted-foreground';
  };

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md shadow-primary/20">
              <ClipboardList size={16} className="text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">
                {activeTab === 'homework' ? 'Homework' : 'Coursework'}
              </h1>
              <p className="text-[13px] text-muted-foreground">
                {activeTab === 'assignments'
                  ? `${assignments.length} total · ${pending} pending · ${submitted} submitted · ${graded} graded`
                  : 'Online homework with auto-marking'}
              </p>
            </div>
          </div>
          {activeTab === 'assignments' && (
            <button onClick={openAdd} className="lumina-btn-primary">
              <Plus size={16} /> New Assignment
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex rounded-lg border border-border overflow-hidden w-fit">
          {(['assignments', 'homework'] as const).map(t => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`px-4 py-2 text-sm font-medium transition-colors capitalize ${
                activeTab === t
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              {t === 'assignments' ? 'Assignments' : 'Homework'}

            </button>
          ))}
        </div>

        {activeTab === 'homework' && <HomeworkTab role="admin" />}

        {activeTab === 'assignments' && <>
        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Pending', count: pending, color: 'text-amber-600', bg: 'bg-amber-500/10', icon: Clock },
            { label: 'Submitted', count: submitted, color: 'text-blue-600', bg: 'bg-blue-500/10', icon: Send },
            { label: 'Graded', count: graded, color: 'text-emerald-600', bg: 'bg-emerald-500/10', icon: CheckCircle2 },
          ].map(s => (
            <div key={s.label} className="lumina-card p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg ${s.bg} flex items-center justify-center`}>
                <s.icon size={18} className={s.color} />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{s.count}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filter & Search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by title, subject, or term..."
              className="lumina-input pl-9 text-sm w-full"
            />
          </div>
          <select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)} className="lumina-input text-sm min-w-[140px]">
            <option value="">All Grades</option>
            {gradesInData.map(g => <option key={g} value={g}>{getGradeLabel(g)}</option>)}
          </select>
          <div className="flex rounded-lg border border-border overflow-hidden">
            {[
              { value: '', label: 'All' },
              { value: 'pending', label: 'Pending' },
              { value: 'submitted', label: 'Submitted' },
              { value: 'graded', label: 'Graded' },
            ].map(f => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === f.value
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Empty State */}
        {filtered.length === 0 && (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
              <ClipboardList size={28} className="text-muted-foreground/40" />
            </div>
            <p className="text-lg font-semibold text-foreground">No assignments found</p>
            <p className="text-sm text-muted-foreground mt-1">Create assignments per grade and subject for your students.</p>
            <button onClick={openAdd} className="lumina-btn-primary mt-4 mx-auto">
              <Plus size={16} /> Create Assignment
            </button>
          </div>
        )}

        {/* Assignments Table */}
        {filtered.length > 0 && (
          <div className="lumina-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Grade</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Title</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Subject</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Term</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Due Date</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">File</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(a => {
                    const cfg = statusConfig[a.status] || statusConfig.pending;
                    const StatusIcon = cfg.icon;
                    const isOverdue = a.status === 'pending' && new Date(a.dueDate) < new Date();
                    return (
                      <tr key={a.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-primary/10 text-primary">
                            <GraduationCap size={10} />
                            {getGradeLabel(a.targetGrade ?? '')}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground">{a.title}</p>
                          {a.totalMarks != null && <p className="text-[10px] text-muted-foreground">{a.totalMarks} marks</p>}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{a.course}</td>
                        <td className="px-4 py-3">
                          {a.term ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-muted/60 text-muted-foreground">
                              <Calendar size={9} /> {a.term}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <span className="text-muted-foreground">{a.dueDate}</span>
                            {isOverdue && <AlertTriangle size={12} className="text-destructive" />}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${cfg.badgeBg} ${cfg.badge}`}>
                            <StatusIcon size={10} />
                            {cfg.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {a.attachmentUrl ? (
                            <a
                              href={a.attachmentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                              title={a.attachmentName}
                            >
                              <FileText size={12} className={getFileIcon(a.attachmentName ?? '')} />
                              <span className="max-w-[80px] truncate">{a.attachmentName ?? 'File'}</span>
                              <Download size={10} />
                            </a>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => openEdit(a)} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                              <Pencil size={13} />
                            </button>
                            <button onClick={() => openDelete(a.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                              <Trash2 size={13} />
                            </button>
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

        </>}
      </div>

      <AssignmentFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Assignment' : 'New Assignment'}
        initial={formInit}
        existingAttachment={editAttachment}
        onSubmit={handleSubmit}
      />
      <DeleteDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete assignment?"
        description="This will permanently remove the assignment for all students in this grade."
      />
    </>
  );
};

const AdminAssignments = () => (
  <DashboardLayout>
    <CourseworkPanel />
  </DashboardLayout>
);

export default AdminAssignments;
