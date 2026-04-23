import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Loader2, ChevronRight, ChevronLeft, Check, X, Search, Camera, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

/* ─── Step definitions ─────────────────────────────────────────── */

const STEPS = [
  { label: 'Personal Info', icon: '1' },
  { label: 'Subjects', icon: '2' },
  { label: 'Parent / Guardian', icon: '3' },
  { label: 'Address & Medical', icon: '4' },
] as const;

/* CAPS + TVET subjects combined — shown via search suggestions */
const ALL_SUBJECTS = [
  // ─── Primary School (Foundation & Intermediate Phase) ───────
  'Home Language (Primary)', 'First Additional Language (Primary)',
  'Mathematics (Primary)', 'Life Skills',
  'Natural Sciences & Technology', 'Social Sciences',
  'Creative Arts', 'Economic & Management Sciences (EMS)',
  'Technology (Senior Phase)',

  // ─── High School – CAPS FET ─────────────────────────────────
  'Mathematics', 'Mathematical Literacy', 'Physical Sciences', 'Life Sciences',
  'English Home Language', 'English First Additional Language',
  'Afrikaans Home Language', 'Afrikaans First Additional Language',
  'isiZulu Home Language', 'isiZulu First Additional Language',
  'isiXhosa Home Language', 'isiXhosa First Additional Language',
  'Sesotho Home Language', 'Setswana Home Language',
  'Sepedi Home Language', 'Tshivenda Home Language',
  'Xitsonga Home Language', 'isiNdebele Home Language', 'siSwati Home Language',
  'History', 'Geography', 'Accounting', 'Business Studies',
  'Economics', 'Information Technology', 'Computer Applications Technology',
  'Life Orientation', 'Visual Arts', 'Music', 'Dramatic Arts',
  'Agricultural Sciences', 'Agricultural Technology', 'Agricultural Management Practices',
  'Consumer Studies', 'Hospitality Studies', 'Tourism',
  'Civil Technology', 'Electrical Technology', 'Mechanical Technology',
  'Engineering Graphics & Design', 'Design',
  'Dance Studies', 'Religion Studies', 'Sport & Exercise Science',

  // ─── TVET – NCV (National Certificate Vocational) ───────────
  'Engineering Fundamentals', 'Electrical Principles & Practice',
  'Engineering Systems', 'Engineering Processes',
  'Fitting & Turning', 'Mechanical Engineering',
  'Civil Engineering & Building Construction',
  'Welding', 'Plumbing', 'Carpentry & Joinery',
  'Electrical Infrastructure Construction',
  'Mechatronics', 'Process Instrumentation',
  'Hospitality & Catering', 'Food Preparation',
  'Office Administration', 'Management Communication',
  'Financial Management', 'Public Management',
  'Human Resource Management', 'Marketing Management',
  'Project Management', 'New Venture Creation',
  'Safety in Society', 'Educare', 'Primary Health',
  'Information Technology & Computer Science',
  'Systems Analysis & Design', 'Data Communication & Networking',
  'Transport & Logistics', 'Agriculture',
  'Travel & Tourism (NCV)', 'Wholesale & Retail',

  // ─── TVET – Report 191 / NATED (N1–N6) ─────────────────────
  'Mathematics (N1–N6)', 'Engineering Science (N1–N6)',
  'Engineering Drawing (N1–N6)', 'Mechanotechnology (N3–N6)',
  'Electrotechnology (N3–N6)', 'Industrial Electronics (N1–N6)',
  'Building Science (N1–N6)', 'Building Drawing (N1–N6)',
  'Quantity Surveying (N4–N6)', 'Building & Structural Construction (N4–N6)',
  'Entrepreneurship & Business Management (N4–N6)',
  'Financial Accounting (N4–N6)', 'Cost & Management Accounting (N4–N6)',
  'Computerised Financial Systems (N4–N6)',
  'Management Communication (N4)', 'Computer Practice (N4–N6)',
  'Office Practice (N4–N6)', 'Legal Practice (N5–N6)',
  'Public Administration (N4–N6)', 'Public Finance (N5–N6)',
  'Labour Relations (N5–N6)', 'Personnel Management (N4–N6)',
  'Personnel Training (N5–N6)', 'Sales Management (N4–N6)',
  'Marketing Communication (N4–N6)',

  // ─── TVET – Occupational Programmes & Skills ────────────────
  'Boilermaking', 'Diesel Mechanic', 'Motor Mechanic',
  'Panel Beating & Spray Painting', 'Refrigeration & Air Conditioning',
  'Rigging', 'Millwright', 'Instrumentation Mechanician',
  'Hairdressing', 'Beauty Therapy', 'Nails Technology',
  'Early Childhood Development (ECD)', 'Community House Building',
  'Clothing Production', 'Upholstery', 'Furniture Making',
  'National Certificate: Information Technology (Systems Support)',
  'National Certificate: IT (End User Computing)',
];

