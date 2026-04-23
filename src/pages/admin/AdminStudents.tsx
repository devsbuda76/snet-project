import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { DeleteDialog } from '@/components/shared/FormModal';
import { StudentWizard, emptyStudentForm, type StudentFormData } from '@/components/shared/StudentWizard';
import { useStudents, useApplications } from '@/hooks/useAdminData';
import { useSchools } from '@/hooks/useSchools';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { exportStudentsCsv, parseCsvFile, downloadImportTemplate, type CsvParseResult } from '@/lib/csvUtils';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { exportElementToPdf } from '@/lib/pdfExport';
import StudentIdCard from '@/components/shared/StudentIdCard';
import ConfirmationLetter from '@/components/shared/ConfirmationLetter';
import {
  Users, UserCheck, UserX, GraduationCap, Plus, Pencil, Trash2, Eye,
  ChevronLeft, ChevronRight, LogIn, ClipboardCheck, Clock, CheckCircle2,
  XCircle, FileText, ExternalLink, Loader2, CreditCard, Download, Search,
  ChevronDown, IdCard, Building2, Phone, Mail, Globe, MapPin, Hash, User, Copy, AtSign,
  Upload, AlertTriangle, FileDown, FileUp,
} from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Student, School as SchoolType, SchoolApplication } from '@/types';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';

const VIEW_STEPS = ['Personal Info', 'Subjects', 'Parent / Guardian', 'Address & Medical'] as const;
const APP_VIEW_STEPS = ['Personal Info', 'Subjects', 'Parent / Guardian', 'Address & Medical', 'Documents'] as const;

