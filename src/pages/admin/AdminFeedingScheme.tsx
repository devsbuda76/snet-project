import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useNsnpRecords, useStudents } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { UtensilsCrossed, Plus, Pencil, Trash2, Loader2, X } from 'lucide-react';
import type { NsnpRecord } from '@/types';

export function FeedingSchemePanel() {
  const { school, user } = useAuth();
  const { data: records, loading, refetch } = useNsnpRecords();
  const { data: students } = useStudents();
  const activeStudents = useMemo(() => students.filter(s => s.status === 'active').length, [students]);

  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));
  const [editing, setEditing] = useState<NsnpRecord | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState('');

  const filtered = useMemo(() => records.filter(r => r.date.startsWith(monthFilter)).sort((a, b) => b.date.localeCompare(a.date)), [records, monthFilter]);

  const stats = useMemo(() => {
    const totalMeals = filtered.reduce((s, r) => s + r.learnersFed, 0);
    const totalCost = filtered.reduce((s, r) => s + r.cost, 0);
    const daysServed = new Set(filtered.map(r => r.date)).size;
    const avgDaily = daysServed > 0 ? Math.round(totalMeals / daysServed) : 0;
    return { totalMeals, totalCost, daysServed, avgDaily };
  }, [filtered]);

  const openAdd = () => { setForm({ date: new Date().toISOString().slice(0, 10), meal_type: 'lunch', learners_fed: activeStudents, menu_item: '', supplier: '', cost: 0, notes: '', recorded_by: user?.id }); setAdding(true); setEditing(null); };
  const openEdit = (r: NsnpRecord) => { setForm({ date: r.date, meal_type: r.mealType, learners_fed: r.learnersFed, menu_item: r.menuItem, supplier: r.supplier, cost: r.cost, notes: r.notes }); setEditing(r); setAdding(false); };
  const close = () => { setAdding(false); setEditing(null); };

  const save = async () => {
    setError('');
    if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; }
    setSaving(true);
    try {
      if (editing) await updateRow('nsnp_records', editing.id, form);
      else await insertRow('nsnp_records', form, school.id);
      await refetch();
      close();
    } catch (err: any) { console.error('[NSNP] Save failed:', err); setError(err?.message || 'Save failed'); }
    setSaving(false);
  };

  const remove = async () => { if (!delId) return; await deleteRow('nsnp_records', delId); await refetch(); setDelId(''); };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Feeding Scheme (NSNP)</h1>
          <p className="text-sm text-muted-foreground">National School Nutrition Programme tracking</p>
        </div>
        <button onClick={openAdd} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> Record Meal</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-foreground">{stats.totalMeals.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">Meals Served</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-foreground">{stats.daysServed}</p>
          <p className="text-xs text-muted-foreground">Days Served</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-foreground">{stats.avgDaily}</p>
          <p className="text-xs text-muted-foreground">Avg/Day</p>
        </div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3">
          <p className="text-2xl font-semibold tabular-nums text-foreground">R {stats.totalCost.toLocaleString('en-ZA')}</p>
          <p className="text-xs text-muted-foreground">Monthly Cost</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input type="month" value={monthFilter} onChange={e => setMonthFilter(e.target.value)} className="lumina-input py-2 text-sm" />
      </div>

      <div className="bg-card border border-border/40 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/20 border-b border-border/40">
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Date</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Meal</th>
                <th className="text-left px-4 py-2.5 text-xs text-muted-foreground font-medium">Menu</th>
                <th className="text-center px-4 py-2.5 text-xs text-muted-foreground font-medium">Learners Fed</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Cost</th>
                <th className="text-right px-4 py-2.5 text-xs text-muted-foreground font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-8 text-sm text-muted-foreground">No feeding records for this month.</td></tr>
              ) : filtered.map(r => (
                <tr key={r.id} className="border-t border-border/30">
                  <td className="px-4 py-2.5 text-foreground">{r.date}</td>
                  <td className="px-4 py-2.5 capitalize text-muted-foreground">{r.mealType}</td>
                  <td className="px-4 py-2.5 text-foreground">{r.menuItem || '—'}</td>
                  <td className="px-4 py-2.5 text-center tabular-nums font-medium">{r.learnersFed}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">R {r.cost.toLocaleString('en-ZA')}</td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openEdit(r)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                      <button onClick={() => setDelId(r.id)} className="p-1 rounded hover:bg-muted/50 text-red-500"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {(adding || editing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">{editing ? 'Edit Record' : 'Record Meal'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Date</label><input type="date" value={String(form.date ?? '')} onChange={e => setForm({ ...form, date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Meal Type</label><select value={String(form.meal_type ?? 'lunch')} onChange={e => setForm({ ...form, meal_type: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="snack">Snack</option></select></div>
              </div>
              <div><label className="text-xs text-muted-foreground">Menu Item</label><input value={String(form.menu_item ?? '')} onChange={e => setForm({ ...form, menu_item: e.target.value })} placeholder="e.g. Pap & Chicken Stew" className="lumina-input py-1.5 text-sm w-full" /></div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Learners Fed</label><input type="number" value={String(form.learners_fed ?? 0)} onChange={e => setForm({ ...form, learners_fed: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Cost (R)</label><input type="number" value={String(form.cost ?? 0)} onChange={e => setForm({ ...form, cost: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div><label className="text-xs text-muted-foreground">Supplier</label><input value={String(form.supplier ?? '')} onChange={e => setForm({ ...form, supplier: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              <div><label className="text-xs text-muted-foreground">Notes</label><textarea value={String(form.notes ?? '')} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} className="lumina-input py-1.5 text-sm w-full" /></div>
              <div className="flex gap-2 pt-1">
                <button onClick={save} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">{saving ? <Loader2 size={14} className="animate-spin" /> : null} Save</button>
                <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {delId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-sm mx-4">
            <p className="text-sm font-medium text-foreground mb-2">Delete this record?</p>
            <div className="flex gap-2">
              <button onClick={remove} className="lumina-btn-primary bg-red-600 hover:bg-red-700 flex-1 text-sm py-2">Delete</button>
              <button onClick={() => setDelId('')} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminFeedingScheme() {
  return <DashboardLayout><FeedingSchemePanel /></DashboardLayout>;
}
