import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { FormModal, DeleteDialog, type FormField } from '@/components/shared/FormModal';
import { useSchools } from '@/hooks/useSchools';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  Building2, Plus, Pencil, Trash2, MapPin, School, Eye,
  Save, Loader2, Upload, Globe, Phone, Mail, User, Hash, Image,
  X,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import type { School as SchoolType } from '@/types';

const SCHOOL_TYPE_OPTIONS = [
  { label: 'Primary School', value: 'primary' },
  { label: 'High School', value: 'high_school' },
  { label: 'TVET College', value: 'tvet' },
  { label: 'Combined School', value: 'combined' },
];

const PROVINCE_OPTIONS = [
  'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo',
  'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape',
].map(p => ({ label: p, value: p }));

const schoolFields: FormField[] = [
  { key: 'name', label: 'School Name', required: true, placeholder: 'e.g. Greenfield High School' },
  { key: 'code', label: 'School Code', required: true, placeholder: 'e.g. LUM001' },
  { key: 'type', label: 'School Type', type: 'select', required: true, options: SCHOOL_TYPE_OPTIONS },
  { key: 'city', label: 'City', placeholder: 'e.g. Johannesburg' },
  { key: 'province', label: 'Province', type: 'select', options: [{ label: 'Select...', value: '' }, ...PROVINCE_OPTIONS] },
];

const TYPE_LABELS: Record<string, string> = {
  primary: 'Primary',
  high_school: 'High School',
  tvet: 'TVET',
  combined: 'Combined',
};

const emptySchool = { name: '', code: '', type: 'high_school', city: '', province: '' };

/* ── School Profile Editor (reused for admin & system_engineer) ──────── */
function SchoolProfileEditor({ school, onSaved }: { school: SchoolType; onSaved: () => void }) {
  const [form, setForm] = useState({
    address: school.address ?? '',
    postal_code: school.postalCode ?? '',
    phone: school.phone ?? '',
    email: school.email ?? '',
    website: school.website ?? '',
    registration_number: school.registrationNumber ?? '',
    principal_name: school.principalName ?? '',
    logo_url: school.logoUrl ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setForm({
      address: school.address ?? '',
      postal_code: school.postalCode ?? '',
      phone: school.phone ?? '',
      email: school.email ?? '',
      website: school.website ?? '',
      registration_number: school.registrationNumber ?? '',
      principal_name: school.principalName ?? '',
      logo_url: school.logoUrl ?? '',
    });
  }, [school.id]);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await updateRow('schools', school.id, form);
      onSaved();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const set = (key: string, value: string) => setForm(f => ({ ...f, [key]: value }));

  const hasLogo = !!form.logo_url;

  const handleLogoUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `school-logos/${school.id}.${ext}`;
      const { error: uploadError } = await supabase.storage.from('school-assets').upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('school-assets').getPublicUrl(path);
      set('logo_url', data.publicUrl);
    } catch (err) {
      console.error('Logo upload failed:', err);
    } finally {
      setUploading(false);
    }
  };

  const removeLogo = () => set('logo_url', '');

  return (
    <div className="space-y-6">
      {/* School identity header */}
      <div className="lumina-card p-5 flex flex-col sm:flex-row items-start gap-4">
        <div className="relative group">
          <div className="w-20 h-20 rounded-xl border-2 border-dashed border-border flex items-center justify-center shrink-0 overflow-hidden bg-muted/30">
            {uploading ? (
              <Loader2 size={24} className="animate-spin text-muted-foreground" />
            ) : hasLogo ? (
              <img src={form.logo_url} alt="School logo" className="w-full h-full object-contain" />
            ) : (
              <Building2 size={28} className="text-muted-foreground/40" />
            )}
          </div>
          {hasLogo && (
            <button
              type="button"
              onClick={removeLogo}
              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-destructive text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              title="Remove logo"
            >
              <X size={12} />
            </button>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-bold text-foreground">{school.name}</h3>
          <p className="text-xs text-muted-foreground">
            {TYPE_LABELS[school.type] ?? school.type} · Code: {school.code}
            {school.city && ` · ${school.city}`}
            {school.province && `, ${school.province}`}
          </p>
          <div className="mt-2">
            <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
              <Image size={12} /> School Logo
            </label>
            <label className="lumina-btn-ghost text-xs gap-1.5 cursor-pointer inline-flex items-center">
              <Upload size={12} /> {hasLogo ? 'Change Logo' : 'Upload Logo'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) handleLogoUpload(f); e.target.value = ''; }}
              />
            </label>
            {hasLogo && <span className="text-[10px] text-muted-foreground ml-2">Logo uploaded</span>}
          </div>
        </div>
      </div>

      {/* Profile fields grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
            <User size={12} /> Principal Name
          </label>
          <input value={form.principal_name} onChange={e => set('principal_name', e.target.value)}
            placeholder="e.g. Mr J. Mokoena" className="lumina-input text-sm" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
            <Hash size={12} /> Registration Number
          </label>
          <input value={form.registration_number} onChange={e => set('registration_number', e.target.value)}
            placeholder="e.g. EMIS 300012345" className="lumina-input text-sm" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
            <Phone size={12} /> School Phone
          </label>
          <input value={form.phone} onChange={e => set('phone', e.target.value)}
            placeholder="e.g. 011 234 5678" className="lumina-input text-sm" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
            <Mail size={12} /> School Email
          </label>
          <input value={form.email} onChange={e => set('email', e.target.value)}
            placeholder="e.g. info@greenfield.co.za" className="lumina-input text-sm" type="email" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
            <Globe size={12} /> Website
          </label>
          <input value={form.website} onChange={e => set('website', e.target.value)}
            placeholder="e.g. www.greenfield.co.za" className="lumina-input text-sm" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
            <MapPin size={12} /> Street Address
          </label>
          <input value={form.address} onChange={e => set('address', e.target.value)}
            placeholder="e.g. 12 Main Road" className="lumina-input text-sm" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-1">
            <MapPin size={12} /> Postal Code
          </label>
          <input value={form.postal_code} onChange={e => set('postal_code', e.target.value)}
            placeholder="e.g. 2000" className="lumina-input text-sm" />
        </div>
      </div>

      {/* Save button */}
      <div className="flex items-center gap-3">
        <button onClick={handleSave} disabled={saving} className="lumina-btn-primary text-sm gap-1.5">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          {saving ? 'Saving…' : 'Save Profile'}
        </button>
        {saved && <span className="text-xs text-emerald-600 font-medium">Saved successfully!</span>}
      </div>
    </div>
  );
}

