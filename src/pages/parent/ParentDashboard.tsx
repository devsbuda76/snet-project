import { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/shared/StatCard';
import { AnnouncementFeed } from '@/components/shared/AnnouncementFeed';
import { useAuth } from '@/contexts/AuthContext';
import { useAnnouncements } from '@/hooks/useAdminData';
import { supabase } from '@/lib/supabase';
import { BarChart3, CalendarDays, CreditCard, TrendingUp, Loader2, Edit2, Save, X } from 'lucide-react';
import type { Student, Payment } from '@/types';

function mapStudent(r: Record<string, unknown>): Student {
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    grade: String(r.grade ?? ''),
    status: r.status as Student['status'],
    attendance: Number(r.attendance ?? 0),
    averageGrade: Number(r.average_grade ?? 0),
    lastLogin: String(r.last_login ?? 'Never'),
    dateOfBirth: String(r.date_of_birth ?? ''),
    gender: String(r.gender ?? ''),
    idNumber: String(r.id_number ?? ''),
    phone: String(r.phone ?? ''),
    subjects: Array.isArray(r.subjects) ? (r.subjects as string[]) : [],
    homeLanguage: String(r.home_language ?? ''),
    parentId: r.parent_id ? String(r.parent_id) : undefined,
    parentName: String(r.parent_name ?? ''),
    parentEmail: String(r.parent_email ?? ''),
    parentPhone: String(r.parent_phone ?? ''),
    parentRelationship: String(r.parent_relationship ?? ''),
    address: String(r.address ?? ''),
    city: String(r.city ?? ''),
    province: String(r.province ?? ''),
    postalCode: String(r.postal_code ?? ''),
    medicalAid: String(r.medical_aid ?? ''),
    allergies: String(r.allergies ?? ''),
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    cardColor: r.card_color ? String(r.card_color) : undefined,
  };
}

