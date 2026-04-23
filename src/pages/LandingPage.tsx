import { Link } from 'react-router-dom';
import {
  GraduationCap, BookOpen, Users, Shield, BarChart3, Bell,
  ClipboardList, Award, ChevronRight, Globe, Zap, Heart,
  CheckCircle2, ArrowRight, Star, Monitor, Rocket, School,
  Smile, TrendingUp, Lock, Headphones,
} from 'lucide-react';
import { useEffect, useState } from 'react';

/* ── keyframes (injected once) ────────────────────────────────────────────── */
const animCSS = `
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}
@keyframes pulse-ring{0%{transform:scale(.85);opacity:.5}50%{transform:scale(1.15);opacity:.15}100%{transform:scale(.85);opacity:.5}}
@keyframes orbit{0%{transform:rotate(0deg) translateX(var(--r)) rotate(0deg)}100%{transform:rotate(360deg) translateX(var(--r)) rotate(-360deg)}}
@keyframes fade-up{0%{opacity:0;transform:translateY(18px)}100%{opacity:1;transform:translateY(0)}}
@keyframes scan{0%{top:-2px;opacity:0}10%{opacity:1}90%{opacity:1}100%{top:calc(100% - 2px);opacity:0}}
@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
@keyframes blob{0%,100%{border-radius:60% 40% 30% 70%/60% 30% 70% 40%}50%{border-radius:30% 60% 70% 40%/50% 60% 30% 60%}}
@keyframes glow-pulse{0%,100%{opacity:.18}50%{opacity:.35}}
`;
if (typeof document !== 'undefined' && !document.getElementById('hero-anim')) {
  const s = document.createElement('style'); s.id = 'hero-anim'; s.textContent = animCSS; document.head.appendChild(s);
}

/* ── palette ──────────────────────────────────────────────────────────────── */
const blue    = '#2563eb';  // normal blue-600
const blueDk  = '#1e40af';  // blue-800 for footer / dark accents
const blueLt  = '#eff6ff';  // blue-50
const yellow  = '#eab308';  // yellow-500
const yellowLt= '#fef9c3';  // yellow-100

/* ── Animated counter ──────────────────────────────────────────────────────── */
function Counter({ end, suffix = '' }: { end: number; suffix?: string }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let start = 0;
    const step = Math.max(1, Math.floor(end / 40));
    const timer = setInterval(() => {
      start += step;
      if (start >= end) { setVal(end); clearInterval(timer); }
      else setVal(start);
    }, 30);
    return () => clearInterval(timer);
  }, [end]);
  return <>{val.toLocaleString()}{suffix}</>;
}