const AdminSchools = () => {
  const { school: authSchool, realRole } = useAuth();
  const { schools, loading, refetch } = useSchools();
  const isSystemEngineer = realRole === 'system_engineer';

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInit, setFormInit] = useState<Record<string, unknown>>(emptySchool);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<SchoolType | null>(null);
  const [profileSchool, setProfileSchool] = useState<SchoolType | null>(null);

  // For admins — auto-select their school for profile editing
  const mySchool = !isSystemEngineer && authSchool
    ? schools.find(s => s.id === authSchool.id) ?? null
    : null;

  const openAdd = () => { setEditingId(null); setFormInit(emptySchool); setFormOpen(true); };
  const openEdit = (s: SchoolType) => {
    setEditingId(s.id);
    setFormInit({ name: s.name, code: s.code, type: s.type, city: s.city, province: s.province });
    setFormOpen(true);
  };
  const openDelete = (id: string) => { setDeletingId(id); setDeleteOpen(true); };

  const handleSubmit = async (data: Record<string, unknown>) => {
    const row = { ...data };
    if (editingId) await updateRow('schools', editingId, row);
    else await insertRow('schools', row);
    await refetch();
  };
  const handleDelete = async () => {
    if (deletingId) await deleteRow('schools', deletingId);
    await refetch();
  };

  const filtered = schools.filter(s => {
    const matchesSearch =
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.code.toLowerCase().includes(search.toLowerCase()) ||
      s.city.toLowerCase().includes(search.toLowerCase());
    const matchesType = !typeFilter || s.type === typeFilter;
    return matchesSearch && matchesType;
  });

  const typeCounts = schools.reduce((acc, s) => {
    acc[s.type] = (acc[s.type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground">Schools</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              {isSystemEngineer ? 'Manage all registered institutions' : 'Manage your school profile'}
            </p>
          </div>
          {isSystemEngineer && (
            <button onClick={openAdd} className="lumina-btn-primary flex items-center gap-2">
              <Plus size={16} /> Add School
            </button>
          )}
        </div>

        {/* ── Admin view: own school profile ─────────────────── */}
        {!isSystemEngineer && mySchool && (
          <SchoolProfileEditor school={mySchool} onSaved={refetch} />
        )}

        {/* ── System engineer view: all schools + profile panel ── */}
        {isSystemEngineer && (<>
          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard title="Total Schools" value={schools.length} icon={Building2} />
          <StatCard title="Primary" value={typeCounts['primary'] ?? 0} icon={School} />
          <StatCard title="High Schools" value={typeCounts['high_school'] ?? 0} icon={School} />
          <StatCard title="TVET Colleges" value={typeCounts['tvet'] ?? 0} icon={School} />
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Search schools..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="lumina-input flex-1"
          />
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="lumina-input sm:w-44"
          >
            <option value="">All Types</option>
            {SCHOOL_TYPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {/* Table */}
        <DataTable
          columns={[
            { key: 'name', header: 'School Name', render: (s: SchoolType) => (
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Building2 size={14} className="text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{s.name}</p>
                  <p className="text-[11px] text-muted-foreground font-mono">{s.code}</p>
                </div>
              </div>
            )},
            { key: 'type', header: 'Type', render: (s: SchoolType) => (
              <span className="lumina-badge-blue">{TYPE_LABELS[s.type] ?? s.type}</span>
            )},
            { key: 'city', header: 'Location', render: (s: SchoolType) => (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin size={12} />
                {s.city}{s.province ? `, ${s.province}` : ''}
              </div>
            )},
            { key: 'actions', header: '', render: (s: SchoolType) => (
              <div className="flex items-center gap-1 justify-end">
                <button onClick={() => setProfileSchool(s)} className="p-1.5 rounded-md hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-600" title="Edit Profile"><Building2 size={14} /></button>
                <button onClick={() => setViewing(s)} className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary" title="View"><Eye size={14} /></button>
                <button onClick={() => openEdit(s)} className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground" title="Edit"><Pencil size={14} /></button>
                <button onClick={() => openDelete(s.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-destructive" title="Delete"><Trash2 size={14} /></button>
              </div>
            )},
          ]}
          data={filtered}
        />

        {/* Form Modal */}
        <FormModal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          title={editingId ? 'Edit School' : 'Add School'}
          description={editingId ? 'Update school details' : 'Register a new institution'}
          fields={schoolFields}
          initial={formInit}
          onSubmit={handleSubmit}
        />

        {/* View Modal */}
        {viewing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setViewing(null)}>
            <div className="lumina-card w-full max-w-4xl mx-4 p-6 space-y-4 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center gap-3">
                {viewing.logoUrl ? (
                  <img src={viewing.logoUrl} alt="" className="w-10 h-10 rounded-lg object-contain border border-border" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Building2 size={18} className="text-primary" />
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold text-foreground">{viewing.name}</h2>
                  <p className="text-xs text-muted-foreground font-mono">{viewing.code}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 pt-2">
                {[
                  { label: 'Type', value: TYPE_LABELS[viewing.type] ?? viewing.type, badge: true },
                  { label: 'City', value: viewing.city },
                  { label: 'Province', value: viewing.province },
                  { label: 'Address', value: viewing.address },
                  { label: 'Postal Code', value: viewing.postalCode },
                  { label: 'Phone', value: viewing.phone },
                  { label: 'Email', value: viewing.email },
                  { label: 'Website', value: viewing.website },
                  { label: 'Registration No.', value: viewing.registrationNumber },
                  { label: 'Principal', value: viewing.principalName },
                  ...(viewing.createdAt ? [{ label: 'Created', value: new Date(viewing.createdAt).toLocaleDateString() }] : []),
                ].map(row => (
                  <div key={row.label} className="flex justify-between items-center py-2 border-b border-border/50">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{row.label}</span>
                    {'badge' in row && row.badge
                      ? <span className="lumina-badge-blue">{row.value || '—'}</span>
                      : <span className="text-sm text-foreground">{row.value || '—'}</span>}
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => { openEdit(viewing); setViewing(null); }} className="lumina-btn-ghost text-sm">Edit</button>
                <button onClick={() => { setProfileSchool(viewing); setViewing(null); }} className="lumina-btn-ghost text-sm">Edit Profile</button>
                <button onClick={() => setViewing(null)} className="lumina-btn-primary text-sm">Close</button>
              </div>
            </div>
          </div>
        )}

        {/* Profile Editor Panel (system_engineer picks a school) */}
        {profileSchool && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm overflow-auto py-8" onClick={() => setProfileSchool(null)}>
            <div className="lumina-card w-full max-w-3xl mx-4 p-6 max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-foreground">School Profile — {profileSchool.name}</h2>
                <button onClick={() => setProfileSchool(null)} className="lumina-btn-ghost text-sm">Close</button>
              </div>
              <SchoolProfileEditor school={profileSchool} onSaved={() => { refetch(); }} />
            </div>
          </div>
        )}

        </>)}

        {/* Delete Dialog */}
        <DeleteDialog
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          onConfirm={handleDelete}
          title="Delete School"
          description="This will permanently remove this school and may affect associated data. Are you sure?"
        />
      </div>
    </DashboardLayout>
  );
};

export default AdminSchools;
