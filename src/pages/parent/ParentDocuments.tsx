import { useState, useRef, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useSchoolProfile } from '@/hooks/useSchoolProfile';
import { supabase } from '@/lib/supabase';
import { exportElementToPdf } from '@/lib/pdfExport';
import StudentIdCard from '@/components/shared/StudentIdCard';
import ConfirmationLetter from '@/components/shared/ConfirmationLetter';
import {
  CreditCard, FileText, Download, Loader2, Eye, Users, ChevronDown,
} from 'lucide-react';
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

const ParentDocuments = () => {
  const { user, school: authSchool } = useAuth();
  const [children, setChildren] = useState<Student[]>([]);
  const [childrenLoading, setChildrenLoading] = useState(true);
  const [selectedChild, setSelectedChild] = useState<Student | null>(null);
  const [docType, setDocType] = useState<DocType>('id_card');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const fetchChildren = useCallback(async () => {
    if (!user?.id || !user?.email) return;
    setChildrenLoading(true);

    // Fetch children linked via parent_id
    const { data: linkedData } = await supabase
      .from('students')
      .select('*')
      .eq('parent_id', user.id);

    // Fetch pending children (same email, no parent_id yet)
    const { data: pendingData } = await supabase
      .from('students')
      .select('*')
      .ilike('parent_email', user.email)
      .is('parent_id', null);

    const all = [
      ...(linkedData ?? []).map((r: Record<string, unknown>) => mapStudent(r)),
      ...(pendingData ?? []).map((r: Record<string, unknown>) => mapStudent(r)),
    ];

    // Deduplicate by id
    const unique = Array.from(new Map(all.map(c => [c.id, c])).values());
    setChildren(unique);
    setChildrenLoading(false);
  }, [user?.id, user?.email]);

  useEffect(() => { fetchChildren(); }, [fetchChildren]);

  // Fetch fresh school profile — prefer selected child's school_id, fall back to auth school
  const schoolId = selectedChild?.schoolId ?? children[0]?.schoolId ?? authSchool?.id;
  const { school: freshSchool } = useSchoolProfile(schoolId);
  const docSchool: School = freshSchool ?? authSchool ?? {
    id: '',
    name: 'School',
    code: '',
    type: 'combined' as const,
    province: '',
    city: '',
  };

  const handlePreview = (child: Student, type: DocType) => {
    setSelectedChild(child);
    setDocType(type);
    setPreviewOpen(true);
  };

  const handleDownload = async () => {
    if (!printRef.current || !selectedChild) return;
    setExporting(true);
    try {
      const filename =
        docType === 'id_card'
          ? `ID_Card_${selectedChild.name.replace(/\s+/g, '_')}`
          : `Confirmation_Letter_${selectedChild.name.replace(/\s+/g, '_')}`;
      await exportElementToPdf(
        printRef.current,
        filename,
        docType === 'id_card' ? 'landscape' : 'portrait',
      );
    } finally {
      setExporting(false);
    }
  };

  if (childrenLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 size={28} className="animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">Student Documents</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">
            View and download ID cards and confirmation letters for your children
          </p>
        </div>

        {children.length === 0 ? (
          <div className="lumina-card p-12 text-center">
            <Users size={36} className="mx-auto text-muted-foreground/40 mb-3" />
            <h2 className="text-lg font-semibold text-foreground">No linked children</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Your account is not yet linked to any student records. Please contact the school administrator.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {children.map(child => (
              <div key={child.id} className="lumina-card p-5 space-y-4">
                {/* Child header */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                    {child.name.charAt(0)}
                  </div>
                  <div>
                    <div className="font-medium text-foreground text-sm">{child.name}</div>
                    <div className="text-xs text-muted-foreground">
                      Grade {child.grade} · <span className="capitalize">{child.status}</span>
                    </div>
                  </div>
                </div>

                {/* Document actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => handlePreview(child, 'id_card')}
                    className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center shrink-0">
                      <CreditCard size={18} className="text-blue-600" />
                    </div>
                    <div className="text-left">
                      <div className="text-sm font-medium text-foreground">ID Card</div>
                      <div className="text-xs text-muted-foreground">View &amp; download</div>
                    </div>
                  </button>
                  <button
                    onClick={() => handlePreview(child, 'confirmation_letter')}
                    className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                      <FileText size={18} className="text-emerald-600" />
                    </div>
                    <div className="text-left">
                      <div className="text-sm font-medium text-foreground">Confirmation Letter</div>
                      <div className="text-xs text-muted-foreground">View &amp; download</div>
                    </div>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Preview modal ── */}
      {previewOpen && selectedChild && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/40 backdrop-blur-sm overflow-auto py-10">
          <div className="bg-card rounded-xl shadow-xl max-w-4xl w-full mx-4 overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Eye size={16} className="text-primary" />
                <span className="font-semibold text-sm text-foreground">
                  {docType === 'id_card' ? 'Student ID Card' : 'Confirmation Letter'} — {selectedChild.name}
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
                  <StudentIdCard student={selectedChild} school={docSchool} />
                ) : (
                  <ConfirmationLetter student={selectedChild} school={docSchool} />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default ParentDocuments;
