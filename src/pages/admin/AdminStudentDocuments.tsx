import { useState, useRef } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useStudents } from '@/hooks/useAdminData';
import { useAuth } from '@/contexts/AuthContext';
import { exportElementToPdf } from '@/lib/pdfExport';
import StudentIdCard from '@/components/shared/StudentIdCard';
import ConfirmationLetter from '@/components/shared/ConfirmationLetter';
import {
  CreditCard, FileText, Download, Search, Users, Loader2, Eye, ChevronDown,
} from 'lucide-react';
import type { Student } from '@/types';

type DocType = 'id_card' | 'confirmation_letter';

const AdminStudentDocuments = () => {
  const { school } = useAuth();
  const { data: students, loading } = useStudents();

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [docType, setDocType] = useState<DocType>('id_card');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const printRef = useRef<HTMLDivElement>(null);

  const activeStudents = students.filter(s => s.status === 'active');
  const grades = [...new Set(activeStudents.map(s => s.grade))].sort();

  const filtered = activeStudents.filter(s => {
    const matchSearch =
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase());
    const matchGrade = !gradeFilter || s.grade === gradeFilter;
    return matchSearch && matchGrade;
  });

  const handlePreview = (student: Student, type: DocType) => {
    setSelectedStudent(student);
    setDocType(type);
    setPreviewOpen(true);
  };

  const handleDownload = async () => {
    if (!printRef.current || !selectedStudent) return;
    setExporting(true);
    try {
      const filename =
        docType === 'id_card'
          ? `ID_Card_${selectedStudent.name.replace(/\s+/g, '_')}`
          : `Confirmation_Letter_${selectedStudent.name.replace(/\s+/g, '_')}`;
      await exportElementToPdf(
        printRef.current,
        filename,
        docType === 'id_card' ? 'landscape' : 'portrait',
      );
    } finally {
      setExporting(false);
    }
  };

  const dummySchool = school ?? {
    id: '',
    name: 'School',
    code: '',
    type: 'combined' as const,
    province: '',
    city: '',
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-foreground">Student Documents</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              Generate ID cards and confirmation letters for students
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users size={16} />
            <span>{activeStudents.length} active students</span>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or email…"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <div className="relative">
            <select
              value={gradeFilter}
              onChange={e => setGradeFilter(e.target.value)}
              className="appearance-none pl-3 pr-8 py-2 rounded-lg border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">All Grades</option>
              {grades.map(g => (
                <option key={g} value={g}>Grade {g}</option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          </div>
        </div>

        {/* Student list */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={28} className="animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="lumina-card p-12 text-center">
            <Users size={36} className="mx-auto text-muted-foreground/40 mb-3" />
            <h2 className="text-lg font-semibold text-foreground">No students found</h2>
            <p className="text-sm text-muted-foreground mt-1">
              {search || gradeFilter
                ? 'Try adjusting your filters.'
                : 'Add active students first to generate documents.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {filtered.map(s => (
              <div
                key={s.id}
                className="lumina-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
                    {s.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium text-foreground text-sm truncate">{s.name}</div>
                    <div className="text-xs text-muted-foreground">
                      Grade {s.grade} · {s.email}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handlePreview(s, 'id_card')}
                    className="lumina-btn-secondary text-xs gap-1.5"
                  >
                    <CreditCard size={14} />
                    ID Card
                  </button>
                  <button
                    onClick={() => handlePreview(s, 'confirmation_letter')}
                    className="lumina-btn-secondary text-xs gap-1.5"
                  >
                    <FileText size={14} />
                    Confirmation Letter
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Preview modal ── */}
      {previewOpen && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/40 backdrop-blur-sm overflow-auto py-10">
          <div className="bg-card rounded-xl shadow-xl max-w-4xl w-full mx-4 overflow-hidden">
            {/* Toolbar */}
            <div className="flex items-center justify-between p-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Eye size={16} className="text-primary" />
                <span className="font-semibold text-sm text-foreground">
                  {docType === 'id_card' ? 'Student ID Card' : 'Confirmation Letter'} — {selectedStudent.name}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownload}
                  disabled={exporting}
                  className="lumina-btn-primary text-xs gap-1.5"
                >
                  {exporting ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  {exporting ? 'Generating…' : 'Download PDF'}
                </button>
                <button
                  onClick={() => setPreviewOpen(false)}
                  className="lumina-btn-secondary text-xs"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Preview area */}
            <div className="p-6 overflow-auto max-h-[80vh] flex justify-center bg-muted/30">
              <div ref={printRef}>
                {docType === 'id_card' ? (
                  <StudentIdCard student={selectedStudent} school={dummySchool} />
                ) : (
                  <ConfirmationLetter student={selectedStudent} school={dummySchool} />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminStudentDocuments;
