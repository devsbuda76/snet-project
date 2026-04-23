import { useInventoryCategories, useInventoryItems, useInventoryMovements } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { DeleteDialog } from '@/components/shared/FormModal';
import {
  Package, Plus, Pencil, Trash2, Search, X,
  ChevronDown, ChevronRight, AlertTriangle, CheckCircle2,
  ArrowDownToLine, ArrowUpFromLine, RotateCcw, Truck,
  Archive, BarChart3, Boxes, MapPin, Tag, Wrench,
  Download, Filter, History, ShieldAlert, TrendingDown,
  ClipboardList, Printer, FileSpreadsheet, Save,
  ShieldX, Hammer, PackageX, FileText, ClipboardCheck,
} from 'lucide-react';
import { useState, useMemo, useRef, useEffect } from 'react';
import type { InventoryItem, InventoryCategory, InventoryMovement } from '@/types';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/* ─── Constants ── */
const CONDITIONS = [
  { value: 'new', label: 'New', color: 'text-emerald-600 bg-emerald-500/10' },
  { value: 'good', label: 'Good', color: 'text-blue-600 bg-blue-500/10' },
  { value: 'fair', label: 'Fair', color: 'text-amber-600 bg-amber-500/10' },
  { value: 'poor', label: 'Poor', color: 'text-orange-600 bg-orange-500/10' },
  { value: 'damaged', label: 'Damaged', color: 'text-red-600 bg-red-500/10' },
  { value: 'disposed', label: 'Disposed', color: 'text-gray-500 bg-gray-500/10' },
] as const;

const STATUSES = [
  { value: 'available', label: 'Available', color: 'text-emerald-600 bg-emerald-500/10' },
  { value: 'in_use', label: 'In Use', color: 'text-blue-600 bg-blue-500/10' },
  { value: 'maintenance', label: 'Maintenance', color: 'text-amber-600 bg-amber-500/10' },
  { value: 'disposed', label: 'Disposed', color: 'text-gray-500 bg-gray-500/10' },
] as const;

const MOVEMENT_TYPES = [
  { value: 'stock_in', label: 'Stock In', icon: ArrowDownToLine, color: 'text-emerald-600' },
  { value: 'stock_out', label: 'Stock Out', icon: ArrowUpFromLine, color: 'text-red-500' },
  { value: 'adjustment', label: 'Adjustment', icon: RotateCcw, color: 'text-amber-600' },
  { value: 'transfer', label: 'Transfer', icon: Truck, color: 'text-blue-600' },
  { value: 'disposed', label: 'Disposed', icon: Trash2, color: 'text-gray-500' },
  { value: 'returned', label: 'Returned', icon: Archive, color: 'text-violet-600' },
] as const;

