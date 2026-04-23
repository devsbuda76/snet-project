import { useState, useRef, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { supabase } from '@/lib/supabase';
import { exportElementToPdf } from '@/lib/pdfExport';
import StudentIdCard from '@/components/shared/StudentIdCard';
import ConfirmationLetter from '@/components/shared/ConfirmationLetter';
import { CreditCard, FileText, Download, Loader2, Eye, Camera, Palette, X, Upload } from 'lucide-react';
import type { Student, School } from '@/types';

function mapStudent(r: Record<string, unknown>): Student {
  return {
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    name: String(r.name),
    email: String(r.email),
    grade: String(r.grade ?? ''),
    status: r.status as Student['status'],
    attendance: Number(r.attendance ?? 0),
    averageGrade: Number(r.average_grade ?? 0),
    lastLogin: String(r.last_login ?? 'Never'),
    dateOfBirth: String(r.date_of_birth ?? ''),
    gender: String(r.gender ?? ''),
    idNumber: String(r.id_number ?? ''),
    phone: String(r.phone ?? ''),
    subjects: Array.isArray(r.subjects) ? (r.subjects as string[]) : [],
    homeLanguage: String(r.home_language ?? ''),
    parentId: r.parent_id ? String(r.parent_id) : undefined,
    parentName: String(r.parent_name ?? ''),
    parentEmail: String(r.parent_email ?? ''),
    parentPhone: String(r.parent_phone ?? ''),
    parentRelationship: String(r.parent_relationship ?? ''),
    address: String(r.address ?? ''),
    city: String(r.city ?? ''),
    province: String(r.province ?? ''),
    postalCode: String(r.postal_code ?? ''),
    medicalAid: String(r.medical_aid ?? ''),
    allergies: String(r.allergies ?? ''),
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    cardColor: r.card_color ? String(r.card_color) : undefined,
  };
}

type DocType = 'id_card' | 'confirmation_letter';

const LearnerDocuments = () => {
  const { user, school: authSchool } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [studentLoading, setStudentLoading] = useState(true);
  const [docType, setDocType] = useState<DocType>('id_card');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [colorSaving, setColorSaving] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const fetchStudent = useCallback(async () => {
    if (!user?.email) return;
    setStudentLoading(true);
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('email', user.email)
      .single();
    if (!error && data) setStudent(mapStudent(data as Record<string, unknown>));
    setStudentLoading(false);
  }, [user?.email]);

  useEffect(() => { fetchStudent(); }, [fetchStudent]);

  // Fetch fresh school profile — prefer student's school_id, fall back to auth school
  const schoolId = student?.schoolId ?? authSchool?.id;
  const { school: freshSchool } = useSchoolProfile(schoolId);
  const docSchool: School = freshSchool ?? authSchool ?? {
    id: '',
    name: 'School',
    code: '',
    type: 'combined' as const,
    province: '',
    city: '',
  };

  const handlePreview = (type: DocType) => {
    setDocType(type);
    setPreviewOpen(true);
  };

  const handleDownload = async () => {
    if (!printRef.current || !student) return;
    setExporting(true);
    try {
      const filename =
        docType === 'id_card'
          ? `My_ID_Card_${student.name.replace(/\s+/g, '_')}`
          : `My_Confirmation_Letter_${student.name.replace(/\s+/g, '_')}`;
      await exportElementToPdf(
        printRef.current,
        filename,
        docType === 'id_card' ? 'landscape' : 'portrait',
      );
    } finally {
      setExporting(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !student) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) return;
    setPhotoUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `student-photos/${student.id}.${ext}`;
      const { error: upErr } = await supabase.storage.from('school-assets').upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('school-assets').getPublicUrl(path);
      const photoUrl = `${urlData.publicUrl}?t=${Date.now()}`;
      await supabase.from('students').update({ photo_url: photoUrl }).eq('id', student.id);
      setStudent({ ...student, photoUrl });
    } catch { /* ignore */ }
    setPhotoUploading(false);
    e.target.value = '';
  };

  const handleRemovePhoto = async () => {
    if (!student) return;
    setPhotoUploading(true);
    try {
      await supabase.from('students').update({ photo_url: '' }).eq('id', student.id);
      setStudent({ ...student, photoUrl: undefined });
    } catch { /* ignore */ }
    setPhotoUploading(false);
  };

  const handleCardColor = async (color: string) => {
    if (!student) return;
    setColorSaving(true);
    try {
      await supabase.from('students').update({ card_color: color }).eq('id', student.id);
      setStudent({ ...student, cardColor: color });
    } catch { /* ignore */ }
    setColorSaving(false);
  };

  if (studentLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 size={28} className="animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  if (!student) {
    return (
      <DashboardLayout>
        <div className="lumina-card p-12 text-center">
          <FileText size={36} className="mx-auto text-muted-foreground/40 mb-3" />
          <h2 className="text-lg font-semibold text-foreground">No student profile found</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Your profile has not been linked to a student record yet. Please contact your school administrator.
          </p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">My Documents</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">
            View and download your school documents
          </p>
        </div>

        {/* Document cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* ID Card */}
          <div className="lumina-card p-6 space-y-4">
            <div className="w-14 h-14 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <CreditCard size={28} className="text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Student ID Card</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Your official school identification card with your details and photo placeholder.
              </p>
            </div>
            <button
              onClick={() => handlePreview('id_card')}
              className="lumina-btn-primary text-xs w-full justify-center gap-1.5"
            >
              <Eye size={14} />
              View &amp; Download
            </button>
          </div>

          {/* Confirmation Letter */}
          <div className="lumina-card p-6 space-y-4">
            <div className="w-14 h-14 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <FileText size={28} className="text-emerald-600" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Confirmation Letter</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Official letter confirming your enrolment at {docSchool.name} for the current year.
              </p>
            </div>
            <button
              onClick={() => handlePreview('confirmation_letter')}
              className="lumina-btn-primary text-xs w-full justify-center gap-1.5"
            >
              <Eye size={14} />
              View &amp; Download
            </button>
          </div>
        </div>

        {/* ── Personalise Your ID Card ── */}
        <div className="lumina-card p-5 space-y-4">
          <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
            <Palette size={16} className="text-primary" />
            Personalise Your ID Card
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Photo upload */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">Profile Photo</span>
              <div className="flex items-center gap-3">
                {student.photoUrl ? (
                  <div className="relative">
                    <img
                      src={student.photoUrl}
                      alt="Profile"
                      className="w-20 h-24 rounded-lg object-cover border border-border"
                    />
                    <button
                      onClick={handleRemovePhoto}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive text-white flex items-center justify-center"
                      title="Remove photo"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <div className="w-20 h-24 rounded-lg border-2 border-dashed border-border flex items-center justify-center bg-muted/30">
                    <Camera size={20} className="text-muted-foreground/50" />
                  </div>
                )}
                <div className="space-y-1.5">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePhotoUpload}
                    disabled={photoUploading}
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={photoUploading}
                    className="lumina-btn-secondary text-xs gap-1.5"
                  >
                    {photoUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    {photoUploading ? 'Uploading…' : 'Upload Photo'}
                  </button>
                  <p className="text-[10px] text-muted-foreground">JPG, PNG or WebP. This will appear on your ID card.</p>
                </div>
              </div>
            </div>

            {/* Color picker */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">Card Colour Theme</span>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: '', label: 'Default', bg: 'linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%)' },
                  { value: '#1e3a5f', label: 'Navy', bg: '#1e3a5f' },
                  { value: '#166534', label: 'Green', bg: '#166534' },
                  { value: '#7c2d12', label: 'Maroon', bg: '#7c2d12' },
                  { value: '#1e1b4b', label: 'Indigo', bg: '#1e1b4b' },
                  { value: '#713f12', label: 'Gold', bg: '#713f12' },
                  { value: '#0f172a', label: 'Charcoal', bg: '#0f172a' },
                  { value: '#581c87', label: 'Purple', bg: '#581c87' },
                ].map((c) => (
                  <button
                    key={c.value}
                    onClick={() => handleCardColor(c.value)}
                    disabled={colorSaving}
                    className={`w-9 h-9 rounded-lg border-2 transition-all ${
                      (student.cardColor ?? '') === c.value
                        ? 'border-primary ring-2 ring-primary/30 scale-110'
                        : 'border-transparent hover:border-border'
                    }`}
                    style={{ background: c.bg }}
                    title={c.label}
                  />
                ))}
              </div>
              {colorSaving && (
                <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Loader2 size={10} className="animate-spin" /> Saving…
                </p>
              )}
              <p className="text-[10px] text-muted-foreground">Choose a colour theme for the front of your ID card.</p>
            </div>
          </div>
        </div>

        {/* Student info summary */}
        <div className="lumina-card p-5">
          <h3 className="font-semibold text-foreground text-sm mb-3">Your Details</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-muted-foreground block mb-0.5">Full Name</span>
              <span className="font-medium text-foreground">{student.name}</span>
            </div>
            <div>
              <span className="text-muted-foreground block mb-0.5">Grade</span>
              <span className="font-medium text-foreground">{student.grade}</span>
            </div>
            <div>
              <span className="text-muted-foreground block mb-0.5">Date of Birth</span>
              <span className="font-medium text-foreground">
                {student.dateOfBirth ? new Date(student.dateOfBirth).toLocaleDateString('en-ZA') : '—'}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block mb-0.5">Status</span>
              <span className="font-medium text-foreground capitalize">{student.status}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Preview modal ── */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/40 backdrop-blur-sm overflow-auto py-10">
          <div className="bg-card rounded-xl shadow-xl max-w-4xl w-full mx-4 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Eye size={16} className="text-primary" />
                <span className="font-semibold text-sm text-foreground">
                  {docType === 'id_card' ? 'Student ID Card' : 'Confirmation Letter'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownload}
                  disabled={exporting}
                  className="lumina-btn-primary text-xs gap-1.5"
                >
                  {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                  {exporting ? 'Generating…' : 'Download PDF'}
                </button>
                <button onClick={() => setPreviewOpen(false)} className="lumina-btn-secondary text-xs">
                  Close
                </button>
              </div>
            </div>
            <div className="p-4 flex justify-center bg-muted/30 overflow-auto" style={{ maxHeight: '75vh' }}>
              <div ref={printRef}>
                {docType === 'id_card' ? (
                  <StudentIdCard student={student} school={docSchool} />
                ) : (
                  <ConfirmationLetter student={student} school={docSchool} />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default LearnerDocuments;
