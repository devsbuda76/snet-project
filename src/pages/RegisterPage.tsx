import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { UserRole, School } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useSchools } from '@/hooks/useSchools';
import { BookOpen, Mail, Lock, Eye, EyeOff, User, Phone, Search, Building2, Loader2, GraduationCap, Users } from 'lucide-react';
import { registerSchema, sanitize } from '@/lib/validation';

const SCHOOL_TYPE_LABELS: Record<School['type'], string> = {
  primary: 'Primary School',
  high_school: 'High School',
  tvet: 'TVET College',
  combined: 'Combined School',
};

const RegisterPage = () => {
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const { schools, loading: loadingSchools } = useSchools();

  const [selectedSchool, setSelectedSchool] = useState<School | null>(null);
  const [schoolSearch, setSchoolSearch] = useState('');
  const [role, setRole] = useState<UserRole>('learner');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successEmail, setSuccessEmail] = useState<string | null>(null);
  const [successRole, setSuccessRole] = useState<UserRole | null>(null);
  const [formData, setFormData] = useState({
    name: '', email: '', phone: '', password: '', confirmPassword: '',
  });

  const update = (key: string, val: string) => setFormData(prev => ({ ...prev, [key]: val }));

  const roles: { value: UserRole; label: string; desc: string; icon: typeof GraduationCap }[] = [
    { value: 'learner', label: 'Learner', desc: 'Access courses and track progress', icon: GraduationCap },
    { value: 'parent', label: 'Parent', desc: "Monitor your child's learning", icon: Users },
  ];

  const filteredSchools = !schoolSearch.trim() ? [] : schools.filter(s =>
    s.name.toLowerCase().includes(schoolSearch.toLowerCase()) ||
    s.code.toLowerCase().includes(schoolSearch.toLowerCase()) ||
    s.city.toLowerCase().includes(schoolSearch.toLowerCase())
  ).slice(0, 5);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!formData.email.trim()) {
      setError('Email is required.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    // Validate all inputs with Zod schema
    const parsed = registerSchema.safeParse({
      email: formData.email,
      password: formData.password,
      name: sanitize(formData.name, 200),
      phone: formData.phone,
      role,
      schoolId: selectedSchool?.id || '',
    });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message || 'Invalid input');
      return;
    }

    setSubmitting(true);
    const normalizedEmail = formData.email.toLowerCase().trim();
    console.log('[Register] Calling signUp with:', { role, email: normalizedEmail, schoolId: selectedSchool?.id });
    const result = await signUp(normalizedEmail, formData.password, {
      name: formData.name,
      phone: formData.phone,
      role,
      schoolId: selectedSchool?.id,
    });
    console.log('[Register] SignUp result:', result);

    if (result.error) {
      setError(result.error);
      setSubmitting(false);
      return;
    }

    // Success — if parent role, show confirmation screen
    // If learner, redirect to login
    if (role === 'parent') {
      setSuccessEmail(formData.email);
      setSuccessRole('parent');
      console.log('[Register] Parent signup success - showing confirmation screen');
    } else {
      console.log('[Register] Learner signup success - redirecting to login');
      setTimeout(() => navigate('/', { replace: true }), 1000);
    }
  };

  /* ── Step 1: School Picker ── */
  if (!selectedSchool) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <div className="w-full max-w-lg">
          <div className="flex items-center gap-2 mb-6 justify-center">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <BookOpen size={20} className="text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">Snet</span>
          </div>

          <div className="lumina-card p-6">
            <h2 className="text-xl font-bold text-foreground">Choose your school</h2>
            <p className="text-sm text-muted-foreground mt-1">Search for your institution to get started</p>

            <div className="relative mt-4">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={schoolSearch}
                onChange={e => setSchoolSearch(e.target.value)}
                placeholder="Search by name, code or city..."
                className="lumina-input pl-9 py-2"
                autoFocus
              />
            </div>

            {loadingSchools && schoolSearch.trim() && (
              <div className="flex items-center justify-center py-6 mt-3">
                <Loader2 size={20} className="animate-spin text-primary" />
              </div>
            )}

            {schoolSearch.trim() && !loadingSchools && (
              <div className="mt-2 space-y-1.5 max-h-[260px] overflow-y-auto">
                {filteredSchools.length > 0 ? (
                  filteredSchools.map(s => (
                    <button
                      key={s.id}
                      onClick={() => setSelectedSchool(s)}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border-2 border-border hover:border-primary hover:bg-primary/[0.03] transition-all text-left group"
                    >
                      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <Building2 size={16} className="text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{s.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {SCHOOL_TYPE_LABELS[s.type]} &middot; {s.city}{s.province ? `, ${s.province}` : ''} &middot; {s.code}
                        </p>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="text-center py-6">
                    <Building2 size={24} className="mx-auto text-muted-foreground/40 mb-1.5" />
                    <p className="text-sm text-muted-foreground">No schools found</p>
                    <p className="text-xs text-muted-foreground/60 mt-0.5">Contact your administrator to add your school</p>
                  </div>
                )}
              </div>
            )}

            {!schoolSearch.trim() && !loadingSchools && (
              <div className="text-center py-8">
                <Building2 size={28} className="mx-auto text-muted-foreground/40 mb-2" />
                <p className="text-sm text-muted-foreground">Start typing to find your school</p>
              </div>
            )}

            <p className="text-sm text-center text-muted-foreground mt-4">
              Already have an account?{' '}
              <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ── Step 1.5: Parent Signup Success ── */
  if (successEmail && successRole === 'parent') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <div className="w-full max-w-lg">
          <div className="flex items-center gap-2 mb-6 justify-center">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <BookOpen size={20} className="text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">Snet</span>
          </div>

          <div className="lumina-card p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <Mail size={24} className="text-green-600" />
            </div>
            
            <h2 className="text-xl font-bold text-foreground">Check your email!</h2>
            <p className="text-sm text-muted-foreground mt-2">
              We've sent a confirmation link to <span className="font-semibold">{successEmail}</span>
            </p>
            
            <div className="mt-4 p-3 rounded-lg bg-blue-50 border border-blue-200">
              <p className="text-sm text-blue-900">
                Click the link in your email to confirm your parent account and get started!
              </p>
            </div>

            <p className="text-xs text-muted-foreground mt-4">
              Didn't receive the email?{' '}
              <button onClick={() => window.location.reload()} className="text-primary font-medium hover:underline">
                Try again
              </button>
            </p>

            <button
              onClick={() => navigate('/', { replace: true })}
              className="lumina-btn-secondary w-full mt-4 text-sm py-2"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Step 2: Registration Form ── */
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="w-full max-w-lg">
        <div className="flex items-center gap-2 mb-6 justify-center">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
            <BookOpen size={20} className="text-primary-foreground" />
          </div>
          <span className="text-xl font-bold text-foreground">Snet</span>
        </div>

        <div className="lumina-card p-5">
          {/* Selected school badge */}
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-primary/[0.04] border border-primary/20 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                <Building2 size={13} className="text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">{selectedSchool.name}</p>
                <p className="text-[10px] text-muted-foreground">{selectedSchool.code}</p>
              </div>
            </div>
            <button onClick={() => setSelectedSchool(null)} className="text-xs text-primary hover:underline shrink-0 ml-2">Change</button>
          </div>

          <h2 className="text-lg font-bold text-foreground">Create your account</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Join {selectedSchool.name}</p>

          {error && (
            <div className="mt-2.5 p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Role Selection */}
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest mb-3">Choose your role</p>
            <div className="grid grid-cols-2 gap-3">
              {roles.map(r => {
                const Icon = r.icon;
                const active = role === r.value;
                return (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setRole(r.value)}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all duration-200 ${
                      active
                        ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary'
                        : 'border-border hover:border-muted-foreground/30'
                    }`}
                  >
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      active ? 'bg-primary/15' : 'bg-muted/60'
                    }`}>
                      <Icon size={18} className={active ? 'text-primary' : 'text-muted-foreground'} />
                    </div>
                    <div>
                      <span className={`text-sm font-semibold block ${active ? 'text-primary' : 'text-foreground'}`}>
                        {r.label}
                      </span>
                      <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">{r.desc}</p>
                    </div>
                    {active && (
                      <div className="ml-auto">
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center text-white text-xs">✓</div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Role Confirmation */}
          <div className="mt-4 p-3 rounded-lg bg-primary/5 border border-primary/20">
            <p className="text-xs text-muted-foreground">Registering as:</p>
            <p className="text-sm font-semibold text-foreground mt-0.5">
              {roles.find(r => r.value === role)?.label || 'Unknown Role'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Full Name</label>
                <div className="relative mt-0.5">
                  <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input value={formData.name} onChange={e => update('name', e.target.value)} placeholder="Full name" className="lumina-input pl-8 py-1.5 text-sm" required />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Phone</label>
                <div className="relative mt-0.5">
                  <Phone size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input value={formData.phone} onChange={e => update('phone', e.target.value)} placeholder="+27..." className="lumina-input pl-8 py-1.5 text-sm" />
                </div>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Email</label>
              <div className="relative mt-0.5">
                <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input type="email" value={formData.email} onChange={e => update('email', e.target.value)} placeholder="you@example.com" className="lumina-input pl-8 py-1.5 text-sm" required />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Password</label>
                <div className="relative mt-0.5">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input type={showPassword ? 'text' : 'password'} value={formData.password} onChange={e => update('password', e.target.value)} placeholder="••••••••" className="lumina-input pl-8 pr-8 py-1.5 text-sm" required />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">
                    {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Confirm</label>
                <div className="relative mt-0.5">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input type="password" value={formData.confirmPassword} onChange={e => update('confirmPassword', e.target.value)} placeholder="••••••••" className="lumina-input pl-8 py-1.5 text-sm" required />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="lumina-btn-primary w-full mt-1 flex items-center justify-center gap-2 disabled:opacity-60 py-2 text-sm"
            >
              {submitting ? <><Loader2 size={15} className="animate-spin" /> Creating account...</> : 'Create Account'}
            </button>
          </form>

          <p className="text-xs text-center text-muted-foreground mt-3">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