const AdminStudents = () => {
  const { school: authSchool, user, realRole, startViewAs } = useAuth();
  const { t } = useI18n();
  const { school: freshSchool } = useSchoolProfile(authSchool?.id);
  const school = freshSchool ?? authSchool;
  const navigate = useNavigate();
  const { data: students, loading, refetch } = useStudents();
  const { data: applications, loading: appsLoading, refetch: refetchApps } = useApplications();
  const [activeTab, setActiveTab] = useState<'students' | 'applications' | 'documents' | 'contacts'>('students');
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInit, setFormInit] = useState<StudentFormData>(emptyStudentForm);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Student | null>(null);
  const [viewStep, setViewStep] = useState(0);

  // Application review state
  const [viewingApp, setViewingApp] = useState<SchoolApplication | null>(null);
  const [appViewStep, setAppViewStep] = useState(0);
  const [appStatusFilter, setAppStatusFilter] = useState('');
  const [appSearch, setAppSearch] = useState('');
  const [approving, setApproving] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [editAppOpen, setEditAppOpen] = useState(false);
  const [editAppData, setEditAppData] = useState<Record<string, unknown>>({});
  const [editAppId, setEditAppId] = useState<string | null>(null);
  const [savingApp, setSavingApp] = useState(false);
  const [deleteAppOpen, setDeleteAppOpen] = useState(false);
  const [deletingAppId, setDeletingAppId] = useState<string | null>(null);

  // Documents tab state
  const [docSearch, setDocSearch] = useState('');
  const [docGradeFilter, setDocGradeFilter] = useState('');
  const [docSelectedStudent, setDocSelectedStudent] = useState<Student | null>(null);
  const [docType, setDocType] = useState<'id_card' | 'confirmation_letter'>('id_card');
  const [docPreviewOpen, setDocPreviewOpen] = useState(false);
  const [docExporting, setDocExporting] = useState(false);
  const docPrintRef = useRef<HTMLDivElement>(null);
  const [docSchoolData, setDocSchoolData] = useState<SchoolType | null>(null);
  const [copiedLabel, setCopiedLabel] = useState('');
  const [contactSubTab, setContactSubTab] = useState<'learners' | 'parents'>('learners');

  // Import / Export state
  const importFileRef = useRef<HTMLInputElement>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importResult, setImportResult] = useState<CsvParseResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [importDone, setImportDone] = useState<{ inserted: number; failed: number; lastError?: string } | null>(null);
  const [importSchoolId, setImportSchoolId] = useState('');
  const { schools: allSchools } = useSchools();

  // Fetch the full school profile for documents — uses auth school or the student's school_id
  const fetchDocSchool = useCallback(async (schoolId?: string) => {
    const id = schoolId ?? school?.id;
    if (!id) return;
    const { data, error } = await supabase.from('schools').select('*').eq('id', id).single();
    if (!error && data) {
      const r = data as Record<string, unknown>;
      setDocSchoolData({
        id: String(r.id),
        name: String(r.name),
        code: String(r.code ?? ''),
        type: r.type as SchoolType['type'],
        province: String(r.province ?? ''),
        city: String(r.city ?? ''),
        logo: String(r.logo ?? ''),
        address: r.address ? String(r.address) : undefined,
        postalCode: r.postal_code ? String(r.postal_code) : undefined,
        phone: r.phone ? String(r.phone) : undefined,
        email: r.email ? String(r.email) : undefined,
        website: r.website ? String(r.website) : undefined,
        registrationNumber: r.registration_number ? String(r.registration_number) : undefined,
        principalName: r.principal_name ? String(r.principal_name) : undefined,
        logoUrl: r.logo_url ? String(r.logo_url) : undefined,
        createdAt: String(r.created_at ?? ''),
      });
    }
  }, [school?.id]);

  // Fetch the school profile on mount (for admins with a school)
  useEffect(() => { fetchDocSchool(); }, [fetchDocSchool]);

  const openAdd = () => { setEditingId(null); setFormInit(emptyStudentForm); setFormOpen(true); };
  const openEdit = (s: Student) => {
    setEditingId(s.id);
    setFormInit({
      name: s.name, email: s.email, grade: s.grade, status: s.status,
      date_of_birth: s.dateOfBirth ?? '', gender: s.gender ?? '',
      id_number: s.idNumber ?? '', phone: s.phone ?? '',
      photo_url: s.photoUrl ?? '',
      subjects: s.subjects ?? [], home_language: s.homeLanguage ?? '',
      parent_name: s.parentName ?? '', parent_email: s.parentEmail ?? '',
      parent_phone: s.parentPhone ?? '', parent_relationship: s.parentRelationship ?? '',
      address: s.address ?? '', city: s.city ?? '',
      province: s.province ?? '', postal_code: s.postalCode ?? '',
      medical_aid: s.medicalAid ?? '', allergies: s.allergies ?? '',
    });
    setFormOpen(true);
  };
  const openDelete = (id: string) => { setDeletingId(id); setDeleteOpen(true); };

  const handleSubmit = async (data: StudentFormData) => {
    const row: Record<string, unknown> = { ...data };
    
    // Normalize email to lowercase
    if (row.parent_email) {
      row.parent_email = String(row.parent_email).toLowerCase().trim();
    }
    
    // Resolve parent_id from parent_email — only link if parent profile already exists
    if (data.parent_email) {
      const normalizedEmail = data.parent_email.toLowerCase().trim();
      let { data: parent } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', normalizedEmail)
        .eq('role', 'parent')
        .maybeSingle();

      // Only set parent_id if parent already exists (they registered)
      // Don't create a parent profile here - let the parent register themselves
      if (parent) {
        row.parent_id = parent.id;
        console.log('[AdminStudents] Linked existing parent:', parent.id);
      } else {
        row.parent_id = null;
        console.log('[AdminStudents] Parent email stored - parent will register later and auto-link');
      }
    } else {
      row.parent_id = null;
    }
    if (editingId) await updateRow('students', editingId, row);
    else await insertRow('students', row, school?.id);
    await refetch();
  };
  const handleDelete = async () => {
    if (deletingId) await deleteRow('students', deletingId);
    await refetch();
  };

  /* ─── Application handlers ─────────────────────────────────── */
  const handleApprove = async (app: SchoolApplication) => {
    setApproving(true);
    try {
      // Insert into students table
      const studentRow: Record<string, unknown> = {
        school_id: app.schoolId,
        name: app.name,
        email: app.email,
        grade: app.grade,
        status: 'active',
        date_of_birth: app.dateOfBirth,
        gender: app.gender,
        id_number: app.idNumber,
        phone: app.phone,
        subjects: app.subjects,
        home_language: app.homeLanguage,
        parent_name: app.parentName,
        parent_email: app.parentEmail,
        parent_phone: app.parentPhone,
        parent_relationship: app.parentRelationship,
        address: app.address,
        city: app.city,
        province: app.province,
        postal_code: app.postalCode,
        medical_aid: app.medicalAid,
        allergies: app.allergies,
      };

      // Resolve parent_id from parent_email
      if (app.parentEmail) {
        const normalizedEmail = app.parentEmail.toLowerCase().trim();
        const { data: parent } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', normalizedEmail)
          .eq('role', 'parent')
          .maybeSingle();
        if (parent) studentRow.parent_id = parent.id;
      }

      await insertRow('students', studentRow);

      // Update application status
      await updateRow('school_applications', app.id, {
        status: 'approved',
        reviewed_by: user?.id ?? null,
        reviewed_at: new Date().toISOString(),
      });

      await refetch();
      await refetchApps();
      setViewingApp(null);
    } catch (err) {
      console.error('Approve failed:', err);
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    if (!viewingApp) return;
    setRejecting(true);
    try {
      await updateRow('school_applications', viewingApp.id, {
        status: 'rejected',
        reviewed_by: user?.id ?? null,
        reviewed_at: new Date().toISOString(),
        rejection_reason: rejectReason.trim() || null,
      });
      await refetchApps();
      setViewingApp(null);
      setRejectOpen(false);
      setRejectReason('');
    } catch (err) {
      console.error('Reject failed:', err);
    } finally {
      setRejecting(false);
    }
  };

  const openEditApp = (app: SchoolApplication) => {
    setEditAppId(app.id);
    setEditAppData({
      status: app.status,
      name: app.name, email: app.email, grade: app.grade,
      date_of_birth: app.dateOfBirth ?? '', gender: app.gender ?? '',
      id_number: app.idNumber ?? '', phone: app.phone ?? '',
      subjects: app.subjects ?? [], home_language: app.homeLanguage ?? '',
      parent_name: app.parentName ?? '', parent_email: app.parentEmail ?? '',
      parent_phone: app.parentPhone ?? '', parent_relationship: app.parentRelationship ?? '',
      address: app.address ?? '', city: app.city ?? '',
      province: app.province ?? '', postal_code: app.postalCode ?? '',
      medical_aid: app.medicalAid ?? '', allergies: app.allergies ?? '',
    });
    setEditAppOpen(true);
  };
  const handleSaveApp = async () => {
    if (!editAppId) return;
    setSavingApp(true);
    try {
      await updateRow('school_applications', editAppId, editAppData);
      await refetchApps();
      setEditAppOpen(false);
      setEditAppId(null);
    } catch (err) {
      console.error('Save application failed:', err);
    } finally {
      setSavingApp(false);
    }
  };
  const handleDeleteApp = async () => {
    if (deletingAppId) await deleteRow('school_applications', deletingAppId);
    await refetchApps();
  };

  /* ── Import handler ─────────────────────────────────── */
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const result = parseCsvFile(text);
      setImportResult(result);
      setImportDone(null);
      setImportOpen(true);
    };
    reader.readAsText(file);
    e.target.value = ''; // allow re-selecting same file
  };

  const handleImportConfirm = async () => {
    if (!importResult) return;
    const schoolId = school?.id ?? authSchool?.id ?? (realRole === 'system_engineer' ? importSchoolId : '');
    if (!schoolId) {
      setImportDone({ inserted: 0, failed: importResult.totalValid, lastError: 'Please select a school to import students into.' });
      return;
    }
    setImporting(true);
    let inserted = 0;
    let failed = 0;
    let lastError = '';
    const validRows = importResult.rows.filter(r => r.errors.length === 0);
    for (const row of validRows) {
      try {
        await insertRow('students', row.data, schoolId);
        inserted++;
      } catch (err) {
        failed++;
        lastError = err instanceof Error ? err.message : String(err);
        console.error('Import row failed:', row.data, err);
      }
    }
    setImporting(false);
    setImportDone({ inserted, failed, lastError: failed > 0 ? lastError : undefined });
    await refetch();
  };

  const pendingCount = applications.filter(a => a.status === 'pending').length;

  const filtered = students.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.email.toLowerCase().includes(search.toLowerCase());
    const matchesGrade = !gradeFilter || s.grade === gradeFilter;
    const matchesStatus = !statusFilter || s.status === statusFilter;
    return matchesSearch && matchesGrade && matchesStatus;
  });

  const active = students.filter(s => s.status === 'active').length;
  const suspended = students.filter(s => s.status === 'suspended').length;
  const avgAttendance = students.length ? Math.round(students.reduce((sum, s) => sum + s.attendance, 0) / students.length) : 0;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground">{t('students.title', 'Student Management')}</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">{t('students.subtitle', 'Manage students, review applications and generate documents')}</p>
          </div>
          {activeTab === 'students' && (
            <div className="flex items-center gap-2">
              <button onClick={() => exportStudentsCsv(filtered)} className="lumina-btn-secondary text-xs" title="Export to CSV">
                <FileDown size={14} /> Export
              </button>
              <button onClick={() => importFileRef.current?.click()} className="lumina-btn-secondary text-xs" title="Import from CSV">
                <FileUp size={14} /> Import
              </button>
              <input ref={importFileRef} type="file" accept=".csv" className="hidden" onChange={handleImportFile} />
              <button onClick={openAdd} className="lumina-btn-primary">
                <Plus size={16} /> Add Student
              </button>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-border">
          <button
            onClick={() => setActiveTab('students')}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              activeTab === 'students' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Users size={14} className="inline mr-1.5 -mt-0.5" /> Students
          </button>
          <button
            onClick={() => setActiveTab('applications')}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
              activeTab === 'applications' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <ClipboardCheck size={14} className="-mt-0.5" /> Applications
            {pendingCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('documents')}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
              activeTab === 'documents' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <IdCard size={14} className="-mt-0.5" /> Documents
          </button>
          <button
            onClick={() => setActiveTab('contacts')}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
              activeTab === 'contacts' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <AtSign size={14} className="-mt-0.5" /> Contacts
          </button>
        </div>

        {activeTab === 'students' && (<>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title={t('students.totalStudents', 'Total Students')} value={students.length} icon={Users} />
          <StatCard title={t('students.active', 'Active')} value={active} icon={UserCheck} change={students.length ? `${Math.round((active / students.length) * 100)}% of total` : ''} changeType="positive" />
          <StatCard title={t('students.suspended', 'Suspended')} value={suspended} icon={UserX} changeType="negative" />
          <StatCard title={t('dashboard.avgAttendance', 'Avg Attendance')} value={`${avgAttendance}%`} icon={GraduationCap} />
        </div>

        <div className="flex flex-wrap gap-3">
          <select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)} className="lumina-input max-w-[180px] text-sm py-1.5">
            <option value="">All Grades / Levels</option>
            <optgroup label="Primary School">
              <option value="R">Grade R</option>
              {Array.from({ length: 7 }, (_, i) => i + 1).map(g => (
                <option key={g} value={g}>Grade {g}</option>
              ))}
            </optgroup>
            <optgroup label="High School">
              {Array.from({ length: 5 }, (_, i) => i + 8).map(g => (
                <option key={g} value={g}>Grade {g}</option>
              ))}
            </optgroup>
            <optgroup label="TVET NATED">
              {['N1','N2','N3','N4','N5','N6'].map(n => <option key={n} value={n}>{n}</option>)}
            </optgroup>
            <optgroup label="TVET NCV">
              {['NCV L2','NCV L3','NCV L4'].map(n => <option key={n} value={n}>{n}</option>)}
            </optgroup>
          </select>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input max-w-[160px] text-sm py-1.5">
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <DataTable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search students by name or email..."
          columns={[
            { key: 'name', header: 'Name', render: (s) => (
              <div>
                <span className="font-medium text-foreground">{s.name}</span>
                <span className="block text-xs text-muted-foreground">{s.email}</span>
              </div>
            )},
            { key: 'grade', header: 'Grade', render: (s) => <span className="lumina-badge-blue">{s.grade}</span> },
            { key: 'status', header: 'Status', render: (s) => (
              <span className={s.status === 'active' ? 'lumina-badge-green' : s.status === 'suspended' ? 'lumina-badge-red' : 'lumina-badge-yellow'}>
                {s.status}
              </span>
            )},
            { key: 'attendance', header: 'Attendance', render: (s) => (
              <div className="flex items-center gap-2">
                <div className="w-16 lumina-progress-track">
                  <div className="lumina-progress-bar" style={{ width: `${s.attendance}%` }} />
                </div>
                <span className="text-xs tabular-nums">{s.attendance}%</span>
              </div>
            )},
            { key: 'averageGrade', header: 'Avg Grade', render: (s) => (
              <span className={`font-semibold tabular-nums ${s.averageGrade >= 70 ? 'text-emerald-600' : s.averageGrade >= 50 ? 'text-accent-foreground' : 'text-destructive'}`}>
                {s.averageGrade}%
              </span>
            )},
            { key: 'actions', header: '', render: (s) => (
              <div className="flex items-center gap-1">
                <button onClick={() => { setViewing(s); setViewStep(0); }} className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="View profile">
                  <Eye size={14} />
                </button>
                {realRole === 'system_engineer' && school && (
                  <button
                    onClick={() => {
                      startViewAs('learner', school, { id: s.id, name: s.name, email: s.email, role: 'learner', schoolId: school.id });
                      navigate('/learner');
                    }}
                    className="p-1.5 rounded-md hover:bg-amber-500/10 text-muted-foreground hover:text-amber-600 transition-colors"
                    title="View as this learner"
                  >
                    <LogIn size={14} />
                  </button>
                )}
                <button onClick={() => openEdit(s)} className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                  <Pencil size={14} />
                </button>
                <button onClick={() => openDelete(s.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                  <Trash2 size={14} />
                </button>
              </div>
            )},
          ]}
          data={filtered}
        />
        </>)}

        {/* ─── Documents Tab ───────────────────────────────────── */}
        {activeTab === 'documents' && (<>
          {(() => {
            const activeStudents = students.filter(s => s.status === 'active');
            const docGrades = [...new Set(activeStudents.map(s => s.grade))].sort();
            const docFiltered = activeStudents.filter(s => {
              const matchSearch = !docSearch || s.name.toLowerCase().includes(docSearch.toLowerCase()) || s.email.toLowerCase().includes(docSearch.toLowerCase());
              const matchGrade = !docGradeFilter || s.grade === docGradeFilter;
              return matchSearch && matchGrade;
            });
            const docSchool = docSchoolData ?? school ?? { id: '', name: 'School', code: '', type: 'combined' as const, province: '', city: '' };

            const handleDocPreview = (student: Student, type: 'id_card' | 'confirmation_letter') => {
              // If we don't have school data yet (system_engineer), fetch it from the student's school
              if (!docSchoolData && student.schoolId) {
                fetchDocSchool(student.schoolId);
              }
              setDocSelectedStudent(student);
              setDocType(type);
              setDocPreviewOpen(true);
            };

            const handleDocDownload = async () => {
              if (!docPrintRef.current || !docSelectedStudent) return;
              setDocExporting(true);
              try {
                const filename = docType === 'id_card'
                  ? `ID_Card_${docSelectedStudent.name.replace(/\s+/g, '_')}`
                  : `Confirmation_Letter_${docSelectedStudent.name.replace(/\s+/g, '_')}`;
                await exportElementToPdf(docPrintRef.current, filename, docType === 'id_card' ? 'landscape' : 'portrait');
              } finally {
                setDocExporting(false);
              }
            };

            return (
              <>
                {/* School profile on documents */}
                {docSchool.id && (
                  <div className="lumina-card p-5">
                    <div className="flex items-start gap-4">
                      <div className="w-16 h-16 rounded-xl border border-border bg-muted/30 flex items-center justify-center shrink-0 overflow-hidden">
                        {docSchool.logoUrl ? (
                          <img src={docSchool.logoUrl} alt="" className="w-full h-full object-contain" />
                        ) : (
                          <Building2 size={24} className="text-muted-foreground/40" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-base font-bold text-foreground">{docSchool.name}</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 mt-2 text-xs text-muted-foreground">
                          {docSchool.registrationNumber && (
                            <span className="flex items-center gap-1.5"><Hash size={11} />{docSchool.registrationNumber}</span>
                          )}
                          {docSchool.principalName && (
                            <span className="flex items-center gap-1.5"><User size={11} />{docSchool.principalName}</span>
                          )}
                          {docSchool.phone && (
                            <span className="flex items-center gap-1.5"><Phone size={11} />{docSchool.phone}</span>
                          )}
                          {docSchool.email && (
                            <span className="flex items-center gap-1.5"><Mail size={11} />{docSchool.email}</span>
                          )}
                          {docSchool.website && (
                            <span className="flex items-center gap-1.5"><Globe size={11} />{docSchool.website}</span>
                          )}
                          {(docSchool.address || docSchool.city || docSchool.province) && (
                            <span className="flex items-center gap-1.5"><MapPin size={11} />{[docSchool.address, docSchool.city, docSchool.province].filter(Boolean).join(', ')}</span>
                          )}
                        </div>
                        {!docSchool.registrationNumber && !docSchool.phone && !docSchool.principalName && (
                          <p className="text-xs text-amber-600 mt-2">
                            School profile is incomplete — update it on the Schools page so details appear on documents.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users size={16} />
                  <span>{activeStudents.length} active students</span>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input value={docSearch} onChange={e => setDocSearch(e.target.value)} placeholder="Search by name or email…" className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
                  </div>
                  <div className="relative">
                    <select value={docGradeFilter} onChange={e => setDocGradeFilter(e.target.value)} className="appearance-none pl-3 pr-8 py-2 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                      <option value="">All Grades</option>
                      {docGrades.map(g => <option key={g} value={g}>Grade {g}</option>)}
                    </select>
                    <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  </div>
                </div>

                {loading ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2 size={28} className="animate-spin text-primary" />
                  </div>
                ) : docFiltered.length === 0 ? (
                  <div className="lumina-card p-12 text-center">
                    <Users size={36} className="mx-auto text-muted-foreground/40 mb-3" />
                    <h2 className="text-lg font-semibold text-foreground">No students found</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      {docSearch || docGradeFilter ? 'Try adjusting your filters.' : 'Add active students first to generate documents.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {docFiltered.map(s => (
                      <div key={s.id} className="lumina-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                            {s.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-foreground text-sm truncate">{s.name}</div>
                            <div className="text-xs text-muted-foreground">Grade {s.grade} · {s.email}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={() => handleDocPreview(s, 'id_card')} className="lumina-btn-secondary text-xs gap-1.5">
                            <CreditCard size={14} /> ID Card
                          </button>
                          <button onClick={() => handleDocPreview(s, 'confirmation_letter')} className="lumina-btn-secondary text-xs gap-1.5">
                            <FileText size={14} /> Confirmation Letter
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Document preview modal */}
                {docPreviewOpen && docSelectedStudent && (
                  <div className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/40 backdrop-blur-sm overflow-auto py-10">
                    <div className="bg-card rounded-xl shadow-xl max-w-4xl w-full mx-4 overflow-hidden">
                      <div className="flex items-center justify-between p-4 border-b border-border">
                        <div className="flex items-center gap-2">
                          <Eye size={16} className="text-primary" />
                          <span className="font-semibold text-sm text-foreground">
                            {docType === 'id_card' ? 'Student ID Card' : 'Confirmation Letter'} — {docSelectedStudent.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={handleDocDownload} disabled={docExporting} className="lumina-btn-primary text-xs gap-1.5">
                            {docExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                            {docExporting ? 'Generating…' : 'Download PDF'}
                          </button>
                          <button onClick={() => setDocPreviewOpen(false)} className="lumina-btn-secondary text-xs">Close</button>
                        </div>
                      </div>
                      <div className="p-4 flex justify-center bg-muted/30 overflow-auto" style={{ maxHeight: '75vh' }}>
                        <div ref={docPrintRef}>
                          {docType === 'id_card' ? (
                            <StudentIdCard student={docSelectedStudent} school={docSchool} />
                          ) : (
                            <ConfirmationLetter student={docSelectedStudent} school={docSchool} />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </>)}

        {/* ─── Contacts Tab ─────────────────────────────────────── */}
        {activeTab === 'contacts' && (() => {
          const learnerEmails = students
            .filter(s => s.email)
            .map(s => ({ name: s.name, email: s.email, grade: s.grade, type: 'Learner' as const }));
          const parentEntries = students
            .filter(s => s.parentEmail)
            .map(s => ({ name: s.parentName || 'Parent', email: s.parentEmail, grade: s.grade, type: 'Parent' as const, childName: s.name }));
          const seenParents = new Set<string>();
          const uniqueParents = parentEntries.filter(p => {
            const key = p.email.toLowerCase();
            if (seenParents.has(key)) return false;
            seenParents.add(key);
            return true;
          });

          const contactSearch = search;
          const filteredLearners = learnerEmails.filter(c => {
            const q = contactSearch.toLowerCase();
            return !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
          });
          const filteredParents = uniqueParents.filter(c => {
            const q = contactSearch.toLowerCase();
            return !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
          });

          const activeList = contactSubTab === 'learners' ? filteredLearners : filteredParents;

          const copyToClipboard = (emails: string[], label: string) => {
            navigator.clipboard.writeText(emails.join(', '));
            setCopiedLabel(label);
            setTimeout(() => setCopiedLabel(''), 2000);
          };

          return (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard title="Learner Emails" value={learnerEmails.length} icon={GraduationCap} />
                <StatCard title="Parent Emails" value={uniqueParents.length} icon={Users} />
                <StatCard title="Total Contacts" value={learnerEmails.length + uniqueParents.length} icon={AtSign} />
              </div>

              {/* Sub-tabs */}
              <div className="flex items-center gap-1 border-b border-border">
                <button
                  onClick={() => setContactSubTab('learners')}
                  className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
                    contactSubTab === 'learners' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <GraduationCap size={14} /> Learners
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${contactSubTab === 'learners' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    {learnerEmails.length}
                  </span>
                </button>
                <button
                  onClick={() => setContactSubTab('parents')}
                  className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px flex items-center gap-1.5 ${
                    contactSubTab === 'parents' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Users size={14} /> Parents
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${contactSubTab === 'parents' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    {uniqueParents.length}
                  </span>
                </button>
              </div>

              {/* Search + copy */}
              <div className="flex flex-wrap gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder={`Search ${contactSubTab === 'learners' ? 'learner' : 'parent'} by name or email...`}
                    className="lumina-input !pl-9 text-sm py-1.5"
                  />
                </div>
                <button
                  onClick={() => copyToClipboard(activeList.map(c => c.email), contactSubTab)}
                  className="lumina-btn-primary text-xs gap-1.5"
                >
                  {copiedLabel === contactSubTab ? <><CheckCircle2 size={14} /> Copied!</> : <><Copy size={14} /> Copy All {contactSubTab === 'learners' ? 'Learner' : 'Parent'} Emails ({activeList.length})</>}
                </button>
              </div>

              {/* Table */}
              <div className="lumina-card overflow-hidden">
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-muted/60 backdrop-blur-sm">
                      <tr>
                        <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase">
                          {contactSubTab === 'learners' ? 'Name' : 'Parent Name'}
                        </th>
                        <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase">Email</th>
                        <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase">
                          {contactSubTab === 'learners' ? 'Grade' : 'Child'}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeList.length === 0 ? (
                        <tr><td colSpan={3} className="text-center text-muted-foreground py-8 text-xs">No {contactSubTab === 'learners' ? 'learner' : 'parent'} emails found</td></tr>
                      ) : activeList.map((c, i) => (
                        <tr key={i} className="border-t border-border/50 hover:bg-muted/30">
                          <td className="px-4 py-2.5 font-medium text-foreground">{c.name}</td>
                          <td className="px-4 py-2.5 text-muted-foreground">{c.email}</td>
                          <td className="px-4 py-2.5 text-muted-foreground">
                            {contactSubTab === 'learners' ? c.grade : ('childName' in c ? (c as { childName: string }).childName : '')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          );
        })()}

        {/* ─── Applications Tab ─────────────────────────────────── */}
        {activeTab === 'applications' && (<>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Total Applications" value={applications.length} icon={ClipboardCheck} />
            <StatCard title="Pending" value={applications.filter(a => a.status === 'pending').length} icon={Clock} changeType="neutral" />
            <StatCard title="Approved" value={applications.filter(a => a.status === 'approved').length} icon={CheckCircle2} changeType="positive" />
          </div>

          <div className="flex flex-wrap gap-3">
            <select value={appStatusFilter} onChange={e => setAppStatusFilter(e.target.value)} className="lumina-input max-w-[180px] text-sm py-1.5">
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <DataTable
            searchValue={appSearch}
            onSearchChange={setAppSearch}
            searchPlaceholder="Search applications by name or email..."
            columns={[
              { key: 'name', header: 'Applicant', render: (a: SchoolApplication) => (
                <div>
                  <span className="font-medium text-foreground">{a.name}</span>
                  <span className="block text-xs text-muted-foreground">{a.email}</span>
                </div>
              )},
              { key: 'grade', header: 'Grade', render: (a: SchoolApplication) => <span className="lumina-badge-blue">{a.grade}</span> },
              { key: 'parentName', header: 'Parent', render: (a: SchoolApplication) => (
                <div>
                  <span className="text-foreground text-sm">{a.parentName || '—'}</span>
                  <span className="block text-xs text-muted-foreground">{a.parentPhone}</span>
                </div>
              )},
              { key: 'status', header: 'Status', render: (a: SchoolApplication) => (
                <span className={a.status === 'pending' ? 'lumina-badge-yellow' : a.status === 'approved' ? 'lumina-badge-green' : 'lumina-badge-red'}>
                  {a.status}
                </span>
              )},
              { key: 'createdAt', header: 'Applied', render: (a: SchoolApplication) => (
                <span className="text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleDateString('en-ZA')}</span>
              )},
              { key: 'actions', header: '', render: (a: SchoolApplication) => (
                <div className="flex items-center gap-1">
                  <button onClick={() => { setViewingApp(a); setAppViewStep(0); }} className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Review">
                    <Eye size={14} />
                  </button>
                  <button onClick={() => openEditApp(a)} className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="Edit">
                    <Pencil size={14} />
                  </button>
                  {a.status === 'pending' && (
                    <>
                      <button onClick={() => handleApprove(a)} className="p-1.5 rounded-md hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-600 transition-colors" title="Approve">
                        <CheckCircle2 size={14} />
                      </button>
                      <button onClick={() => { setViewingApp(a); setRejectOpen(true); }} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Reject">
                        <XCircle size={14} />
                      </button>
                    </>
                  )}
                  <button onClick={() => { setDeletingAppId(a.id); setDeleteAppOpen(true); }} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                    <Trash2 size={14} />
                  </button>
                </div>
              )},
            ]}
            data={(() => {
              let f = applications;
              if (appSearch) {
                const q = appSearch.toLowerCase();
                f = f.filter(a => a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q));
              }
              if (appStatusFilter) f = f.filter(a => a.status === appStatusFilter);
              return f;
            })()}
          />
        </>)}
      </div>

      {/* ─── View Application Dialog ────────────────────────────── */}
      <Dialog open={!!viewingApp && !rejectOpen} onOpenChange={v => { if (!v) setViewingApp(null); }}>
        <DialogContent className="sm:max-w-5xl w-[94vw] max-h-[85vh] overflow-hidden flex flex-col gap-0">
          <DialogHeader className="pb-4 border-b border-border">
            <DialogTitle className="text-lg font-semibold tracking-tight">Application: {viewingApp?.name}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {viewingApp?.email} · Grade {viewingApp?.grade} ·
              <span className={`ml-1 inline-block font-medium ${viewingApp?.status === 'pending' ? 'text-amber-600' : viewingApp?.status === 'approved' ? 'text-emerald-600' : 'text-destructive'}`}>
                {viewingApp?.status}
              </span>
              <span className="ml-2 text-muted-foreground">Applied {viewingApp ? new Date(viewingApp.createdAt).toLocaleDateString('en-ZA') : ''}</span>
            </DialogDescription>
          </DialogHeader>

          {/* Stepper */}
          <div className="flex items-center justify-between gap-2 sm:gap-3 px-1 py-4">
            {APP_VIEW_STEPS.map((vs, i) => (
              <div key={i} className="flex items-center gap-2 sm:gap-3" style={{ flex: i < APP_VIEW_STEPS.length - 1 ? 1 : 'none' }}>
                <button
                  type="button"
                  onClick={() => setAppViewStep(i)}
                  className={`flex flex-col sm:flex-row items-center gap-1 sm:gap-2 text-[10px] sm:text-xs font-semibold uppercase tracking-wide transition-colors shrink-0 ${
                    i === appViewStep ? 'text-primary' : 'text-muted-foreground/60'
                  }`}
                >
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition-all ${
                    i === appViewStep
                      ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25'
                      : 'border-muted-foreground/25 text-muted-foreground/50'
                  }`}>
                    {i + 1}
                  </span>
                  <span className="hidden sm:inline whitespace-nowrap">{vs}</span>
                </button>
                {i < APP_VIEW_STEPS.length - 1 && <div className="flex-1 h-[2px] rounded-full bg-border min-w-[12px] sm:min-w-[20px]" />}
              </div>
            ))}
          </div>

          {viewingApp && (
            <div className="flex-1 overflow-y-auto py-5 px-1 min-h-0">
              {appViewStep === 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4 text-sm">
                  <Detail label="Full Name" value={viewingApp.name} />
                  <Detail label="Email Address" value={viewingApp.email} />
                  <Detail label="Grade" value={viewingApp.grade} />
                  <Detail label="Date of Birth" value={viewingApp.dateOfBirth} />
                  <Detail label="Gender" value={viewingApp.gender} />
                  <Detail label="SA ID Number" value={viewingApp.idNumber} />
                  <Detail label="Phone Number" value={viewingApp.phone} />
                </div>
              )}
              {appViewStep === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4 text-sm">
                    <Detail label="Home Language" value={viewingApp.homeLanguage} />
                    <Detail label="Total Subjects" value={viewingApp.subjects?.length ?? 0} />
                  </div>
                  {viewingApp.subjects?.length > 0 ? (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {viewingApp.subjects.map(sub => (
                        <span key={sub} className="px-2.5 py-1 rounded-md bg-primary/8 text-primary text-xs font-medium border border-primary/15">{sub}</span>
                      ))}
                    </div>
                  ) : <p className="text-xs text-muted-foreground mt-2">No subjects listed</p>}
                </div>
              )}
              {appViewStep === 2 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4 text-sm">
                  <Detail label="Parent / Guardian Name" value={viewingApp.parentName} />
                  <Detail label="Relationship" value={viewingApp.parentRelationship} />
                  <Detail label="Parent Email" value={viewingApp.parentEmail} />
                  <Detail label="Parent Phone" value={viewingApp.parentPhone} />
                </div>
              )}
              {appViewStep === 3 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4 text-sm">
                  <Detail label="Street Address" value={viewingApp.address} />
                  <Detail label="City / Town" value={viewingApp.city} />
                  <Detail label="Province" value={viewingApp.province} />
                  <Detail label="Postal Code" value={viewingApp.postalCode} />
                  <Detail label="Medical Aid" value={viewingApp.medicalAid} />
                  <Detail label="Allergies / Notes" value={viewingApp.allergies} />
                </div>
              )}
              {appViewStep === 4 && (
                <div className="space-y-3">
                  {[
                    { label: 'Learner ID / Birth Certificate', url: viewingApp.docIdCopy },
                    { label: 'Academic Records / Report Card', url: viewingApp.docAcademicRecords },
                    { label: 'Parent / Guardian ID', url: viewingApp.docParentId },
                    { label: 'Proof of Address', url: viewingApp.docProofOfAddress },
                    { label: 'Other Document', url: viewingApp.docOther },
                  ].map(doc => (
                    <div key={doc.label} className="flex items-center gap-3 p-3 rounded-lg border border-border">
                      <FileText size={16} className="text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{doc.label}</p>
                        {doc.url ? (
                          <a href={doc.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1 mt-0.5">
                            View document <ExternalLink size={10} />
                          </a>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-0.5">Not uploaded</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <DialogFooter className="flex-row justify-between sm:justify-between gap-2 pt-4 border-t border-border">
            <div className="flex items-center gap-2">
              {appViewStep > 0 && (
                <button type="button" onClick={() => setAppViewStep(s => s - 1)} className="lumina-btn-ghost text-sm">
                  <ChevronLeft size={14} /> Back
                </button>
              )}
              {viewingApp && (
                <>
                  <button type="button" onClick={() => { openEditApp(viewingApp); setViewingApp(null); }} className="lumina-btn-ghost text-sm">
                    <Pencil size={14} /> Edit
                  </button>
                  <button type="button" onClick={() => { setDeletingAppId(viewingApp.id); setDeleteAppOpen(true); setViewingApp(null); }} className="lumina-btn-ghost text-sm text-destructive hover:text-destructive">
                    <Trash2 size={14} /> Delete
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {viewingApp?.status === 'pending' && (
                <>
                  <button type="button" onClick={() => setRejectOpen(true)} className="lumina-btn-ghost text-sm text-destructive hover:text-destructive">
                    <XCircle size={14} /> Reject
                  </button>
                  <button type="button" onClick={() => viewingApp && handleApprove(viewingApp)} disabled={approving} className="lumina-btn-primary text-sm bg-emerald-600 hover:bg-emerald-700">
                    {approving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />} Approve & Enrol
                  </button>
                </>
              )}
              {appViewStep < APP_VIEW_STEPS.length - 1 && (
                <button type="button" onClick={() => setAppViewStep(s => s + 1)} className="lumina-btn-primary text-sm">
                  Next <ChevronRight size={14} />
                </button>
              )}
              <button type="button" onClick={() => setViewingApp(null)} className="lumina-btn-ghost text-sm">Close</button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject reason dialog */}
      <Dialog open={rejectOpen} onOpenChange={v => { if (!v) { setRejectOpen(false); setRejectReason(''); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Application</DialogTitle>
            <DialogDescription>Optionally provide a reason for rejecting {viewingApp?.name}'s application.</DialogDescription>
          </DialogHeader>
          <textarea
            value={rejectReason}
            onChange={e => setRejectReason(e.target.value)}
            placeholder="Reason for rejection (optional)..."
            rows={3}
            className="lumina-input resize-none text-sm"
          />
          <DialogFooter className="gap-2">
            <button type="button" onClick={() => { setRejectOpen(false); setRejectReason(''); }} className="lumina-btn-ghost text-sm">Cancel</button>
            <button type="button" onClick={handleReject} disabled={rejecting} className="lumina-btn-primary text-sm bg-destructive hover:bg-destructive/90">
              {rejecting ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={14} />} Reject Application
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Application Dialog */}
      <Dialog open={editAppOpen} onOpenChange={v => { if (!v) { setEditAppOpen(false); setEditAppId(null); } }}>
        <DialogContent className="sm:max-w-4xl w-[90vw] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Application</DialogTitle>
            <DialogDescription>Update the applicant's details</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 py-4 text-sm">
            {[
              { key: 'status', label: 'Status', type: 'status' },
              { key: 'name', label: 'Full Name' },
              { key: 'email', label: 'Email' },
              { key: 'grade', label: 'Grade' },
              { key: 'date_of_birth', label: 'Date of Birth' },
              { key: 'gender', label: 'Gender' },
              { key: 'id_number', label: 'ID Number' },
              { key: 'phone', label: 'Phone' },
              { key: 'home_language', label: 'Home Language' },
              { key: 'parent_name', label: 'Parent Name' },
              { key: 'parent_email', label: 'Parent Email' },
              { key: 'parent_phone', label: 'Parent Phone' },
              { key: 'parent_relationship', label: 'Relationship' },
              { key: 'address', label: 'Address' },
              { key: 'city', label: 'City' },
              { key: 'province', label: 'Province' },
              { key: 'postal_code', label: 'Postal Code' },
              { key: 'medical_aid', label: 'Medical Aid' },
              { key: 'allergies', label: 'Allergies' },
            ].map(f => (
              <div key={f.key}>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{f.label}</label>
                {f.key === 'status' ? (
                  <select value={String(editAppData[f.key] ?? '')} onChange={e => setEditAppData(d => ({ ...d, [f.key]: e.target.value }))} className="lumina-input mt-1">
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                ) : f.key === 'gender' ? (
                  <select value={String(editAppData[f.key] ?? '')} onChange={e => setEditAppData(d => ({ ...d, [f.key]: e.target.value }))} className="lumina-input mt-1">
                    <option value="">—</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                ) : f.key === 'parent_relationship' ? (
                  <select value={String(editAppData[f.key] ?? '')} onChange={e => setEditAppData(d => ({ ...d, [f.key]: e.target.value }))} className="lumina-input mt-1">
                    <option value="">—</option>
                    <option value="mother">Mother</option>
                    <option value="father">Father</option>
                    <option value="guardian">Guardian</option>
                    <option value="other">Other</option>
                  </select>
                ) : (
                  <input type="text" value={String(editAppData[f.key] ?? '')} onChange={e => setEditAppData(d => ({ ...d, [f.key]: e.target.value }))} className="lumina-input mt-1" />
                )}
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2">
            <button type="button" onClick={() => { setEditAppOpen(false); setEditAppId(null); }} className="lumina-btn-ghost text-sm">Cancel</button>
            <button type="button" onClick={handleSaveApp} disabled={savingApp} className="lumina-btn-primary text-sm">
              {savingApp ? <Loader2 size={14} className="animate-spin" /> : null} Save Changes
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Application Dialog */}
      <DeleteDialog
        open={deleteAppOpen}
        onClose={() => { setDeleteAppOpen(false); setDeletingAppId(null); }}
        onConfirm={handleDeleteApp}
        title="Delete Application"
        description="Are you sure you want to permanently delete this application? This action cannot be undone."
      />

      {/* View Student Dialog — landscape + stepped */}
      <Dialog open={!!viewing} onOpenChange={v => !v && setViewing(null)}>
        <DialogContent className="sm:max-w-4xl w-[90vw] max-h-[80vh] overflow-hidden flex flex-col gap-0">
          <DialogHeader className="pb-4 border-b border-border">
            <DialogTitle className="text-lg font-semibold tracking-tight">{viewing?.name}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {viewing?.email} &middot; {viewing?.grade} &middot;
              <span className={`ml-1 inline-block font-medium ${viewing?.status === 'active' ? 'text-emerald-600' : viewing?.status === 'suspended' ? 'text-destructive' : 'text-amber-600'}`}>
                {viewing?.status}
              </span>
            </DialogDescription>
          </DialogHeader>

          {/* Stepper */}
          <div className="flex items-center gap-1 px-1 py-4">
            {VIEW_STEPS.map((vs, i) => (
              <div key={i} className="flex items-center flex-1">
                <button
                  type="button"
                  onClick={() => setViewStep(i)}
                  className={`flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                    i === viewStep ? 'text-primary' : 'text-muted-foreground/60'
                  }`}
                >
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition-all ${
                    i === viewStep
                      ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25'
                      : 'border-muted-foreground/25 text-muted-foreground/50'
                  }`}>
                    {i + 1}
                  </span>
                  <span className="hidden sm:inline">{vs}</span>
                </button>
                {i < VIEW_STEPS.length - 1 && (
                  <div className="flex-1 h-[2px] mx-2 rounded-full bg-border" />
                )}
              </div>
            ))}
          </div>

          {/* Step content */}
          {viewing && (
            <div className="flex-1 overflow-y-auto py-5 px-1 min-h-0">
              {viewStep === 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4 text-sm">
                  <Detail label="Full Name" value={viewing.name} />
                  <Detail label="Email Address" value={viewing.email} />
                  <Detail label="Grade" value={viewing.grade} />
                  <Detail label="Status" value={viewing.status} />
                  <Detail label="Date of Birth" value={viewing.dateOfBirth} />
                  <Detail label="Gender" value={viewing.gender} />
                  <Detail label="SA ID Number" value={viewing.idNumber} />
                  <Detail label="Phone Number" value={viewing.phone} />
                  <Detail label="Attendance" value={`${viewing.attendance}%`} />
                  <Detail label="Average Grade" value={`${viewing.averageGrade}%`} />
                </div>
              )}
              {viewStep === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4 text-sm">
                    <Detail label="Home Language" value={viewing.homeLanguage} />
                    <Detail label="Total Subjects" value={viewing.subjects?.length ?? 0} />
                  </div>
                  {viewing.subjects?.length > 0 ? (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {viewing.subjects.map(sub => (
                        <span key={sub} className="px-2.5 py-1 rounded-md bg-primary/8 text-primary text-xs font-medium border border-primary/15">{sub}</span>
                      ))}
                    </div>
                  ) : <p className="text-xs text-muted-foreground mt-2">No subjects assigned</p>}
                </div>
              )}
              {viewStep === 2 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4 text-sm">
                  <Detail label="Parent / Guardian Name" value={viewing.parentName} />
                  <Detail label="Relationship" value={viewing.parentRelationship} />
                  <Detail label="Parent Email" value={viewing.parentEmail} />
                  <Detail label="Parent Phone" value={viewing.parentPhone} />
                </div>
              )}
              {viewStep === 3 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4 text-sm">
                  <Detail label="Street Address" value={viewing.address} />
                  <Detail label="City / Town" value={viewing.city} />
                  <Detail label="Province" value={viewing.province} />
                  <Detail label="Postal Code" value={viewing.postalCode} />
                  <Detail label="Medical Aid" value={viewing.medicalAid} />
                  <Detail label="Allergies / Notes" value={viewing.allergies} />
                </div>
              )}
            </div>
          )}

          {/* Footer nav */}
          <DialogFooter className="flex-row justify-between sm:justify-between gap-2 pt-4 border-t border-border">
            <div>
              {viewStep > 0 && (
                <button type="button" onClick={() => setViewStep(s => s - 1)} className="lumina-btn-ghost text-sm">
                  <ChevronLeft size={14} /> Back
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setViewing(null)} className="lumina-btn-ghost text-sm">Close</button>
              {viewStep < 3 && (
                <button type="button" onClick={() => setViewStep(s => s + 1)} className="lumina-btn-primary text-sm">
                  Next <ChevronRight size={14} />
                </button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StudentWizard
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Student' : 'Add Student'}
        description={editingId ? 'Update student information.' : 'Enrol a new student into the system.'}
        initial={formInit}
        studentId={editingId ?? undefined}
        onSubmit={handleSubmit}
      />
      <DeleteDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete student?"
        description="This student will be permanently removed from the system."
      />

      {/* ─── Import Preview Dialog ─────────────────────────────── */}
      <Dialog open={importOpen} onOpenChange={(v) => { if (!importing) { setImportOpen(v); if (!v) { setImportResult(null); setImportDone(null); } } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload size={18} /> Import Students from CSV
            </DialogTitle>
            <DialogDescription>
              Review the parsed data before importing.
            </DialogDescription>
          </DialogHeader>

          {importResult && !importDone && (
            <div className="space-y-4">
              {/* School selector for system_engineers with no school context */}
              {!school?.id && !authSchool?.id && realRole === 'system_engineer' && (
                <div>
                  <label className="block text-xs font-semibold text-muted-foreground mb-1">Import into school</label>
                  <select
                    value={importSchoolId}
                    onChange={e => setImportSchoolId(e.target.value)}
                    className="lumina-input text-sm py-1.5 w-full"
                  >
                    <option value="">Select a school…</option>
                    {allSchools.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}
              {importResult.totalValid === 0 && importResult.totalInvalid === 0 && (
                <div className="border border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 rounded-lg p-4 text-center space-y-2">
                  <AlertTriangle size={24} className="mx-auto text-amber-500" />
                  <div className="text-sm font-medium text-foreground">No data found</div>
                  <div className="text-xs text-muted-foreground">
                    The CSV file appears empty or the column headers were not recognised. Download the template below for the correct format.
                  </div>
                </div>
              )}

              {(importResult.totalValid > 0 || importResult.totalInvalid > 0) && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="lumina-card p-3 text-center">
                    <div className="text-2xl font-bold text-emerald-600">{importResult.totalValid}</div>
                    <div className="text-xs text-muted-foreground">Valid rows</div>
                  </div>
                  <div className="lumina-card p-3 text-center">
                    <div className="text-2xl font-bold text-destructive">{importResult.totalInvalid}</div>
                    <div className="text-xs text-muted-foreground">Invalid rows</div>
                  </div>
                </div>
              )}

              {importResult.totalInvalid > 0 && (
                <div className="border border-destructive/30 bg-destructive/5 rounded-lg p-3 space-y-1 max-h-40 overflow-auto">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-destructive mb-1">
                    <AlertTriangle size={13} /> Errors (these rows will be skipped)
                  </div>
                  {importResult.rows.filter(r => r.errors.length > 0).map(r => (
                    <div key={r.rowNum} className="text-xs text-destructive/80">
                      Row {r.rowNum}: {r.errors.join(', ')}
                    </div>
                  ))}
                </div>
              )}

              {importResult.totalValid > 0 && (
                <div className="border border-border rounded-lg max-h-48 overflow-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-muted/80">
                      <tr>
                        <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Name</th>
                        <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Email</th>
                        <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Grade</th>
                        <th className="text-left px-3 py-1.5 font-semibold text-muted-foreground">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importResult.rows.filter(r => r.errors.length === 0).map(r => (
                        <tr key={r.rowNum} className="border-t border-border/50">
                          <td className="px-3 py-1.5">{r.data.name as string}</td>
                          <td className="px-3 py-1.5 text-muted-foreground">{r.data.email as string}</td>
                          <td className="px-3 py-1.5">{r.data.grade as string}</td>
                          <td className="px-3 py-1.5">{r.data.status as string}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {importDone && (
            <div className="space-y-3 text-center py-4">
              {importDone.inserted > 0
                ? <CheckCircle2 size={36} className="mx-auto text-emerald-500" />
                : <AlertTriangle size={36} className="mx-auto text-destructive" />}
              <div>
                <div className="font-semibold text-foreground">
                  {importDone.inserted > 0 ? 'Import Complete' : 'Import Failed'}
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  {importDone.inserted > 0 && <>{importDone.inserted} student{importDone.inserted !== 1 ? 's' : ''} imported successfully</>}
                  {importDone.failed > 0 && (
                    <>{importDone.inserted > 0 && ', '}<span className="text-destructive">{importDone.failed} failed</span></>
                  )}
                </div>
                {importDone.lastError && (
                  <div className="text-xs text-destructive mt-2 bg-destructive/5 rounded px-3 py-2 text-left">
                    Last error: {importDone.lastError}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="flex gap-2 sm:gap-2">
            {!importDone && (
              <button onClick={downloadImportTemplate} className="lumina-btn-secondary text-xs mr-auto" type="button">
                <Download size={13} /> Download Template
              </button>
            )}
            {!importDone ? (
              <button
                type="button"
                onClick={handleImportConfirm}
                disabled={importing || !importResult || importResult.totalValid === 0 || (!school?.id && !authSchool?.id && realRole === 'system_engineer' && !importSchoolId)}
                className="lumina-btn-primary text-sm"
              >
                {importing ? <><Loader2 size={14} className="animate-spin" /> Importing...</> : <>Import {importResult?.totalValid ?? 0} Student{(importResult?.totalValid ?? 0) !== 1 ? 's' : ''}</>}
              </button>
            ) : (
              <button type="button" onClick={() => { setImportOpen(false); setImportResult(null); setImportDone(null); }} className="lumina-btn-primary text-sm">
                Done
              </button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

/* Tiny read-only detail cell */
function Detail({ label, value }: { label: string; value?: string | number }) {
  return (
    <div>
      <span className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em]">{label}</span>
      <span className="mt-0.5 block text-foreground">{value || '—'}</span>
    </div>
  );
}

export default AdminStudents;