const SA_PROVINCES = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal',
  'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
];

/* ─── Types ────────────────────────────────────────────────────── */

export interface StudentFormData {
  // Step 1 – Personal
  name: string;
  email: string;
  grade: string;
  status: string;
  date_of_birth: string;
  gender: string;
  id_number: string;
  phone: string;
  photo_url: string;
  // Step 2 – Subjects
  subjects: string[];
  home_language: string;
  // Step 3 – Parent
  parent_name: string;
  parent_email: string;
  parent_phone: string;
  parent_relationship: string;
  // Step 4 – Address & Medical
  address: string;
  city: string;
  province: string;
  postal_code: string;
  medical_aid: string;
  allergies: string;
}

export const emptyStudentForm: StudentFormData = {
  name: '', email: '', grade: '', status: 'active',
  date_of_birth: '', gender: '', id_number: '', phone: '', photo_url: '',
  subjects: [], home_language: '',
  parent_name: '', parent_email: '', parent_phone: '', parent_relationship: '',
  address: '', city: '', province: '', postal_code: '',
  medical_aid: '', allergies: '',
};

/* ─── Props ────────────────────────────────────────────────────── */

interface StudentWizardProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  initial: StudentFormData;
  /** Pass existing student ID to enable photo upload (edit mode) */
  studentId?: string;
  onSubmit: (data: StudentFormData) => Promise<void>;
}

/* ─── Component ─────────────────────────────────────────────────── */

