import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { Sun, Moon, Monitor, User, Bell, Lock, Loader2, UserPlus, Trash2, Check, AlertCircle, Languages } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useI18n, LANGUAGE_OPTIONS } from '@/contexts/I18nContext';
import type { UserRole } from '@/types';

type Theme = 'light' | 'dark' | 'system';
type TabId = 'appearance' | 'language' | 'profile' | 'users' | 'notifications' | 'security';

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

const themeOptions: { value: Theme; label: string; icon: typeof Sun; desc: string }[] = [
  { value: 'light', label: 'Light', icon: Sun, desc: 'Clean and bright' },
  { value: 'dark', label: 'Dark', icon: Moon, desc: 'Easy on the eyes' },
  { value: 'system', label: 'System', icon: Monitor, desc: 'Match your device' },
];

const StatusMsg = ({ msg }: { msg: { type: 'success' | 'error'; text: string } | null }) => {
  if (!msg) return null;
  return (
    <div className={`flex items-center gap-2 p-3 rounded-lg text-sm ${
      msg.type === 'success'
        ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-600'
        : 'bg-destructive/10 border border-destructive/20 text-destructive'
    }`}>
      {msg.type === 'success' ? <Check size={14} /> : <AlertCircle size={14} />}
      {msg.text}
    </div>
  );
};

