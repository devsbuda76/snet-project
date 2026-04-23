import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { UserRole, User, School } from '@/types';
import { supabase } from '@/lib/supabase';
import type { Session } from '@supabase/supabase-js';

interface ViewAsState {
  role: UserRole;
  school: School | null;
  user: User | null;
}

interface AuthContextType {
  user: User | null;
  role: UserRole;
  school: School | null;
  isAuthenticated: boolean;
  loading: boolean;
  /** The real role before any impersonation */
  realRole: UserRole;
  /** Active impersonation state (system_engineer only) */
  viewAs: ViewAsState | null;
  /** Start impersonating a role+school */
  startViewAs: (role: UserRole, school: School, targetUser?: User | null) => void;
  /** Stop impersonating */
  stopViewAs: () => void;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, meta: { name: string; phone?: string; role: UserRole; schoolId?: string }) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewAs, setViewAs] = useState<ViewAsState | null>(null);

  const realRole: UserRole = user?.role ?? 'learner';
  // If impersonating, expose the impersonated role; otherwise the real one
  const role: UserRole = viewAs?.role ?? realRole;
  const isAuthenticated = !!user;

  // Expose impersonated school if active, otherwise the real school
  const activeSchool = viewAs?.school ?? school;

  const startViewAs = useCallback((r: UserRole, s: School, targetUser?: User | null) => {
    if (realRole !== 'system_engineer') return; // Only system engineers can impersonate
    setViewAs({ role: r, school: s, user: targetUser ?? null });
  }, [realRole]);

  const stopViewAs = useCallback(() => {
    setViewAs(null);
  }, []);

  /* ── Fetch profile + school from Supabase ── */
  const loadProfile = useCallback(async (session: Session | null) => {
    if (!session?.user) {
      setUser(null);
      setSchool(null);
      setLoading(false);
      return;
    }

    console.log('[Auth] loadProfile called for:', { userId: session.user.id, meta: session.user.user_metadata });

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle();

    console.log('[Auth] Profile query result:', { profile: { id: profile?.id, email: profile?.email, role: profile?.role }, error: error?.message });

    if (error || !profile) {
      // Profile missing — try to auto-create from user metadata
      const meta = session.user.user_metadata ?? {};
      let schoolId = meta.school_id ?? null;

      // Validate school_id exists if provided
      if (schoolId) {
        const { data: school } = await supabase
          .from('schools')
          .select('id')
          .eq('id', schoolId)
          .single();
        if (!school) schoolId = null; // School doesn't exist, set to null
      }

      const { data: created, error: createErr } = await supabase
        .from('profiles')
        .upsert({
          id: session.user.id,
          name: meta.name ?? '',
          email: session.user.email ?? '',
          phone: meta.phone ?? '',
          role: meta.role ?? 'learner',
          school_id: schoolId,
        }, { onConflict: 'id' })
        .select()
        .single();

      if (createErr || !created) {
        console.warn('[Auth] Could not load or create profile:', error?.message || createErr?.message);
        setUser(null);
        setSchool(null);
        setLoading(false);
        return;
      }

      // Use the freshly created profile
      Object.assign(profile ?? {}, created);
      return loadProfile(session);
    }

    // Build user object
    const u: User = {
      id: profile.id,
      name: profile.name ?? '',
      email: profile.email ?? session.user.email ?? '',
      role: profile.role as UserRole,
      phone: profile.phone ?? '',
      schoolId: profile.school_id ?? undefined,
    };
    
    console.log('[Auth] Loaded profile:', { id: u.id, email: u.email, role: u.role, dbRole: profile.role });

    // Fetch the school if the user has one
    if (profile.school_id) {
      const { data: s } = await supabase
        .from('schools')
        .select('*')
        .eq('id', profile.school_id)
        .single();

      if (s) {
        const schoolObj: School = {
          id: s.id,
          name: s.name,
          code: s.code ?? '',
          type: s.type as School['type'],
          province: s.province ?? '',
          city: s.city ?? '',
          logo: s.logo ?? '',
          address: s.address ?? undefined,
          postalCode: s.postal_code ?? undefined,
          phone: s.phone ?? undefined,
          email: s.email ?? undefined,
          website: s.website ?? undefined,
          registrationNumber: s.registration_number ?? undefined,
          principalName: s.principal_name ?? undefined,
          logoUrl: s.logo_url ?? undefined,
        };
        setSchool(schoolObj);
        u.school = schoolObj.name;
      }
    } else {
      setSchool(null);
    }

    setUser(u);

    // Auto-link any unlinked students when a parent logs in
    if (profile.role === 'parent' && profile.email) {
      try {
        const { data: unlinked } = await supabase
          .from('students')
          .select('id')
          .ilike('parent_email', profile.email)
          .is('parent_id', null);
        if (unlinked && unlinked.length > 0) {
          console.log('[Auth] Auto-linking', unlinked.length, 'students to parent on login:', profile.id);
          await supabase
            .from('students')
            .update({ parent_id: session.user.id })
            .ilike('parent_email', profile.email)
            .is('parent_id', null);
        }
      } catch (err) {
        console.warn('[Auth] Auto-link on login failed:', err);
      }
    }

    setLoading(false);
  }, []);

  /* ── Listen to auth state changes (real-time) ── */
  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error && error.message?.includes('Refresh Token Not Found')) {
        console.warn('[Auth] Session refresh failed - clearing invalid session');
        setUser(null);
        setSchool(null);
        setLoading(false);
      } else {
        loadProfile(session);
      }
    }).catch(err => {
      console.error('[Auth] Failed to get session:', err);
      setUser(null);
      setSchool(null);
      setLoading(false);
    });

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      loadProfile(session);
    });

    return () => subscription.unsubscribe();
  }, [loadProfile]);

  /* ── Sign In ── */
  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  };

  /* ── Sign Up ── */
  const signUp = async (
    email: string,
    password: string,
    meta: { name: string; phone?: string; role: UserRole; schoolId?: string },
  ): Promise<{ error?: string }> => {
    console.log('[Auth] SignUp called with role:', meta.role, 'full meta:', meta);

    // Check if email already has a profile (meaning auth account exists)
    console.log('[Auth] Checking if email already has a registered profile');
    const { data: existingProfiles } = await supabase
      .from('profiles')
      .select('id, role, email')
      .eq('email', email.toLowerCase());
    
    if (existingProfiles && existingProfiles.length > 0) {
      const existing = existingProfiles[0];
      console.warn('[Auth] Email already has a profile as:', existing.role);
      return { error: `This email is already registered as a ${existing.role}. Please sign in instead or use a different email.` };
    }

    console.log('[Auth] Email is free to register. Checking for pending students with this parent_email...');
    // If parent, check if there are unlinked students waiting for this email
    if (meta.role === 'parent') {
      const { data: pendingStudents } = await supabase
        .from('students')
        .select('id, name, parent_email')
        .eq('parent_email', email.toLowerCase())
        .is('parent_id', null);
      if (pendingStudents && pendingStudents.length > 0) {
        console.log('[Auth] Found pending students for this parent email:', pendingStudents.length);
      }
    }

    // Validate school_id exists if provided
    let schoolId = meta.schoolId ?? null;
    if (schoolId) {
      const { data: school } = await supabase
        .from('schools')
        .select('id')
        .eq('id', schoolId)
        .single();
      if (!school) schoolId = null; // School doesn't exist, set to null
    }

    // Pass user metadata so the DB trigger can create the profile row automatically.
    // This avoids the 401 when email confirmation is enabled.
    const authMetadata = {
      name: meta.name,
      phone: meta.phone ?? '',
      role: meta.role,
      school_id: schoolId,
    };
    console.log('[Auth] Sending to auth.signUp with email:', email);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: authMetadata,
      },
    });
    console.log('[Auth] SignUp auth response:', { 
      email,
      userId: data.user?.id, 
      sessionExists: !!data.session,
      error: error?.message, 
      returnedMeta: data.user?.user_metadata 
    });

    if (error) {
      console.error('[Auth] SignUp error:', error.message);
      // Provide more helpful message for "already registered" error
      if (error.message?.includes('already registered') || error.message?.includes('already exists')) {
        return { error: 'This email is already registered. Please sign in instead or use a different email.' };
      }
      return { error: error.message };
    }
    if (!data.user) return { error: 'Signup failed — no user returned.' };

    // If registering as parent, link any existing students
    // Do this regardless of whether session exists or not
    if (meta.role === 'parent') {
      console.log('[Auth] Parent registration - attempting to link students with parent_email:', email);
      try {
        // Use ILIKE for case-insensitive comparison
        const { data: students, error: queryError } = await supabase
          .from('students')
          .select('id, name, parent_email')
          .ilike('parent_email', email)
          .is('parent_id', null);
        
        if (queryError) {
          console.warn('[Auth] Query students error:', queryError.message);
        } else {
          console.log('[Auth] Query result - Found students:', {
            count: students?.length ?? 0,
            emails: students?.map(s => s.parent_email) ?? [],
          });
          
          if (students && students.length > 0) {
            console.log('[Auth] Updating students to link parent:', { 
              parentId: data.user.id,
              studentsCount: students.length,
              studentIds: students.map(s => s.id),
            });
            
            const { error: linkError } = await supabase
              .from('students')
              .update({ parent_id: data.user.id })
              .ilike('parent_email', email)
              .is('parent_id', null);
            
            if (linkError) {
              console.warn('[Auth] Could not link students:', {
                message: linkError.message,
                code: linkError.code,
                details: linkError.details,
              });
            } else {
              console.log('[Auth] Successfully linked', students.length, 'students to new parent:', {
                parentId: data.user.id,
                studentIds: students.map(s => s.id),
              });
            }
          } else {
            console.log('[Auth] No unlinked students found for this parent email');
          }
        }
      } catch (err) {
        console.warn('[Auth] Exception during student linking:', err);
      }
    }

    // If the session exists (email confirmation disabled), load profile.
    // The trigger already created the profile with the correct role from metadata.
    if (data.session) {
      console.log('[Auth] Session exists, waiting for trigger to complete...');
      // Wait longer for trigger to execute
      await new Promise(resolve => setTimeout(resolve, 1000)); 
      console.log('[Auth] Loading profile after trigger...');
      await loadProfile(data.session);
      return {};
    }

    console.log('[Auth] No session - email confirmation likely required. User should check email:', email);
    return {};
  };

  /* ── Sign Out ── */
  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSchool(null);
  };

  return (
    <AuthContext.Provider value={{ user: viewAs?.user ?? user, role, school: activeSchool, isAuthenticated, loading, realRole, viewAs, startViewAs, stopViewAs, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