export function StudentWizard({ open, onClose, title, description, initial, studentId, onSubmit }: StudentWizardProps) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<StudentFormData>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [subjectQuery, setSubjectQuery] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);
  const adminPhotoRef = useRef<HTMLInputElement>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) { setForm(initial); setStep(0); setError(''); setSubjectQuery(''); }
  }, [open, initial]);

  /* Close dropdown on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setShowDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const set = <K extends keyof StudentFormData>(key: K, value: StudentFormData[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const handleAdminPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !studentId) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) return;
    setPhotoUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `student-photos/${studentId}.${ext}`;
      const { error: upErr } = await supabase.storage.from('school-assets').upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('school-assets').getPublicUrl(path);
      const photoUrl = `${urlData.publicUrl}?t=${Date.now()}`;
      set('photo_url', photoUrl);
    } catch { /* ignore */ }
    setPhotoUploading(false);
    e.target.value = '';
  };

  const addSubject = (subj: string) => {
    if (!form.subjects.includes(subj)) {
      setForm(prev => ({ ...prev, subjects: [...prev.subjects, subj] }));
    }
    setSubjectQuery('');
    setShowDropdown(false);
  };

  const removeSubject = (subj: string) => {
    setForm(prev => ({ ...prev, subjects: prev.subjects.filter(s => s !== subj) }));
  };

  /* Filtered suggestions — hide already-selected */
  const suggestions = subjectQuery.trim()
    ? ALL_SUBJECTS.filter(s =>
        !form.subjects.includes(s) &&
        s.toLowerCase().includes(subjectQuery.toLowerCase())
      )
    : [];

  /* ─── Validation per step ─────────────────────────────────── */
  const validateStep = (): boolean => {
    if (step === 0) {
      if (!form.name.trim() || !form.email.trim() || !form.grade) {
        setError('Name, Email and Grade are required.');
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

  const renderInput = (label: string, key: keyof StudentFormData, type = 'text', opts?: { placeholder?: string; required?: boolean; min?: number; max?: number }) => (
    <div>
      <label className={labelClass}>{label}{opts?.required && <span className="text-destructive ml-0.5">*</span>}</label>
      <input
        type={type}
        value={String(form[key] ?? '')}
        onChange={e => set(key, type === 'number' ? (e.target.value === '' ? '' as unknown as StudentFormData[typeof key] : Number(e.target.value) as unknown as StudentFormData[typeof key]) : e.target.value as unknown as StudentFormData[typeof key])}
        placeholder={opts?.placeholder}
        required={opts?.required}
        min={opts?.min}
        max={opts?.max}
        className={inputClass}
      />
    </div>
  );

  const renderSelect = (label: string, key: keyof StudentFormData, options: { label: string; value: string }[], opts?: { required?: boolean }) => (
    <div>
      <label className={labelClass}>{label}{opts?.required && <span className="text-destructive ml-0.5">*</span>}</label>
      <select value={String(form[key] ?? '')} onChange={e => set(key, e.target.value as unknown as StudentFormData[typeof key])} required={opts?.required} className={inputClass}>
        <option value="">Select...</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );

  const renderTextarea = (label: string, key: keyof StudentFormData, placeholder?: string) => (
    <div className="sm:col-span-2">
      <label className={labelClass}>{label}</label>
      <textarea value={String(form[key] ?? '')} onChange={e => set(key, e.target.value as unknown as StudentFormData[typeof key])} placeholder={placeholder} rows={2} className={inputClass + ' resize-none'} />
    </div>
  );

  /* ─── Step content ────────────────────────────────────────── */
  const renderStep = () => {
    switch (step) {
      case 0: return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
          {renderInput('Full Name', 'name', 'text', { required: true, placeholder: 'e.g. Amara Ndlovu' })}
          {renderInput('Email Address', 'email', 'email', { required: true, placeholder: 'amara@school.co.za' })}
          {renderSelect('Grade / Level', 'grade', [
            { label: '── Primary School ──', value: '', disabled: true },
            { label: 'Grade R', value: 'R' },
            ...Array.from({ length: 7 }, (_, i) => ({ label: `Grade ${i + 1}`, value: String(i + 1) })),
            { label: '── High School ──', value: '', disabled: true },
            ...Array.from({ length: 5 }, (_, i) => ({ label: `Grade ${i + 8}`, value: String(i + 8) })),
            { label: '── TVET NATED ──', value: '', disabled: true },
            ...['N1', 'N2', 'N3', 'N4', 'N5', 'N6'].map(n => ({ label: n, value: n })),
            { label: '── TVET NCV ──', value: '', disabled: true },
            ...['NCV L2', 'NCV L3', 'NCV L4'].map(n => ({ label: n, value: n })),
          ].filter(o => o.value !== ''), { required: true })}
          {renderSelect('Status', 'status', [
            { label: 'Active', value: 'active' },
            { label: 'Suspended', value: 'suspended' },
            { label: 'Inactive', value: 'inactive' },
          ], { required: true })}
          {renderInput('Date of Birth', 'date_of_birth', 'date')}
          {renderSelect('Gender', 'gender', [
            { label: 'Male', value: 'male' },
            { label: 'Female', value: 'female' },
            { label: 'Other', value: 'other' },
          ])}
          {renderInput('SA ID Number', 'id_number', 'text', { placeholder: '0301015800087' })}
          {renderInput('Phone Number', 'phone', 'tel', { placeholder: '072 123 4567' })}

          {/* Profile photo upload (edit mode only) */}
          {studentId && (
            <div className="sm:col-span-2">
              <label className={labelClass}>Profile Photo</label>
              <div className="flex items-center gap-3 mt-1.5">
                {form.photo_url ? (
                  <div className="relative">
                    <img src={form.photo_url} alt="Student" className="w-16 h-20 rounded-lg object-cover border border-border" />
                    <button
                      type="button"
                      onClick={() => set('photo_url', '')}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-destructive text-white flex items-center justify-center"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <div className="w-16 h-20 rounded-lg border-2 border-dashed border-border flex items-center justify-center bg-muted/30">
                    <Camera size={16} className="text-muted-foreground/50" />
                  </div>
                )}
                <input ref={adminPhotoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAdminPhotoUpload} disabled={photoUploading} />
                <button type="button" onClick={() => adminPhotoRef.current?.click()} disabled={photoUploading} className="lumina-btn-secondary text-xs gap-1.5">
                  {photoUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  {photoUploading ? 'Uploading…' : 'Upload Photo'}
                </button>
              </div>
            </div>
          )}
        </div>
      );
      case 1: return (
        <div className="space-y-3">
          {renderSelect('Home Language', 'home_language', [
            'English', 'Afrikaans', 'isiZulu', 'isiXhosa', 'Sesotho',
            'Setswana', 'siSwati', 'Tshivenda', 'Xitsonga', 'isiNdebele', 'Sepedi',
          ].map(l => ({ label: l, value: l })))}

          {/* Subject autocomplete */}
          <div>
            <label className={labelClass}>Subjects</label>
            <p className="text-[11px] text-muted-foreground mt-0.5 mb-2">Search and add CAPS or TVET subjects</p>

            <div className="relative" ref={dropdownRef}>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={subjectQuery}
                  onChange={e => { setSubjectQuery(e.target.value); setShowDropdown(true); }}
                  onFocus={() => subjectQuery.trim() && setShowDropdown(true)}
                  placeholder="Type to search subjects..."
                  className={inputClass + ' !pl-9 !mt-0'}
                />
              </div>

              {/* Dropdown suggestions */}
              {showDropdown && suggestions.length > 0 && (
                <div className="absolute z-50 left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-52 overflow-y-auto">
                  {suggestions.map(subj => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => addSubject(subj)}
                      className="w-full text-left px-3 py-2 text-sm text-foreground hover:bg-muted/60 transition-colors first:rounded-t-lg last:rounded-b-lg"
                    >
                      {subj}
                    </button>
                  ))}
                </div>
              )}
              {showDropdown && subjectQuery.trim() && suggestions.length === 0 && (
                <div className="absolute z-50 left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg px-3 py-2.5 text-sm text-muted-foreground">
                  No matching subjects found
                </div>
              )}
            </div>

            {/* Selected chips */}
            {form.subjects.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {form.subjects.map(subj => (
                  <span
                    key={subj}
                    className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-md bg-primary/8 text-primary text-xs font-medium border border-primary/15"
                  >
                    {subj}
                    <button
                      type="button"
                      onClick={() => removeSubject(subj)}
                      className="ml-0.5 p-0.5 rounded hover:bg-primary/15 transition-colors"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-[11px] text-muted-foreground mt-2 tabular-nums">
              {form.subjects.length} subject{form.subjects.length !== 1 ? 's' : ''} selected
            </p>
          </div>
        </div>
      );
      case 2: return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
          {renderInput('Parent / Guardian Name', 'parent_name', 'text', { placeholder: 'e.g. Thandi Ndlovu' })}
          {renderSelect('Relationship', 'parent_relationship', [
            { label: 'Mother', value: 'mother' },
            { label: 'Father', value: 'father' },
            { label: 'Guardian', value: 'guardian' },
            { label: 'Other', value: 'other' },
          ])}
          {renderInput('Parent Email', 'parent_email', 'email', { placeholder: 'thandi@email.co.za' })}
          {renderInput('Parent Phone', 'parent_phone', 'tel', { placeholder: '082 987 6543' })}
        </div>
      );
      case 3: return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
          {renderTextarea('Street Address', 'address', '123 Nelson Mandela Drive')}
          {renderInput('City / Town', 'city', 'text', { placeholder: 'Johannesburg' })}
          {renderSelect('Province', 'province', SA_PROVINCES.map(p => ({ label: p, value: p })))}
          {renderInput('Postal Code', 'postal_code', 'text', { placeholder: '2001' })}
          {renderInput('Medical Aid Name', 'medical_aid', 'text', { placeholder: 'e.g. Discovery Health' })}
          {renderTextarea('Allergies / Medical Notes', 'allergies', 'e.g. Peanut allergy, asthma')}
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

        {/* Step content — scrollable */}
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
            <button type="button" onClick={onClose} className="lumina-btn-ghost text-sm" disabled={saving}>
              Cancel
            </button>
            {step < 3 ? (
              <button type="button" onClick={next} className="lumina-btn-primary text-sm">
                Next <ChevronRight size={14} />
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} className="lumina-btn-primary text-sm" disabled={saving}>
                {saving && <Loader2 size={14} className="animate-spin" />}
                {saving ? 'Saving...' : 'Save Student'}
              </button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
