import { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { FormModal, type FormField } from '@/components/shared/FormModal';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { Users, LogIn, Eye, Building2, Loader2, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { School } from '@/types';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog';

interface ParentRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  schoolId: string;
  schoolName: string;
  childrenCount: number;
  children: string[];
  createdAt: string;
}

const parentFields: FormField[] = [
  { key: 'name', label: 'Full Name', required: true, placeholder: 'e.g. Jane Doe' },
  { key: 'email', label: 'Email', type: 'email', required: true, placeholder: 'jane@example.com' },
  { key: 'phone', label: 'Phone', placeholder: '+27...' },
];

const AdminParents = () => {
  const { school, realRole, startViewAs } = useAuth();
  const navigate = useNavigate();
  const [parents, setParents] = useState<ParentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('');
  const [viewing, setViewing] = useState<ParentRow | null>(null);
  
  // Form state for adding parent
  const [formOpen, setFormOpen] = useState(false);
  const [formInit, setFormInit] = useState<Record<string, unknown>>({ name: '', email: '', phone: '' });

  const isSystemEngineer = realRole === 'system_engineer';

  const openAddParent = () => {
    setFormInit({ name: '', email: '', phone: '' });
    setFormOpen(true);
  };

  const handleAddParent = async (data: Record<string, unknown>) => {
    if (!school?.id && !isSystemEngineer) {
      throw new Error('No school selected');
    }

    const schoolId = isSystemEngineer ? (data.schoolId as string) : school?.id;

    // Create Supabase user
    const password = Math.random().toString(36).slice(-12); // Generate random password
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email as string,
      password,
      options: {
        data: {
          name: data.name,
          phone: data.phone ?? '',
          role: 'parent',
          school_id: schoolId ?? null,
        },
      },
    });

    if (authError) throw new Error(authError.message);
    if (!authData.user) throw new Error('Failed to create user');

    // Create profile
    const { error: profileError } = await supabase.from('profiles').insert({
      id: authData.user.id,
      name: data.name,
      email: data.email,
      phone: data.phone ?? '',
      role: 'parent',
      school_id: schoolId ?? null,
    });

    if (profileError) throw new Error(profileError.message);

    await fetchParents();
  };

  const fetchParents = useCallback(async () => {
    setLoading(true);

    // Fetch parent profiles
    let query = supabase.from('profiles').select('id, name, email, phone, school_id, created_at').eq('role', 'parent');
    if (!isSystemEngineer && school?.id) {
      query = query.eq('school_id', school.id);
    }
    const { data: profiles } = await query.order('created_at', { ascending: false });
    if (!profiles || profiles.length === 0) { setParents([]); setLoading(false); return; }

    // Fetch schools for names
    const schoolIds = [...new Set((profiles ?? []).map(p => p.school_id).filter(Boolean))];
    let schoolMap = new Map<string, string>();
    if (schoolIds.length > 0) {
      const { data: schools } = await supabase.from('schools').select('id, name').in('id', schoolIds);
      if (schools) schools.forEach(s => schoolMap.set(s.id, s.name));
    }

    // Fetch children counts: get all students whose parent_id matches a parent profile id
    const parentIds = profiles.map(p => p.id);
    const { data: students } = await supabase.from('students').select('parent_id, name').in('parent_id', parentIds);

    const childrenById = new Map<string, string[]>();
    if (students) {
      students.forEach(s => {
        if (!s.parent_id) return;
        const list = childrenById.get(s.parent_id) || [];
        list.push(s.name);
        childrenById.set(s.parent_id, list);
      });
    }

    const mapped: ParentRow[] = profiles.map(p => {
      const kids = childrenById.get(p.id) || [];
      return {
        id: p.id,
        name: p.name || '',
        email: p.email || '',
        phone: p.phone || '',
        schoolId: p.school_id || '',
        schoolName: schoolMap.get(p.school_id) || '—',
        childrenCount: kids.length,
        children: kids,
        createdAt: p.created_at || '',
      };
    });

    setParents(mapped);
    setLoading(false);
  }, [school?.id, isSystemEngineer]);

  useEffect(() => { fetchParents(); }, [fetchParents]);

  const [allSchoolNames, setAllSchoolNames] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    if (isSystemEngineer) {
      supabase.from('schools').select('id, name').order('name').then(({ data }) => {
        if (data) setAllSchoolNames(data);
      });
    }
  }, [isSystemEngineer]);

  const filtered = useMemo(() => parents.filter(p => {
    const q = search.toLowerCase();
    const matchesSearch = !q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q) || p.phone.includes(q);
    const matchesSchool = !schoolFilter || p.schoolId === schoolFilter;
    return matchesSearch && matchesSchool;
  }), [parents, search, schoolFilter]);

  const handleViewAs = (p: ParentRow) => {
    // Build the school object for this parent
    const parentSchool: School = {
      id: p.schoolId,
      name: p.schoolName,
      code: '',
      type: 'high_school',
      province: '',
      city: '',
    };
    startViewAs('parent', parentSchool, {
      id: p.id, name: p.name, email: p.email, role: 'parent', schoolId: p.schoolId,
    });
    navigate('/parent');
  };

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground">Parent Management</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              {isSystemEngineer ? 'View all parents across all schools' : 'View parents registered at your school'}
            </p>
          </div>
          <button onClick={openAddParent} className="lumina-btn-primary flex items-center gap-2">
            <Plus size={16} /> Add Parent
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Total Parents" value={parents.length} icon={Users} />
          <StatCard title="With Children Linked" value={parents.filter(p => p.childrenCount > 0).length} icon={Users} change={parents.length ? `${Math.round((parents.filter(p => p.childrenCount > 0).length / parents.length) * 100)}%` : ''} changeType="positive" />
          <StatCard title={isSystemEngineer ? 'Schools' : 'Unlinked'} value={isSystemEngineer ? new Set(parents.map(p => p.schoolId)).size : parents.filter(p => p.childrenCount === 0).length} icon={isSystemEngineer ? Building2 : Users} />
        </div>

        {isSystemEngineer && allSchoolNames.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <select value={schoolFilter} onChange={e => setSchoolFilter(e.target.value)} className="lumina-input max-w-[260px] text-sm py-1.5">
              <option value="">All Schools</option>
              {allSchoolNames.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}

        <DataTable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search parents by name, email, or phone..."
          columns={[
            { key: 'name', header: 'Name', render: (p) => (
              <div>
                <span className="font-medium text-foreground">{p.name || '—'}</span>
                <span className="block text-xs text-muted-foreground">{p.email}</span>
              </div>
            )},
            { key: 'phone', header: 'Phone', render: (p) => <span className="text-sm text-foreground">{p.phone || '—'}</span> },
            ...(isSystemEngineer ? [{
              key: 'school' as keyof ParentRow, header: 'School', render: (p: ParentRow) => (
                <span className="lumina-badge-blue text-xs">{p.schoolName}</span>
              ),
            }] : []),
            { key: 'childrenCount', header: 'Children', render: (p) => (
              <div>
                <span className="font-semibold text-foreground">{p.childrenCount}</span>
                {p.children.length > 0 && (
                  <span className="block text-xs text-muted-foreground truncate max-w-[180px]">{p.children.join(', ')}</span>
                )}
              </div>
            )},
            { key: 'createdAt', header: 'Joined', render: (p) => <span className="text-xs text-muted-foreground">{p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-ZA') : '—'}</span> },
            { key: 'actions' as keyof ParentRow, header: '', render: (p) => (
              <div className="flex items-center gap-1">
                <button onClick={() => setViewing(p)} className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors" title="View details">
                  <Eye size={14} />
                </button>
                <button
                  onClick={() => handleViewAs(p)}
                  className="p-1.5 rounded-md hover:bg-amber-500/10 text-muted-foreground hover:text-amber-600 transition-colors"
                  title="View as this parent"
                >
                  <LogIn size={14} />
                </button>
              </div>
            )},
          ]}
          data={filtered}
        />
      </div>

      {/* View Parent Details Dialog */}
      <Dialog open={!!viewing} onOpenChange={v => !v && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewing?.name || 'Parent'}</DialogTitle>
            <DialogDescription>{viewing?.email}</DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <Detail label="Full Name" value={viewing.name} />
                <Detail label="Email" value={viewing.email} />
                <Detail label="Phone" value={viewing.phone} />
                <Detail label="School" value={viewing.schoolName} />
                <Detail label="Joined" value={viewing.createdAt ? new Date(viewing.createdAt).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'} />
                <Detail label="Children" value={viewing.childrenCount} />
              </div>
              {viewing.children.length > 0 && (
                <div>
                  <span className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em] mb-1.5">Linked Children</span>
                  <div className="flex flex-wrap gap-2">
                    {viewing.children.map((child, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-md bg-primary/8 text-primary text-xs font-medium border border-primary/15">{child}</span>
                    ))}
                  </div>
                </div>
              )}
              <div className="pt-2 flex justify-end gap-2">
                <button onClick={() => setViewing(null)} className="lumina-btn-ghost text-sm">Close</button>
                <button
                  onClick={() => { setViewing(null); handleViewAs(viewing); }}
                  className="lumina-btn-primary text-sm"
                >
                  <LogIn size={14} /> View as Parent
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Parent Form Modal */}
      <FormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Add Parent"
        fields={parentFields}
        initial={formInit}
        onSubmit={handleAddParent}
      />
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

export default AdminParents;