/* ── Data ──────────────────────────────────────────────────────────────────── */
const coreFeatures = [
  { icon: Users,         title: 'Learner Profiles',           desc: 'Enrolment, attendance, digital ID cards — every learner in one place.', img: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=400&q=80&fit=crop' },
  { icon: BookOpen,      title: 'Assignments & Homework',     desc: 'Create, distribute, and auto-mark coursework without a single page of paper.', img: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=400&q=80&fit=crop' },
  { icon: BarChart3,     title: 'Academic Analytics',         desc: 'Real-time dashboards, grade tracking, and exportable PDF reports.', img: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&q=80&fit=crop' },
  { icon: ClipboardList, title: 'Smart Quizzes',              desc: 'Timed assessments by grade and subject — marked the moment they\u2019re submitted.', img: 'https://images.unsplash.com/photo-1606326608606-aa0b62935f2b?w=400&q=80&fit=crop' },
  { icon: Bell,          title: 'Real-Time Notifications',    desc: 'Keep parents, learners, and staff informed with instant announcements.', img: 'https://images.unsplash.com/photo-1611532736597-de2d4265fba3?w=400&q=80&fit=crop' },
  { icon: Award,         title: 'Fees & Invoicing',           desc: 'Billing periods, automated invoices, and transparent payment tracking.', img: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=400&q=80&fit=crop' },
  { icon: Monitor,       title: 'Online Classrooms',          desc: 'Live video sessions, shared whiteboards, and a built-in resource library.', img: 'https://images.unsplash.com/photo-1588196749597-9ff075ee6b5b?w=400&q=80&fit=crop' },
  { icon: Shield,        title: 'Data Protection & Safety',   desc: 'Role-based access, encrypted data, and confidential incident reporting.', img: 'https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=400&q=80&fit=crop' },
];

const stats = [
  { value: 692,  suffix: '',  label: 'Happy Learners' },
  { value: 5,    suffix: '',  label: 'Schools Onboarded' },
  { value: 99,   suffix: '%', label: 'Platform Uptime' },
  { value: 500,  suffix: '+', label: 'Assignments Submitted' },
];

const testimonials = [
  { name: 'Mrs. Dlamini', role: 'Principal', quote: 'Snet transformed how we manage our school. Everything is in one place — attendance, marks, payments — everything.' },
  { name: 'Thabo M.', role: 'Learner', quote: 'Doing homework online and seeing my marks right away makes studying actually fun. I wish every school used this!' },
  { name: 'Mr. Nkosi', role: 'Parent', quote: 'I can finally track my child\'s performance and fees from my phone. No more chasing teachers for updates.' },
];

const whyUs = [
  { icon: Rocket,     title: 'Built for Scale',     desc: 'Whether you run 1 school or 50, Snet grows with you.' },
  { icon: Smile,      title: 'Delightfully Simple',  desc: 'Designed for real people — no tech degree needed.' },
  { icon: TrendingUp, title: 'Data-Driven Insights', desc: 'Know how your school performs, in real time.' },
  { icon: Lock,       title: 'Secure by Default',    desc: 'Enterprise-grade security with row-level isolation.' },
  { icon: Headphones, title: 'Local Support',         desc: 'A South African team that gets SA schools.' },
  { icon: Heart,      title: 'Made with Care',        desc: 'We genuinely care about education in our communities.' },
];

/* ── Component ─────────────────────────────────────────────────────────────── */
const faqCategories = ['General', 'Payments', 'Parents', 'Features', 'Security', 'Setup'] as const;

const faqs: { q: string; a: string; category: string }[] = [
  { q: 'Is Snet really free for schools?', a: 'Yes — 100% free. Schools pay nothing to use the platform. There are no setup fees, no hidden charges, and no monthly subscriptions for the school itself.', category: 'General' },
  { q: 'How much do students pay?', a: 'Full-time students pay R250 per term, semester, or trimester. Part-time students pay R500 per term, semester, or trimester. This gives them access to all platform features.', category: 'Payments' },
  { q: 'What payment methods are accepted?', a: 'Schools can collect fee payments through the platform. The billing system supports terms, semesters, and trimesters depending on how your school operates.', category: 'Payments' },
  { q: "Can parents monitor their child's progress?", a: 'Absolutely. Parents get their own portal where they can view academic reports, track attendance, see homework status, pay fees, and receive school announcements in real time.', category: 'Parents' },
  { q: 'Does Snet support homework and quizzes?', a: 'Yes. Teachers can create homework assignments and timed quizzes with multiple question types including multiple choice, true/false, short answer, and essay. Quizzes are auto-marked instantly.', category: 'Features' },
  { q: 'Can I generate academic reports?', a: 'Yes. Snet provides live academic dashboards and one-click PDF report generation for individual students or entire classes.', category: 'Features' },
  { q: 'Is student data secure?', a: 'Yes. Snet uses enterprise-grade security with row-level data isolation, ensuring each school\'s data is completely separate and protected.', category: 'Security' },
  { q: 'Does Snet support virtual classrooms?', a: 'Yes. Teachers can host video calls, use shared whiteboards, and upload educational resources in virtual classroom sessions.', category: 'Features' },
  { q: 'How does my school get set up on Snet?', a: 'To set up your whole school on Snet, email us at info@sakaratechsolutions.co.za and our team will walk you through the entire onboarding process — from school profile setup to enrolling teachers and learners.', category: 'Setup' },
  { q: 'What types of schools does Snet support?', a: 'Snet supports primary schools (Grade R–7), high schools (Grade 8–12), and TVET colleges (N1–N6 and NCV Level 2–4). The platform adapts to your school\'s grading and term structure.', category: 'General' },
];

const LandingPage = () => {
  const [scrolled, setScrolled] = useState(false);
  const [faqTab, setFaqTab] = useState<string>('General');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen overflow-x-hidden bg-white" style={{ fontFamily: "'Inter', sans-serif" }}>

      {/* ─── NAVBAR ──────────────────────────────────────────────────────── */}
      <nav
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled ? 'shadow-sm bg-white/95 backdrop-blur-md' : 'bg-transparent'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: yellow }}>
              <GraduationCap size={17} style={{ color: blue }} />
            </div>
            <span className={`text-lg font-extrabold tracking-tight ${scrolled ? 'text-gray-900' : 'text-white'}`}>
              Snet<span style={{ color: yellow }}>.</span>
            </span>
          </Link>

          <div className={`hidden md:flex items-center justify-center gap-6 text-[13px] font-medium absolute left-1/2 -translate-x-1/2 ${scrolled ? 'text-gray-500' : 'text-white/75'}`}>
            <a href="#features" className={`hover:${scrolled ? 'text-gray-900' : 'text-white'} transition-colors`}>Features</a>
            <a href="#pricing" className={`hover:${scrolled ? 'text-gray-900' : 'text-white'} transition-colors`}>Pricing</a>
            <a href="#why" className={`hover:${scrolled ? 'text-gray-900' : 'text-white'} transition-colors`}>Why Snet</a>
            <a href="#testimonials" className={`hover:${scrolled ? 'text-gray-900' : 'text-white'} transition-colors`}>Testimonials</a>
            <Link to="/apply" className={`hover:${scrolled ? 'text-gray-900' : 'text-white'} transition-colors`}>Apply</Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className={`text-[13px] font-semibold px-3 py-1.5 transition-colors ${scrolled ? 'text-gray-700 hover:text-blue-600' : 'text-white/90 hover:text-white'}`}
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="text-[13px] font-bold px-4 py-2 rounded-lg transition-opacity hover:opacity-90"
              style={{ backgroundColor: yellow, color: '#1e3a5f' }}
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── HERO ────────────────────────────────────────────────────────── */}

      <section className="relative pt-28 pb-16 md:pt-40 md:pb-28 overflow-hidden" style={{ backgroundColor: blue }}>

        {/* ── Educational background image with blue overlay ────────── */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: 'url(/hero-bg.jpg)', opacity: 0.75 }}
        />
        <div className="absolute inset-0" style={{ backgroundColor: blue, opacity: 0.4 }} />

        {/* ── Hero content ─────────────────────────────────────────────── */}
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 text-center">
          <div
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-semibold mb-8 tracking-wide uppercase bg-white/10 text-white/70"
            style={{ animation: 'fade-up .6s ease-out both' }}
          >
            <School size={13} style={{ color: yellow }} />
            Built for schools. Trusted by educators.
          </div>

          <h1
            className="text-3xl sm:text-5xl md:text-[3.5rem] font-bold tracking-tight leading-[1.15] mb-6 text-white"
            style={{ animation: 'fade-up .6s ease-out .15s both' }}
          >
            The All-in-One Platform for<br className="hidden sm:block" />
            <span style={{ color: yellow }}> Smarter Schools</span>
          </h1>

          <p
            className="text-sm sm:text-base md:text-lg max-w-2xl mx-auto mb-10 leading-relaxed text-white/70"
            style={{ animation: 'fade-up .6s ease-out .3s both' }}
          >
            Manage learners, track performance, collect fees, and communicate with
            parents — all from one powerful platform designed for modern schools.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-10" style={{ animation: 'fade-up .6s ease-out .45s both' }}>
            <Link
              to="/register"
              className="group flex items-center gap-2 px-7 py-3 rounded-lg text-sm font-bold transition-colors hover:opacity-90"
              style={{ backgroundColor: yellow, color: '#1e3a5f' }}
            >
              Get Started Free
              <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              to="/login"
              className="group flex items-center gap-2 px-7 py-3 rounded-lg text-sm font-semibold text-white border border-white/20 hover:bg-white/10 transition-colors"
            >
              Sign In
              <ChevronRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-[10px] text-white/50 font-medium uppercase tracking-widest" style={{ animation: 'fade-up .6s ease-out .6s both' }}>
            <span className="flex items-center gap-1.5"><Shield size={11} /> Enterprise Security</span>
            <span className="flex items-center gap-1.5"><Zap size={11} /> Lightning Fast</span>
            <span className="flex items-center gap-1.5"><Globe size={11} /> Access Anywhere</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 size={11} /> Trusted by Schools</span>
          </div>
        </div>

        {/* ── Dashboard mockup ─────────────────────────────────────────── */}
        <div className="relative max-w-4xl mx-auto mt-14 md:mt-20 px-4 sm:px-6" style={{ animation: 'fade-up .8s ease-out .7s both' }}>
          <div className="relative rounded-xl overflow-hidden shadow-2xl border border-white/10" style={{ backgroundColor: blueDk }}>
            {/* Browser chrome */}
            <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-white/[0.08]" style={{ backgroundColor: blue }}>
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-red-400/50" />
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-400/50" />
                <div className="w-2.5 h-2.5 rounded-full bg-green-400/50" />
              </div>
              <div className="flex-1 mx-8">
                <div className="rounded h-5 max-w-[200px] mx-auto flex items-center justify-center text-[9px] text-white/20 border border-white/[0.08] bg-white/[0.03]">
                  app.snetlearning.co.za
                </div>
              </div>
            </div>
            {/* Stat cards */}
            <div className="p-4 md:p-6 grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Learners', val: '2,847', c: '#facc15' },
                { label: 'Attendance', val: '94.2%', c: '#34d399' },
                { label: 'Homework', val: '23', c: '#a78bfa' },
                { label: 'Fees', val: '87%', c: '#facc15' },
              ].map(s => (
                <div key={s.label} className="rounded-lg p-3 bg-white/[0.04] border border-white/[0.06]">
                  <p className="text-[9px] font-semibold uppercase tracking-wider text-white/30">{s.label}</p>
                  <p className="text-xl font-extrabold mt-0.5" style={{ color: s.c }}>{s.val}</p>
                </div>
              ))}
            </div>
            {/* Placeholder rows */}
            <div className="px-4 md:px-6 pb-5 md:pb-6 grid grid-cols-3 gap-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="rounded-lg p-3 space-y-1.5 border border-white/[0.04] bg-white/[0.02]">
                  <div className="h-1.5 w-12 rounded-full bg-white/[0.06]" />
                  <div className="h-1.5 w-20 rounded-full bg-white/[0.04]" />
                  <div className="h-10 rounded bg-white/[0.03] mt-1" />
                </div>
              ))}
            </div>
          </div>

        </div>
      </section>

      {/* ─── POSITIONING ─────────────────────────────────────────────────── */}
      <section className="py-14 md:py-20 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold mb-4 uppercase tracking-wider" style={{ backgroundColor: blueLt, color: blue }}>
            <Rocket size={12} /> The Platform Behind Great Schools
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-snug mb-4" style={{ color: '#1e293b' }}>
            We don&apos;t run schools.{' '}
            <span style={{ color: blue }}>We give schools superpowers.</span>
          </h2>
          <p className="text-sm md:text-base text-gray-500 max-w-xl mx-auto leading-relaxed">
            Snet is a learning management platform built to help schools digitise operations,
            boost learner performance, and keep parents in the loop — so principals can focus
            on what matters most: <strong className="text-gray-700">education</strong>.
          </p>
        </div>
      </section>

      {/* ─── STATS BAR ───────────────────────────────────────────────────── */}
      <section id="stats" className="py-10" style={{ backgroundColor: blue }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-2 md:grid-cols-4 gap-6">
          {stats.map(s => (
            <div key={s.label} className="text-center">
              <p className="text-2xl md:text-3xl font-extrabold" style={{ color: yellow }}>
                <Counter end={s.value} suffix={s.suffix} />
              </p>
              <p className="text-xs text-white/50 mt-0.5 font-medium">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── FEATURES ────────────────────────────────────────────────────── */}
      <section id="features" className="py-16 md:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-12">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold mb-3 uppercase tracking-wider" style={{ backgroundColor: blueLt, color: blue }}>
              <Zap size={11} /> What We Offer
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3" style={{ color: '#1e293b' }}>
              One Platform, Every Tool Your School Needs
            </h2>
            <p className="text-sm text-gray-500">
              Streamline administration, elevate teaching, and keep every stakeholder connected.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {coreFeatures.map((f, i) => (
              <div
                key={f.title}
                className="group relative rounded-2xl bg-white border border-gray-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden"
              >
                {/* Feature image */}
                <div className="h-32 overflow-hidden">
                  <img src={f.img} alt={f.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                {/* Content */}
                <div className="p-4">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-3 -mt-7 relative z-10 border-2 border-white shadow-sm" style={{ backgroundColor: i % 2 === 0 ? blue : yellow }}>
                    <f.icon size={15} className="text-white" />
                  </div>
                  <h3 className="text-[14px] font-bold mb-1" style={{ color: '#1e293b' }}>{f.title}</h3>
                  <p className="text-[11px] text-gray-500 leading-relaxed">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── ROLE CARDS ──────────────────────────────────────────────────── */}
      <section className="py-14 md:py-20" style={{ backgroundColor: '#f8fafc' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-10">
            <p className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: blue }}>Built for Everyone</p>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3" style={{ color: '#1e293b' }}>
              Happy Schools. Happy Parents. Happy Learners.
            </h2>
            <p className="text-sm text-gray-500">
              Every person in the school ecosystem gets their own tailored experience.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {[
              {
                Icon: GraduationCap,
                role: 'For Learners',
                items: ['Complete homework & quizzes online', 'See marks and feedback instantly', 'Join virtual classrooms', 'Track attendance & school fees'],
              },
              {
                Icon: Users,
                role: 'For Parents',
                items: ['Monitor your child\'s academic progress', 'View & pay fees from your phone', 'Receive real-time announcements', 'Report safety concerns confidentially'],
              },
              {
                Icon: School,
                role: 'For Schools & Teachers',
                items: ['Manage students, staff, and courses', 'Create & auto-mark assignments', 'Generate PDF academic reports', 'Handle billing periods & payments'],
              },
            ].map(r => (
              <div key={r.role} className="rounded-xl bg-white border border-gray-100 overflow-hidden hover:shadow-lg transition-all duration-300">
                <div className="px-4 py-3 flex items-center gap-3" style={{ backgroundColor: blue }}>
                  <r.Icon size={18} className="text-white/80" />
                  <h3 className="text-sm font-bold text-white">{r.role}</h3>
                </div>
                <div className="p-4 space-y-2.5">
                  {r.items.map(item => (
                    <div key={item} className="flex items-start gap-2">
                      <CheckCircle2 size={14} style={{ color: yellow }} className="shrink-0 mt-0.5" />
                      <span className="text-[13px] text-gray-600">{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── WHY SNET ────────────────────────────────────────────────────── */}
      <section id="why" className="py-14 md:py-20" style={{ backgroundColor: blue }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-10">
            <p className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: yellow }}>Why Choose Snet</p>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3 text-white">
              More Than Software — A Partner in Education
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
            {whyUs.map(w => (
              <div key={w.title} className="flex gap-3 p-4 rounded-xl border border-white/10 hover:bg-white/10 transition-all" style={{ backgroundColor: 'rgba(255,255,255,0.07)' }}>
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: yellow }}>
                  <w.icon size={17} style={{ color: blue }} />
                </div>
                <div>
                  <h4 className="text-[13px] font-bold mb-0.5 text-white">{w.title}</h4>
                  <p className="text-[11px] text-white/50 leading-relaxed">{w.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TESTIMONIALS ────────────────────────────────────────────────── */}
      <section id="testimonials" className="py-14 md:py-20" style={{ backgroundColor: '#f8fafc' }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-10">
            <p className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: blue }}>Testimonials</p>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3" style={{ color: '#1e293b' }}>
              Schools Love Us. Here&apos;s Proof.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {testimonials.map(t => (
              <div key={t.name} className="rounded-xl bg-white border border-gray-100 p-5 hover:shadow-md transition-all">
                <div className="flex gap-0.5 mb-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={13} className="fill-current" style={{ color: yellow }} />
                  ))}
                </div>
                <p className="text-[13px] text-gray-600 leading-relaxed mb-4">&ldquo;{t.quote}&rdquo;</p>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-white" style={{ backgroundColor: blue }}>
                    {t.name.split(' ').map(w => w[0]).join('')}
                  </div>
                  <div>
                    <p className="text-[13px] font-bold" style={{ color: '#1e293b' }}>{t.name}</p>
                    <p className="text-[11px] text-gray-400">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PRICING ─────────────────────────────────────────────────────── */}
      <section id="pricing" className="py-14 md:py-20 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-10">
            <p className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: blue }}>Pricing</p>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3" style={{ color: '#1e293b' }}>
              Free for Schools. Affordable for Students.
            </h2>
            <p className="text-sm text-gray-500">
              Schools pay nothing — zero setup fees, zero monthly costs. Students pay a small fee per term to access the full platform.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-3 max-w-3xl mx-auto">
            {/* School Plan */}
            <div className="rounded-xl border border-gray-100 bg-white p-4 text-center hover:shadow-md transition-all">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center mx-auto mb-3" style={{ backgroundColor: blueLt }}>
                <School size={17} style={{ color: blue }} />
              </div>
              <h3 className="text-sm font-extrabold mb-0.5" style={{ color: '#1e293b' }}>Schools</h3>
              <p className="text-xl font-extrabold mb-0.5" style={{ color: blue }}>FREE</p>
              <p className="text-[10px] text-gray-400 mb-3">No fees, no catches</p>
              <div className="space-y-1.5 text-left">
                {['Full platform access', 'Unlimited teachers & staff', 'Student management', 'Homework & quizzes', 'Academic reports', 'Fee & payment tracking', 'Announcements & messaging', 'Dedicated support'].map(item => (
                  <div key={item} className="flex items-start gap-1.5">
                    <CheckCircle2 size={12} style={{ color: blue }} className="shrink-0 mt-0.5" />
                    <span className="text-[11px] text-gray-600">{item}</span>
                  </div>
                ))}
              </div>
              <Link
                to="/register"
                className="mt-4 block w-full py-2 rounded-lg text-[12px] font-bold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: blue }}
              >
                Register Your School
              </Link>
            </div>

            {/* Full-Time Student */}
            <div className="rounded-xl border p-4 text-center hover:shadow-md transition-all relative" style={{ borderColor: yellow }}>
              <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider text-gray-900" style={{ backgroundColor: yellow }}>
                Most Popular
              </div>
              <div className="w-9 h-9 rounded-lg flex items-center justify-center mx-auto mb-3" style={{ backgroundColor: yellowLt }}>
                <GraduationCap size={17} style={{ color: yellow }} />
              </div>
              <h3 className="text-sm font-extrabold mb-0.5" style={{ color: '#1e293b' }}>Full-Time Students</h3>
              <p className="text-xl font-extrabold mb-0.5" style={{ color: blue }}>R250</p>
              <p className="text-[10px] text-gray-400 mb-3">Per term, semester, or trimester</p>
              <div className="space-y-1.5 text-left">
                {['Access all courses & materials', 'Submit homework online', 'Take quizzes & get instant marks', 'View academic reports', 'Join virtual classrooms', 'Attendance tracking', 'Parent portal access', 'School announcements'].map(item => (
                  <div key={item} className="flex items-start gap-1.5">
                    <CheckCircle2 size={12} style={{ color: yellow }} className="shrink-0 mt-0.5" />
                    <span className="text-[11px] text-gray-600">{item}</span>
                  </div>
                ))}
              </div>
              <Link
                to="/register"
                className="mt-4 block w-full py-2 rounded-lg text-[12px] font-bold text-gray-900 transition-opacity hover:opacity-90"
                style={{ backgroundColor: yellow }}
              >
                Get Started
              </Link>
            </div>

            {/* Part-Time Student */}
            <div className="rounded-xl border border-gray-100 bg-white p-4 text-center hover:shadow-md transition-all">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center mx-auto mb-3" style={{ backgroundColor: blueLt }}>
                <BookOpen size={17} style={{ color: blue }} />
              </div>
              <h3 className="text-sm font-extrabold mb-0.5" style={{ color: '#1e293b' }}>Part-Time Students</h3>
              <p className="text-xl font-extrabold mb-0.5" style={{ color: blue }}>R500</p>
              <p className="text-[10px] text-gray-400 mb-3">Per term, semester, or trimester</p>
              <div className="space-y-1.5 text-left">
                {['Everything in Full-Time plan', 'Flexible scheduling support', 'Access all courses & materials', 'Submit homework online', 'Take quizzes & get instant marks', 'View academic reports', 'Parent portal access', 'Priority support'].map(item => (
                  <div key={item} className="flex items-start gap-1.5">
                    <CheckCircle2 size={12} style={{ color: blue }} className="shrink-0 mt-0.5" />
                    <span className="text-[11px] text-gray-600">{item}</span>
                  </div>
                ))}
              </div>
              <Link
                to="/register"
                className="mt-4 block w-full py-2 rounded-lg text-[12px] font-bold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: blue }}
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── FAQ ──────────────────────────────────────────────────────────── */}
      <section id="faq" className="py-14 md:py-20" style={{ backgroundColor: '#f8fafc' }}>
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <p className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: blue }}>FAQ</p>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3" style={{ color: '#1e293b' }}>
              Frequently Asked Questions
            </h2>
          </div>

          {/* Tab buttons */}
          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {faqCategories.map(cat => (
              <button
                key={cat}
                onClick={() => setFaqTab(cat)}
                className={`px-4 py-1.5 rounded-full text-[12px] font-semibold border transition-all ${
                  faqTab === cat
                    ? 'text-white border-transparent'
                    : 'bg-white border-gray-200 hover:bg-blue-50'
                }`}
                style={
                  faqTab === cat
                    ? { backgroundColor: blue, color: '#fff' }
                    : { color: blue }
                }
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {faqs
              .filter(f => f.category === faqTab)
              .map((faq, i) => (
              <details key={faq.q} className="group rounded-xl bg-white border border-gray-100 overflow-hidden">
                <summary className="flex items-center justify-between cursor-pointer px-5 py-4 text-[14px] font-semibold" style={{ color: '#1e293b' }}>
                  {faq.q}
                  <ChevronRight size={16} className="text-gray-400 transition-transform group-open:rotate-90 shrink-0 ml-2" />
                </summary>
                <div className="px-5 pb-4 text-[13px] text-gray-500 leading-relaxed">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─────────────────────────────────────────────────────────── */}
      <section className="py-14 md:py-20 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="relative rounded-2xl px-6 py-10 md:px-12 md:py-14 text-center overflow-hidden" style={{ backgroundColor: blue }}>
            <div className="absolute top-0 right-0 w-48 h-48 rounded-full border border-white/10 -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-36 h-36 rounded-full border border-white/10 translate-y-1/2 -translate-x-1/2" />

            <div className="relative z-10">
              <Rocket size={28} className="mx-auto mb-3 text-white/30" />
              <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight mb-3">
                Ready to Give Your School{' '}
                <span style={{ color: yellow }}>Superpowers</span>?
              </h2>
              <p className="text-sm text-white/50 max-w-md mx-auto mb-8">
                Join South African schools already growing with Snet.
                Free to start — no credit card required.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  to="/register"
                  className="group flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-bold hover:opacity-90 transition-all shadow-md"
                  style={{ backgroundColor: yellow, color: '#1e3a5f' }}
                >
                  Create Free Account
                  <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <Link
                  to="/apply"
                  className="flex items-center gap-2 text-white border border-white/20 px-6 py-3 rounded-lg text-sm font-bold hover:bg-white/10 transition-all"
                >
                  Apply for Admission
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── FOOTER ──────────────────────────────────────────────────────── */}
      <footer className="py-8" style={{ backgroundColor: blueDk }}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md flex items-center justify-center" style={{ backgroundColor: yellow }}>
                <GraduationCap size={14} style={{ color: blueDk }} />
              </div>
              <span className="text-sm font-extrabold tracking-tight text-white">
                Snet<span style={{ color: yellow }}>.</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 text-[12px] text-white/40">
              <a href="#features" className="hover:text-white transition-colors">Features</a>
              <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
              <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
              <Link to="/apply" className="hover:text-white transition-colors">Apply</Link>
            </div>
            <p className="text-[11px] text-white/25">
              &copy; {new Date().getFullYear()} Snet Learning Hub &middot; <a href="https://snetlearninghub.site" target="_blank" rel="noopener noreferrer" className="hover:text-white/50 transition-colors">snetlearninghub.site</a> &middot; Crafted by Sakara Tech Solutions
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