const UserSettings = () => {
  const { user, role, school, signUp } = useAuth();
  const { language, setLanguage, t } = useI18n();
  const isAdmin = role === 'admin' || role === 'system_engineer';
  const [activeTab, setActiveTab] = useState<TabId>('appearance');

  // Theme
  const [theme, setThemeState] = useState<Theme>(() => {
    return (localStorage.getItem('snet_theme') as Theme) || 'light';
  });

  // Profile
  const [displayName, setDisplayName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Notifications — basic (all roles)
  const [emailNotif, setEmailNotif] = useState(() => localStorage.getItem('snet_email_notif') !== 'false');
  const [attendanceAlerts, setAttendanceAlerts] = useState(() => localStorage.getItem('snet_attendance_alerts') !== 'false');
  const [paymentReminders, setPaymentReminders] = useState(() => localStorage.getItem('snet_payment_reminders') !== 'false');
  // Notifications — admin-specific
  const defaultAdminNotifs = { newRegistrations: true, paymentUpdates: true, pushAnnouncements: false, weeklySummary: true, maintenanceAlerts: true };
  const [adminNotifs, setAdminNotifs] = useState(() => {
    try { const s = localStorage.getItem('snet_notif_prefs'); return s ? JSON.parse(s) : defaultAdminNotifs; }
    catch { return defaultAdminNotifs; }
  });
  const [notifSaved, setNotifSaved] = useState(false);

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Users (admin only)
  const [schoolUsers, setSchoolUsers] = useState<{ id: string; name: string; email: string; role: string }[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'admin' as UserRole });
  const [creating, setCreating] = useState(false);
  const [userError, setUserError] = useState('');
  const [userSuccess, setUserSuccess] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => { applyTheme(theme); }, [theme]);

  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyTheme('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  const selectTheme = (t: Theme) => {
    setThemeState(t);
    localStorage.setItem('snet_theme', t);
    applyTheme(t);
  };

  // ── Profile save ──
  const handleSaveProfile = async () => {
    setSaving(true);
    setProfileMsg(null);
    try {
      if (isAdmin && user) {
        // Admins update via profiles table
        const { error } = await supabase.from('profiles').update({ name: displayName.trim(), phone: phone.trim() }).eq('id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.updateUser({ data: { full_name: displayName, phone } });
        if (error) throw error;
      }
      setProfileMsg({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to save' });
    } finally {
      setSaving(false);
    }
  };

  // ── Notifications save ──
  const handleSaveNotifications = () => {
    if (isAdmin) {
      localStorage.setItem('snet_notif_prefs', JSON.stringify(adminNotifs));
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 3000);
    } else {
      localStorage.setItem('snet_email_notif', String(emailNotif));
      localStorage.setItem('snet_attendance_alerts', String(attendanceAlerts));
      localStorage.setItem('snet_payment_reminders', String(paymentReminders));
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 3000);
    }
  };

  const toggleAdminNotif = (key: string) => {
    setAdminNotifs((prev: Record<string, boolean>) => ({ ...prev, [key]: !prev[key] }));
    setNotifSaved(false);
  };

  // ── Password change ──
  const handleChangePassword = async () => {
    setPwMsg(null);
    if (newPassword.length < 6) { setPwMsg({ type: 'error', text: 'Password must be at least 6 characters' }); return; }
    if (newPassword !== confirmPassword) { setPwMsg({ type: 'error', text: 'Passwords do not match' }); return; }
    setPwSaving(true);
    // Admin: verify current password first
    if (isAdmin && currentPassword) {
      const { error: signInErr } = await supabase.auth.signInWithPassword({ email: user?.email ?? '', password: currentPassword });
      if (signInErr) { setPwSaving(false); setPwMsg({ type: 'error', text: 'Current password is incorrect.' }); return; }
    }
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setPwMsg({ type: 'success', text: 'Password updated successfully.' });
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    } catch (err) {
      setPwMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update password' });
    } finally {
      setPwSaving(false);
    }
  };

  // ── Users management (admin only) ──
  const fetchSchoolUsers = useCallback(async () => {
    if (!school?.id) return;
    setLoadingUsers(true);
    const { data } = await supabase.from('profiles').select('id, name, email, role').eq('school_id', school.id).order('created_at', { ascending: false });
    setSchoolUsers(data ?? []);
    setLoadingUsers(false);
  }, [school?.id]);

  useEffect(() => {
    if (isAdmin && activeTab === 'users') fetchSchoolUsers();
  }, [isAdmin, activeTab, fetchSchoolUsers]);

  const handleCreateUser = async () => {
    setUserError(''); setUserSuccess('');
    if (!newUser.name || !newUser.email || !newUser.password) { setUserError('All fields are required.'); return; }
    if (newUser.password.length < 6) { setUserError('Password must be at least 6 characters.'); return; }
    setCreating(true);
    try {
      if (newUser.role === 'teacher') {
        // Teachers go through the create-staff-account Edge Function
        const { data: { session } } = await supabase.auth.getSession();
        const { data, error } = await supabase.functions.invoke('create-staff-account', {
          body: { email: newUser.email, name: newUser.name, role: 'teacher', tempPassword: newUser.password, schoolId: school?.id },
          headers: { Authorization: `Bearer ${session?.access_token}` },
        });
        if (error || data?.error) { setUserError(data?.error || error?.message || 'Failed to create teacher account'); }
        else { setUserSuccess(`Teacher account created for ${newUser.email}`); setNewUser({ name: '', email: '', password: '', role: 'admin' }); await fetchSchoolUsers(); }
      } else {
        const result = await signUp(newUser.email, newUser.password, { name: newUser.name, role: newUser.role, schoolId: school?.id });
        if (result.error) { setUserError(result.error); }
        else { setUserSuccess(`Account created for ${newUser.email}`); setNewUser({ name: '', email: '', password: '', role: 'admin' }); await fetchSchoolUsers(); }
      }
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Failed to create account');
    }
    setCreating(false);
  };

  const handleDeleteUser = async (id: string) => {
    if (id === user?.id) return;
    setDeletingId(id);
    await supabase.from('profiles').delete().eq('id', id);
    setSchoolUsers(prev => prev.filter(u => u.id !== id));
    setDeletingId(null);
  };

  // ── Tabs (role-aware) ──
  const tabs: { id: TabId; label: string; icon: typeof Sun }[] = [
    { id: 'appearance', label: t('settings.appearance'), icon: Sun },
    { id: 'language', label: t('settings.language'), icon: Languages },
    { id: 'profile', label: t('settings.profile'), icon: User },
    ...(isAdmin ? [{ id: 'users' as TabId, label: t('settings.users'), icon: UserPlus }] : []),
    { id: 'notifications', label: t('settings.notifications'), icon: Bell },
    { id: 'security', label: t('settings.security'), icon: Lock },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage your preferences and account</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-muted/30 rounded-xl w-fit overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setProfileMsg(null); setPwMsg(null); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-background shadow-sm text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <tab.icon size={16} />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Appearance Tab */}
        {activeTab === 'appearance' && (
          <div className="lumina-card p-6 max-w-2xl">
            <h2 className="text-lg font-bold text-foreground mb-1">Appearance</h2>
            <p className="text-sm text-muted-foreground mb-6">Choose how Snet Learning Hub looks for you</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {themeOptions.map(opt => {
                const active = theme === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => selectTheme(opt.value)}
                    className={`relative p-5 rounded-xl border-2 transition-all text-left hover:shadow-md ${
                      active
                        ? 'border-primary bg-primary/5 shadow-md'
                        : 'border-border hover:border-muted-foreground/30'
                    }`}
                  >
                    {active && (
                      <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                    )}
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${
                      active ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                    }`}>
                      <opt.icon size={20} />
                    </div>
                    <p className="text-sm font-bold text-foreground">{opt.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Preview */}
            <div className="mt-6 p-4 rounded-xl bg-muted/30 border border-border/50">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Preview</p>
              <div className="flex gap-3">
                <div className="flex-1 p-3 rounded-lg bg-background border border-border">
                  <div className="w-8 h-2 rounded bg-primary mb-2" />
                  <div className="w-full h-2 rounded bg-muted mb-1.5" />
                  <div className="w-3/4 h-2 rounded bg-muted" />
                </div>
                <div className="flex-1 p-3 rounded-lg bg-background border border-border">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-6 h-6 rounded-full bg-emerald-100" />
                    <div className="w-12 h-2 rounded bg-muted" />
                  </div>
                  <div className="h-2 rounded-full bg-emerald-500 w-3/4" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Language Tab */}
        {activeTab === 'language' && (
          <div className="lumina-card p-6 max-w-2xl">
            <h2 className="text-lg font-bold text-foreground mb-1">{t('settings.language')}</h2>
            <p className="text-sm text-muted-foreground mb-6">{t('settings.chooseLanguage')}</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {LANGUAGE_OPTIONS.map(opt => {
                const active = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    onClick={() => setLanguage(opt.code)}
                    className={`relative p-5 rounded-xl border-2 transition-all text-left hover:shadow-md ${
                      active
                        ? 'border-primary bg-primary/5 shadow-md'
                        : 'border-border hover:border-muted-foreground/30'
                    }`}
                  >
                    {active && (
                      <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <svg width="10" height="8" viewBox="0 0 10 8" fill="none"><path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                    )}
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${
                      active ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                    }`}>
                      <Languages size={20} />
                    </div>
                    <p className="text-sm font-bold text-foreground">{opt.nativeLabel}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{opt.label}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="lumina-card p-6 max-w-2xl">
            <h2 className="text-lg font-bold text-foreground mb-1">Profile</h2>
            <p className="text-sm text-muted-foreground mb-6">Update your personal information</p>

            <div className="space-y-4">
              <StatusMsg msg={profileMsg} />
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Email</label>
                <input type="email" value={user?.email ?? ''} disabled className="lumina-input text-sm w-full opacity-60 cursor-not-allowed" />
                <p className="text-[10px] text-muted-foreground mt-1">Email cannot be changed</p>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Full Name</label>
                <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)} className="lumina-input text-sm w-full" placeholder="Your full name" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Phone</label>
                <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className="lumina-input text-sm w-full" placeholder="+27..." />
              </div>
              {isAdmin && school && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">School</label>
                  <input type="text" value={school.name || '—'} disabled className="lumina-input text-sm w-full opacity-60 cursor-not-allowed" />
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Role</label>
                <input type="text" value={role === 'system_engineer' ? 'System Engineer' : role === 'admin' ? 'Administrator' : role ?? ''} disabled className="lumina-input text-sm w-full opacity-60 cursor-not-allowed capitalize" />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button onClick={handleSaveProfile} disabled={saving} className="lumina-btn-primary text-sm disabled:opacity-50">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : null}
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Users Tab (admin only) */}
        {isAdmin && activeTab === 'users' && (
          <div className="space-y-6 max-w-2xl">
            {/* Create new user */}
            <div className="lumina-card p-6">
              <h2 className="text-lg font-bold text-foreground mb-1">Create Staff Account</h2>
              <p className="text-xs text-muted-foreground mb-4">Add a new user to {school?.name ?? 'your school'}</p>

              {userError && (
                <div className="mb-3 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive flex items-center gap-2">
                  <AlertCircle size={14} />{userError}
                </div>
              )}
              {userSuccess && (
                <div className="mb-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-600 flex items-center gap-2">
                  <Check size={14} />{userSuccess}
                </div>
              )}

              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Full Name</label>
                    <input value={newUser.name} onChange={e => setNewUser(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Thabo Mokoena" className="lumina-input mt-1 text-sm w-full" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Role</label>
                    <select value={newUser.role} onChange={e => setNewUser(p => ({ ...p, role: e.target.value as UserRole }))} className="lumina-input mt-1 text-sm w-full">
                      <option value="admin">Admin</option>
                      <option value="teacher">Teacher</option>
                      <option value="learner">Learner</option>
                      <option value="parent">Parent</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Email</label>
                  <input type="email" value={newUser.email} onChange={e => setNewUser(p => ({ ...p, email: e.target.value }))} placeholder="user@example.com" className="lumina-input mt-1 text-sm w-full" />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Password</label>
                  <input type="password" value={newUser.password} onChange={e => setNewUser(p => ({ ...p, password: e.target.value }))} placeholder="Min 6 characters" className="lumina-input mt-1 text-sm w-full" />
                </div>
                <button onClick={handleCreateUser} disabled={creating} className="lumina-btn-primary text-sm flex items-center gap-2 disabled:opacity-60">
                  {creating ? <><Loader2 size={14} className="animate-spin" /> Creating...</> : <><UserPlus size={14} /> Create Account</>}
                </button>
              </div>
            </div>

            {/* Existing users list */}
            <div className="lumina-card p-6">
              <h2 className="text-sm font-bold text-foreground mb-4">School Users</h2>
              {loadingUsers ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 size={20} className="animate-spin text-primary" />
                </div>
              ) : schoolUsers.length > 0 ? (
                <div className="space-y-2">
                  {schoolUsers.map(u => (
                    <div key={u.id} className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-xs font-bold text-primary">{u.name?.charAt(0)?.toUpperCase()}</span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">{u.name}</p>
                          <p className="text-xs text-muted-foreground">{u.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          u.role === 'admin' ? 'lumina-badge-blue' :
                          u.role === 'system_engineer' ? 'lumina-badge-red' :
                          u.role === 'parent' ? 'lumina-badge-yellow' : 'lumina-badge-green'
                        }`}>{u.role}</span>
                        {u.id !== user?.id && (
                          <button
                            onClick={() => handleDeleteUser(u.id)}
                            disabled={deletingId === u.id}
                            className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                            title="Remove user"
                          >
                            {deletingId === u.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-6">No users found for this school</p>
              )}
            </div>
          </div>
        )}

        {/* Notifications Tab */}
        {activeTab === 'notifications' && (
          <div className="lumina-card p-6 max-w-2xl">
            <h2 className="text-lg font-bold text-foreground mb-1">Notifications</h2>
            <p className="text-sm text-muted-foreground mb-6">Control what notifications you receive</p>

            <div className="space-y-4">
              {notifSaved && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-600">
                  <Check size={14} /> Preferences saved.
                </div>
              )}

              {isAdmin ? (
                /* Admin notification toggles */
                <>
                  {([
                    { key: 'newRegistrations', label: 'New student registrations' },
                    { key: 'paymentUpdates', label: 'Payment updates' },
                    { key: 'pushAnnouncements', label: 'Push notifications for announcements' },
                    { key: 'weeklySummary', label: 'Weekly summary reports' },
                    { key: 'maintenanceAlerts', label: 'System maintenance alerts' },
                  ] as const).map(item => (
                    <div key={item.key} className="flex items-center justify-between p-4 rounded-xl border border-border/50 hover:bg-muted/20 transition-colors">
                      <p className="text-sm font-medium text-foreground">{item.label}</p>
                      <button
                        onClick={() => toggleAdminNotif(item.key)}
                        className={`w-11 h-6 rounded-full relative transition-colors ${adminNotifs[item.key] ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                      >
                        <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${adminNotifs[item.key] ? 'translate-x-5' : 'translate-x-0.5'}`} />
                      </button>
                    </div>
                  ))}
                </>
              ) : (
                /* Learner/parent notification toggles */
                <>
                  {[
                    { label: 'Email Notifications', desc: 'Receive important updates via email', value: emailNotif, set: setEmailNotif, key: 'email' },
                    { label: 'Attendance Alerts', desc: 'Get notified about attendance status', value: attendanceAlerts, set: setAttendanceAlerts, key: 'attendance' },
                    ...(role === 'parent' ? [{ label: 'Payment Reminders', desc: 'Receive reminders for pending fees', value: paymentReminders, set: setPaymentReminders, key: 'payment' }] : []),
                  ].map(item => (
                    <div key={item.key} className="flex items-center justify-between p-4 rounded-xl border border-border/50 hover:bg-muted/20 transition-colors">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{item.label}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.desc}</p>
                      </div>
                      <button
                        onClick={() => item.set(!item.value)}
                        className={`w-11 h-6 rounded-full relative transition-colors ${item.value ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                      >
                        <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${item.value ? 'translate-x-5' : 'translate-x-0.5'}`} />
                      </button>
                    </div>
                  ))}
                </>
              )}

              <button onClick={handleSaveNotifications} className="lumina-btn-primary text-sm mt-2">
                Save Preferences
              </button>
            </div>
          </div>
        )}

        {/* Security Tab */}
        {activeTab === 'security' && (
          <div className="lumina-card p-6 max-w-2xl">
            <h2 className="text-lg font-bold text-foreground mb-1">Security</h2>
            <p className="text-sm text-muted-foreground mb-6">Update your password</p>

            <div className="space-y-4">
              <StatusMsg msg={pwMsg} />
              {isAdmin && (
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Current Password</label>
                  <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className="lumina-input text-sm w-full" placeholder="Enter current password" />
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">New Password</label>
                <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="lumina-input text-sm w-full" placeholder="At least 6 characters" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Confirm Password</label>
                <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className="lumina-input text-sm w-full" placeholder="Re-enter password" />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button onClick={handleChangePassword} disabled={pwSaving || !newPassword} className="lumina-btn-primary text-sm disabled:opacity-50">
                  {pwSaving ? <Loader2 size={14} className="animate-spin" /> : null}
                  {pwSaving ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default UserSettings;
