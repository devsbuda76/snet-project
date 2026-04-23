import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { FormModal, type FormField } from '@/components/shared/FormModal';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useSchools } from '@/hooks/useSchools';
import { supabase } from '@/lib/supabase';
import { Users, Eye, EyeOff, Building2, Loader2, Plus, Edit2, Lock, Copy, Check, Trash2, Link2 } from 'lucide-react';
import type { School, UserRole } from '@/types';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';

interface ProfileRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  schoolId: string;
  schoolName: string;
  createdAt: string;
}

const ROLE_OPTIONS = [
  { label: 'Learner', value: 'learner' },
  { label: 'Parent', value: 'parent' },
  { label: 'Teacher', value: 'teacher' },
  { label: 'Admin', value: 'admin' },
  { label: 'System Engineer', value: 'system_engineer' },
];

const profileFields: FormField[] = [
  { key: 'name', label: 'Full Name', required: true, placeholder: 'e.g. John Doe' },
  { key: 'email', label: 'Email', type: 'email', required: true, placeholder: 'john@example.com' },
  { key: 'phone', label: 'Phone', placeholder: '+27...' },
];

const AdminProfiles = () => {
  const { school, role, realRole, startViewAs } = useAuth();
  const navigate = useNavigate();
  const { schools: allSchools } = useSchools();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('');
  const [viewing, setViewing] = useState<ProfileRow | null>(null);
  const [viewingLinkedStudents, setViewingLinkedStudents] = useState<{ id: string; name: string; email: string; grade: string; parent_email: string; parent_id: string | null }[]>([]);
  const [linkingStudents, setLinkingStudents] = useState(false);
  const [expandedProfiles, setExpandedProfiles] = useState(false);

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingRole, setEditingRole] = useState<UserRole | null>(null);
  const [formInit, setFormInit] = useState<Record<string, unknown>>({ name: '', email: '', phone: '' });

  // Password modal
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordUserId, setPasswordUserId] = useState<string | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [copied, setCopied] = useState(false);

  // Delete modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingProfile, setDeletingProfile] = useState<ProfileRow | null>(null);
  const [securityCode, setSecurityCode] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteMode, setDeleteMode] = useState<'delete' | 'password_reset'>('delete');

  // Check current role (impersonated or actual) — only system engineers allowed
  const isSystemEngineer = role === 'system_engineer';

  // Restrict access — only system engineers can view/manage profiles
  useEffect(() => {
    if (!isSystemEngineer) {
      console.warn('[AdminProfiles] Non-system-engineer tried to access profiles page');
      navigate('/admin');
    }
  }, [isSystemEngineer, navigate]);

  const [allSchoolNames, setAllSchoolNames] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    if (isSystemEngineer) {
      supabase.from('schools').select('id, name').order('name').then(({ data }) => {
        if (data) setAllSchoolNames(data);
      });
    }
  }, [isSystemEngineer]);

  const fetchProfiles = useCallback(async () => {
    setLoading(true);

    let query = supabase.from('profiles').select('id, name, email, phone, role, school_id, created_at');
    
    // Admin sees only their school; system engineer sees all
    if (!isSystemEngineer && school?.id) {
      console.log('[AdminProfiles] Fetching profiles for school:', school.id);
      query = query.eq('school_id', school.id);
    } else {
      console.log('[AdminProfiles] Fetching ALL profiles (system engineer mode)');
    }

    const { data: profilesData, error: fetchError } = await query.order('created_at', { ascending: false });
    
    if (fetchError) {
      console.error('[AdminProfiles] Fetch error:', fetchError);
      setProfiles([]);
      setLoading(false);
      return;
    }
    
    if (!profilesData) { 
      console.log('[AdminProfiles] No data returned');
      setProfiles([]); 
      setLoading(false); 
      return; 
    }

    console.log('[AdminProfiles] Fetched profiles:', profilesData.length);

    // Fetch schools for names
    const schoolIds = [...new Set((profilesData ?? []).map((p: any) => p.school_id).filter(Boolean))];
    let schoolMap = new Map<string, string>();
    if (schoolIds.length > 0) {
      const { data: schools } = await supabase.from('schools').select('id, name').in('id', schoolIds);
      if (schools) schools.forEach(s => schoolMap.set(s.id, s.name));
    }

    const mapped: ProfileRow[] = profilesData.map((p: any) => ({
      id: p.id,
      name: p.name || '',
      email: p.email || '',
      phone: p.phone || '',
      role: p.role,
      schoolId: p.school_id || '',
      schoolName: schoolMap.get(p.school_id) || '—',
      createdAt: p.created_at || '',
    }));

    console.log('[AdminProfiles] Mapped profiles:', { count: mapped.length, roles: mapped.map(p => p.role) });
    setProfiles(mapped);
    setLoading(false);
  }, [school?.id, isSystemEngineer]);

  useEffect(() => { 
    fetchProfiles();
    
    // Subscribe to real-time changes - use unique channel based on role
    const channelName = `profiles-${isSystemEngineer ? 'all' : school?.id || 'none'}`;
    console.log('[AdminProfiles] Setting up real-time subscription:', channelName);
    
    const subscription = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'profiles',
        },
        (payload) => {
          console.log('[AdminProfiles] Real-time update received:', {
            eventType: payload.eventType,
            profileId: (payload.new as any)?.id || (payload.old as any)?.id,
            schoolId: (payload.new as any)?.school_id,
          });
          // Refresh all profiles immediately
          fetchProfiles();
        }
      )
      .subscribe((status) => {
        console.log('[AdminProfiles] Subscription status:', status);
      });

    return () => {
      console.log('[AdminProfiles] Cleaning up subscription');
      subscription.unsubscribe();
    };
  }, [fetchProfiles, isSystemEngineer, school?.id]);

  const filtered = useMemo(() => profiles.filter(p => {
    const q = search.toLowerCase();
    const matchesSearch = !q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q);
    const matchesRole = !roleFilter || p.role === roleFilter;
    const matchesSchool = !schoolFilter || p.schoolId === schoolFilter;
    return matchesSearch && matchesRole && matchesSchool;
  }), [profiles, search, roleFilter, schoolFilter]);

  // Fetch linked students when viewing a parent profile
  const viewProfile = async (p: ProfileRow) => {
    setViewing(p);
    setViewingLinkedStudents([]);
    
    if (p.role === 'parent') {
      // Get students linked by parent_id
      const { data: linked } = await supabase
        .from('students')
        .select('id, name, email, grade, parent_email, parent_id')
        .eq('parent_id', p.id);
      
      // Get students with matching parent_email but not yet linked
      const { data: pending } = await supabase
        .from('students')
        .select('id, name, email, grade, parent_email, parent_id')
        .ilike('parent_email', p.email)
        .is('parent_id', null);
      
      const allStudents = [...(linked ?? []), ...(pending ?? [])];
      console.log('[AdminProfiles] Parent students:', { 
        linked: linked?.length ?? 0, 
        pending: pending?.length ?? 0, 
        parentId: p.id, 
        parentEmail: p.email 
      });
      setViewingLinkedStudents(allStudents);
    }
  };

  // Manual link: link a student to a parent
  const manualLinkStudent = async (studentId: string, parentId: string) => {
    setLinkingStudents(true);
    const { error } = await supabase
      .from('students')
      .update({ parent_id: parentId })
      .eq('id', studentId);
    
    if (error) {
      console.error('[AdminProfiles] Manual link error:', error);
    } else {
      console.log('[AdminProfiles] Manually linked student', studentId, 'to parent', parentId);
      // Refresh the linked students list
      if (viewing) await viewProfile(viewing);
    }
    setLinkingStudents(false);
  };

  // Link ALL unlinked students with matching email to this parent
  const linkAllPendingStudents = async (parentId: string, parentEmail: string) => {
    setLinkingStudents(true);
    const { error, count } = await supabase
      .from('students')
      .update({ parent_id: parentId })
      .ilike('parent_email', parentEmail)
      .is('parent_id', null);
    
    if (error) {
      console.error('[AdminProfiles] Link all error:', error);
    } else {
      console.log('[AdminProfiles] Linked all pending students. Count:', count);
      if (viewing) await viewProfile(viewing);
    }
    setLinkingStudents(false);
  };

  const openEdit = (p: ProfileRow) => {
    setEditingId(p.id);
    setEditingRole(p.role);
    setFormInit({ 
      name: p.name, 
      email: p.email, 
      phone: p.phone,
      ...(isSystemEngineer && { school_id: p.schoolId })
    });
    setEditOpen(true);
  };

  const handleEditProfile = async (data: Record<string, unknown>) => {
    if (!editingId) return;
    console.log('[AdminProfiles] Updating profile:', { editingId, data, isSystemEngineer });
    
    const updatePayload: Record<string, unknown> = {
      name: data.name,
      email: data.email,
      phone: data.phone,
    };

    // System engineers can also update the school_id to link profiles to schools
    if (isSystemEngineer && data.school_id) {
      updatePayload.school_id = data.school_id || null;
      console.log('[AdminProfiles] System engineer linking profile to school:', { profileId: editingId, schoolId: data.school_id });
    }

    const { error } = await supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', editingId);
    
    if (error) {
      console.error('[AdminProfiles] Edit error:', error);
      throw new Error(`Failed to update: ${error.message}`);
    }
    
    console.log('[AdminProfiles] Profile updated successfully, immediately updating local state...');
    // Immediately update local state
    setProfiles(prev => prev.map(p => 
      p.id === editingId 
        ? { 
            ...p, 
            name: String(data.name), 
            email: String(data.email), 
            phone: String(data.phone),
            schoolId: isSystemEngineer && data.school_id ? String(data.school_id) : p.schoolId,
          }
        : p
    ));
    
    // Then refresh from server to ensure consistency
    console.log('[AdminProfiles] Fetching latest profiles from server...');
    await fetchProfiles();
    console.log('[AdminProfiles] Edit complete, modal should close now');
  };

  const openPasswordReset = (p: ProfileRow) => {
    setDeletingProfile(p);
    setSecurityCode('');
    setDeleteError('');
    setDeleteMode('password_reset');
    setDeleteModalOpen(true);
  };

  const handlePasswordResetAuth = async () => {
    if (!deletingProfile) return;
    
    if (securityCode !== '20011') {
      setDeleteError('Invalid security code');
      return;
    }

    try {
      setPasswordUserId(deletingProfile.id);
      const newPassword = Math.random().toString(36).slice(-12);
      setGeneratedPassword(newPassword);
      setPasswordVisible(false);
      setCopied(false);
      setPasswordModalOpen(true);
      setDeleteModalOpen(false);
      setDeleteError('');
    } catch (err) {
      setDeleteError('Failed to open password modal');
    }
  };

  const handleResetPassword = async () => {
    if (!passwordUserId) return;
    const { error } = await supabase.auth.admin.updateUserById(passwordUserId, {
      password: generatedPassword,
    });
    if (error) throw new Error(error.message);
    setPasswordModalOpen(false);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const openDeleteModal = (p: ProfileRow) => {
    setDeletingProfile(p);
    setSecurityCode('');
    setDeleteError('');
    setDeleteMode('delete');
    setDeleteModalOpen(true);
  };

  const handleDeleteProfile = async () => {
    if (!deletingProfile) return;

    // System engineer requires security code
    if (isSystemEngineer && securityCode !== '20011') {
      setDeleteError('Invalid security code');
      return;
    }

    try {
      console.log('[AdminProfiles] Deleting profile:', deletingProfile.id, deletingProfile.role);
      
      if (isSystemEngineer) {
        // Use server-side function that deletes both profile + auth user
        console.log('[AdminProfiles] Calling delete_user_completely for:', deletingProfile.id);
        const { error: rpcError } = await supabase.rpc('delete_user_completely', {
          target_user_id: deletingProfile.id,
        });
        if (rpcError) {
          console.error('[AdminProfiles] delete_user_completely error:', rpcError);
          setDeleteError(`Delete failed: ${rpcError.message}`);
          return;
        }
      } else {
        // Non-system-engineer: just delete the profile row
        if (deletingProfile.role === 'parent') {
          await supabase
            .from('students')
            .update({ parent_id: null })
            .eq('parent_id', deletingProfile.id);
        }
        const { error: profileError } = await supabase
          .from('profiles')
          .delete()
          .eq('id', deletingProfile.id);
        if (profileError) {
          console.error('[AdminProfiles] Profile delete error:', profileError);
          setDeleteError(`Delete failed: ${profileError.message}`);
          return;
        }
      }

      console.log('[AdminProfiles] Profile deleted successfully');
      
      // Immediately remove from local state
      setProfiles(profiles.filter(p => p.id !== deletingProfile.id));
      
      setDeleteModalOpen(false);
      setDeleteError('');
      setDeletingProfile(null);
      setSecurityCode('');
    } catch (err) {
      console.error('[AdminProfiles] Delete exception:', err);
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete profile');
    }
  };

  const handleViewAsUser = (p: ProfileRow) => {
    // Find the school object for this user
    const targetSchool = allSchools.find(s => s.id === p.schoolId) ?? {
      id: p.schoolId,
      name: p.schoolName || 'Unknown School',
      code: '',
      type: 'primary' as School['type'],
      province: '',
      city: '',
      logo: '',
    };
    const targetUser = {
      id: p.id,
      name: p.name,
      email: p.email,
      role: p.role,
      phone: p.phone,
      schoolId: p.schoolId,
      school: p.schoolName,
    };
    startViewAs(p.role, targetSchool, targetUser);
    // Navigate to the appropriate dashboard
    if (p.role === 'admin') navigate('/admin');
    else if (p.role === 'parent') navigate('/parent');
    else if (p.role === 'learner') navigate('/learner');
    else navigate('/admin');
  };

  const roleCounts = useMemo(() => {
    return ROLE_OPTIONS.reduce((acc, role) => {
      acc[role.value] = profiles.filter(p => p.role === role.value).length;
      return acc;
    }, {} as Record<string, number>);
  }, [profiles]);

  // Access guard — must be AFTER all hooks to avoid "fewer hooks" error
  if (!isSystemEngineer) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-96">
          <div className="w-full max-w-md">
            <div className="bg-gradient-to-br from-destructive/5 to-destructive/10 border border-destructive/20 rounded-lg p-8 shadow-sm">
              <div className="flex justify-center mb-6">
                <div className="bg-destructive/10 p-4 rounded-full">
                  <Lock className="w-8 h-8 text-destructive" />
                </div>
              </div>
              <h1 className="text-2xl font-bold text-foreground text-center mb-2">
                Access Restricted
              </h1>
              <p className="text-muted-foreground text-center mb-2 text-sm">
                This section is reserved for System Engineers only.
              </p>
              <p className="text-muted-foreground text-center mb-6 text-xs">
                You don't have the required permissions to manage user profiles across all schools.
              </p>
              <div className="h-px bg-destructive/10 mb-6"></div>
              <button 
                onClick={() => navigate('/admin')} 
                className="w-full lumina-btn-primary flex items-center justify-center gap-2 py-2"
              >
                Return to Dashboard
              </button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">Profile Management</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">
            Manage all profiles across all schools
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard title="Total Profiles" value={profiles.length} icon={Users} />
          <StatCard title="Learners" value={roleCounts['learner'] ?? 0} icon={Users} />
          <StatCard title="Parents" value={roleCounts['parent'] ?? 0} icon={Users} />
          <StatCard title="Teachers" value={roleCounts['teacher'] ?? 0} icon={Users} />
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Search profiles..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="lumina-input flex-1"
          />
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            className="lumina-input sm:w-44"
          >
            <option value="">All Roles</option>
            {ROLE_OPTIONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          {isSystemEngineer && allSchoolNames.length > 0 && (
            <select
              value={schoolFilter}
              onChange={e => setSchoolFilter(e.target.value)}
              className="lumina-input sm:w-44"
            >
              <option value="">All Schools</option>
              {allSchoolNames.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </div>

        {/* Data Table */}
        <DataTable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by name or email..."
          columns={[
            { key: 'name', header: 'Name', render: (p) => (
              <div>
                <span className="font-medium text-foreground">{p.name || '—'}</span>
                <span className="block text-xs text-muted-foreground">{p.email}</span>
              </div>
            )},
            { key: 'phone', header: 'Phone', render: (p) => <span className="text-sm text-foreground">{p.phone || '—'}</span> },
            { key: 'role', header: 'Role', render: (p) => (
              <span className="px-2 py-1 rounded text-xs font-medium bg-primary/10 text-primary">{p.role}</span>
            )},
            ...(isSystemEngineer ? [{
              key: 'school' as keyof ProfileRow, header: 'School', render: (p: ProfileRow) => (
                <span className="lumina-badge-blue text-xs">{p.schoolName}</span>
              ),
            }] : []),
            { key: 'createdAt', header: 'Joined', render: (p) => <span className="text-xs text-muted-foreground">{p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-ZA') : '—'}</span> },
            { key: 'actions' as keyof ProfileRow, header: '', render: (p) => (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => viewProfile(p)}
                  className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                  title="View details"
                >
                  <Eye size={14} />
                </button>
                {isSystemEngineer && p.role !== 'system_engineer' && (
                  <button
                    onClick={() => handleViewAsUser(p)}
                    className="p-1.5 rounded-md hover:bg-amber-500/10 text-muted-foreground hover:text-amber-600 transition-colors"
                    title="View as this user"
                  >
                    <EyeOff size={14} />
                  </button>
                )}
                <button
                  onClick={() => openEdit(p)}
                  className="p-1.5 rounded-md hover:bg-blue-500/10 text-muted-foreground hover:text-blue-600 transition-colors"
                  title="Edit profile"
                >
                  <Edit2 size={14} />
                </button>
                {isSystemEngineer && (
                  <button
                    onClick={() => openPasswordReset(p)}
                    className="p-1.5 rounded-md hover:bg-amber-500/10 text-muted-foreground hover:text-amber-600 transition-colors"
                    title="Reset password"
                  >
                    <Lock size={14} />
                  </button>
                )}
                <button
                  onClick={() => openDeleteModal(p)}
                  className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                  title="Delete profile"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )},
          ]}
          data={expandedProfiles ? filtered : filtered.slice(0, 8)}
        />

        {/* See More/See Less Button */}
        {filtered.length > 8 && (
          <div className="flex justify-center pt-4">
            <button
              onClick={() => setExpandedProfiles(!expandedProfiles)}
              className="lumina-btn-ghost text-sm px-6 py-2"
            >
              {expandedProfiles ? 'See Less' : `See More (${filtered.length - 8} more)`}
            </button>
          </div>
        )}
      </div>

      {/* View Profile Details Dialog */}
      <Dialog open={!!viewing} onOpenChange={v => !v && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewing?.name || 'Profile'}</DialogTitle>
            <DialogDescription>{viewing?.role}</DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <Detail label="Full Name" value={viewing.name} />
                <Detail label="Email" value={viewing.email} />
                <Detail label="Phone" value={viewing.phone} />
                <Detail label="Role" value={viewing.role} />
                <Detail label="School" value={viewing.schoolName} />
                <Detail label="Joined" value={viewing.createdAt ? new Date(viewing.createdAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'} />
              </div>

              {/* Show linked students for parent profiles */}
              {viewing.role === 'parent' && (
                <div className="pt-2 border-t border-border/50">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                      <Link2 size={14} className="text-primary" /> Linked Students
                    </h3>
                    {viewingLinkedStudents.some(s => !s.parent_id) && (
                      <button
                        onClick={() => linkAllPendingStudents(viewing.id, viewing.email)}
                        disabled={linkingStudents}
                        className="lumina-btn-primary text-xs py-1 px-2"
                      >
                        {linkingStudents ? <Loader2 size={12} className="animate-spin" /> : <Link2 size={12} />}
                        Link All
                      </button>
                    )}
                  </div>
                  {viewingLinkedStudents.length > 0 ? (
                    <div className="space-y-2">
                      {viewingLinkedStudents.map(s => (
                        <div key={s.id} className={`flex items-center justify-between p-2.5 rounded-lg border ${s.parent_id ? 'border-green-200 bg-green-50/50' : 'border-amber-200 bg-amber-50/50'}`}>
                          <div>
                            <p className="text-sm font-medium text-foreground">{s.name}</p>
                            <p className="text-xs text-muted-foreground">
                              Grade {s.grade} &middot; {s.email}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              parent_email: {s.parent_email}
                            </p>
                          </div>
                          {s.parent_id ? (
                            <span className="text-[10px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">LINKED</span>
                          ) : (
                            <button
                              onClick={() => manualLinkStudent(s.id, viewing.id)}
                              disabled={linkingStudents}
                              className="lumina-btn-primary text-xs py-1 px-2 flex items-center gap-1"
                            >
                              {linkingStudents ? <Loader2 size={12} className="animate-spin" /> : <Link2 size={12} />}
                              Link
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground py-2">No students found with this parent's email.</p>
                  )}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button onClick={() => setViewing(null)} className="lumina-btn-ghost text-sm">Close</button>
                {isSystemEngineer && viewing.role !== 'system_engineer' && (
                  <button
                    onClick={() => { setViewing(null); handleViewAsUser(viewing); }}
                    className="lumina-btn-secondary text-sm flex items-center gap-1"
                  >
                    <Eye size={14} /> View As User
                  </button>
                )}
                <button
                  onClick={() => { setViewing(null); openEdit(viewing); }}
                  className="lumina-btn-primary text-sm"
                >
                  <Edit2 size={14} /> Edit Profile
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Profile Modal */}
      <FormModal
        open={editOpen}
        onClose={() => { setEditOpen(false); setEditingRole(null); }}
        title="Edit Profile"
        fields={
          isSystemEngineer && allSchoolNames.length > 0
            ? [
                { key: 'name', label: 'Full Name', required: true, placeholder: 'e.g. John Doe' },
                { key: 'email', label: 'Email', type: 'email', required: true, placeholder: 'john@example.com' },
                { key: 'phone', label: 'Phone', placeholder: '+27...' },
                {
                  key: 'school_id',
                  label: 'School',
                  type: 'select',
                  options: [
                    { label: '— No School —', value: '' },
                    ...allSchoolNames.map(s => ({ label: s.name, value: s.id })),
                  ],
                },
              ]
            : profileFields
        }
        initial={formInit}
        onSubmit={handleEditProfile}
      />

      {/* Password Reset Modal (System Engineer Only) */}
      <Dialog open={passwordModalOpen} onOpenChange={setPasswordModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>Generate a new temporary password for this user</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Generated Password</label>
              <div className="relative mt-2">
                <input
                  type={passwordVisible ? 'text' : 'password'}
                  value={generatedPassword}
                  readOnly
                  className="lumina-input pr-20"
                />
                <button
                  type="button"
                  onClick={() => setPasswordVisible(!passwordVisible)}
                  className="absolute right-8 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {passwordVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
                <button
                  type="button"
                  onClick={copyToClipboard}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 hover:bg-muted rounded"
                  title="Copy password"
                >
                  {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                </button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">This temporary password should be sent to the user securely. They should change it on first login.</p>
          </div>
          <DialogFooter>
            <button onClick={() => setPasswordModalOpen(false)} className="lumina-btn-ghost text-sm">
              Cancel
            </button>
            <button onClick={handleResetPassword} className="lumina-btn-primary text-sm">
              <Lock size={14} /> Apply Password
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete/Security Code Modal */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {deleteMode === 'password_reset' ? 'Reset Password - Security Verification' : 'Delete Profile'}
            </DialogTitle>
            <DialogDescription>
              {deleteMode === 'password_reset'
                ? 'Enter the security code to proceed with password reset'
                : 'Are you sure you want to delete this profile? This action cannot be undone.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {deletingProfile && (
              <div className="p-3 rounded-lg bg-muted/50 border border-muted">
                <p className="text-sm font-medium text-foreground">{deletingProfile.name}</p>
                <p className="text-xs text-muted-foreground">{deletingProfile.email}</p>
              </div>
            )}
            {isSystemEngineer && (deleteMode === 'password_reset' || deleteMode === 'delete') ? (
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Security Code</label>
                <input
                  type="password"
                  value={securityCode}
                  onChange={e => setSecurityCode(e.target.value)}
                  placeholder="Enter 5-digit security code"
                  className="lumina-input mt-2"
                  maxLength={5}
                />
              </div>
            ) : (
              deleteMode === 'delete' && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                  <p className="text-sm text-destructive font-medium">⚠️ This action cannot be undone</p>
                </div>
              )
            )}
            {deleteError && (
              <p className="text-sm text-destructive font-medium">{deleteError}</p>
            )}
          </div>
          <DialogFooter>
            <button onClick={() => setDeleteModalOpen(false)} className="lumina-btn-ghost text-sm">
              Cancel
            </button>
            <button
              onClick={deleteMode === 'password_reset' ? handlePasswordResetAuth : handleDeleteProfile}
              className={deleteMode === 'password_reset' ? 'lumina-btn-primary text-sm' : 'lumina-btn-destructive text-sm'}
            >
              {deleteMode === 'password_reset' ? 'Verify & Reset Password' : 'Delete Profile'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

function Detail({ label, value }: { label: string; value?: string | number }) {
  return (
    <div>
      <span className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em]">{label}</span>
      <span className="mt-0.5 block text-foreground">{value || '—'}</span>
    </div>
  );
}

export default AdminProfiles;
