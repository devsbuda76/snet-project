import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { DeleteDialog } from '@/components/shared/FormModal';
import { TeacherWizard, emptyTeacherForm, type TeacherFormData } from '@/components/shared/TeacherWizard';
import { useTeachers } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { supabase } from '@/lib/supabase';
import { Briefcase, UserCheck, UserX, Users, Plus, Pencil, Trash2, Eye, ChevronLeft, ChevronRight, LogIn } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Teacher } from '@/types';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';

const VIEW_STEPS = ['Personal Info', 'Qualifications', 'Emergency Contact', 'Address'] as const;

const AdminTeachers = () => {
  const { school, realRole, startViewAs } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { data: teachers, loading, refetch } = useTeachers();
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInit, setFormInit] = useState<TeacherFormData>(emptyTeacherForm);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Teacher | null>(null);
  const [viewStep, setViewStep] = useState(0);

  const openAdd = () => { setEditingId(null); setFormInit(emptyTeacherForm); setFormOpen(true); };
  const openEdit = (t: Teacher) => {
    setEditingId(t.id);
    setFormInit({
      name: t.name, email: t.email, subject: t.subject, classes: t.classes, status: t.status,
      date_of_birth: t.dateOfBirth ?? '', gender: t.gender ?? '',
      id_number: t.idNumber ?? '', phone: t.phone ?? '',
      qualification: t.qualification ?? '', institution: t.institution ?? '',
      years_experience: t.yearsExperience ?? '', sace_number: t.saceNumber ?? '',
      subjects: t.subjects ?? [], grades: t.grades ?? [],
      emergency_name: t.emergencyName ?? '', emergency_relationship: t.emergencyRelationship ?? '',
      emergency_phone: t.emergencyPhone ?? '',
      address: t.address ?? '', city: t.city ?? '',
      province: t.province ?? '', postal_code: t.postalCode ?? '',
      employee_type: t.employeeType ?? 'teacher',
      department: t.department ?? '',
    });
    setFormOpen(true);
  };
  const openDelete = (id: string) => { setDeletingId(id); setDeleteOpen(true); };

  const handleSubmit = async (data: TeacherFormData) => {
    const row = { ...data, classes: Number(data.classes), years_experience: Number(data.years_experience) };
    if (editingId) {
      await updateRow('teachers', editingId, row);
    } else {
      // Insert teacher record
      await insertRow('teachers', row, school?.id);

      // Create a login account for the teacher
      if (data.email && school?.id) {
        try {
          const { data: session } = await supabase.auth.getSession();
          const resp = await supabase.functions.invoke('create-staff-account', {
            body: {
              email: data.email,
              name: data.name,
              phone: data.phone || '',
              role: 'teacher',
              schoolId: school.id,
            },
          });
          if (resp.error) {
            console.warn('[AdminTeachers] Could not create login account:', resp.error);
          } else if (resp.data?.tempPassword) {
            alert(`Login account created for ${data.name}.\n\nTemporary password: ${resp.data.tempPassword}\n\nPlease share this with the teacher and ask them to change it on first login.`);
          }
        } catch (err) {
          console.warn('[AdminTeachers] Staff account creation failed:', err);
        }
      }
    }
    await refetch();
  };
  const handleDelete = async () => {
    if (deletingId) await deleteRow('teachers', deletingId);
    await refetch();
  };

  const filtered = teachers.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.subject.toLowerCase().includes(search.toLowerCase()) ||
    (t.department ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (t.employeeType ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const active = teachers.filter(t => t.status === 'active').length;
  const teachingStaff = teachers.filter(t => !t.employeeType || t.employeeType === 'teacher').length;
  const nonTeachingStaff = teachers.length - teachingStaff;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground">{t('employees.title', 'Employee Management')}</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">{t('employees.subtitle', 'Manage all school staff and employees')}</p>
          </div>
          <button onClick={openAdd} className="lumina-btn-primary">
            <Plus size={16} /> Add Employee
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title={t('employees.totalStaff', 'Total Staff')} value={teachers.length} icon={Briefcase} />
          <StatCard title={t('employees.active', 'Active')} value={active} icon={UserCheck} changeType="positive" />
          <StatCard title={t('employees.teachingStaff', 'Teaching Staff')} value={teachingStaff} icon={Users} />
          <StatCard title={t('employees.supportStaff', 'Support Staff')} value={nonTeachingStaff} icon={UserX} />
        </div>

        <DataTable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by name, subject, department or type..."
          columns={[
            { key: 'name', header: 'Name', render: (t) => (
              <div>
                <span className="font-medium text-foreground">{t.name}</span>
                <span className="block text-xs text-muted-foreground">{t.email}</span>
              </div>
            )},
            { key: 'employee_type', header: 'Type', render: (t) => (
              <span className="lumina-badge-blue capitalize">{t.employeeType?.replace(/_/g, ' ') ?? 'teacher'}</span>
            )},
            { key: 'subject', header: 'Subject / Dept', render: (t) => (
              <div>
                {t.subject && <span className="text-sm text-foreground">{t.subject}</span>}
                {t.department && <span className="block text-xs text-muted-foreground">{t.department}</span>}
                {!t.subject && !t.department && <span className="text-xs text-muted-foreground">—</span>}
              </div>
            )},
            { key: 'classes', header: 'Classes', render: (t) => <span className="font-semibold tabular-nums">{t.classes || '—'}</span> },
            { key: 'status', header: 'Status', render: (t) => (
              <span className={t.status === 'active' ? 'lumina-badge-green' : 'lumina-badge-red'}>
                {t.status}
              </span>
            )},
            { key: 'actions', header: '', render: (t) => (
              <div className="flex items-center gap-1">
                <button onClick={() => { setViewing(t); setViewStep(0); }} className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="View">
                  <Eye size={14} />
                </button>
                {realRole === 'system_engineer' && school && (
                  <button
                    onClick={() => {
                      startViewAs('teacher', school, { id: t.id, name: t.name, email: t.email, role: 'teacher', schoolId: school.id });
                      navigate('/teacher');
                    }}
                    className="p-1.5 rounded-md hover:bg-amber-500/10 text-muted-foreground hover:text-amber-600 transition-colors"
                    title="View as this teacher"
                  >
                    <LogIn size={14} />
                  </button>
                )}
                <button onClick={() => openEdit(t)} className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                  <Pencil size={14} />
                </button>
                <button onClick={() => openDelete(t.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                  <Trash2 size={14} />
                </button>
              </div>
            )},
          ]}
          data={filtered}
        />
      </div>

      {/* View Employee Dialog — landscape + stepped */}
      <Dialog open={!!viewing} onOpenChange={v => !v && setViewing(null)}>
        <DialogContent className="sm:max-w-3xl w-full max-h-[72vh] overflow-hidden flex flex-col gap-0">
          <DialogHeader className="pb-2.5 border-b border-border">
            <DialogTitle className="text-lg font-semibold tracking-tight">{viewing?.name}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {viewing?.email} &middot; <span className="capitalize">{viewing?.employeeType?.replace(/_/g, ' ') ?? 'Teacher'}</span>
              {viewing?.department && <> &middot; {viewing.department}</>} &middot;
              <span className={`ml-1 inline-block font-medium ${viewing?.status === 'active' ? 'text-emerald-600' : 'text-destructive'}`}>
                {viewing?.status}
              </span>
            </DialogDescription>
          </DialogHeader>

          {/* Stepper */}
          <div className="flex items-center gap-1 px-1 py-2">
            {VIEW_STEPS.map((vs, i) => (
              <div key={i} className="flex items-center flex-1">
                <button type="button" onClick={() => setViewStep(i)}
                  className={`flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide transition-colors ${i === viewStep ? 'text-primary' : 'text-muted-foreground/60'}`}>
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition-all ${i === viewStep ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25' : 'border-muted-foreground/25 text-muted-foreground/50'}`}>
                    {i + 1}
                  </span>
                  <span className="hidden sm:inline">{vs}</span>
                </button>
                {i < VIEW_STEPS.length - 1 && <div className="flex-1 h-[2px] mx-2 rounded-full bg-border" />}
              </div>
            ))}
          </div>

          {/* Step content */}
          {viewing && (
            <div className="flex-1 overflow-y-auto py-3 px-1 min-h-0">
              {viewStep === 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                  <Detail label="Full Name" value={viewing.name} />
                  <Detail label="Email Address" value={viewing.email} />
                  <Detail label="Employee Type" value={viewing.employeeType?.replace(/_/g, ' ')} />
                  <Detail label="Department" value={viewing.department} />
                  <Detail label="Primary Subject" value={viewing.subject || undefined} />
                  <Detail label="Classes" value={viewing.classes || undefined} />
                  <Detail label="Status" value={viewing.status} />
                  <Detail label="Date of Birth" value={viewing.dateOfBirth} />
                  <Detail label="Gender" value={viewing.gender} />
                  <Detail label="SA ID Number" value={viewing.idNumber} />
                  <Detail label="Phone Number" value={viewing.phone} />
                </div>
              )}
              {viewStep === 1 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                    <Detail label="Highest Qualification" value={viewing.qualification} />
                    <Detail label="Institution" value={viewing.institution} />
                    <Detail label="Years of Experience" value={viewing.yearsExperience} />
                    <Detail label="SACE Registration No." value={viewing.saceNumber} />
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em] mb-2">Additional Subjects</span>
                    {viewing.subjects?.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {viewing.subjects.map(sub => (
                          <span key={sub} className="px-2.5 py-1 rounded-md bg-primary/8 text-primary text-xs font-medium border border-primary/15">{sub}</span>
                        ))}
                      </div>
                    ) : <p className="text-xs text-muted-foreground">None specified</p>}
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em] mb-2">Grades Taught</span>
                    {viewing.grades?.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {viewing.grades.map(g => (
                          <span key={g} className="w-9 h-9 rounded-lg bg-primary/8 text-primary text-xs font-semibold border border-primary/15 flex items-center justify-center">{g}</span>
                        ))}
                      </div>
                    ) : <p className="text-xs text-muted-foreground">None specified</p>}
                  </div>
                </div>
              )}
              {viewStep === 2 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                  <Detail label="Contact Name" value={viewing.emergencyName} />
                  <Detail label="Relationship" value={viewing.emergencyRelationship} />
                  <Detail label="Phone" value={viewing.emergencyPhone} />
                </div>
              )}
              {viewStep === 3 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">
                  <Detail label="Street Address" value={viewing.address} />
                  <Detail label="City / Town" value={viewing.city} />
                  <Detail label="Province" value={viewing.province} />
                  <Detail label="Postal Code" value={viewing.postalCode} />
                </div>
              )}
            </div>
          )}

          <DialogFooter className="flex-row justify-between sm:justify-between gap-2 pt-2.5 border-t border-border">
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

      <TeacherWizard
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Employee' : 'Add Employee'}
        description={editingId ? 'Update employee information.' : 'Register a new employee to the school staff.'}
        initial={formInit}
        onSubmit={handleSubmit}
      />
      <DeleteDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete employee?"
        description="This employee will be permanently removed from the system."
      />
    </DashboardLayout>
  );
};

/* Tiny read-only detail cell */
function Detail({ label, value }: { label: string; value?: string | number }) {
  return (
    <div>
      <span className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em]">{label}</span>
      <span className="mt-0.5 block text-foreground">{value || '\u2014'}</span>
    </div>
  );
}

export default AdminTeachers;