/* ─── Badge helper ── */
function Badge({ text, className }: { text: string; className: string }) {
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${className}`}>{text}</span>;
}

/* ─── Item Form Modal ── */
function ItemFormModal({ open, onClose, title, initial, categories, onSubmit }: {
  open: boolean; onClose: () => void; title: string;
  initial: Partial<InventoryItem>;
  categories: InventoryCategory[];
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState<Record<string, unknown>>({});

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm({
      name: initial.name ?? '',
      description: initial.description ?? '',
      category_id: initial.categoryId ?? '',
      sku: initial.sku ?? '',
      location: initial.location ?? '',
      quantity: initial.quantity ?? 0,
      min_quantity: initial.minQuantity ?? 0,
      unit: initial.unit ?? 'units',
      unit_cost: initial.unitCost ?? 0,
      supplier: initial.supplier ?? '',
      condition: initial.condition ?? 'good',
      status: initial.status ?? 'available',
      acquired_date: initial.acquiredDate ?? '',
      warranty_expiry: initial.warrantyExpiry ?? '',
      assigned_to: initial.assignedTo ?? '',
      notes: initial.notes ?? '',
    });
  }, [open, initial]);

  const set = (k: string, v: unknown) => setForm(prev => ({ ...prev, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(form.name as string)?.trim()) { setError('Name is required'); return; }
    setSaving(true); setError('');
    try {
      await onSubmit({ ...form, category_id: (form.category_id as string) || null });
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setSaving(false); }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-3xl mx-4 max-h-[75vh] overflow-hidden flex flex-col">
        <form onSubmit={handleSubmit} className="flex flex-col h-full">
          <div className="px-4 pt-3 pb-2 border-b border-border flex items-center justify-between shrink-0">
            <h2 className="text-sm font-bold text-foreground">{title}</h2>
            <button type="button" onClick={onClose} className="p-1 rounded-md hover:bg-muted/60 text-muted-foreground"><X size={16} /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2.5">
              {/* Name */}
              <div className="col-span-2">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Item Name *</label>
                <input value={form.name as string} onChange={e => set('name', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" placeholder="e.g. Whiteboard Marker" />
              </div>
              {/* Description */}
              <div className="col-span-1">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Description</label>
                <input value={form.description as string} onChange={e => set('description', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" placeholder="Optional" />
              </div>
              {/* Category */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Category</label>
                <select value={form.category_id as string} onChange={e => set('category_id', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5">
                  <option value="">Uncategorized</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              {/* SKU / Asset Tag */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">SKU / Asset Tag</label>
                <input value={form.sku as string} onChange={e => set('sku', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" placeholder="e.g. INV-001" />
              </div>
              {/* Location */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Location</label>
                <input value={form.location as string} onChange={e => set('location', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" placeholder="e.g. Storeroom A" />
              </div>
              {/* Supplier */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Supplier</label>
                <input value={form.supplier as string} onChange={e => set('supplier', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" placeholder="e.g. Waltons" />
              </div>
              {/* Quantity */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Quantity</label>
                <input type="number" value={form.quantity as number} onChange={e => set('quantity', Number(e.target.value))} min={0} className="lumina-input text-xs mt-0.5 w-full py-1.5" />
              </div>
              {/* Min Quantity (reorder) */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Reorder Level</label>
                <input type="number" value={form.min_quantity as number} onChange={e => set('min_quantity', Number(e.target.value))} min={0} className="lumina-input text-xs mt-0.5 w-full py-1.5" />
              </div>
              {/* Unit */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Unit</label>
                <input value={form.unit as string} onChange={e => set('unit', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" placeholder="units" />
              </div>
              {/* Unit Cost */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Unit Cost (R)</label>
                <input type="number" value={form.unit_cost as number} onChange={e => set('unit_cost', Number(e.target.value))} min={0} step={0.01} className="lumina-input text-xs mt-0.5 w-full py-1.5" />
              </div>
              {/* Condition */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Condition</label>
                <select value={form.condition as string} onChange={e => set('condition', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5">
                  {CONDITIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              {/* Status */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Status</label>
                <select value={form.status as string} onChange={e => set('status', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5">
                  {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              {/* Acquired Date */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Acquired Date</label>
                <input type="date" value={form.acquired_date as string} onChange={e => set('acquired_date', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" />
              </div>
              {/* Warranty Expiry */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Warranty Expiry</label>
                <input type="date" value={form.warranty_expiry as string} onChange={e => set('warranty_expiry', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" />
              </div>
              {/* Assigned To */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Assigned To</label>
                <input value={form.assigned_to as string} onChange={e => set('assigned_to', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" placeholder="e.g. Mr Mthembu" />
              </div>
              {/* Notes */}
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Notes</label>
                <input value={form.notes as string} onChange={e => set('notes', e.target.value)} className="lumina-input text-xs mt-0.5 w-full py-1.5" />
              </div>
            </div>
          </div>
          <div className="px-4 py-2.5 border-t border-border flex items-center justify-between shrink-0">
            <div>{error && <p className="text-xs text-destructive">{error}</p>}</div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="lumina-btn-ghost text-xs py-1.5 px-3" disabled={saving}>Cancel</button>
              <button type="submit" className="lumina-btn-primary text-xs py-1.5 px-4" disabled={saving}>{saving ? 'Saving...' : 'Save Item'}</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Stock Movement Modal ── */
function MovementModal({ open, onClose, item, onSubmit }: {
  open: boolean; onClose: () => void;
  item: InventoryItem | null;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [type, setType] = useState<string>('stock_in');
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setType('stock_in'); setQty(1); setReason(''); setReference(''); setError('');
  }, [open]);

  const newQuantity = useMemo(() => {
    if (!item) return 0;
    if (type === 'stock_in' || type === 'returned') return item.quantity + qty;
    if (type === 'stock_out' || type === 'disposed' || type === 'transfer') return Math.max(0, item.quantity - qty);
    return item.quantity + qty; // adjustment = positive
  }, [item, type, qty]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    if (qty <= 0) { setError('Quantity must be > 0'); return; }
    if ((type === 'stock_out' || type === 'transfer' || type === 'disposed') && qty > item.quantity) {
      setError('Cannot exceed current stock'); return;
    }
    setSaving(true); setError('');
    try {
      await onSubmit({
        item_id: item.id,
        movement_type: type,
        quantity: qty,
        previous_quantity: item.quantity,
        new_quantity: newQuantity,
        reason,
        reference,
      });
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setSaving(false); }
  };

  if (!open || !item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-2xl mx-4">
        <form onSubmit={handleSubmit}>
          <div className="px-5 pt-4 pb-2 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground">Stock Movement — {item.name}</h2>
            <button type="button" onClick={onClose} className="p-1 rounded-md hover:bg-muted/60 text-muted-foreground"><X size={16} /></button>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Left column */}
              <div className="space-y-4">
                {/* Current stock */}
                <div className="flex items-center justify-between rounded-lg bg-muted/40 border border-border px-4 py-3">
                  <span className="text-xs text-muted-foreground">Current Stock</span>
                  <span className="text-lg font-bold tabular-nums text-foreground">{item.quantity} {item.unit}</span>
                </div>
                {/* Type */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Movement Type</label>
                  <div className="grid grid-cols-3 gap-1.5 mt-1.5">
                    {MOVEMENT_TYPES.map(m => {
                      const Icon = m.icon;
                      return (
                        <button key={m.value} type="button"
                          onClick={() => setType(m.value)}
                          className={`flex flex-col items-center gap-1 py-2 px-1 rounded-lg border text-xs font-medium transition-colors ${type === m.value ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:bg-muted/40'}`}
                        >
                          <Icon size={14} />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {/* New quantity preview */}
                <div className="flex items-center justify-between rounded-lg bg-primary/5 border border-primary/20 px-4 py-2">
                  <span className="text-xs text-muted-foreground">New Stock Level</span>
                  <span className={`text-lg font-bold tabular-nums ${newQuantity <= (item.minQuantity ?? 0) ? 'text-red-600' : 'text-emerald-600'}`}>{newQuantity} {item.unit}</span>
                </div>
              </div>
              {/* Right column */}
              <div className="space-y-4">
                {/* Quantity */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Quantity</label>
                  <input type="number" value={qty} onChange={e => setQty(Number(e.target.value))} min={1} className="lumina-input text-sm mt-1 w-full" />
                </div>
                {/* Reference */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Reference / PO #</label>
                  <input value={reference} onChange={e => setReference(e.target.value)} className="lumina-input text-sm mt-1 w-full" placeholder="Optional" />
                </div>
                {/* Reason */}
                <div>
                  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Reason</label>
                  <textarea value={reason} onChange={e => setReason(e.target.value)} className="lumina-input text-sm mt-1 w-full" rows={2} placeholder="Optional notes..." />
                </div>
              </div>
            </div>
          </div>
          <div className="px-5 py-3 border-t border-border flex items-center justify-between">
            <div>{error && <p className="text-xs text-destructive">{error}</p>}</div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="lumina-btn-ghost text-xs py-1.5 px-3" disabled={saving}>Cancel</button>
              <button type="submit" className="lumina-btn-primary text-xs py-1.5 px-4" disabled={saving}>{saving ? 'Processing...' : 'Confirm'}</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Category Form Modal ── */
function CategoryFormModal({ open, onClose, initial, onSubmit }: {
  open: boolean; onClose: () => void;
  initial: Partial<InventoryCategory>;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(initial.name ?? ''); setDescription(initial.description ?? ''); setError('');
  }, [open, initial]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setError('Name is required'); return; }
    setSaving(true); setError('');
    try {
      await onSubmit({ name: name.trim(), description: description.trim() });
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed'); }
    finally { setSaving(false); }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg mx-4">
        <form onSubmit={handleSubmit}>
          <div className="px-5 pt-4 pb-2 border-b border-border">
            <h2 className="text-sm font-bold text-foreground">{initial.id ? 'Edit' : 'New'} Category</h2>
          </div>
          <div className="p-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Name *</label>
                <input value={name} onChange={e => setName(e.target.value)} className="lumina-input text-sm mt-1 w-full" placeholder="e.g. Electronics" />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Description</label>
                <input value={description} onChange={e => setDescription(e.target.value)} className="lumina-input text-sm mt-1 w-full" placeholder="Optional" />
              </div>
            </div>
          </div>
          <div className="px-5 py-3 border-t border-border flex items-center justify-between">
            <div>{error && <p className="text-xs text-destructive">{error}</p>}</div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="lumina-btn-ghost text-xs py-1.5 px-3" disabled={saving}>Cancel</button>
              <button type="submit" className="lumina-btn-primary text-xs py-1.5 px-4" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Stock Capture Table ── */
type EnrichedItem = InventoryItem & { categoryName: string };
function StockCaptureTable({ items, onAdjust }: {
  items: EnrichedItem[];
  onAdjust: (itemId: string, newQty: number, prevQty: number, reason: string) => Promise<void>;
}) {
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [filterLoc, setFilterLoc] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [countSearch, setCountSearch] = useState('');

  const locations = useMemo(() => [...new Set(items.map(i => i.location).filter(Boolean))].sort(), [items]);
  const cats = useMemo(() => [...new Set(items.map(i => i.categoryName).filter(Boolean))].sort(), [items]);

  const displayed = useMemo(() => {
    let f = items;
    if (filterLoc) f = f.filter(i => i.location === filterLoc);
    if (filterCat) f = f.filter(i => i.categoryName === filterCat);
    if (countSearch) {
      const q = countSearch.toLowerCase();
      f = f.filter(i => i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q));
    }
    return f;
  }, [items, filterLoc, filterCat, countSearch]);

  const setCount = (id: string, val: string) => {
    setCounts(prev => ({ ...prev, [id]: val }));
    setSaved(prev => ({ ...prev, [id]: false }));
  };

  const handleSave = async (item: EnrichedItem) => {
    const raw = counts[item.id];
    if (raw === undefined || raw === '') return;
    const phys = Number(raw);
    if (isNaN(phys) || phys < 0) return;
    if (phys === item.quantity) { setSaved(prev => ({ ...prev, [item.id]: true })); return; }
    setSaving(prev => ({ ...prev, [item.id]: true }));
    try {
      await onAdjust(item.id, phys, item.quantity, `Stock count: system ${item.quantity} → physical ${phys}`);
      setSaved(prev => ({ ...prev, [item.id]: true }));
    } finally {
      setSaving(prev => ({ ...prev, [item.id]: false }));
    }
  };

  const pendingCount = Object.entries(counts).filter(([id, val]) => {
    const item = items.find(i => i.id === id);
    return item && val !== '' && Number(val) !== item.quantity && !saved[id];
  }).length;

  return (
    <div className="lumina-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <ClipboardList size={15} className="text-primary" />
          <p className="text-sm font-bold text-foreground">Stock Capture</p>
          {pendingCount > 0 && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 font-bold">{pendingCount} unsaved</span>}
        </div>
        <div className="relative">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={countSearch} onChange={e => setCountSearch(e.target.value)} placeholder="Search..." className="lumina-input text-xs py-1 pl-7 w-[140px]" />
        </div>
        <select value={filterLoc} onChange={e => setFilterLoc(e.target.value)} className="lumina-input text-xs py-1">
          <option value="">All Locations</option>
          {locations.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)} className="lumina-input text-xs py-1">
          <option value="">All Categories</option>
          {cats.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        {(filterLoc || filterCat || countSearch) && (
          <button onClick={() => { setFilterLoc(''); setFilterCat(''); setCountSearch(''); }} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"><X size={11} /> Clear</button>
        )}
      </div>

      {/* Table header */}
      <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-muted/20 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
        <span className="col-span-3">Item</span>
        <span className="col-span-1">SKU</span>
        <span className="col-span-2">Location</span>
        <span className="col-span-1 text-right">System Qty</span>
        <span className="col-span-2 text-center">Physical Count</span>
        <span className="col-span-1 text-right">Variance</span>
        <span className="col-span-2 text-center">Action</span>
      </div>

      {/* Table rows */}
      <div className="divide-y divide-border/30 max-h-[400px] overflow-y-auto">
        {displayed.map(item => {
          const raw = counts[item.id];
          const phys = raw !== undefined && raw !== '' ? Number(raw) : null;
          const variance = phys !== null ? phys - item.quantity : null;
          const isSaving = saving[item.id];
          const isSaved = saved[item.id];
          return (
            <div key={item.id} className={`grid grid-cols-12 gap-2 px-4 py-2 items-center text-xs transition-colors ${isSaved ? 'bg-emerald-500/5' : variance !== null && variance !== 0 ? 'bg-amber-500/5' : 'hover:bg-muted/10'}`}>
              <div className="col-span-3 min-w-0">
                <p className="font-medium text-foreground truncate">{item.name}</p>
                <p className="text-[10px] text-muted-foreground">{item.categoryName}</p>
              </div>
              <span className="col-span-1 text-muted-foreground font-mono truncate">{item.sku || '—'}</span>
              <span className="col-span-2 text-muted-foreground truncate">{item.location || '—'}</span>
              <span className="col-span-1 text-right font-bold tabular-nums text-foreground">{item.quantity}</span>
              <div className="col-span-2 flex justify-center">
                <input
                  type="number"
                  min={0}
                  value={raw ?? ''}
                  onChange={e => setCount(item.id, e.target.value)}
                  placeholder="—"
                  className={`lumina-input text-xs py-1 w-20 text-center tabular-nums ${isSaved ? 'border-emerald-500/50' : ''}`}
                />
              </div>
              <span className={`col-span-1 text-right font-bold tabular-nums ${variance === null ? 'text-muted-foreground' : variance === 0 ? 'text-emerald-600' : variance > 0 ? 'text-blue-600' : 'text-red-600'}`}>
                {variance === null ? '—' : variance > 0 ? `+${variance}` : variance}
              </span>
              <div className="col-span-2 flex justify-center">
                {isSaved ? (
                  <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1"><CheckCircle2 size={12} /> Saved</span>
                ) : (
                  <button
                    onClick={() => handleSave(item)}
                    disabled={raw === undefined || raw === '' || isSaving}
                    className={`flex items-center gap-1 text-[10px] font-semibold py-1 px-2.5 rounded-md transition-colors ${raw !== undefined && raw !== '' && !isSaving ? 'bg-primary/10 text-primary hover:bg-primary/20' : 'text-muted-foreground/40 cursor-not-allowed'}`}
                  >
                    <Save size={11} /> {isSaving ? 'Saving...' : 'Save'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {displayed.length === 0 && (
        <div className="text-center py-8">
          <p className="text-sm text-muted-foreground">No items match your filters</p>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   DAMAGE REPORT MODAL
   ═══════════════════════════════════════════════════════ */
function DamageReportModal({ open, onClose, item, onSubmit }: {
  open: boolean; onClose: () => void;
  item: InventoryItem | null;
  onSubmit: (data: { item_id: string; new_condition: string; qty_affected: number; description: string; reference: string }) => Promise<void>;
}) {
  const [newCondition, setNewCondition] = useState('damaged');
  const [qtyAffected, setQtyAffected] = useState(1);
  const [description, setDescription] = useState('');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && item) {
      // Default to 'damaged' but if item is already damaged suggest 'disposed'
      setNewCondition(item.condition === 'damaged' ? 'disposed' : 'damaged');
      setQtyAffected(1);
      setDescription('');
      setReference('');
    }
  }, [open, item]);

  const handleSubmit = async () => {
    if (!item || !description.trim()) return;
    setSaving(true);
    try {
      await onSubmit({ item_id: item.id, new_condition: newCondition, qty_affected: qtyAffected, description: description.trim(), reference: reference.trim() });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!open || !item) return null;
  const condInfo = CONDITIONS.find(c => c.value === item.condition);
  const damageConditions = CONDITIONS.filter(c => ['poor','damaged','disposed'].includes(c.value));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-background border border-border rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-orange-500/5">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-orange-500/15">
              <ShieldX size={16} className="text-orange-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">Report Damage</h2>
              <p className="text-[11px] text-muted-foreground">{item.name} {item.sku ? `· ${item.sku}` : ''}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground"><X size={15} /></button>
        </div>

        <div className="p-5 grid grid-cols-2 gap-5">
          {/* Left column */}
          <div className="space-y-4">
            {/* Current item status */}
            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1.5">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Current Status</p>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Condition</span>
                {condInfo && <Badge text={condInfo.label} className={condInfo.color} />}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Available Qty</span>
                <span className="text-xs font-semibold text-foreground">{item.quantity} {item.unit}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Location</span>
                <span className="text-xs text-foreground">{item.location || '—'}</span>
              </div>
            </div>

            {/* New condition */}
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">Update Condition To <span className="text-destructive">*</span></label>
              <div className="space-y-1.5">
                {damageConditions.map(c => (
                  <label key={c.value} className={`flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors ${newCondition === c.value ? 'border-orange-500/60 bg-orange-500/5' : 'border-border hover:bg-muted/30'}`}>
                    <input type="radio" name="damage_condition" value={c.value} checked={newCondition === c.value} onChange={() => setNewCondition(c.value)} className="accent-orange-500" />
                    <Badge text={c.label} className={c.color} />
                    <span className="text-[11px] text-muted-foreground">
                      {c.value === 'poor' && 'Functional but degraded'}
                      {c.value === 'damaged' && 'Impaired / needs repair'}
                      {c.value === 'disposed' && 'Write off / remove from stock'}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Qty affected */}
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">Units Affected</label>
              <input
                type="number" min={1} max={item.quantity}
                value={qtyAffected}
                onChange={e => setQtyAffected(Math.max(1, Math.min(item.quantity, Number(e.target.value))))}
                className="lumina-input w-full text-xs py-1.5"
              />
              <p className="text-[10px] text-muted-foreground mt-1">Max: {item.quantity} {item.unit} available</p>
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-4">
            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">Damage Description <span className="text-destructive">*</span></label>
              <textarea
                rows={5}
                placeholder="Describe what happened, how the damage occurred, visible signs of damage…"
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="lumina-input w-full text-xs py-1.5 resize-none"
              />
            </div>

            {/* Reference / incident number */}
            <div>
              <label className="block text-xs font-medium text-foreground mb-1">Incident / Reference No. (optional)</label>
              <input
                type="text"
                placeholder="e.g. INC-2025-001"
                value={reference}
                onChange={e => setReference(e.target.value)}
                className="lumina-input w-full text-xs py-1.5"
              />
            </div>

            {/* Info note */}
            <div className="rounded-lg bg-orange-500/8 border border-orange-500/20 p-3">
              <p className="text-[11px] text-orange-700 dark:text-orange-400 leading-relaxed">
                <span className="font-semibold">What happens:</span> The item's condition will be updated and a damage record will be logged in the movement history. If "Write off" is selected, the quantity will also be reduced.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-border bg-muted/10">
          <button onClick={onClose} className="lumina-btn-ghost text-xs px-3 py-1.5">Cancel</button>
          <button
            onClick={handleSubmit}
            disabled={!description.trim() || saving}
            className="lumina-btn-primary text-xs px-4 py-1.5 flex items-center gap-1.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-50"
          >
            <ShieldX size={13} />
            {saving ? 'Recording…' : 'Record Damage'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   MAIN INVENTORY TAB
   ═══════════════════════════════════════════════════════ */
type SubView = 'items' | 'categories' | 'movements' | 'alerts' | 'stockcount' | 'damaged';

export default function InventoryTab() {
  const { school, user } = useAuth();
  const { data: items, refetch: refetchItems } = useInventoryItems();
  const { data: categories, refetch: refetchCategories } = useInventoryCategories();
  const { data: movements, refetch: refetchMovements } = useInventoryMovements();

  const [subView, setSubView] = useState<SubView>('items');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [condFilter, setCondFilter] = useState('');

  // Item modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  // Movement modal
  const [movementOpen, setMovementOpen] = useState(false);
  const [movementItem, setMovementItem] = useState<InventoryItem | null>(null);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<InventoryCategory | null>(null);

  // Delete
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTable, setDeleteTable] = useState<string>('inventory_items');

  // Detail / expanded
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [stockCountTab, setStockCountTab] = useState<'download' | 'capture'>('download');

  // Damage report
  const [damageModalOpen, setDamageModalOpen] = useState(false);
  const [damageItem, setDamageItem] = useState<InventoryItem | null>(null);

  /* ─── Category map ── */
  const catMap = useMemo(() => new Map(categories.map(c => [c.id, c.name])), [categories]);

  /* ─── Enriched items ── */
  const enriched = useMemo(() =>
    items.map(item => ({ ...item, categoryName: catMap.get(item.categoryId ?? '') ?? 'Uncategorized' })),
    [items, catMap],
  );

  /* ─── Filtered items ── */
  const filtered = useMemo(() => {
    let f = enriched;
    if (search) {
      const q = search.toLowerCase();
      f = f.filter(i =>
        i.name.toLowerCase().includes(q) ||
        i.sku.toLowerCase().includes(q) ||
        i.location.toLowerCase().includes(q) ||
        i.supplier.toLowerCase().includes(q) ||
        i.assignedTo.toLowerCase().includes(q)
      );
    }
    if (catFilter) f = f.filter(i => i.categoryId === catFilter);
    if (statusFilter) f = f.filter(i => i.status === statusFilter);
    if (condFilter) f = f.filter(i => i.condition === condFilter);
    return f;
  }, [enriched, search, catFilter, statusFilter, condFilter]);

  /* ─── Low stock alerts ── */
  const lowStockItems = useMemo(() =>
    enriched.filter(i => i.quantity <= i.minQuantity && i.status !== 'disposed'),
    [enriched],
  );

  /* ─── Damaged / disposed items ── */
  const damagedItems = useMemo(() =>
    enriched.filter(i => i.condition === 'damaged' || i.condition === 'poor' || i.condition === 'disposed' || i.status === 'disposed'),
    [enriched],
  );

  /* ─── Warranty expiring soon (next 90 days) ── */
  const warrantyAlerts = useMemo(() => {
    const now = new Date();
    const threshold = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    return enriched.filter(i => {
      if (!i.warrantyExpiry) return false;
      const exp = new Date(i.warrantyExpiry);
      return exp >= now && exp <= threshold;
    });
  }, [enriched]);

  /* ─── Stats ── */
  const totalItems = items.length;
  const totalValue = items.reduce((s, i) => s + i.quantity * i.unitCost, 0);
  const totalStock = items.reduce((s, i) => s + i.quantity, 0);
  const uniqueLocations = new Set(items.map(i => i.location).filter(Boolean)).size;

  /* ─── Handlers ── */
  const handleSaveItem = async (data: Record<string, unknown>) => {
    if (editingItem) {
      await updateRow('inventory_items', editingItem.id, data);
    } else {
      await insertRow('inventory_items', data, school?.id);
    }
    await refetchItems();
  };

  const handleSaveMovement = async (data: Record<string, unknown>) => {
    await insertRow('inventory_movements', { ...data, performed_by: user?.id || null }, school?.id);
    // Update item quantity
    const itemId = data.item_id as string;
    const newQty = data.new_quantity as number;
    await updateRow('inventory_items', itemId, { quantity: newQty });
    await refetchItems();
    await refetchMovements();
  };

  const handleSaveDamage = async (data: { item_id: string; new_condition: string; qty_affected: number; description: string; reference: string }) => {
    const item = items.find(i => i.id === data.item_id);
    if (!item) return;
    const prevQty = item.quantity;
    const isWriteOff = data.new_condition === 'disposed';
    const newQty = isWriteOff ? Math.max(0, prevQty - data.qty_affected) : prevQty;
    const reason = `[DAMAGE] ${data.description}${data.reference ? ` (Ref: ${data.reference})` : ''}`;
    await updateRow('inventory_items', data.item_id, { condition: data.new_condition, ...(isWriteOff ? { quantity: newQty } : {}) });
    await insertRow('inventory_movements', {
      item_id: data.item_id,
      movement_type: isWriteOff ? 'disposed' : 'adjustment',
      quantity: data.qty_affected,
      previous_quantity: prevQty,
      new_quantity: newQty,
      reason,
      performed_by: user?.id || null,
    }, school?.id);
    await refetchItems();
    await refetchMovements();
  };

  const handleSaveCategory = async (data: Record<string, unknown>) => {
    if (editingCat) {
      await updateRow('inventory_categories', editingCat.id, data);
    } else {
      await insertRow('inventory_categories', data, school?.id);
    }
    await refetchCategories();
  };

  const handleDelete = async () => {
    if (deletingId) await deleteRow(deleteTable, deletingId);
    await refetchItems();
    await refetchCategories();
    await refetchMovements();
  };

  const openAddItem = () => { setEditingItem(null); setItemModalOpen(true); };
  const openEditItem = (item: InventoryItem) => { setEditingItem(item); setItemModalOpen(true); };
  const openMovement = (item: InventoryItem) => { setMovementItem(item); setMovementOpen(true); };
  const openDeleteItem = (id: string) => { setDeletingId(id); setDeleteTable('inventory_items'); setDeleteOpen(true); };
  const openAddCat = () => { setEditingCat(null); setCatModalOpen(true); };
  const openEditCat = (c: InventoryCategory) => { setEditingCat(c); setCatModalOpen(true); };
  const openDeleteCat = (id: string) => { setDeletingId(id); setDeleteTable('inventory_categories'); setDeleteOpen(true); };
  const openDamage = (item: InventoryItem) => { setDamageItem(item); setDamageModalOpen(true); };

  /* ─── Export CSV ── */
  const exportCsv = () => {
    const escCsv = (v: string) => v.includes(',') || v.includes('"') || v.includes('\n') ? `"${v.replace(/"/g, '""')}"` : v;
    const headers = ['Name','SKU','Category','Location','Quantity','Unit','Unit Cost','Condition','Status','Supplier','Assigned To','Acquired Date','Warranty Expiry','Notes'];
    const rows = filtered.map(i => [
      i.name, i.sku, i.categoryName ?? '', i.location, String(i.quantity), i.unit,
      String(i.unitCost), i.condition, i.status, i.supplier, i.assignedTo,
      i.acquiredDate, i.warrantyExpiry, i.notes,
    ].map(escCsv).join(','));
    const csv = [headers.map(escCsv).join(','), ...rows].join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /* ─── Download Stock Count Sheet (CSV) ── */
  const downloadStockSheetCsv = (sheetItems: typeof enriched, sheetTitle: string) => {
    const escCsv = (v: string) => v.includes(',') || v.includes('"') || v.includes('\n') ? `"${v.replace(/"/g, '""')}"` : v;
    const headers = ['#','Item Name','SKU / Asset Tag','Category','Location','Unit','System Qty','Physical Count','Variance','Notes'];
    const rows = sheetItems.map((i, idx) => [
      String(idx + 1), i.name, i.sku || '', i.categoryName ?? '', i.location || '', i.unit,
      String(i.quantity), '', '', '',
    ].map(escCsv).join(','));
    const csv = [headers.map(escCsv).join(','), ...rows].join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-count-sheet-${sheetTitle.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /* ─── Download Stock Count Sheet (PDF via jsPDF + autoTable) ── */
  const downloadStockSheetPdf = (sheetItems: typeof enriched, sheetTitle: string) => {
    const schoolName = school?.name || 'School';
    const date = new Date().toLocaleDateString();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

    // Header
    doc.setFontSize(16);
    doc.text(schoolName, 14, 15);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Stock Count Sheet — ${sheetTitle}`, 14, 22);
    doc.setFontSize(9);
    doc.text(`Date: ${date}   |   Total Items: ${sheetItems.length}   |   Counted By: ____________________`, 14, 28);

    // Table
    autoTable(doc, {
      startY: 33,
      head: [['#', 'Item Name', 'SKU', 'Category', 'Location', 'Unit', 'System Qty', 'Physical Count', 'Variance', 'Notes']],
      body: sheetItems.map((i, idx) => [
        idx + 1, i.name, i.sku || '—', i.categoryName ?? '', i.location || '—', i.unit, i.quantity, '', '', '',
      ]),
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold', fontSize: 7 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        6: { halign: 'center', fontStyle: 'bold' },
        7: { cellWidth: 25, fillColor: [249, 250, 251] },
        8: { cellWidth: 22, fillColor: [249, 250, 251] },
        9: { cellWidth: 30, fillColor: [249, 250, 251] },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    // Signature block
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const finalY: number = (doc as any).lastAutoTable?.finalY ?? 180;
    const sigY = finalY + 15;
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.line(14, sigY, 80, sigY);
    doc.text('Counted By (Signature)', 14, sigY + 4);
    doc.line(100, sigY, 166, sigY);
    doc.text('Verified By (Signature)', 100, sigY + 4);
    doc.line(186, sigY, 252, sigY);
    doc.text('Date Completed', 186, sigY + 4);

    doc.save(`stock-count-sheet-${sheetTitle.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  /* ─── Movement item name map ── */
  const itemNameMap = useMemo(() => new Map(items.map(i => [i.id, i.name])), [items]);

  /* ─── Sub-view tabs ── */
  const tabs: { key: SubView; label: string; icon: typeof Package; count?: number }[] = [
    { key: 'items', label: 'All Items', icon: Boxes, count: totalItems },
    { key: 'categories', label: 'Categories', icon: Tag, count: categories.length },
    { key: 'movements', label: 'History', icon: History, count: movements.length },
    { key: 'alerts', label: 'Alerts', icon: ShieldAlert, count: lowStockItems.length + warrantyAlerts.length },
    { key: 'damaged', label: 'Damaged Goods', icon: ShieldX, count: damagedItems.length },
    { key: 'stockcount', label: 'Stock Count', icon: ClipboardList },
  ];

  return (
    <div className="space-y-5">
      {/* ── Stats ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="lumina-card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center"><Boxes size={18} className="text-blue-600" /></div>
          <div>
            <p className="text-2xl font-bold text-foreground">{totalItems}</p>
            <p className="text-xs text-muted-foreground">Unique Items</p>
          </div>
        </div>
        <div className="lumina-card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center"><Package size={18} className="text-emerald-600" /></div>
          <div>
            <p className="text-2xl font-bold text-foreground">{totalStock.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Total Stock</p>
          </div>
        </div>
        <div className="lumina-card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center"><BarChart3 size={18} className="text-violet-600" /></div>
          <div>
            <p className="text-2xl font-bold text-foreground">R{totalValue >= 1000 ? `${(totalValue / 1000).toFixed(1)}k` : totalValue.toFixed(0)}</p>
            <p className="text-xs text-muted-foreground">Total Value</p>
          </div>
        </div>
        <div className="lumina-card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
            {lowStockItems.length > 0 ? <AlertTriangle size={18} className="text-amber-600" /> : <CheckCircle2 size={18} className="text-emerald-600" />}
          </div>
          <div>
            <p className="text-2xl font-bold text-foreground">{lowStockItems.length}</p>
            <p className="text-xs text-muted-foreground">Low Stock Alerts</p>
          </div>
        </div>
      </div>

      {/* ── Sub-view tabs ── */}
      <div className="flex items-center gap-1 border-b border-border overflow-x-auto">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setSubView(t.key)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${subView === t.key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
            >
              <Icon size={14} /> {t.label}
              {t.count != null && t.count > 0 && (
                <span className={`ml-1 text-[10px] px-1.5 py-0.5 rounded-full font-bold ${t.key === 'alerts' && t.count > 0 ? 'bg-red-500/10 text-red-600' : 'bg-muted text-muted-foreground'}`}>{t.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* ═════════════════════════════════════════════════
         ITEMS VIEW
         ═════════════════════════════════════════════════ */}
      {subView === 'items' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search items, SKU, location, supplier..." className="lumina-input pl-9 text-sm w-full" />
              </div>
              <button onClick={exportCsv} className="lumina-btn-ghost text-xs py-2 px-3 shrink-0"><Download size={14} /> Export</button>
              <button onClick={openAddItem} className="lumina-btn-primary text-xs py-2 px-3 shrink-0"><Plus size={14} /> Add Item</button>
            </div>
            <div className="flex items-center gap-2">
              <Filter size={13} className="text-muted-foreground shrink-0" />
              <select value={catFilter} onChange={e => setCatFilter(e.target.value)} className="lumina-input text-sm py-1.5">
                <option value="">All Categories</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input text-sm py-1.5">
                <option value="">All Statuses</option>
                {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <select value={condFilter} onChange={e => setCondFilter(e.target.value)} className="lumina-input text-sm py-1.5">
                <option value="">All Conditions</option>
                {CONDITIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              {(catFilter || statusFilter || condFilter) && (
                <button onClick={() => { setCatFilter(''); setStatusFilter(''); setCondFilter(''); }} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"><X size={12} /> Clear</button>
              )}
            </div>
          </div>

          {/* Empty */}
          {filtered.length === 0 && (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
                <Package size={28} className="text-muted-foreground/40" />
              </div>
              <p className="text-lg font-semibold text-foreground">No inventory items</p>
              <p className="text-sm text-muted-foreground mt-1">Add your first item to start managing stock.</p>
              <button onClick={openAddItem} className="lumina-btn-primary mt-4 mx-auto"><Plus size={16} /> Add Item</button>
            </div>
          )}

          {/* Item cards */}
          <div className="space-y-2">
            {filtered.map(item => {
              const isLow = item.quantity <= item.minQuantity && item.status !== 'disposed';
              const isExpanded = expandedItem === item.id;
              const condInfo = CONDITIONS.find(c => c.value === item.condition);
              const statusInfo = STATUSES.find(s => s.value === item.status);

              return (
                <div key={item.id} className="lumina-card overflow-hidden">
                  {/* Row */}
                  <div className="flex items-center gap-3 px-4 py-3">
                    {/* Expand arrow */}
                    <button onClick={() => setExpandedItem(isExpanded ? null : item.id)} className="text-muted-foreground hover:text-foreground p-0.5">
                      {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    </button>

                    {/* Icon / avatar */}
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${isLow ? 'bg-red-500/10' : 'bg-primary/10'}`}>
                      {isLow ? <AlertTriangle size={18} className="text-red-500" /> : <Package size={18} className="text-primary" />}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-foreground truncate">{item.name}</p>
                        {item.sku && <span className="text-[10px] text-muted-foreground font-mono">{item.sku}</span>}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        <span>{item.categoryName}</span>
                        {item.location && <><span>·</span><span className="flex items-center gap-0.5"><MapPin size={10} />{item.location}</span></>}
                      </div>
                    </div>

                    {/* Quantity */}
                    <div className="text-right shrink-0">
                      <p className={`text-lg font-bold tabular-nums ${isLow ? 'text-red-600' : 'text-foreground'}`}>{item.quantity}</p>
                      <p className="text-[10px] text-muted-foreground">{item.unit}</p>
                    </div>

                    {/* Badges */}
                    <div className="hidden sm:flex items-center gap-1.5">
                      {condInfo && <Badge text={condInfo.label} className={condInfo.color} />}
                      {statusInfo && <Badge text={statusInfo.label} className={statusInfo.color} />}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button onClick={() => openMovement(item)} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="Stock Movement"><ArrowDownToLine size={14} /></button>
                      <button onClick={() => openDamage(item)} className="p-1.5 rounded-md hover:bg-orange-500/10 text-muted-foreground hover:text-orange-600" title="Report Damage"><ShieldX size={14} /></button>
                      <button onClick={() => openEditItem(item)} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="Edit"><Pencil size={14} /></button>
                      <button onClick={() => openDeleteItem(item.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive" title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </div>

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div className="border-t border-border bg-muted/10 px-5 py-4">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                        <div><span className="text-muted-foreground">Unit Cost</span><p className="font-semibold text-foreground mt-0.5">R{item.unitCost.toFixed(2)}</p></div>
                        <div><span className="text-muted-foreground">Total Value</span><p className="font-semibold text-foreground mt-0.5">R{(item.quantity * item.unitCost).toFixed(2)}</p></div>
                        <div><span className="text-muted-foreground">Reorder Level</span><p className="font-semibold text-foreground mt-0.5">{item.minQuantity} {item.unit}</p></div>
                        <div><span className="text-muted-foreground">Supplier</span><p className="font-semibold text-foreground mt-0.5">{item.supplier || '—'}</p></div>
                        <div><span className="text-muted-foreground">Assigned To</span><p className="font-semibold text-foreground mt-0.5">{item.assignedTo || '—'}</p></div>
                        <div><span className="text-muted-foreground">Acquired</span><p className="font-semibold text-foreground mt-0.5">{item.acquiredDate || '—'}</p></div>
                        <div><span className="text-muted-foreground">Warranty</span><p className="font-semibold text-foreground mt-0.5">{item.warrantyExpiry || '—'}</p></div>
                        <div><span className="text-muted-foreground">Condition</span><p className="font-semibold text-foreground mt-0.5 capitalize">{item.condition}</p></div>
                      </div>
                      {item.description && <p className="text-xs text-muted-foreground mt-3">{item.description}</p>}
                      {item.notes && <p className="text-xs text-muted-foreground mt-1 italic">{item.notes}</p>}

                      {/* Recent movements for this item */}
                      {(() => {
                        const itemMovements = movements.filter(m => m.itemId === item.id).slice(0, 5);
                        if (itemMovements.length === 0) return null;
                        return (
                          <div className="mt-4">
                            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Recent Activity</p>
                            <div className="space-y-1">
                              {itemMovements.map(m => {
                                const mt = MOVEMENT_TYPES.find(t => t.value === m.movementType);
                                const MIcon = mt?.icon ?? RotateCcw;
                                return (
                                  <div key={m.id} className="flex items-center gap-2 text-xs py-1">
                                    <MIcon size={12} className={mt?.color ?? 'text-muted-foreground'} />
                                    <span className="font-medium text-foreground">{mt?.label ?? m.movementType}</span>
                                    <span className="text-muted-foreground">×{m.quantity}</span>
                                    <span className="text-muted-foreground">→ {m.newQuantity}</span>
                                    {m.reason && <span className="text-muted-foreground truncate">— {m.reason}</span>}
                                    <span className="ml-auto text-muted-foreground shrink-0">{new Date(m.createdAt).toLocaleDateString()}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════
         CATEGORIES VIEW
         ═════════════════════════════════════════════════ */}
      {subView === 'categories' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{categories.length} categories</p>
            <button onClick={openAddCat} className="lumina-btn-primary text-xs py-2 px-3"><Plus size={14} /> Add Category</button>
          </div>

          {categories.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4"><Tag size={28} className="text-muted-foreground/40" /></div>
              <p className="text-lg font-semibold text-foreground">No categories yet</p>
              <p className="text-sm text-muted-foreground mt-1">Create categories to organise your inventory.</p>
              <button onClick={openAddCat} className="lumina-btn-primary mt-4 mx-auto"><Plus size={16} /> Add Category</button>
            </div>
          ) : (
            <div className="lumina-card overflow-hidden">
              <div className="grid grid-cols-12 gap-2 px-5 py-2.5 bg-muted/20 text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                <span className="col-span-3">Name</span>
                <span className="col-span-3">Description</span>
                <span className="col-span-1 text-right">Items</span>
                <span className="col-span-1 text-right">Stock</span>
                <span className="col-span-2 text-right">Value</span>
                <span className="col-span-2 text-right">Actions</span>
              </div>
              <div className="divide-y divide-border/30">
                {categories.map(cat => {
                  const catItems = items.filter(i => i.categoryId === cat.id);
                  const count = catItems.length;
                  const catStock = catItems.reduce((s, i) => s + i.quantity, 0);
                  const catValue = catItems.reduce((s, i) => s + i.quantity * i.unitCost, 0);
                  return (
                    <div key={cat.id} className="grid grid-cols-12 gap-2 px-5 py-3 items-center text-sm hover:bg-muted/10 transition-colors">
                      <div className="col-span-3 flex items-center gap-2">
                        <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center shrink-0"><Tag size={13} className="text-primary" /></div>
                        <span className="font-semibold text-foreground truncate">{cat.name}</span>
                      </div>
                      <span className="col-span-3 text-xs text-muted-foreground truncate">{cat.description || '—'}</span>
                      <span className="col-span-1 text-right font-semibold tabular-nums text-foreground">{count}</span>
                      <span className="col-span-1 text-right font-semibold tabular-nums text-foreground">{catStock.toLocaleString()}</span>
                      <span className="col-span-2 text-right font-semibold tabular-nums text-foreground">R{catValue >= 1000 ? `${(catValue / 1000).toFixed(1)}k` : catValue.toFixed(0)}</span>
                      <div className="col-span-2 flex justify-end gap-0.5">
                        <button onClick={() => openEditCat(cat)} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground"><Pencil size={13} /></button>
                        <button onClick={() => openDeleteCat(cat.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 size={13} /></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═════════════════════════════════════════════════
         MOVEMENTS / HISTORY VIEW
         ═════════════════════════════════════════════════ */}
      {subView === 'movements' && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{movements.length} movements recorded</p>

          {movements.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4"><History size={28} className="text-muted-foreground/40" /></div>
              <p className="text-lg font-semibold text-foreground">No stock movements yet</p>
              <p className="text-sm text-muted-foreground mt-1">Use the stock movement action on items to log activity.</p>
            </div>
          ) : (
            <div className="lumina-card overflow-hidden">
              {/* Table header */}
              <div className="grid grid-cols-12 gap-2 px-5 py-2.5 bg-muted/20 text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                <span className="col-span-1">Type</span>
                <span className="col-span-3">Item</span>
                <span className="col-span-1 text-right">Qty</span>
                <span className="col-span-2 text-right">Stock Change</span>
                <span className="col-span-2">Reason</span>
                <span className="col-span-1">Ref</span>
                <span className="col-span-2 text-right">Date</span>
              </div>
              <div className="divide-y divide-border/30 max-h-[500px] overflow-y-auto">
                {movements.map(m => {
                  const mt = MOVEMENT_TYPES.find(t => t.value === m.movementType);
                  const MIcon = mt?.icon ?? RotateCcw;
                  return (
                    <div key={m.id} className="grid grid-cols-12 gap-2 px-5 py-3 items-center text-sm hover:bg-muted/10 transition-colors">
                      <div className="col-span-1 flex items-center gap-1">
                        <MIcon size={14} className={mt?.color ?? 'text-muted-foreground'} />
                      </div>
                      <span className="col-span-3 font-medium text-foreground truncate">{itemNameMap.get(m.itemId) ?? 'Unknown'}</span>
                      <span className="col-span-1 text-right font-semibold tabular-nums text-foreground">{m.quantity}</span>
                      <span className="col-span-2 text-right text-xs text-muted-foreground tabular-nums">{m.previousQuantity} → {m.newQuantity}</span>
                      <span className="col-span-2 text-xs text-muted-foreground truncate">{m.reason || '—'}</span>
                      <span className="col-span-1 text-xs text-muted-foreground font-mono truncate">{m.reference || '—'}</span>
                      <span className="col-span-2 text-right text-xs text-muted-foreground">{new Date(m.createdAt).toLocaleString()}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═════════════════════════════════════════════════
         ALERTS VIEW
         ═════════════════════════════════════════════════ */}
      {subView === 'alerts' && (
        <div className="space-y-5">
          {/* Low stock */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <TrendingDown size={16} className="text-red-500" />
              <h3 className="text-sm font-bold text-foreground">Low Stock ({lowStockItems.length})</h3>
            </div>
            {lowStockItems.length === 0 ? (
              <div className="lumina-card p-6 text-center">
                <CheckCircle2 size={24} className="text-emerald-600 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">All stock levels are healthy</p>
              </div>
            ) : (
              <div className="space-y-2">
                {lowStockItems.map(item => (
                  <div key={item.id} className="lumina-card px-4 py-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0"><AlertTriangle size={16} className="text-red-500" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.categoryName} · {item.location || 'No location'}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-red-600 tabular-nums">{item.quantity} / {item.minQuantity} {item.unit}</p>
                      <p className="text-[10px] text-muted-foreground">Current / Min</p>
                    </div>
                    <button onClick={() => openMovement(item)} className="lumina-btn-primary text-xs py-1.5 px-3 shrink-0"><ArrowDownToLine size={12} /> Restock</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Warranty expiring */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Wrench size={16} className="text-amber-600" />
              <h3 className="text-sm font-bold text-foreground">Warranty Expiring Soon ({warrantyAlerts.length})</h3>
            </div>
            {warrantyAlerts.length === 0 ? (
              <div className="lumina-card p-6 text-center">
                <CheckCircle2 size={24} className="text-emerald-600 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No warranties expiring in the next 90 days</p>
              </div>
            ) : (
              <div className="space-y-2">
                {warrantyAlerts.map(item => {
                  const daysLeft = Math.ceil((new Date(item.warrantyExpiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                  return (
                    <div key={item.id} className="lumina-card px-4 py-3 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0"><Wrench size={16} className="text-amber-600" /></div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.sku || 'No SKU'} · {item.supplier || 'No supplier'}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`text-sm font-bold tabular-nums ${daysLeft <= 30 ? 'text-red-600' : 'text-amber-600'}`}>{daysLeft} days</p>
                        <p className="text-[10px] text-muted-foreground">Exp: {item.warrantyExpiry}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════════
         DAMAGED GOODS VIEW
         ═════════════════════════════════════════════════ */}
      {subView === 'damaged' && (() => {
        const conditionGroups: Record<string, { label: string; color: string; bg: string; icon: typeof ShieldX; items: typeof damagedItems }> = {
          damaged:  { label: 'Damaged',  color: 'text-red-600',    bg: 'bg-red-500/10',    icon: ShieldX,   items: damagedItems.filter(i => i.condition === 'damaged') },
          poor:     { label: 'Poor',     color: 'text-orange-600', bg: 'bg-orange-500/10', icon: Hammer,    items: damagedItems.filter(i => i.condition === 'poor') },
          disposed: { label: 'Disposed', color: 'text-gray-500',   bg: 'bg-gray-500/10',   icon: PackageX,  items: damagedItems.filter(i => i.condition === 'disposed' || i.status === 'disposed') },
        };
        return (
          <div className="space-y-5">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              {Object.entries(conditionGroups).map(([key, g]) => {
                const Icon = g.icon;
                return (
                  <div key={key} className="lumina-card p-4 flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg ${g.bg} flex items-center justify-center`}><Icon size={18} className={g.color} /></div>
                    <div>
                      <p className={`text-2xl font-bold ${g.color}`}>{g.items.length}</p>
                      <p className="text-xs text-muted-foreground">{g.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {damagedItems.length === 0 ? (
              <div className="text-center py-16">
                <div className="w-16 h-16 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4"><CheckCircle2 size={28} className="text-emerald-500/60" /></div>
                <p className="text-lg font-semibold text-foreground">No damaged or disposed items</p>
                <p className="text-sm text-muted-foreground mt-1">Items marked as damaged, poor, or disposed will appear here.</p>
              </div>
            ) : (
              <>
                {Object.entries(conditionGroups).filter(([, g]) => g.items.length > 0).map(([key, g]) => {
                  const Icon = g.icon;
                  return (
                    <div key={key}>
                      <div className="flex items-center gap-2 mb-2">
                        <Icon size={15} className={g.color} />
                        <h3 className="text-sm font-bold text-foreground">{g.label} ({g.items.length})</h3>
                        <button
                          onClick={() => {
                            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
                            doc.setFontSize(14); doc.text(`${school?.name || 'School'} — ${g.label} Goods Report`, 14, 14);
                            doc.setFontSize(9); doc.setTextColor(120); doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 20);
                            autoTable(doc, {
                              startY: 25,
                              head: [['Item', 'SKU', 'Category', 'Location', 'Qty', 'Unit', 'Value (R)', 'Condition', 'Status', 'Notes']],
                              body: g.items.map(i => [i.name, i.sku || '—', i.categoryName ?? '', i.location || '—', i.quantity, i.unit, (i.quantity * i.unitCost).toFixed(2), i.condition, i.status, i.notes || '']),
                              styles: { fontSize: 8 },
                              headStyles: { fillColor: [220, 38, 38], textColor: 255, fontStyle: 'bold', fontSize: 7 },
                            });
                            doc.save(`${key}-goods-${new Date().toISOString().slice(0,10)}.pdf`);
                          }}
                          className="ml-auto lumina-btn-ghost text-[10px] py-1 px-2"
                        >
                          <Download size={11} /> PDF Report
                        </button>
                      </div>
                      <div className="lumina-card overflow-hidden">
                        <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-muted/20 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                          <span className="col-span-3">Item</span>
                          <span className="col-span-1">SKU</span>
                          <span className="col-span-2">Location</span>
                          <span className="col-span-1 text-right">Qty</span>
                          <span className="col-span-1 text-right">Value</span>
                          <span className="col-span-2">Status</span>
                          <span className="col-span-2 text-right">Actions</span>
                        </div>
                        <div className="divide-y divide-border/30">
                          {g.items.map(item => {
                            const statusInfo = STATUSES.find(s => s.value === item.status);
                            return (
                              <div key={item.id} className="grid grid-cols-12 gap-2 px-4 py-3 items-center text-xs hover:bg-muted/10">
                                <div className="col-span-3 min-w-0">
                                  <p className="font-semibold text-foreground truncate">{item.name}</p>
                                  <p className="text-[10px] text-muted-foreground">{item.categoryName}</p>
                                </div>
                                <span className="col-span-1 text-muted-foreground font-mono truncate">{item.sku || '—'}</span>
                                <span className="col-span-2 text-muted-foreground truncate">{item.location || '—'}</span>
                                <span className="col-span-1 text-right font-bold tabular-nums text-foreground">{item.quantity}</span>
                                <span className="col-span-1 text-right text-muted-foreground tabular-nums">R{(item.quantity * item.unitCost).toFixed(0)}</span>
                                <div className="col-span-2">{statusInfo && <Badge text={statusInfo.label} className={statusInfo.color} />}</div>
                                <div className="col-span-2 flex justify-end gap-0.5">
                                  <button onClick={() => openMovement(item)} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="Record movement"><RotateCcw size={13} /></button>
                                  <button onClick={() => openEditItem(item)} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="Edit"><Pencil size={13} /></button>
                                  <button onClick={() => openDeleteItem(item.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive" title="Delete"><Trash2 size={13} /></button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Full damaged report */}
                <div className="flex items-center justify-between rounded-lg bg-muted/30 border border-border px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Full Damaged Goods Report</p>
                    <p className="text-[10px] text-muted-foreground">All {damagedItems.length} damaged / poor / disposed items</p>
                  </div>
                  <button
                    onClick={() => {
                      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
                      doc.setFontSize(14); doc.text(`${school?.name || 'School'} — Damaged Goods Report`, 14, 14);
                      doc.setFontSize(9); doc.setTextColor(120); doc.text(`Generated: ${new Date().toLocaleDateString()}   |   Total items: ${damagedItems.length}`, 14, 20);
                      autoTable(doc, {
                        startY: 25,
                        head: [['Item', 'SKU', 'Category', 'Location', 'Qty', 'Unit', 'Value (R)', 'Condition', 'Status', 'Notes']],
                        body: damagedItems.map(i => [i.name, i.sku || '—', i.categoryName ?? '', i.location || '—', i.quantity, i.unit, (i.quantity * i.unitCost).toFixed(2), i.condition, i.status, i.notes || '']),
                        styles: { fontSize: 8 },
                        headStyles: { fillColor: [107, 114, 128], textColor: 255, fontStyle: 'bold', fontSize: 7 },
                        columnStyles: { 7: { fontStyle: 'bold' }, 8: { fontStyle: 'bold' } },
                      });
                      doc.save(`damaged-goods-full-${new Date().toISOString().slice(0,10)}.pdf`);
                    }}
                    className="lumina-btn-primary text-xs py-1.5 px-3"
                  >
                    <Download size={13} /> Export Full PDF
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })()}

      {/* ═════════════════════════════════════════════════
         STOCK COUNT VIEW
         ═════════════════════════════════════════════════ */}
      {subView === 'stockcount' && (() => {
        const locationGroups = new Map<string, typeof enriched>();
        const categoryGroups = new Map<string, typeof enriched>();
        enriched.forEach(item => {
          const loc = item.location || 'Unassigned Location';
          if (!locationGroups.has(loc)) locationGroups.set(loc, []);
          locationGroups.get(loc)!.push(item);
          const cat = item.categoryName || 'Uncategorized';
          if (!categoryGroups.has(cat)) categoryGroups.set(cat, []);
          categoryGroups.get(cat)!.push(item);
        });
        return (
          <div className="space-y-4">
            {/* Inner tabs */}
            <div className="flex items-center gap-1 border-b border-border">
              <button
                onClick={() => setStockCountTab('download')}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${stockCountTab === 'download' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
              >
                <Download size={13} /> Download Sheets
              </button>
              <button
                onClick={() => setStockCountTab('capture')}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${stockCountTab === 'capture' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
              >
                <ClipboardList size={13} /> Capture Stock
              </button>
            </div>

            {/* ── Download tab ── */}
            {stockCountTab === 'download' && (
              <div className="space-y-4">
                <div className="lumina-card p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center"><ClipboardList size={16} className="text-primary" /></div>
                  <div>
                    <p className="text-sm font-bold text-foreground">Download Stock Count Sheets</p>
                    <p className="text-xs text-muted-foreground">Print PDF sheets, count physically, then capture results below</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => downloadStockSheetCsv(enriched, 'Full-Inventory')} className="lumina-btn-ghost text-xs py-1.5 px-3"><FileSpreadsheet size={13} /> Full CSV</button>
                  <button onClick={() => downloadStockSheetPdf(enriched, 'Full Inventory')} className="lumina-btn-primary text-xs py-1.5 px-3"><Download size={13} /> Full PDF</button>
                </div>
              </div>

              {/* Sheets table */}
              <div className="border border-border rounded-lg overflow-hidden">
                <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-muted/20 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  <span className="col-span-1">Type</span>
                  <span className="col-span-4">Name</span>
                  <span className="col-span-2 text-right">Items</span>
                  <span className="col-span-2 text-right">Total Stock</span>
                  <span className="col-span-3 text-right">Download</span>
                </div>
                <div className="divide-y divide-border/30 max-h-[220px] overflow-y-auto">
                  {Array.from(locationGroups.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([loc, locItems]) => (
                    <div key={`loc-${loc}`} className="grid grid-cols-12 gap-2 px-4 py-2 items-center text-xs hover:bg-muted/10">
                      <span className="col-span-1"><MapPin size={12} className="text-muted-foreground" /></span>
                      <span className="col-span-4 font-medium text-foreground truncate">{loc}</span>
                      <span className="col-span-2 text-right tabular-nums text-muted-foreground">{locItems.length}</span>
                      <span className="col-span-2 text-right tabular-nums text-muted-foreground">{locItems.reduce((s, i) => s + i.quantity, 0)}</span>
                      <div className="col-span-3 flex justify-end gap-1">
                        <button onClick={() => downloadStockSheetCsv(locItems, loc)} className="p-1 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="CSV"><FileSpreadsheet size={12} /></button>
                        <button onClick={() => downloadStockSheetPdf(locItems, loc)} className="p-1 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="PDF"><Download size={12} /></button>
                      </div>
                    </div>
                  ))}
                  {Array.from(categoryGroups.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([cat, catItems]) => (
                    <div key={`cat-${cat}`} className="grid grid-cols-12 gap-2 px-4 py-2 items-center text-xs hover:bg-muted/10">
                      <span className="col-span-1"><Tag size={12} className="text-muted-foreground" /></span>
                      <span className="col-span-4 font-medium text-foreground truncate">{cat}</span>
                      <span className="col-span-2 text-right tabular-nums text-muted-foreground">{catItems.length}</span>
                      <span className="col-span-2 text-right tabular-nums text-muted-foreground">{catItems.reduce((s, i) => s + i.quantity, 0)}</span>
                      <div className="col-span-3 flex justify-end gap-1">
                        <button onClick={() => downloadStockSheetCsv(catItems, cat)} className="p-1 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="CSV"><FileSpreadsheet size={12} /></button>
                        <button onClick={() => downloadStockSheetPdf(catItems, cat)} className="p-1 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="PDF"><Download size={12} /></button>
                      </div>
                    </div>
                  ))}
                  {lowStockItems.length > 0 && (
                    <div className="grid grid-cols-12 gap-2 px-4 py-2 items-center text-xs hover:bg-muted/10 bg-red-500/5">
                      <span className="col-span-1"><AlertTriangle size={12} className="text-red-500" /></span>
                      <span className="col-span-4 font-medium text-red-600">Low Stock Items</span>
                      <span className="col-span-2 text-right tabular-nums text-red-600">{lowStockItems.length}</span>
                      <span className="col-span-2 text-right tabular-nums text-muted-foreground">{lowStockItems.reduce((s, i) => s + i.quantity, 0)}</span>
                      <div className="col-span-3 flex justify-end gap-1">
                        <button onClick={() => downloadStockSheetCsv(lowStockItems.map(i => ({...i, categoryName: catMap.get(i.categoryId ?? '') ?? 'Uncategorized'})), 'Low-Stock')} className="p-1 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="CSV"><FileSpreadsheet size={12} /></button>
                        <button onClick={() => downloadStockSheetPdf(lowStockItems.map(i => ({...i, categoryName: catMap.get(i.categoryId ?? '') ?? 'Uncategorized'})), 'Low-Stock')} className="p-1 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="PDF"><Download size={12} /></button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
                </div>

                {/* Tips */}
                <div className="rounded-lg bg-muted/30 border border-border p-4">
                  <p className="text-xs font-semibold text-foreground mb-2">How to use</p>
                  <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                    <li>Download a PDF sheet for a specific location or category</li>
                    <li>Physically count each item and record on the sheet</li>
                    <li>Switch to the <strong>Capture Stock</strong> tab to enter your counts</li>
                    <li>Keep signed PDF sheets on file for audit purposes</li>
                  </ol>
                </div>
              </div>
            )}

            {/* ── Capture tab ── */}
            {stockCountTab === 'capture' && (
              <StockCaptureTable
                items={enriched}
                onAdjust={async (itemId, newQty, prevQty, reason) => {
                  await insertRow('inventory_movements', {
                    item_id: itemId,
                    movement_type: 'adjustment',
                    quantity: Math.abs(newQty - prevQty),
                    previous_quantity: prevQty,
                    new_quantity: newQty,
                    reason: reason || 'Stock count adjustment',
                    performed_by: user?.id || null,
                    reference: `COUNT-${new Date().toISOString().slice(0,10)}`,
                  }, school?.id);
                  await updateRow('inventory_items', itemId, { quantity: newQty });
                  await refetchItems();
                  await refetchMovements();
                }}
              />
            )}
          </div>
        );
      })()}

      {/* ── Modals ── */}
      <ItemFormModal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? 'Edit Inventory Item' : 'Add Inventory Item'}
        initial={editingItem ?? {}}
        categories={categories}
        onSubmit={handleSaveItem}
      />
      <MovementModal
        open={movementOpen}
        onClose={() => setMovementOpen(false)}
        item={movementItem}
        onSubmit={handleSaveMovement}
      />
      <CategoryFormModal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        initial={editingCat ?? {}}
        onSubmit={handleSaveCategory}
      />
      <DeleteDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete item?"
        description="This action cannot be undone."
      />
      <DamageReportModal
        open={damageModalOpen}
        onClose={() => setDamageModalOpen(false)}
        item={damageItem}
        onSubmit={handleSaveDamage}
      />
    </div>
  );
}
