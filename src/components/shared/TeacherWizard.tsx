import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Loader2, ChevronRight, ChevronLeft, Check, X, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const SA_PROVINCES = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal',
  'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
];

/* All teachable subjects — CAPS + TVET */
const ALL_SUBJECTS = [
  'Mathematics', 'Mathematical Literacy', 'Physical Sciences', 'Life Sciences',
  'English Home Language', 'English First Additional Language',
  'Afrikaans Home Language', 'Afrikaans First Additional Language',
  'isiZulu Home Language', 'isiXhosa Home Language', 'Sesotho Home Language',
  'Setswana Home Language', 'Sepedi Home Language', 'Tshivenda Home Language',
  'History', 'Geography', 'Accounting', 'Business Studies',
  'Economics', 'Information Technology', 'Computer Applications Technology',
  'Life Orientation', 'Visual Arts', 'Music', 'Dramatic Arts',
  'Agricultural Sciences', 'Agricultural Technology', 'Consumer Studies',
  'Hospitality Studies', 'Tourism', 'Civil Technology', 'Electrical Technology',
  'Mechanical Technology', 'Engineering Graphics & Design', 'Design',
  'Dance Studies', 'Sport & Exercise Science',
  'Home Language (Primary)', 'Mathematics (Primary)', 'Life Skills',
  'Natural Sciences & Technology', 'Social Sciences', 'Creative Arts',
  'Economic & Management Sciences (EMS)',
  'Engineering Fundamentals', 'Electrical Principles & Practice',
  'Fitting & Turning', 'Mechanical Engineering', 'Civil Engineering & Building Construction',
  'Welding', 'Plumbing', 'Carpentry & Joinery', 'Hospitality & Catering',
  'Office Administration', 'Financial Management', 'Human Resource Management',
  'Marketing Management', 'Safety in Society', 'Educare', 'Primary Health',
  'Information Technology & Computer Science',
];

const QUALIFICATIONS = [
  'PGCE (Postgraduate Certificate in Education)',
  'BEd (Bachelor of Education)',
  'BEd Honours',
  'MEd (Master of Education)',
  'PhD in Education',
  'National Diploma in Education',
  'Advanced Certificate in Teaching (ACT)',
  'Higher Certificate in Education',
  'Other',
];

/* ─── Types ────────────────────────────────────────────────────── */

export interface TeacherFormData {
  // Step 1 – Personal & Role
  name: string;
  email: string;
  employee_type: string;
  department: string;
  subject: string;
  classes: number | '';
  status: string;
  date_of_birth: string;
  gender: string;
  id_number: string;
  phone: string;
  // Step 2 – Qualifications
  qualification: string;
  institution: string;
  years_experience: number | '';
  sace_number: string;
  subjects: string[];
  grades: string[];
  // Step 3 – Emergency Contact
  emergency_name: string;
  emergency_relationship: string;
  emergency_phone: string;
  // Step 4 – Address
  address: string;
  city: string;
  province: string;
  postal_code: string;
}

export const emptyTeacherForm: TeacherFormData = {
  name: '', email: '', employee_type: 'teacher', department: '', subject: '', classes: '', status: 'active',
  date_of_birth: '', gender: '', id_number: '', phone: '',
  qualification: '', institution: '', years_experience: '', sace_number: '',
  subjects: [], grades: [],
  emergency_name: '', emergency_relationship: '', emergency_phone: '',
  address: '', city: '', province: '', postal_code: '',
};

/* ─── Props ────────────────────────────────────────────────────── */

interface TeacherWizardProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  initial: TeacherFormData;
  onSubmit: (data: TeacherFormData) => Promise<void>;
}

/* ─── Component ─────────────────────────────────────────────────── */

