import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useSchools } from '@/hooks/useSchools';
import {
  BookOpen, ChevronLeft, ChevronRight, Check, Loader2, Search, X,
  Upload, FileText, ArrowLeft, GraduationCap, School as SchoolIcon, User,
  Users, MapPin, FolderOpen, Shield, Zap,
} from 'lucide-react';
import type { School } from '@/types';

/* ─── palette (matches landing page) ─────────────────────────── */
const blue    = '#2563eb';
const blueDk  = '#1e40af';
const yellow  = '#eab308';
const yellowLt= '#fef9c3';

/* ─── Steps ─────────────────────────────────────────────────── */
const STEPS = [
  { label: 'School',            icon: SchoolIcon },
  { label: 'Personal Info',     icon: User },
  { label: 'Subjects',          icon: BookOpen },
  { label: 'Parent / Guardian', icon: Users },
  { label: 'Address & Medical', icon: MapPin },
  { label: 'Documents',         icon: FolderOpen },
] as const;

/* ─── Subjects list ──────────────────────────────────────────── */
const ALL_SUBJECTS = [
  'Home Language (Primary)', 'First Additional Language (Primary)',
  'Mathematics (Primary)', 'Life Skills',
  'Natural Sciences & Technology', 'Social Sciences',
  'Creative Arts', 'Economic & Management Sciences (EMS)',
  'Technology (Senior Phase)',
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
  'Engineering Fundamentals', 'Electrical Principles & Practice',
  'Engineering Systems', 'Engineering Processes',
  'Fitting & Turning', 'Mechanical Engineering',
  'Civil Engineering & Building Construction',
  'Welding', 'Plumbing', 'Carpentry & Joinery',
  'Electrical Infrastructure Construction',
  'Office Administration', 'Management Communication',
  'Financial Management', 'Public Management',
  'Human Resource Management', 'Marketing Management',
  'Project Management', 'New Venture Creation',
  'Safety in Society', 'Educare', 'Primary Health',
  'Information Technology & Computer Science',
  'Systems Analysis & Design', 'Data Communication & Networking',
  'Transport & Logistics', 'Agriculture',
  'Travel & Tourism (NCV)', 'Wholesale & Retail',
  'Mathematics (N1–N6)', 'Engineering Science (N1–N6)',
  'Engineering Drawing (N1–N6)', 'Mechanotechnology (N3–N6)',
  'Electrotechnology (N3–N6)', 'Industrial Electronics (N1–N6)',
  'Building Science (N1–N6)', 'Building Drawing (N1–N6)',
  'Entrepreneurship & Business Management (N4–N6)',
  'Financial Accounting (N4–N6)', 'Cost & Management Accounting (N4–N6)',
  'Computerised Financial Systems (N4–N6)',
  'Computer Practice (N4–N6)', 'Office Practice (N4–N6)',
];

const SA_PROVINCES = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal',
  'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
];

const DOC_FIELDS = [
  { key: 'doc_id_copy', label: 'Learner ID / Birth Certificate', accept: '.pdf,.jpg,.jpeg,.png' },
  { key: 'doc_academic_records', label: 'Previous Academic Records / Report Card', accept: '.pdf,.jpg,.jpeg,.png' },
  { key: 'doc_parent_id', label: 'Parent / Guardian ID Copy', accept: '.pdf,.jpg,.jpeg,.png' },
  { key: 'doc_proof_of_address', label: 'Proof of Address', accept: '.pdf,.jpg,.jpeg,.png' },
  { key: 'doc_other', label: 'Other Supporting Document (optional)', accept: '.pdf,.jpg,.jpeg,.png,.doc,.docx' },
] as const;

interface FormData {
  school_id: string;
  name: string;
  email: string;
  grade: string;
  date_of_birth: string;
  gender: string;
  id_number: string;
  phone: string;
  subjects: string[];
  home_language: string;
  parent_name: string;
  parent_email: string;
  parent_phone: string;
  parent_relationship: string;
  address: string;
  city: string;
  province: string;
  postal_code: string;
  medical_aid: string;
  allergies: string;
  doc_id_copy: string;
  doc_academic_records: string;
  doc_parent_id: string;
  doc_proof_of_address: string;
  doc_other: string;
}

