import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { BookOpen, Mail, Lock, Eye, EyeOff, Loader2, GraduationCap, Search } from 'lucide-react';
import { loginSchema } from '@/lib/validation';

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 60;

const LoginPage = () => {
  const { signIn, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);
  const lockoutTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load saved email from localStorage on mount
  useEffect(() => {
    const savedEmail = localStorage.getItem('rememberedEmail');
    const wasRemembered = localStorage.getItem('rememberMe') === 'true';
    if (savedEmail && wasRemembered) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  // Countdown timer for lockout
  useEffect(() => {
    if (lockoutUntil > Date.now()) {
      lockoutTimer.current = setInterval(() => {
        const remaining = Math.ceil((lockoutUntil - Date.now()) / 1000);
        if (remaining <= 0) {
          setLockoutRemaining(0);
          if (lockoutTimer.current) clearInterval(lockoutTimer.current);
        } else {
          setLockoutRemaining(remaining);
        }
      }, 1000);
      return () => { if (lockoutTimer.current) clearInterval(lockoutTimer.current); };
    }
  }, [lockoutUntil]);

  const isLockedOut = lockoutRemaining > 0;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Check lockout
    if (isLockedOut) {
      setError(`Too many failed attempts. Try again in ${lockoutRemaining} seconds.`);
      return;
    }

    setSubmitting(true);

    // Validate inputs before sending to Supabase
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message || 'Invalid input');
      setSubmitting(false);
      return;
    }

    const result = await signIn(parsed.data.email, parsed.data.password);
    if (result.error) {
      const attempts = failedAttempts + 1;
      setFailedAttempts(attempts);
      if (attempts >= MAX_ATTEMPTS) {
        const until = Date.now() + LOCKOUT_SECONDS * 1000;
        setLockoutUntil(until);
        setLockoutRemaining(LOCKOUT_SECONDS);
        setFailedAttempts(0);
        setError(`Too many failed attempts. Account locked for ${LOCKOUT_SECONDS} seconds.`);
      } else {
        setError(`${result.error} (${MAX_ATTEMPTS - attempts} attempts remaining)`);
      }
      setSubmitting(false);
      return;
    }

    // Save or clear email based on remember me checkbox
    if (rememberMe) {
      localStorage.setItem('rememberedEmail', parsed.data.email);
      localStorage.setItem('rememberMe', 'true');
    } else {
      localStorage.removeItem('rememberedEmail');
      localStorage.removeItem('rememberMe');
    }

    // Reset on success
    setFailedAttempts(0);

    // After signIn, onAuthStateChange will load the profile.
    // We wait briefly so the user object is available for redirect.
    setTimeout(() => {
      setSubmitting(false);
    }, 500);
  };

  // Once user is loaded after sign-in, redirect based on role
  const { user } = useAuth();
  
  useEffect(() => {
    if (user && !submitting) {
      const dest = user.role === 'system_engineer' || user.role === 'admin' ? '/admin' : `/${user.role}`;
      navigate(dest, { replace: true });
    }
  }, [user, submitting, navigate]);

  return (
    <div className="min-h-screen flex">
      {/* Left Panel */}
      <div className="hidden lg:flex lg:w-[60%] bg-primary relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-primary/80" />
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-20 w-72 h-72 rounded-full border-2 border-primary-foreground/30" />
          <div className="absolute bottom-32 right-16 w-96 h-96 rounded-full border border-primary-foreground/20" />
          <div className="absolute top-1/2 left-1/3 w-48 h-48 rounded-full bg-accent/20" />
        </div>
        <div className="relative z-10 flex flex-col justify-center px-16 max-w-2xl">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-xl bg-primary-foreground/10 backdrop-blur flex items-center justify-center">
              <BookOpen size={24} className="text-primary-foreground" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-primary-foreground">Snet</h2>
              <p className="text-xs text-primary-foreground/60 font-medium">Learning Hub</p>
            </div>
          </div>
          <h1 className="text-4xl font-extrabold text-primary-foreground leading-tight">
            Empowering the next generation of South African leaders.
          </h1>
          <p className="text-primary-foreground/70 mt-4 text-lg leading-relaxed">
            A comprehensive school management and e-learning platform aligned with the CAPS curriculum. Powered by Snet Learning Hub.
          </p>
          <div className="mt-12 grid grid-cols-2 gap-6">
            {[
              { val: '692', desc: 'Happy Learners' },
              { val: '5', desc: 'Schools Onboarded' },
              { val: '99%', desc: 'Platform Uptime' },
              { val: '500+', desc: 'Assignments Submitted' },
            ].map(s => (
              <div key={s.desc}>
                <p className="text-2xl font-bold text-white tabular-nums">{s.val}</p>
                <p className="text-xs text-white/70 font-medium mt-0.5">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-card">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8 justify-center">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <BookOpen size={20} className="text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">Snet</span>
          </div>

          <h2 className="text-2xl font-bold text-foreground text-center">Welcome back</h2>
          <p className="text-sm text-muted-foreground mt-1 text-center">Sign in to your account to continue</p>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Email</label>
              <div className="relative mt-1.5">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="lumina-input pl-9"
                  required
                  autoFocus
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Password</label>
              <div className="relative mt-1.5">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="lumina-input pl-9 pr-10"
                  required
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-border text-primary focus:ring-2 focus:ring-primary/20"
                />
                <span>Remember me</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || authLoading || isLockedOut}
              className="lumina-btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isLockedOut
                ? `Locked (${lockoutRemaining}s)`
                : submitting
                  ? <><Loader2 size={16} className="animate-spin" /> Signing in...</>
                  : 'Sign In'}
            </button>
          </form>

          <p className="text-sm text-center text-muted-foreground mt-6">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-medium text-primary hover:underline">Create one</Link>
          </p>

          <div className="mt-4 pt-4 border-t border-border space-y-2">
            <Link to="/apply" className="w-full flex items-center justify-center gap-2 text-sm font-semibold px-4 py-2.5 rounded-lg bg-accent text-accent-foreground hover:bg-accent/80 transition-colors border border-accent/30 shadow-sm">
              <GraduationCap size={18} /> Apply for School Admission
            </Link>
            <Link to="/track-application" className="w-full flex items-center justify-center gap-2 text-sm font-medium px-4 py-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
              <Search size={15} /> Track My Application
            </Link>
          </div>


        </div>
      </div>
    </div>
  );
};

export default LoginPage;