export function TeacherWizard({ open, onClose, title, description, initial, onSubmit }: TeacherWizardProps) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<TeacherFormData>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [subjectQuery, setSubjectQuery] = useState('');
  const [showSubjectDrop, setShowSubjectDrop] = useState(false);
  const subjectRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) { setForm(initial); setStep(0); setError(''); setSubjectQuery(''); }
  }, [open, initial]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (subjectRef.current && !subjectRef.current.contains(e.target as Node)) setShowSubjectDrop(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const set = <K extends keyof TeacherFormData>(key: K, value: TeacherFormData[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const addSubject = (subj: string) => {
    if (!form.subjects.includes(subj)) {
      setForm(prev => ({ ...prev, subjects: [...prev.subjects, subj] }));
    }
    setSubjectQuery('');
    setShowSubjectDrop(false);
  };
  const removeSubject = (subj: string) => setForm(prev => ({ ...prev, subjects: prev.subjects.filter(s => s !== subj) }));

  const toggleGrade = (g: string) => {
    setForm(prev => ({
      ...prev,
      grades: prev.grades.includes(g) ? prev.grades.filter(x => x !== g) : [...prev.grades, g],
    }));
  };

  const subjectSuggestions = subjectQuery.trim()
    ? ALL_SUBJECTS.filter(s => !form.subjects.includes(s) && s.toLowerCase().includes(subjectQuery.toLowerCase()))
    : [];

  const STEPS = [
    { label: 'Personal Info' },
    { label: 'Role & Qualifications' },
    { label: 'Emergency Contact' },
    { label: 'Address' },
  ] as const;

  const isTeacher = form.employee_type === 'teacher';

  /* ─── Validation ─────────────────────────────────────────── */
  const validateStep = (): boolean => {
    if (step === 0) {
      if (!form.name.trim() || !form.email.trim()) {
        setError('Name and Email are required.');
        return false;
      }
    }
    if (step === 1) {
      if (isTeacher && !form.subject.trim()) {
        setError('Primary Subject is required for teaching staff.');
        return false;
      }
    }
    setError('');
    return true;
  };

  const next = () => { if (validateStep()) setStep(s => Math.min(s + 1, 3)); };
  const prev = () => { setError(''); setStep(s => Math.max(s - 1, 0)); };

  const handleSubmit = async () => {
    if (!validateStep()) return;
    setSaving(true);
    setError('');
    try {
      await onSubmit(form);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  /* ─── Field helpers ───────────────────────────────────────── */
  const inputClass = 'lumina-input mt-1';
  const labelClass = 'block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em]';

  const renderInput = (label: string, key: keyof TeacherFormData, type = 'text', opts?: { placeholder?: string; required?: boolean; min?: number; max?: number }) => (
    <div>
      <label className={labelClass}>{label}{opts?.required && <span className="text-destructive ml-0.5">*</span>}</label>
      <input
        type={type}
        value={String(form[key] ?? '')}
        onChange={e => set(key, type === 'number' ? (e.target.value === '' ? '' as unknown as TeacherFormData[typeof key] : Number(e.target.value) as unknown as TeacherFormData[typeof key]) : e.target.value as unknown as TeacherFormData[typeof key])}
        placeholder={opts?.placeholder}
        required={opts?.required}
        min={opts?.min}
        max={opts?.max}
        className={inputClass}
      />
    </div>
  );

  const renderSelect = (label: string, key: keyof TeacherFormData, options: { label: string; value: string }[], opts?: { required?: boolean }) => (
    <div>
      <label className={labelClass}>{label}{opts?.required && <span className="text-destructive ml-0.5">*</span>}</label>
      <select value={String(form[key] ?? '')} onChange={e => set(key, e.target.value as unknown as TeacherFormData[typeof key])} required={opts?.required} className={inputClass}>
        <option value="">Select...</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );

  const renderTextarea = (label: string, key: keyof TeacherFormData, placeholder?: string) => (
    <div className="sm:col-span-2">
      <label className={labelClass}>{label}</label>
      <textarea value={String(form[key] ?? '')} onChange={e => set(key, e.target.value as unknown as TeacherFormData[typeof key])} placeholder={placeholder} rows={2} className={inputClass + ' resize-none'} />
    </div>
  );

  /* ─── Step content ────────────────────────────────────────── */
  const renderStep = () => {
    switch (step) {
      case 0: return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
          {renderInput('Full Name', 'name', 'text', { required: true, placeholder: 'e.g. Thandi Mokoena' })}
          {renderInput('Email Address', 'email', 'email', { required: true, placeholder: 'thandi@school.co.za' })}
          {renderSelect('Employee Type', 'employee_type', [
            { label: 'Teacher', value: 'teacher' },
            { label: 'Principal', value: 'principal' },
            { label: 'Admin / Office Staff', value: 'admin' },
            { label: 'Support Staff', value: 'support' },
            { label: 'Counselor / Psychologist', value: 'counselor' },
            { label: 'Librarian', value: 'librarian' },
            { label: 'Security', value: 'security' },
            { label: 'Maintenance / Facilities', value: 'maintenance' },
            { label: 'Other', value: 'other' },
          ], { required: true })}
          {renderInput('Department', 'department', 'text', { placeholder: 'e.g. Mathematics, Administration' })}
          {renderSelect('Status', 'status', [
            { label: 'Active', value: 'active' },
            { label: 'Inactive', value: 'inactive' },
          ], { required: true })}
          {renderInput('Date of Birth', 'date_of_birth', 'date')}
          {renderSelect('Gender', 'gender', [
            { label: 'Male', value: 'male' },
            { label: 'Female', value: 'female' },
            { label: 'Other', value: 'other' },
          ])}
          {renderInput('SA ID Number', 'id_number', 'text', { placeholder: '8501015800087' })}
          {renderInput('Phone Number', 'phone', 'tel', { placeholder: '082 345 6789' })}
        </div>
      );

      case 1: return (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
            {renderSelect('Highest Qualification', 'qualification', QUALIFICATIONS.map(q => ({ label: q, value: q })))}
            {renderInput('Institution', 'institution', 'text', { placeholder: 'e.g. University of Pretoria' })}
            {renderInput('Years of Experience', 'years_experience', 'number', { min: 0, max: 50 })}
            {isTeacher && renderInput('SACE Registration No.', 'sace_number', 'text', { placeholder: 'e.g. 2024/12345' })}
            {isTeacher && renderInput('Primary Subject', 'subject', 'text', { required: true, placeholder: 'e.g. Mathematics' })}
            {isTeacher && renderInput('Number of Classes', 'classes', 'number', { min: 0, max: 20 })}
          </div>

          {/* Subject search — only for teachers */}
          {isTeacher && (
          <div>
            <label className={labelClass}>Additional Subjects Taught</label>
            <p className="text-[11px] text-muted-foreground mt-0.5 mb-2">Search and add all subjects you can teach</p>
            <div className="relative" ref={subjectRef}>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={subjectQuery}
                  onChange={e => { setSubjectQuery(e.target.value); setShowSubjectDrop(true); }}
                  onFocus={() => subjectQuery.trim() && setShowSubjectDrop(true)}
                  placeholder="Type to search subjects..."
                  className={inputClass + ' !pl-9 !mt-0'}
                />
              </div>
              {showSubjectDrop && subjectSuggestions.length > 0 && (
                <div className="absolute z-50 left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-52 overflow-y-auto">
                  {subjectSuggestions.map(subj => (
                    <button key={subj} type="button" onClick={() => addSubject(subj)}
                      className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-muted/60 transition-colors first:rounded-t-lg last:rounded-b-lg">
                      {subj}
                    </button>
                  ))}
                </div>
              )}
              {showSubjectDrop && subjectQuery.trim() && subjectSuggestions.length === 0 && (
                <div className="absolute z-50 left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg px-3 py-2.5 text-sm text-muted-foreground">
                  No matching subjects found
                </div>
              )}
            </div>
            {form.subjects.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {form.subjects.map(subj => (
                  <span key={subj} className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-md bg-primary/8 text-primary text-xs font-medium border border-primary/15">
                    {subj}
                    <button type="button" onClick={() => removeSubject(subj)} className="ml-0.5 p-0.5 rounded hover:bg-primary/15 transition-colors"><X size={12} /></button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-[11px] text-muted-foreground mt-2 tabular-nums">{form.subjects.length} additional subject{form.subjects.length !== 1 ? 's' : ''}</p>
          </div>
          )}

          {/* Grades / Levels taught — only for teachers */}
          {isTeacher && (
          <div>
            <label className={labelClass}>Grades / Levels Taught</label>
            <p className="text-[11px] text-muted-foreground mt-0.5 mb-2">Select all grades and levels you teach</p>

            <div className="space-y-1.5">
              <div>
                <span className="text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-wider">Primary</span>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {['R','1','2','3','4','5','6','7'].map(g => {
                    const active = form.grades.includes(g);
                    return (
                      <button key={g} type="button" onClick={() => toggleGrade(g)}
                        className={`min-w-[2rem] h-7 px-1.5 rounded-md text-[11px] font-semibold border-2 transition-all ${active ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25' : 'border-border hover:bg-muted/50 text-foreground'}`}>
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-wider">High School</span>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {['8','9','10','11','12'].map(g => {
                    const active = form.grades.includes(g);
                    return (
                      <button key={g} type="button" onClick={() => toggleGrade(g)}
                        className={`min-w-[2rem] h-7 px-1.5 rounded-md text-[11px] font-semibold border-2 transition-all ${active ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25' : 'border-border hover:bg-muted/50 text-foreground'}`}>
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-wider">TVET NATED</span>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {['N1','N2','N3','N4','N5','N6'].map(g => {
                    const active = form.grades.includes(g);
                    return (
                      <button key={g} type="button" onClick={() => toggleGrade(g)}
                        className={`min-w-[2rem] h-7 px-1.5 rounded-md text-[11px] font-semibold border-2 transition-all ${active ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25' : 'border-border hover:bg-muted/50 text-foreground'}`}>
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-semibold text-muted-foreground/70 uppercase tracking-wider">TVET NCV</span>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {['NCV L2','NCV L3','NCV L4'].map(g => {
                    const active = form.grades.includes(g);
                    return (
                      <button key={g} type="button" onClick={() => toggleGrade(g)}
                        className={`min-w-[2rem] h-7 px-1.5 rounded-md text-[11px] font-semibold border-2 transition-all ${active ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25' : 'border-border hover:bg-muted/50 text-foreground'}`}>
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {form.grades.length > 0 && (
              <p className="text-[11px] text-muted-foreground mt-2 tabular-nums">{form.grades.length} level{form.grades.length !== 1 ? 's' : ''} selected</p>
            )}
          </div>
          )}
        </div>
      );

      case 2: return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
          {renderInput('Emergency Contact Name', 'emergency_name', 'text', { placeholder: 'e.g. Sipho Mokoena' })}
          {renderSelect('Relationship', 'emergency_relationship', [
            { label: 'Spouse', value: 'spouse' },
            { label: 'Parent', value: 'parent' },
            { label: 'Sibling', value: 'sibling' },
            { label: 'Friend', value: 'friend' },
            { label: 'Other', value: 'other' },
          ])}
          {renderInput('Emergency Phone', 'emergency_phone', 'tel', { placeholder: '072 987 6543' })}
        </div>
      );

      case 3: return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
          {renderTextarea('Street Address', 'address', '456 Vilakazi Street')}
          {renderInput('City / Town', 'city', 'text', { placeholder: 'Soweto' })}
          {renderSelect('Province', 'province', SA_PROVINCES.map(p => ({ label: p, value: p })))}
          {renderInput('Postal Code', 'postal_code', 'text', { placeholder: '1804' })}
        </div>
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-3xl w-full max-h-[72vh] overflow-hidden flex flex-col gap-0">
        <DialogHeader className="pb-2.5 border-b border-border">
          <DialogTitle className="text-lg font-semibold tracking-tight">{title}</DialogTitle>
          {description && <DialogDescription className="text-sm text-muted-foreground">{description}</DialogDescription>}
        </DialogHeader>

        {/* Stepper */}
        <div className="flex items-center gap-1 px-1 py-2">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center flex-1">
              <button
                type="button"
                onClick={() => { if (i < step || validateStep()) setStep(i); }}
                className={`flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide transition-colors ${i === step ? 'text-primary' : i < step ? 'text-emerald-600' : 'text-muted-foreground/60'}`}
              >
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition-all ${i === step ? 'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25' : i < step ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-muted-foreground/25 text-muted-foreground/50'}`}>
                  {i < step ? <Check size={12} strokeWidth={3} /> : i + 1}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-[2px] mx-2 rounded-full transition-colors ${i < step ? 'bg-emerald-500' : 'bg-border'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Step content */}
        <div className="flex-1 overflow-y-auto py-2 px-1 min-h-0">
          {renderStep()}
          {error && <p className="text-sm font-medium text-destructive mt-4">{error}</p>}
        </div>

        {/* Footer */}
        <DialogFooter className="flex-row justify-between sm:justify-between gap-2 pt-2.5 border-t border-border">
          <div>
            {step > 0 && (
              <button type="button" onClick={prev} className="lumina-btn-ghost text-sm" disabled={saving}>
                <ChevronLeft size={14} /> Back
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="lumina-btn-ghost text-sm" disabled={saving}>Cancel</button>
            {step < 3 ? (
              <button type="button" onClick={next} className="lumina-btn-primary text-sm">
                Next <ChevronRight size={14} />
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} className="lumina-btn-primary text-sm" disabled={saving}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                {saving ? 'Saving...' : 'Save Employee'}
              </button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
