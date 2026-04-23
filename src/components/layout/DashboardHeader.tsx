import { useState, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Bell, Search, LogOut, User, ChevronDown, Menu, X, Building2, Eye, EyeOff, Globe } from 'lucide-react';
import { useNotifications } from '@/hooks/useAdminData';
import { useNavigate } from 'react-router-dom';
import { useSchools } from '@/hooks/useSchools';
import FeedbackModal from '@/components/shared/FeedbackModal';
import { useI18n, LANGUAGE_OPTIONS } from '@/contexts/I18nContext';
import type { UserRole } from '@/types';

export const DashboardHeader = ({ onMenuToggle, menuOpen }: { onMenuToggle: () => void; menuOpen: boolean }) => {
  const { user, signOut, school, realRole, viewAs, startViewAs, stopViewAs } = useAuth();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showViewAs, setShowViewAs] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [vaSchoolSearch, setVaSchoolSearch] = useState('');
  const navigate = useNavigate();
  const { data: notifications } = useNotifications(user?.id);
  const unreadCount = notifications.filter(n => !n.read).length;

  const isSystemEngineer = realRole === 'system_engineer';
  const { schools } = useSchools();
  const { language, setLanguage, t } = useI18n();
  const [showLang, setShowLang] = useState(false);

  const filteredSchools = useMemo(() => {
    if (!vaSchoolSearch.trim()) return [];
    const q = vaSchoolSearch.toLowerCase();
    return schools.filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q)
    ).slice(0, 5);
  }, [schools, vaSchoolSearch]);

  const viewAsRoles: { value: UserRole; label: string }[] = [
    { value: 'admin', label: 'Admin' },
    { value: 'teacher', label: 'Teacher' },
    { value: 'parent', label: 'Parent' },
    { value: 'learner', label: 'Learner' },
  ];

  const [vaSelectedRole, setVaSelectedRole] = useState<UserRole>('admin');

  return (
    <header className="h-12 border-b border-border/40 bg-card flex items-center px-3 gap-2 sticky top-0 z-30">
      <button onClick={onMenuToggle} className="lg:hidden p-1.5 rounded-md hover:bg-muted/40 text-muted-foreground">
        {menuOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      <div className="flex-1 max-w-sm">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder={t('common.search', 'Search...')}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="lumina-input pl-8 py-1.5 text-[13px]"
          />
        </div>
      </div>

      {school && !viewAs && (
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/5 border border-primary/10">
          <Building2 size={13} className="text-primary" />
          <span className="text-[13px] font-medium text-foreground">{school.name}</span>
        </div>
      )}

      {/* View As banner when impersonating */}
      {viewAs && (
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-amber-500/8 border border-amber-500/20">
          <Eye size={12} className="text-amber-600" />
          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
            <span className="font-bold capitalize">{viewAs.role}</span> · {viewAs.school?.name}
          </span>
          <button
            onClick={() => { stopViewAs(); navigate('/admin'); }}
            className="ml-0.5 p-0.5 rounded hover:bg-amber-500/15 text-amber-600"
            title="Stop impersonating"
          >
            <EyeOff size={12} />
          </button>
        </div>
      )}

      {/* View As button for system engineers */}
      {isSystemEngineer && !viewAs && (
        <div className="relative">
          <button
            onClick={() => { setShowViewAs(!showViewAs); setShowNotifications(false); setShowProfile(false); }}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-primary/8 border border-primary/15 hover:bg-primary/12 transition-colors"
          >
            <Eye size={13} className="text-primary" />
            <span className="text-[11px] font-medium text-primary hidden sm:inline">View As</span>
          </button>
          {showViewAs && (
            <div className="absolute right-0 top-12 w-80 lumina-card rounded-xl shadow-lumina-lg z-50 animate-scale-in">
              <div className="p-3 border-b border-border/30">
                <h3 className="text-sm font-semibold text-foreground">View As Another Account</h3>
                <p className="text-xs text-muted-foreground mt-0.5">See the app as a specific role at any school</p>
              </div>
              <div className="p-3 space-y-3">
                {/* Role selector */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Role</label>
                  <div className="grid grid-cols-4 gap-1.5 mt-1.5">
                    {viewAsRoles.map(r => (
                      <button
                        key={r.value}
                        onClick={() => setVaSelectedRole(r.value)}
                        className={`py-1.5 text-xs font-medium rounded-lg border-2 transition-all ${
                          vaSelectedRole === r.value
                            ? 'border-primary bg-primary/5 text-primary'
                            : 'border-border text-muted-foreground hover:border-muted-foreground/30'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
                {/* School search */}
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">School</label>
                  <div className="relative mt-1.5">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={vaSchoolSearch}
                      onChange={e => setVaSchoolSearch(e.target.value)}
                      placeholder="Type to search schools..."
                      className="lumina-input pl-8 text-sm py-1.5"
                      autoComplete="off"
                    />
                  </div>
                  {vaSchoolSearch.trim() && (
                    <div className="mt-1.5 max-h-36 overflow-y-auto rounded-md border border-border/50 divide-y divide-border/30">
                      {filteredSchools.length === 0 ? (
                        <p className="p-2.5 text-xs text-muted-foreground text-center">No schools found</p>
                      ) : (
                        filteredSchools.map(s => (
                          <button
                            key={s.id}
                            onClick={() => {
                              startViewAs(vaSelectedRole, s);
                              setShowViewAs(false);
                              setVaSchoolSearch('');
                              // Navigate to the appropriate dashboard
                              if (vaSelectedRole === 'admin') navigate('/admin');
                              else if (vaSelectedRole === 'teacher') navigate('/teacher');
                              else if (vaSelectedRole === 'parent') navigate('/parent');
                              else navigate('/learner');
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-muted/50 transition-colors"
                          >
                            <div className="text-sm font-medium text-foreground">{s.name}</div>
                            <div className="text-xs text-muted-foreground">{s.city}{s.province ? `, ${s.province}` : ''} · {s.code}</div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-1 ml-auto">
        <FeedbackModal />
        {/* Language Switcher */}
        <div className="relative">
          <button
            onClick={() => { setShowLang(!showLang); setShowNotifications(false); setShowProfile(false); }}
            className="p-1.5 rounded-md hover:bg-muted/40 text-muted-foreground transition-colors flex items-center gap-1"
            title="Change language"
          >
            <Globe size={16} />
            <span className="text-[11px] font-medium hidden sm:inline uppercase">{language}</span>
          </button>
          {showLang && (
            <div className="absolute right-0 top-10 w-44 lumina-card rounded-lg shadow-lg z-50">
              <div className="p-1 max-h-72 overflow-y-auto">
                {LANGUAGE_OPTIONS.map(opt => (
                  <button
                    key={opt.code}
                    onClick={() => { setLanguage(opt.code); setShowLang(false); }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 text-[13px] rounded-md transition-colors ${
                      language === opt.code ? 'bg-primary/10 text-primary font-medium' : 'text-muted-foreground hover:bg-muted/40'
                    }`}
                  >
                    <span>{opt.nativeLabel}</span>
                    <span className="text-[10px] opacity-50">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="relative">
          <button
            onClick={() => { setShowNotifications(!showNotifications); setShowProfile(false); }}
            className="relative p-1.5 rounded-md hover:bg-muted/40 text-muted-foreground transition-colors"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
          {showNotifications && (
            <div className="absolute right-0 top-10 w-72 lumina-card rounded-lg shadow-lg z-50">
              <div className="px-3 py-2 border-b border-border/40">
                <h3 className="text-[13px] font-semibold">Notifications</h3>
              </div>
              <div className="max-h-56 overflow-y-auto">
                {notifications.length > 0 ? notifications.map(n => (
                  <div key={n.id} className={`px-3 py-2 border-b border-border/20 last:border-0 hover:bg-muted/30 transition-colors ${!n.read ? 'bg-primary/[0.02]' : ''}`}>
                    <div className="flex items-start gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${n.type === 'warning' ? 'bg-amber-500' : n.type === 'success' ? 'bg-emerald-500' : 'bg-primary'}`} />
                      <div>
                        <p className="text-[13px] font-medium text-foreground">{n.title}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{n.message}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{n.time}</p>
                      </div>
                    </div>
                  </div>
                )) : (
                  <div className="px-3 py-6 text-center text-[13px] text-muted-foreground">No notifications</div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => { setShowProfile(!showProfile); setShowNotifications(false); }}
            className="flex items-center gap-1.5 px-1.5 py-1 rounded-md hover:bg-muted/40 transition-colors"
          >
            <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
              <span className="text-[10px] font-bold text-primary-foreground">{user?.name?.charAt(0)}</span>
            </div>
            <span className="text-[13px] font-medium text-foreground hidden sm:block">{user?.name?.split(' ')[0]}</span>
            <ChevronDown size={12} className="text-muted-foreground hidden sm:block" />
          </button>
          {showProfile && (
            <div className="absolute right-0 top-10 w-52 lumina-card rounded-lg shadow-lg z-50">
              <div className="px-3 py-2 border-b border-border/30">
                <p className="text-[13px] font-semibold text-foreground">{user?.name}</p>
                <p className="text-[11px] text-muted-foreground">{user?.email}</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="lumina-badge-blue">{user?.role}</span>
                  {school && <span className="lumina-badge-green text-[10px]">{school.name}</span>}
                </div>
              </div>
              <div className="p-1">
                <button className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[13px] text-muted-foreground hover:bg-muted/40 rounded-md transition-colors">
                  <User size={13} /> {t('settings.profile', 'Profile')}
                </button>
                <button
                  onClick={() => { signOut(); navigate('/'); }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[13px] text-destructive hover:bg-destructive/5 rounded-md transition-colors"
                >
                  <LogOut size={13} /> {t('auth.logout', 'Sign Out')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
