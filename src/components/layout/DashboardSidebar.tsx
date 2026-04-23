import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, BarChart3, CreditCard,
  Megaphone, Settings, X, BookOpenCheck, CalendarDays, MessageSquare,
  ClipboardList, Video, FileText, Building2, UserCheck, ClipboardCheck, SlidersHorizontal, Award, TrendingUp,
  PanelLeftClose, PanelLeftOpen, ShieldAlert, IdCard, Briefcase, CalendarOff, Gavel, Trophy, Zap,
  Calendar, BookOpenCheck as CurriculumIcon, GraduationCap as TvetIcon
} from 'lucide-react';
interface SidebarProps {
  open: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const adminNav = [
  { label: 'Main Dashboard', i18nKey: 'nav.dashboard', icon: LayoutDashboard, path: '/admin' },
  { label: 'Research Centre', i18nKey: 'nav.courses', icon: BookOpen, path: '/admin/courses' },
  { label: 'Students', i18nKey: 'nav.students', icon: Users, path: '/admin/students' },
  { label: 'Employees', i18nKey: 'nav.employees', icon: Briefcase, path: '/admin/teachers' },
  { label: 'Reports', i18nKey: 'nav.reports', icon: BarChart3, path: '/admin/reports' },
  { label: 'Academics', i18nKey: 'nav.academics', icon: BookOpen, path: '/admin/academics' },
  { label: 'Operations', i18nKey: 'nav.operations', icon: SlidersHorizontal, path: '/admin/operations' },
  { label: 'TVET & WIL', i18nKey: 'nav.tvet', icon: GraduationCap, path: '/admin/tvet' },
  { label: 'Communications', i18nKey: 'nav.communications', icon: MessageSquare, path: '/admin/communications' },
  { label: 'Smart Alerts', i18nKey: 'nav.alerts', icon: Zap, path: '/admin/alerts' },
  { label: 'Settings', i18nKey: 'nav.settings', icon: Settings, path: '/admin/settings' },
];

const teacherNav = [
  { label: 'Dashboard', i18nKey: 'nav.dashboard', icon: LayoutDashboard, path: '/teacher' },
  { label: 'My Students', i18nKey: 'nav.students', icon: Users, path: '/teacher/students' },
  { label: 'Attendance', i18nKey: 'nav.attendance', icon: CalendarDays, path: '/teacher/attendance' },
  { label: 'Coursework', i18nKey: 'nav.coursework', icon: ClipboardList, path: '/teacher/assignments' },
  { label: 'Quizzes', i18nKey: 'nav.quizzes', icon: FileText, path: '/teacher/quizzes' },
  { label: 'Marks', i18nKey: 'nav.marks', icon: TrendingUp, path: '/teacher/marks' },
  { label: 'Report Cards', i18nKey: 'nav.reportCards', icon: Award, path: '/teacher/report-cards' },
  { label: 'Absence Requests', i18nKey: 'nav.absenceRequests', icon: CalendarOff, path: '/teacher/absence-requests' },
  { label: 'Research Centre', i18nKey: 'nav.courses', icon: BookOpen, path: '/teacher/courses' },
  { label: 'Messages', i18nKey: 'nav.messages', icon: MessageSquare, path: '/teacher/messages' },
  { label: 'Announcements', i18nKey: 'nav.announcements', icon: Megaphone, path: '/teacher/announcements' },
  { label: 'Safety Reports', i18nKey: 'nav.safetyReports', icon: ShieldAlert, path: '/teacher/safety-reports' },
  { label: 'Discipline', i18nKey: 'nav.discipline', icon: Gavel, path: '/teacher/discipline' },
  { label: 'Extracurricular', i18nKey: 'nav.extracurricular', icon: Trophy, path: '/teacher/extracurricular' },
  { label: 'Settings', i18nKey: 'nav.settings', icon: SlidersHorizontal, path: '/teacher/settings' },
];

const parentNav = [
  { label: 'Main Dashboard', i18nKey: 'nav.dashboard', icon: LayoutDashboard, path: '/parent' },
  { label: 'Performance', i18nKey: 'nav.performance', icon: BarChart3, path: '/parent/performance' },
  { label: 'Attendance', i18nKey: 'nav.attendance', icon: CalendarDays, path: '/parent/attendance' },
  { label: 'Payments', i18nKey: 'nav.payments', icon: CreditCard, path: '/parent/payments' },
  { label: 'Messages', i18nKey: 'nav.messages', icon: MessageSquare, path: '/parent/messages' },
  { label: 'Announcements', i18nKey: 'nav.announcements', icon: Megaphone, path: '/parent/announcements' },
  { label: 'Safety Reports', i18nKey: 'nav.safetyReports', icon: ShieldAlert, path: '/parent/safety-reports' },
  { label: 'Absence Requests', i18nKey: 'nav.absenceRequests', icon: CalendarOff, path: '/parent/absence-requests' },
  { label: 'Discipline', i18nKey: 'nav.discipline', icon: Gavel, path: '/parent/discipline' },
  { label: 'Report Cards', i18nKey: 'nav.reportCards', icon: Award, path: '/parent/report-cards' },
  { label: 'Documents', i18nKey: 'nav.documents', icon: IdCard, path: '/parent/documents' },
  { label: 'Settings', i18nKey: 'nav.settings', icon: SlidersHorizontal, path: '/parent/settings' },
];

const learnerNav = [
  { label: 'Main Dashboard', i18nKey: 'nav.dashboard', icon: LayoutDashboard, path: '/learner' },
  { label: 'Research Centre', i18nKey: 'nav.courses', icon: BookOpenCheck, path: '/learner/courses' },
  { label: 'Coursework', i18nKey: 'nav.coursework', icon: ClipboardList, path: '/learner/assignments' },
  { label: 'Quizzes', i18nKey: 'nav.quizzes', icon: FileText, path: '/learner/quizzes' },
  { label: 'Performance', i18nKey: 'nav.performance', icon: TrendingUp, path: '/learner/performance' },
  { label: 'Attendance', i18nKey: 'nav.attendance', icon: ClipboardCheck, path: '/learner/attendance' },
  { label: 'My Fees', i18nKey: 'nav.fees', icon: CreditCard, path: '/learner/fees' },
  { label: 'Calendar', i18nKey: 'nav.calendar', icon: CalendarDays, path: '/learner/calendar' },
  { label: 'Messages', i18nKey: 'nav.messages', icon: MessageSquare, path: '/learner/messages' },
  { label: 'Social Feed', i18nKey: 'nav.social', icon: Megaphone, path: '/learner/social' },
  { label: 'Report Abuse', i18nKey: 'nav.reportAbuse', icon: ShieldAlert, path: '/learner/report-abuse' },
  { label: 'Discipline', i18nKey: 'nav.discipline', icon: Gavel, path: '/learner/discipline' },
  { label: 'Report Cards', i18nKey: 'nav.reportCards', icon: Award, path: '/learner/report-cards' },
  { label: 'My Documents', i18nKey: 'nav.documents', icon: IdCard, path: '/learner/documents' },
  { label: 'Settings', i18nKey: 'nav.settings', icon: SlidersHorizontal, path: '/learner/settings' },
];

export const DashboardSidebar = ({ open, onClose, collapsed, onToggleCollapse }: SidebarProps) => {
  const { role } = useAuth();
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const baseNav = role === 'admin' || role === 'system_engineer' ? adminNav : role === 'teacher' ? teacherNav : role === 'parent' ? parentNav : learnerNav;
  // System engineer gets Schools and Profiles right after Dashboard/Overview
  const navItems = role === 'system_engineer'
    ? [baseNav[0], { label: 'Schools', i18nKey: 'nav.schools', icon: Building2, path: '/admin/schools' }, { label: 'Profiles', i18nKey: 'nav.profiles', icon: UserCheck, path: '/admin/profiles' }, ...baseNav.slice(1)]
    : baseNav;

  const handleNav = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <>
      {open && <div className="fixed inset-0 bg-black/20 backdrop-blur-[2px] z-40 lg:hidden" onClick={onClose} />}
      <aside className={`
        fixed top-0 left-0 h-full bg-card border-r border-border/50 z-50
        transition-all duration-200 ease-out flex flex-col
        lg:relative lg:translate-x-0 lg:z-auto
        ${open ? 'translate-x-0' : '-translate-x-full'}
        ${collapsed ? 'lg:w-[60px] w-56' : 'w-56'}
      `}>
        <div className="h-12 flex items-center justify-between px-3 border-b border-border/40">
          <div className={`flex items-center gap-2 ${collapsed ? 'lg:justify-center lg:w-full' : ''}`}>
            <div className="w-7 h-7 rounded-md bg-primary flex items-center justify-center shrink-0 neon-glow">
              <BookOpen size={14} className="text-primary-foreground" />
            </div>
            <div className={`${collapsed ? 'lg:hidden' : ''}`}>
              <span className="text-[13px] font-bold text-foreground tracking-tight">Snet</span>
              <span className="text-[9px] font-medium text-muted-foreground block -mt-0.5">Learning Hub</span>
            </div>
          </div>
          <button onClick={onClose} className="lg:hidden p-1 rounded hover:bg-muted/40 text-muted-foreground">
            <X size={16} />
          </button>
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex p-1 rounded hover:bg-muted/40 text-muted-foreground"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
        </div>

        <nav className="sidebar-scroll flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
          {navItems.map(item => {
            const isActive = location.pathname === item.path;
            const displayLabel = item.i18nKey ? t(item.i18nKey, item.label) : item.label;
            return (
              <button
                key={item.path}
                onClick={() => handleNav(item.path)}
                title={collapsed ? displayLabel : undefined}
                className={`w-full lumina-nav-item ${isActive ? 'lumina-nav-active' : 'lumina-nav-inactive'} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
              >
                <item.icon size={16} strokeWidth={isActive ? 2.5 : 1.75} className="shrink-0" />
                <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{displayLabel}</span>
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
};