const emptyForm: FormData = {
  school_id: '', name: '', email: '', grade: '',
  date_of_birth: '', gender: '', id_number: '', phone: '',
  subjects: [], home_language: '',
  parent_name: '', parent_email: '', parent_phone: '', parent_relationship: '',
  address: '', city: '', province: '', postal_code: '',
  medical_aid: '', allergies: '',
  doc_id_copy: '', doc_academic_records: '', doc_parent_id: '',
  doc_proof_of_address: '', doc_other: '',
};

const ApplicationForm = () => {
  const navigate = useNavigate();
  const { schools, loading: schoolsLoading } = useSchools();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [subjectQuery, setSubjectQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [schoolSearch, setSchoolSearch] = useState('');
  const [uploading, setUploading] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setShowDropdown(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const set = (key: keyof FormData, value: unknown) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const addSubject = (subj: string) => {
    if (!form.subjects.includes(subj)) set('subjects', [...form.subjects, subj]);
    setSubjectQuery('');
    setShowDropdown(false);
  };

  const removeSubject = (subj: string) => set('subjects', form.subjects.filter(s => s !== subj));

  const suggestions = subjectQuery.trim()
    ? ALL_SUBJECTS.filter(s => !form.subjects.includes(s) && s.toLowerCase().includes(subjectQuery.toLowerCase())).slice(0, 12)
    : [];

  const filteredSchools = schoolSearch.trim()
    ? schools.filter(s => s.name.toLowerCase().includes(schoolSearch.toLowerCase()) || s.city.toLowerCase().includes(schoolSearch.toLowerCase()))
    : [];

  const selectedSchool = schools.find(s => s.id === form.school_id);

  /* ─── File upload ─────────────────────────────────────────── */
  const handleFileUpload = async (docKey: string, file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setError('File is too large. Maximum 5MB.');
      return;
    }
    setUploading(docKey);
    setError('');
    const ext = file.name.split('.').pop();
    const fileName = `applications/${Date.now()}-${docKey}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from('application-docs')
      .upload(fileName, file);
    if (uploadErr) {
      setError('Upload failed: ' + uploadErr.message);
      setUploading(null);
      return;
    }
    const { data: urlData } = supabase.storage.from('application-docs').getPublicUrl(fileName);
    set(docKey as keyof FormData, urlData?.publicUrl ?? '');
    setUploading(null);
  };

  /* ─── Validation ──────────────────────────────────────────── */
  const validateStep = (): boolean => {
    setError('');
    if (step === 0 && !form.school_id) {
      setError('Please select a school to apply to.');
      return false;
    }
    if (step === 1) {
      if (!form.name.trim() || !form.email.trim() || !form.grade) {
        setError('Name, Email and Grade are required.');
        return false;
      }
    }
    if (step === 3) {
      if (!form.parent_name.trim() || !form.parent_phone.trim()) {
        setError('Parent/Guardian name and phone are required.');
        return false;
      }
    }
    return true;
  };

  const next = () => { if (validateStep()) setStep(s => Math.min(s + 1, STEPS.length - 1)); };
  const prev = () => { setError(''); setStep(s => Math.max(s - 1, 0)); };

  const handleSubmit = async () => {
    if (!validateStep()) return;
    setSaving(true);
    setError('');
    try {
      const { error: insertErr } = await supabase.from('school_applications').insert({
        school_id: form.school_id,
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        grade: form.grade,
        date_of_birth: form.date_of_birth,
        gender: form.gender,
        id_number: form.id_number,
        phone: form.phone,
        subjects: form.subjects,
        home_language: form.home_language,
        parent_name: form.parent_name,
        parent_email: form.parent_email.trim().toLowerCase(),
        parent_phone: form.parent_phone,
        parent_relationship: form.parent_relationship,
        address: form.address,
        city: form.city,
        province: form.province,
        postal_code: form.postal_code,
        medical_aid: form.medical_aid,
        allergies: form.allergies,
        doc_id_copy: form.doc_id_copy,
        doc_academic_records: form.doc_academic_records,
        doc_parent_id: form.doc_parent_id,
        doc_proof_of_address: form.doc_proof_of_address,
        doc_other: form.doc_other,
      });
      if (insertErr) throw new Error(insertErr.message);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  /* ─── Helpers ────────────────────── */
  const inputClass =
    'w-full mt-1.5 px-3 py-2 rounded-lg border border-gray-300 bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition';
  const labelClass =
    'block text-[11px] font-semibold text-gray-500 uppercase tracking-[0.08em]';
  const progressPct = Math.round((step / (STEPS.length - 1)) * 100);

  /* ─── Success screen ──────────────────────────────────────── */
  if (success) {
    return (
      <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#f0f4ff' }}>
        <header className="h-14 flex items-center px-6" style={{ backgroundColor: blue }}>
          <Link to="/" className="flex items-center gap-2 text-white font-bold text-lg">
            <GraduationCap size={22} /> Snet
          </Link>
        </header>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 text-center">
            <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ backgroundColor: '#dcfce7' }}>
              <Check size={30} className="text-emerald-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Application Submitted!</h1>
            <p className="text-sm text-gray-500 mt-2 leading-relaxed">
              Your application to <strong className="text-gray-700">{selectedSchool?.name}</strong> has been received.
              The school will review it and contact you via email.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mt-6 justify-center">
              <button
                onClick={() => navigate('/')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white transition hover:opacity-90"
                style={{ backgroundColor: blue }}
              >
                <ArrowLeft size={15} /> Back to Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#f0f4ff' }}>
      {/* ── Blue header ─────────────────────────── */}
      <header className="h-14 flex items-center justify-between px-6 shrink-0" style={{ backgroundColor: blue }}>
        <Link to="/" className="flex items-center gap-2 text-white font-bold text-lg">
          <GraduationCap size={22} /> Snet
        </Link>
        <span className="hidden sm:block text-white/70 text-xs font-medium tracking-wide">
          School Application Portal
        </span>
      </header>

      {/* ── Body ────────────────────────────────── */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-6xl w-full mx-auto p-4 sm:p-6 gap-6">
        {/* — Desktop sidebar stepper ——————————————— */}
        <aside className="hidden lg:flex flex-col w-56 shrink-0 bg-white rounded-2xl shadow-sm p-5 self-start sticky top-6">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">Steps</p>
          <nav className="flex flex-col gap-1">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const done = i < step;
              const active = i === step;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => { if (done) setStep(i); }}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all text-sm font-medium ${
                    active
                      ? 'text-white shadow-md'
                      : done
                      ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                      : 'text-gray-400 cursor-default'
                  }`}
                  style={active ? { backgroundColor: blue } : undefined}
                >
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs shrink-0 ${
                    active ? 'bg-white/20 text-white' : done ? 'bg-emerald-200 text-emerald-700' : 'bg-gray-100 text-gray-400'
                  }`}>
                    {done ? <Check size={13} /> : <Icon size={13} />}
                  </span>
                  {s.label}
                </button>
              );
            })}
          </nav>
          <div className="mt-6">
            <div className="flex items-center justify-between text-[10px] font-semibold text-gray-400 mb-1.5">
              <span>Progress</span><span>{progressPct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, backgroundColor: blue }} />
            </div>
          </div>
        </aside>

        {/* — Main column ————————————————————————— */}
        <div className="flex-1 min-w-0">
          {/* Mobile step dots */}
          <div className="flex lg:hidden items-center gap-2 justify-center mb-4">
            {STEPS.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => { if (i < step) setStep(i); }}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  i === step
                    ? 'text-white shadow-md'
                    : i < step
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-white text-gray-400 shadow-sm'
                }`}
                style={i === step ? { backgroundColor: blue } : undefined}
              >
                {i < step ? <Check size={12} /> : i + 1}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-600 font-medium">
              {error}
            </div>
          )}

          {/* Step content */}
          <div className="bg-white rounded-2xl shadow-sm p-5 sm:p-7 overflow-visible">
          {/* Step 0: School Selection */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Select a School</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Choose the school you are applying to</p>
              </div>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={schoolSearch}
                  onChange={e => setSchoolSearch(e.target.value)}
                  placeholder="Search schools..."
                  className="lumina-input pl-9 w-full"
                />
              </div>
              {schoolsLoading ? (
                <div className="flex justify-center py-8"><Loader2 className="animate-spin text-primary" size={24} /></div>
              ) : (
                <div className="grid gap-2 max-h-[400px] overflow-y-auto">
                  {filteredSchools.map(s => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => set('school_id', s.id)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                        form.school_id === s.id
                          ? 'border-blue-500 bg-blue-50 shadow-sm'
                          : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50/30'
                      }`}
                    >
                      <p className="font-semibold text-foreground">{s.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{s.city}, {s.province} · {s.type.replace('_', ' ')}</p>
                    </button>
                  ))}
                  {filteredSchools.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-8">No schools found</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 1: Personal Info */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Personal Information</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Learner's personal details</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                <div>
                  <label className={labelClass}>Full Name <span className="text-destructive">*</span></label>
                  <input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Amara Ndlovu" className={inputClass} required />
                </div>
                <div>
                  <label className={labelClass}>Email Address <span className="text-destructive">*</span></label>
                  <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="amara@example.com" className={inputClass} required />
                </div>
                <div>
                  <label className={labelClass}>Grade / Level <span className="text-destructive">*</span></label>
                  <select value={form.grade} onChange={e => set('grade', e.target.value)} className={inputClass} required>
                    <option value="">Select...</option>
                    <optgroup label="Primary School">
                      <option value="R">Grade R</option>
                      {Array.from({ length: 7 }, (_, i) => <option key={i+1} value={String(i+1)}>Grade {i+1}</option>)}
                    </optgroup>
                    <optgroup label="High School">
                      {Array.from({ length: 5 }, (_, i) => <option key={i+8} value={String(i+8)}>Grade {i+8}</option>)}
                    </optgroup>
                    <optgroup label="TVET NATED">
                      {['N1','N2','N3','N4','N5','N6'].map(n => <option key={n} value={n}>{n}</option>)}
                    </optgroup>
                    <optgroup label="TVET NCV">
                      {['NCV L2','NCV L3','NCV L4'].map(n => <option key={n} value={n}>{n}</option>)}
                    </optgroup>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Date of Birth</label>
                  <input type="date" value={form.date_of_birth} onChange={e => set('date_of_birth', e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Gender</label>
                  <select value={form.gender} onChange={e => set('gender', e.target.value)} className={inputClass}>
                    <option value="">Select...</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>SA ID Number</label>
                  <input value={form.id_number} onChange={e => set('id_number', e.target.value)} placeholder="0301015800087" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Phone Number</label>
                  <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="072 123 4567" className={inputClass} />
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Subjects */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Subjects</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Select intended subjects</p>
              </div>
              <div>
                <label className={labelClass}>Home Language</label>
                <select value={form.home_language} onChange={e => set('home_language', e.target.value)} className={inputClass}>
                  <option value="">Select...</option>
                  {['English','Afrikaans','isiZulu','isiXhosa','Sesotho','Setswana','siSwati','Tshivenda','Xitsonga','isiNdebele','Sepedi'].map(l =>
                    <option key={l} value={l}>{l}</option>
                  )}
                </select>
              </div>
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
                  {showDropdown && suggestions.length > 0 && (
                    <ul className="absolute z-50 top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-popover border border-border rounded-lg shadow-lg py-1">
                      {suggestions.map(s => (
                        <li key={s} onClick={() => addSubject(s)} className="px-3 py-1.5 text-sm cursor-pointer hover:bg-muted/60 text-foreground">{s}</li>
                      ))}
                    </ul>
                  )}
                </div>
                {form.subjects.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {form.subjects.map(sub => (
                      <span key={sub} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-medium border border-blue-200">
                        {sub}
                        <button type="button" onClick={() => removeSubject(sub)} className="ml-0.5 opacity-60 hover:opacity-100"><X size={12} /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Parent / Guardian */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Parent / Guardian</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Contact information for the parent or guardian</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                <div>
                  <label className={labelClass}>Full Name <span className="text-destructive">*</span></label>
                  <input value={form.parent_name} onChange={e => set('parent_name', e.target.value)} placeholder="e.g. Thandi Ndlovu" className={inputClass} required />
                </div>
                <div>
                  <label className={labelClass}>Relationship</label>
                  <select value={form.parent_relationship} onChange={e => set('parent_relationship', e.target.value)} className={inputClass}>
                    <option value="">Select...</option>
                    <option value="mother">Mother</option>
                    <option value="father">Father</option>
                    <option value="guardian">Guardian</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Email Address</label>
                  <input type="email" value={form.parent_email} onChange={e => set('parent_email', e.target.value)} placeholder="parent@example.com" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Phone Number <span className="text-destructive">*</span></label>
                  <input type="tel" value={form.parent_phone} onChange={e => set('parent_phone', e.target.value)} placeholder="072 123 4567" className={inputClass} required />
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Address & Medical */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Address & Medical</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Residential address and medical information</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Street Address</label>
                  <input value={form.address} onChange={e => set('address', e.target.value)} placeholder="123 Main Road" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>City / Town</label>
                  <input value={form.city} onChange={e => set('city', e.target.value)} placeholder="Johannesburg" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Province</label>
                  <select value={form.province} onChange={e => set('province', e.target.value)} className={inputClass}>
                    <option value="">Select...</option>
                    {SA_PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Postal Code</label>
                  <input value={form.postal_code} onChange={e => set('postal_code', e.target.value)} placeholder="2000" className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Medical Aid</label>
                  <input value={form.medical_aid} onChange={e => set('medical_aid', e.target.value)} placeholder="e.g. Discovery Health" className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Allergies / Medical Notes</label>
                  <textarea value={form.allergies} onChange={e => set('allergies', e.target.value)} placeholder="Any allergies, chronic conditions, or medications..." rows={2} className={inputClass + ' resize-none'} />
                </div>
              </div>
            </div>
          )}

          {/* Step 5: Documents */}
          {step === 5 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Supporting Documents</h2>
                <p className="text-sm text-muted-foreground mt-0.5">Upload required documents (PDF, JPG, PNG — max 5MB each)</p>
              </div>
              <div className="space-y-4">
                {DOC_FIELDS.map(doc => {
                  const url = form[doc.key as keyof FormData] as string;
                  const isUploading = uploading === doc.key;
                  return (
                    <div key={doc.key} className="flex items-center gap-4 p-4 rounded-xl border border-border bg-muted/10">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                        <FileText size={18} className="text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{doc.label}</p>
                        {url ? (
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-emerald-600 font-medium flex items-center gap-1"><Check size={12} /> Uploaded</span>
                            <button type="button" onClick={() => set(doc.key as keyof FormData, '')} className="text-xs text-destructive hover:underline">Remove</button>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-0.5">Not uploaded yet</p>
                        )}
                      </div>
                      {!url && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-300 text-gray-600 bg-white hover:bg-gray-50 transition cursor-pointer shrink-0">
                          {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                          {isUploading ? 'Uploading...' : 'Upload'}
                          <input
                            type="file"
                            accept={doc.accept}
                            className="hidden"
                            disabled={isUploading}
                            onChange={e => {
                              const file = e.target.files?.[0];
                              if (file) handleFileUpload(doc.key, file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between mt-6">
            <div>
              {step > 0 && (
                <button
                  type="button"
                  onClick={prev}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 text-gray-600 bg-white hover:bg-gray-50 transition"
                >
                  <ChevronLeft size={14} /> Back
                </button>
              )}
            </div>
            <div className="flex gap-2">
              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={next}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
                  style={{ backgroundColor: blue }}
                >
                  Next <ChevronRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: blue }}
                >
                  {saving ? <><Loader2 size={14} className="animate-spin" /> Submitting...</> : <><Check size={14} /> Submit Application</>}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApplicationForm;