const ParentDashboard = () => {
  const { user } = useAuth();
  const { data: announcements, loading: annLoading } = useAnnouncements();

  const [children, setChildren] = useState<Student[]>([]);
  const [pendingChildren, setPendingChildren] = useState<Student[]>([]);
  const [childrenLoading, setChildrenLoading] = useState(true);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [editingChildId, setEditingChildId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Student>>({});
  const [editLoading, setEditLoading] = useState(false);
  const [linkingChildId, setLinkingChildId] = useState<string | null>(null);
  const [academicRecords, setAcademicRecords] = useState<{ subject: string; percentage: number }[]>([]);

  const fetchChildren = useCallback(async () => {
    if (!user?.id || !user?.email) return;
    setChildrenLoading(true);
    
    // Fetch linked children (parent_id = user.id)
    const { data: linkedData, error: linkedError } = await supabase
      .from('students')
      .select('*')
      .eq('parent_id', user.id);
    
    // Fetch pending children (same email, no parent_id) — case-insensitive
    const { data: pendingData, error: pendingError } = await supabase
      .from('students')
      .select('*')
      .ilike('parent_email', user.email)
      .is('parent_id', null);
    
    // Auto-link any pending students immediately
    if (!pendingError && pendingData && pendingData.length > 0) {
      console.log('[ParentDashboard] Auto-linking', pendingData.length, 'pending students to parent', user.id);
      const { error: autoLinkErr } = await supabase
        .from('students')
        .update({ parent_id: user.id })
        .ilike('parent_email', user.email)
        .is('parent_id', null);
      
      if (!autoLinkErr) {
        // Re-fetch linked after auto-link
        const { data: refreshed } = await supabase
          .from('students')
          .select('*')
          .eq('parent_id', user.id);
        if (refreshed) {
          const mapped = refreshed.map(r => mapStudent(r as Record<string, unknown>));
          setChildren(mapped);
          setPendingChildren([]);
          // Fetch payments for all children
          if (mapped.length > 0) {
            const childIds = mapped.map(c => c.id);
            const { data: payData } = await supabase
              .from('payments')
              .select('*')
              .in('student_id', childIds)
              .order('created_at', { ascending: false });
            if (payData) {
              setPayments(payData.map((r: Record<string, unknown>) => ({
                id: String(r.id),
                studentId: r.student_id ? String(r.student_id) : undefined,
                studentName: r.student_name ? String(r.student_name) : undefined,
                description: String(r.description),
                amount: Number(r.amount),
                date: String(r.date),
                status: r.status as Payment['status'],
              })));
            }
          }
          setChildrenLoading(false);
          return;
        }
      } else {
        console.warn('[ParentDashboard] Auto-link failed:', autoLinkErr.message);
      }
    }

    if (!linkedError && linkedData) {
      const mapped = linkedData.map(r => mapStudent(r as Record<string, unknown>));
      setChildren(mapped);
      // Fetch payments for all children
      if (mapped.length > 0) {
        const childIds = mapped.map(c => c.id);
        const { data: payData } = await supabase
          .from('payments')
          .select('*')
          .in('student_id', childIds)
          .order('created_at', { ascending: false });
        if (payData) {
          setPayments(payData.map((r: Record<string, unknown>) => ({
            id: String(r.id),
            studentId: r.student_id ? String(r.student_id) : undefined,
            studentName: r.student_name ? String(r.student_name) : undefined,
            description: String(r.description),
            amount: Number(r.amount),
            date: String(r.date),
            status: r.status as Payment['status'],
          })));
        }
      }
    }
    
    if (!pendingError && pendingData) {
      const mapped = pendingData.map(r => mapStudent(r as Record<string, unknown>));
      setPendingChildren(mapped);
    }
    
    setChildrenLoading(false);
  }, [user?.id, user?.email]);

  useEffect(() => { 
    fetchChildren(); 
    
    // Subscribe to real-time changes on students table
    const subscription = supabase
      .channel('students-changes')
      .on(
        'postgres_changes',
        {
          event: '*', // INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'students',
        },
        () => {
          console.log('[ParentDashboard] Students changed, refreshing...');
          fetchChildren();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchChildren]);

  const startEditChild = (child: Student) => {
    setEditingChildId(child.id);
    setEditForm({
      name: child.name,
      email: child.email,
      phone: child.phone,
      dateOfBirth: child.dateOfBirth,
      address: child.address,
      city: child.city,
      province: child.province,
      postalCode: child.postalCode,
      homeLanguage: child.homeLanguage,
      allergies: child.allergies,
    });
  };

  const cancelEdit = () => {
    setEditingChildId(null);
    setEditForm({});
  };

  const saveChildEdit = async () => {
    if (!editingChildId) return;
    setEditLoading(true);
    const { error } = await supabase
      .from('students')
      .update({
        name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        date_of_birth: editForm.dateOfBirth,
        address: editForm.address,
        city: editForm.city,
        province: editForm.province,
        postal_code: editForm.postalCode,
        home_language: editForm.homeLanguage,
        allergies: editForm.allergies,
      })
      .eq('id', editingChildId);
    
    if (!error) {
      // Update local state
      setChildren(children.map(c => c.id === editingChildId ? { ...c, ...editForm } : c));
      setEditingChildId(null);
      setEditForm({});
    }
    setEditLoading(false);
  };

  const linkChild = async (childId: string) => {
    if (!user?.id) return;
    setLinkingChildId(childId);
    const { error } = await supabase
      .from('students')
      .update({ parent_id: user.id })
      .eq('id', childId);
    
    if (!error) {
      // Move from pending to linked
      const linkedChild = pendingChildren.find(c => c.id === childId);
      if (linkedChild) {
        setChildren([...children, linkedChild]);
        setPendingChildren(pendingChildren.filter(c => c.id !== childId));
      }
    }
    setLinkingChildId(null);
  };

  const child = children[0];

  // Fetch academic records for first child
  useEffect(() => {
    if (!child?.id) { setAcademicRecords([]); return; }
    supabase.from('academic_records')
      .select('subject, percentage')
      .eq('student_id', child.id)
      .then(({ data }) => { if (data) setAcademicRecords(data); });
  }, [child?.id]);

  const subjectAvgs = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const r of academicRecords) {
      if (!map.has(r.subject)) map.set(r.subject, []);
      map.get(r.subject)!.push(r.percentage);
    }
    return Array.from(map.entries()).map(([subject, pcts]) => ({
      subject,
      avg: Math.round(pcts.reduce((s, v) => s + v, 0) / pcts.length),
    })).sort((a, b) => b.avg - a.avg);
  }, [academicRecords]);

  const realAvg = academicRecords.length > 0
    ? Math.round(academicRecords.reduce((s, r) => s + r.percentage, 0) / academicRecords.length)
    : child?.averageGrade ?? 0;

  const avgGrade = realAvg;
  const attendance = child?.attendance ?? 0;
  const subjectCount = child?.subjects?.length ?? 0;

  // Filter payments based on selected child or show all
  const visiblePayments = selectedChildId
    ? payments.filter(p => p.studentId === selectedChildId)
    : payments;
  const pendingPayments = visiblePayments.filter(p => p.status !== 'paid');
  const pendingAmount = pendingPayments.reduce((sum, p) => sum + p.amount, 0);

  const loading = childrenLoading || annLoading;

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="animate-spin text-muted-foreground" size={24} />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-7xl">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Parent Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {child ? `Monitoring ${child.name}'s progress` : pendingChildren.length > 0 ? `Link your ${pendingChildren.length} child${pendingChildren.length > 1 ? 'ren' : ''} to get started` : 'Waiting for linked learners'}
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {child ? (
            <>
              <StatCard title="Average Grade" value={`${avgGrade}%`} icon={TrendingUp} />
              <StatCard title="Attendance" value={`${attendance}%`} icon={CalendarDays} subtitle="This term" />
              <StatCard title="Subjects" value={subjectCount} icon={BarChart3} />
              <StatCard
                title="Pending Fees"
                value={`R ${pendingAmount.toLocaleString()}`}
                icon={CreditCard}
                change={pendingPayments.length > 0 ? `${pendingPayments.length} invoice${pendingPayments.length > 1 ? 's' : ''} pending` : 'All paid'}
                changeType={pendingPayments.length > 0 ? 'negative' : 'positive'}
              />
            </>
          ) : (
            <div className="col-span-full bg-card border border-border/40 rounded-md p-6 text-center">
              <p className="text-sm text-muted-foreground">Link a child to see their performance stats</p>
            </div>
          )}
        </div>

        {/* Multiple children selector */}
        {children.length > 1 && (
          <div className="bg-card border border-border/40 rounded-md p-4">
            <p className="text-sm font-medium text-foreground mb-3">My Children</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {children.map(c => (
                <div key={c.id} className="border border-border/40 rounded-md px-3 py-2.5">
                  <p className="text-sm font-medium text-foreground">{c.name}</p>
                  <p className="text-xs text-muted-foreground">Grade {c.grade} · {c.status}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span>Avg: <span className="font-medium text-foreground">{c.averageGrade}%</span></span>
                    <span>Attend: <span className="font-medium text-foreground">{c.attendance}%</span></span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pending children */}
        {pendingChildren.length > 0 && (
          <div className="bg-card border border-amber-300/50 rounded-md p-4">
            <p className="text-sm font-medium text-foreground mb-1">Link Your Children</p>
            <p className="text-xs text-muted-foreground mb-3">
              Found {pendingChildren.length} student record{pendingChildren.length > 1 ? 's' : ''} registered with your email.
            </p>
            <div className="space-y-2">
              {pendingChildren.map(c => (
                <div key={c.id} className="flex items-center justify-between p-3 rounded-md border border-border/40 bg-background">
                  <div>
                    <p className="text-sm font-medium text-foreground">{c.name}</p>
                    <p className="text-xs text-muted-foreground">Grade {c.grade} · {c.email}</p>
                  </div>
                  <button
                    onClick={() => linkChild(c.id)}
                    disabled={linkingChildId === c.id}
                    className="text-sm text-primary hover:underline flex items-center gap-1"
                  >
                    {linkingChildId === c.id ? (
                      <><Loader2 size={13} className="animate-spin" /> Linking...</>
                    ) : (
                      'Link Child'
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* No children */}
        {children.length === 0 && pendingChildren.length === 0 && (
          <div className="bg-card border border-border/40 rounded-md p-6 text-center">
            <p className="text-sm font-medium text-foreground mb-1">No linked learners yet</p>
            <p className="text-xs text-muted-foreground">
              Contact your school administration to register your children and link them to your parent account.
            </p>
          </div>
        )}

        {/* Subject Performance + Child Info */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-card border border-border/40 rounded-md p-4">
            <p className="text-sm font-medium text-foreground mb-3">
              {child ? `${child.name}'s Subjects` : 'Subjects'}
            </p>
            {subjectAvgs.length > 0 ? (
              <div className="space-y-2.5">
                {subjectAvgs.map(({ subject, avg }) => (
                  <div key={subject} className="flex items-center gap-3">
                    <span className="text-sm text-foreground w-36 shrink-0 truncate">{subject}</span>
                    <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${avg}%`,
                          backgroundColor: avg >= 70 ? '#10b981' : avg >= 50 ? '#f59e0b' : '#ef4444',
                        }}
                      />
                    </div>
                    <span className={`text-sm font-medium tabular-nums w-10 text-right ${avg >= 70 ? 'text-emerald-600' : avg >= 50 ? 'text-amber-600' : 'text-red-500'}`}>
                      {avg}%
                    </span>
                  </div>
                ))}
              </div>
            ) : child && child.subjects.length > 0 ? (
              <p className="text-sm text-muted-foreground">No academic records yet.</p>
            ) : (
              <p className="text-sm text-muted-foreground">No subjects enrolled yet.</p>
            )}
          </div>

          {/* Child Info / Edit */}
          <div className="bg-card border border-border/40 rounded-md p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-foreground">Learner Details</p>
              {child && !editingChildId && (
                <button
                  onClick={() => startEditChild(child)}
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  <Edit2 size={12} /> Edit
                </button>
              )}
            </div>
            {editingChildId === child?.id && child ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs text-muted-foreground">Name</label>
                    <input type="text" value={editForm.name || ''} onChange={e => setEditForm({ ...editForm, name: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Email</label>
                    <input type="email" value={editForm.email || ''} onChange={e => setEditForm({ ...editForm, email: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs text-muted-foreground">Phone</label>
                    <input type="tel" value={editForm.phone || ''} onChange={e => setEditForm({ ...editForm, phone: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Date of Birth</label>
                    <input type="date" value={editForm.dateOfBirth || ''} onChange={e => setEditForm({ ...editForm, dateOfBirth: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs text-muted-foreground">Home Language</label>
                    <input type="text" value={editForm.homeLanguage || ''} onChange={e => setEditForm({ ...editForm, homeLanguage: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Allergies</label>
                    <input type="text" value={editForm.allergies || ''} onChange={e => setEditForm({ ...editForm, allergies: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Address</label>
                  <input type="text" value={editForm.address || ''} onChange={e => setEditForm({ ...editForm, address: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-xs text-muted-foreground">City</label>
                    <input type="text" value={editForm.city || ''} onChange={e => setEditForm({ ...editForm, city: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Province</label>
                    <input type="text" value={editForm.province || ''} onChange={e => setEditForm({ ...editForm, province: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Postal Code</label>
                    <input type="text" value={editForm.postalCode || ''} onChange={e => setEditForm({ ...editForm, postalCode: e.target.value })} className="lumina-input py-1.5 text-sm w-full" />
                  </div>
                </div>
                <div className="flex gap-2 pt-1">
                  <button onClick={saveChildEdit} disabled={editLoading} className="lumina-btn-primary flex-1 text-xs py-1.5">
                    {editLoading ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Save
                  </button>
                  <button onClick={cancelEdit} disabled={editLoading} className="lumina-btn-secondary flex-1 text-xs py-1.5">
                    <X size={13} /> Cancel
                  </button>
                </div>
              </div>
            ) : child ? (
              <div className="space-y-2 text-sm">
                {[
                  ['Name', child.name],
                  ['Grade', child.grade],
                  ['Status', child.status],
                  ['Email', child.email],
                  ['Last Login', child.lastLogin],
                  ['Home Language', child.homeLanguage || '—'],
                ].map(([label, val]) => (
                  <div key={label} className="flex justify-between">
                    <span className="text-muted-foreground">{label}</span>
                    <span className={`font-medium ${label === 'Status' ? (val === 'active' ? 'text-emerald-600' : 'text-red-500') : 'text-foreground'}`}>{val}</span>
                  </div>
                ))}
                {child.allergies && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Allergies</span>
                    <span className="font-medium text-amber-600">{child.allergies}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No linked learner found. Contact admin to link your child.</p>
            )}
          </div>
        </div>

        {/* Payments + Announcements */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Tuition */}
          <div className="bg-card border border-border/40 rounded-md overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
              <p className="text-sm font-medium text-foreground">Tuition Status</p>
              {children.length > 1 && (
                <select
                  value={selectedChildId}
                  onChange={e => setSelectedChildId(e.target.value)}
                  className="lumina-input text-xs py-1 max-w-[160px]"
                >
                  <option value="">All Children</option>
                  {children.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
                </select>
              )}
            </div>
            {visiblePayments.length > 0 ? (
              <>
                <div className="divide-y divide-border/30">
                  {visiblePayments.map(p => (
                    <div key={p.id} className="px-4 py-2.5 flex items-center justify-between">
                      <div>
                        <p className="text-sm text-foreground">{p.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.date}
                          {children.length > 1 && p.studentName && <span> · {p.studentName}</span>}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium tabular-nums text-foreground">R {p.amount.toLocaleString('en-ZA')}</p>
                        <span className={`text-xs ${p.status === 'paid' ? 'text-emerald-600' : p.status === 'overdue' ? 'text-red-500' : 'text-amber-600'}`}>
                          {p.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="px-4 py-2.5 bg-muted/20 flex items-center justify-between border-t border-border/40">
                  <span className="text-sm text-muted-foreground">Outstanding</span>
                  <span className="text-sm font-medium text-foreground">R {pendingAmount.toLocaleString('en-ZA')}</span>
                </div>
              </>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">No payment records found.</p>
            )}
          </div>

          {/* Announcements Feed */}
          <AnnouncementFeed maxItems={5} showHeader={true} />
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ParentDashboard;
