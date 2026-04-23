import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { Settings, User, Bell, Shield, Palette, UserPlus, Loader2, Trash2, Check, AlertCircle } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { UserRole } from '@/types';

const tabs = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'users', label: 'Users', icon: UserPlus },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'appearance', label: 'Appearance', icon: Palette },
];

type Theme = 'light' | 'dark' | 'system';

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

const AdminSettings = () => {
  const { user, school, signUp } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');

  // ── Profile tab state ──
  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [profilePhone, setProfilePhone] = useState(user?.phone ?? '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ── Users tab state ──
  const [schoolUsers, setSchoolUsers] = useState<{ id: string; name: string; email: string; role: string }[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'admin' as UserRole });
  const [creating, setCreating] = useState(false);
  const [userError, setUserError] = useState('');
  const [userSuccess, setUserSuccess] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // ── Notifications tab state ──
  const defaultNotifs = {
    newRegistrations: true,
    paymentUpdates: true,
    pushAnnouncements: false,
    weeklySummary: true,
    maintenanceAlerts: true,
  };
  const [notifs, setNotifs] = useState(() => {
    try {
      const saved = localStorage.getItem('snet_notif_prefs');
      return saved ? JSON.parse(saved) : defaultNotifs;
    } catch { return defaultNotifs; }
  });
  const [notifSaved, setNotifSaved] = useState(false);

  // ── Security tab state ──
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // ── Appearance tab state ──
  const [theme, setThemeState] = useState<Theme>(() => {
    return (localStorage.getItem('snet_theme') as Theme) || 'light';
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    return localStorage.getItem('snet_sidebar_collapsed') === 'true';
  });

  // Apply theme on mount and changes
  useEffect(() => { applyTheme(theme); }, [theme]);

  // Listen for system theme change when 'system' is selected
  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyTheme('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  // ──────────────── Profile handlers ────────────────
  const handleSaveProfile = async () => {
    if (!user) return;
    setProfileSaving(true);
    setProfileMsg(null);
    const { error } = await supabase
      .from('profiles')
      .update({ name: profileName.trim(), phone: profilePhone.trim() })
      .eq('id', user.id);
    setProfileSaving(false);
    if (error) {
      setProfileMsg({ type: 'error', text: error.message });
    } else {
      setProfileMsg({ type: 'success', text: 'Profile updated successfully.' });
    }
  };

  // ──────────────── Users handlers ────────────────
  const fetchSchoolUsers = useCallback(async () => {
    if (!school?.id) return;
    setLoadingUsers(true);
    const { data } = await supabase
      .from('profiles')
      .select('id, name, email, role')
      .eq('school_id', school.id)
      .order('created_at', { ascending: false });
    setSchoolUsers(data ?? []);
    setLoadingUsers(false);
  }, [school?.id]);

  useEffect(() => {
    if (activeTab === 'users') fetchSchoolUsers();
  }, [activeTab, fetchSchoolUsers]);

  const handleCreateUser = async () => {
    setUserError('');
    setUserSuccess('');
    if (!newUser.name || !newUser.email || !newUser.password) {
      setUserError('All fields are required.');
      return;
    }
    if (newUser.password.length < 6) {
      setUserError('Password must be at least 6 characters.');
      return;
    }
    setCreating(true);
    const result = await signUp(newUser.email, newUser.password, {
      name: newUser.name,
      role: newUser.role,
      schoolId: school?.id,
    });
    if (result.error) {
      setUserError(result.error);
    } else {
      setUserSuccess(`Account created for ${newUser.email}`);
      setNewUser({ name: '', email: '', password: '', role: 'admin' });
      await fetchSchoolUsers();
    }
    setCreating(false);
  };

  const handleDeleteUser = async (id: string) => {
    if (id === user?.id) return;
    setDeletingId(id);
    // Remove profile (auth user cleanup would require admin API / edge function)
    await supabase.from('profiles').delete().eq('id', id);
    setSchoolUsers(prev => prev.filter(u => u.id !== id));
    setDeletingId(null);
  };

  // ──────────────── Security handlers ────────────────
  const handleChangePassword = async () => {
    setPwMsg(null);
    if (!newPw || !confirmPw) {
      setPwMsg({ type: 'error', text: 'Please fill in all fields.' });
      return;
    }
    if (newPw.length < 6) {
      setPwMsg({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setPwSaving(true);

    // Verify current password by re-authenticating
    if (currentPw) {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: user?.email ?? '',
        password: currentPw,
      });
      if (signInErr) {
        setPwSaving(false);
        setPwMsg({ type: 'error', text: 'Current password is incorrect.' });
        return;
      }
    }

    const { error } = await supabase.auth.updateUser({ password: newPw });
    setPwSaving(false);
    if (error) {
      setPwMsg({ type: 'error', text: error.message });
    } else {
      setPwMsg({ type: 'success', text: 'Password updated successfully.' });
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    }
  };

  // ──────────────── Notification handlers ────────────────
  const toggleNotif = (key: string) => {
    setNotifs((prev: Record<string, boolean>) => ({ ...prev, [key]: !prev[key] }));
    setNotifSaved(false);
  };
  const saveNotifs = () => {
    localStorage.setItem('snet_notif_prefs', JSON.stringify(notifs));
    setNotifSaved(true);
  };

  // ──────────────── Appearance handlers ────────────────
  const selectTheme = (t: Theme) => {
    setThemeState(t);
    localStorage.setItem('snet_theme', t);
    applyTheme(t);
  };
  const toggleSidebarPref = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    localStorage.setItem('snet_sidebar_collapsed', String(next));
  };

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

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">Settings</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">Manage your account and preferences</p>
        </div>

        <div className="flex border-b border-border gap-1 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* ═══════ PROFILE TAB ═══════ */}
        {activeTab === 'profile' && (
          <div className="lumina-card p-6 max-w-2xl">
            <h2 className="text-sm font-bold text-foreground mb-4">Profile Information</h2>
            <div className="space-y-4">
              <StatusMsg msg={profileMsg} />
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Full Name</label>
                <input type="text" value={profileName} onChange={e => setProfileName(e.target.value)} className="lumina-input mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Email</label>
                <input type="email" value={user?.email || ''} disabled className="lumina-input mt-1 bg-muted/50 cursor-not-allowed" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Phone</label>
                <input type="tel" value={profilePhone} onChange={e => setProfilePhone(e.target.value)} placeholder="+27..." className="lumina-input mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">School</label>
                <input type="text" value={school?.name || '—'} disabled className="lumina-input mt-1 bg-muted/50 cursor-not-allowed" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Role</label>
                <input type="text" value={user?.role === 'system_engineer' ? 'System Engineer' : user?.role === 'admin' ? 'Administrator' : user?.role ?? ''} disabled className="lumina-input mt-1 bg-muted/50 cursor-not-allowed" />
              </div>
              <button
                onClick={handleSaveProfile}
                disabled={profileSaving}
                className="lumina-btn-primary text-sm flex items-center gap-2 disabled:opacity-60"
              >
                {profileSaving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : 'Save Changes'}
              </button>
            </div>
          </div>
        )}

        {/* ═══════ USERS TAB ═══════ */}
        {activeTab === 'users' && (
          <div className="space-y-6 max-w-2xl">
            {/* Create new user */}
            <div className="lumina-card p-6">
              <h2 className="text-sm font-bold text-foreground mb-1">Create Admin / Staff Account</h2>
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
                    <input value={newUser.name} onChange={e => setNewUser(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Thabo Mokoena" className="lumina-input mt-1" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Role</label>
                    <select value={newUser.role} onChange={e => setNewUser(p => ({ ...p, role: e.target.value as UserRole }))} className="lumina-input mt-1">
                      <option value="">-- Select Role --</option>
                      <option value="admin">Admin</option>
                      <option value="teacher">Teacher</option>
                      <option value="learner">Learner</option>
                      <option value="parent">Parent</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Email</label>
                  <input type="email" value={newUser.email} onChange={e => setNewUser(p => ({ ...p, email: e.target.value }))} placeholder="user@example.com" className="lumina-input mt-1" />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Password</label>
                  <input type="password" value={newUser.password} onChange={e => setNewUser(p => ({ ...p, password: e.target.value }))} placeholder="Min 6 characters" className="lumina-input mt-1" />
                </div>
                <button
                  onClick={handleCreateUser}
                  disabled={creating}
                  className="lumina-btn-primary text-sm flex items-center gap-2 disabled:opacity-60"
                >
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
                          u.role === 'teacher' ? 'lumina-badge-purple' :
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

        {/* ═══════ NOTIFICATIONS TAB ═══════ */}
        {activeTab === 'notifications' && (
          <div className="lumina-card p-6 max-w-2xl">
            <h2 className="text-sm font-bold text-foreground mb-4">Notification Preferences</h2>
            <div className="space-y-4">
              {notifSaved && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-600">
                  <Check size={14} /> Preferences saved.
                </div>
              )}
              {([
                { key: 'newRegistrations', label: 'Email notifications for new student registrations' },
                { key: 'paymentUpdates', label: 'Email notifications for payment updates' },
                { key: 'pushAnnouncements', label: 'Push notifications for announcements' },
                { key: 'weeklySummary', label: 'Weekly summary reports' },
                { key: 'maintenanceAlerts', label: 'System maintenance alerts' },
              ] as const).map(item => (
                <label key={item.key} className="flex items-center gap-3 cursor-pointer group">
                  <div
                    onClick={() => toggleNotif(item.key)}
                    className={`w-9 h-5 rounded-full relative transition-colors cursor-pointer ${
                      notifs[item.key] ? 'bg-primary' : 'bg-muted-foreground/30'
                    }`}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                      notifs[item.key] ? 'translate-x-4' : 'translate-x-0.5'
                    }`} />
                  </div>
                  <span className="text-sm text-foreground">{item.label}</span>
                </label>
              ))}
              <button onClick={saveNotifs} className="lumina-btn-primary text-sm">Save Preferences</button>
            </div>
          </div>
        )}

        {/* ═══════ SECURITY TAB ═══════ */}
        {activeTab === 'security' && (
          <div className="lumina-card p-6 max-w-2xl">
            <h2 className="text-sm font-bold text-foreground mb-4">Change Password</h2>
            <div className="space-y-4">
              <StatusMsg msg={pwMsg} />
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Current Password</label>
                <input type="password" value={currentPw} onChange={e => setCurrentPw(e.target.value)} placeholder="Enter current password" className="lumina-input mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">New Password</label>
                <input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} placeholder="Min 6 characters" className="lumina-input mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Confirm New Password</label>
                <input type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} placeholder="Re-enter new password" className="lumina-input mt-1" />
              </div>
              <button
                onClick={handleChangePassword}
                disabled={pwSaving}
                className="lumina-btn-primary text-sm flex items-center gap-2 disabled:opacity-60"
              >
                {pwSaving ? <><Loader2 size={14} className="animate-spin" /> Updating...</> : 'Update Password'}
              </button>
            </div>
          </div>
        )}

        {/* ═══════ APPEARANCE TAB ═══════ */}
        {activeTab === 'appearance' && (
          <div className="lumina-card p-6 max-w-2xl">
            <h2 className="text-sm font-bold text-foreground mb-4">Appearance</h2>
            <div className="space-y-6">
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Theme</label>
                <div className="flex gap-3">
                  {(['light', 'dark', 'system'] as Theme[]).map(t => (
                    <button
                      key={t}
                      onClick={() => selectTheme(t)}
                      className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors capitalize ${
                        theme === t ? 'border-primary bg-primary/5 text-primary' : 'border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Sidebar</label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <div
                    onClick={toggleSidebarPref}
                    className={`w-9 h-5 rounded-full relative transition-colors cursor-pointer ${
                      sidebarCollapsed ? 'bg-primary' : 'bg-muted-foreground/30'
                    }`}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                      sidebarCollapsed ? 'translate-x-4' : 'translate-x-0.5'
                    }`} />
                  </div>
                  <span className="text-sm text-foreground">Collapse sidebar by default on desktop</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminSettings;
