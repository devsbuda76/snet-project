import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useTransportRoutes, useTransportPassengers, useStudents } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { Bus, Plus, Pencil, Trash2, Search, Loader2, X, Users, MapPin } from 'lucide-react';
import type { TransportRoute, TransportPassenger } from '@/types';

export function TransportPanel() {
  const { school } = useAuth();
  const { data: routes, loading: lr, refetch: refetchRoutes } = useTransportRoutes();
  const { data: passengers, loading: lp, refetch: refetchPassengers } = useTransportPassengers();
  const { data: students } = useStudents();
  const loading = lr || lp;

  const [search, setSearch] = useState('');
  const [selectedRoute, setSelectedRoute] = useState<string>('');
  const [editingRoute, setEditingRoute] = useState<TransportRoute | null>(null);
  const [addingRoute, setAddingRoute] = useState(false);
  const [addingPassenger, setAddingPassenger] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState<{ id: string; table: string }>({ id: '', table: '' });

  const filteredRoutes = useMemo(() => routes.filter(r => !search || r.routeName.toLowerCase().includes(search.toLowerCase())), [routes, search]);
  const routePassengers = useMemo(() => passengers.filter(p => p.routeId === selectedRoute), [passengers, selectedRoute]);

  const stats = useMemo(() => ({
    totalRoutes: routes.length,
    activeRoutes: routes.filter(r => r.status === 'active').length,
    totalPassengers: passengers.length,
    totalCapacity: routes.reduce((s, r) => s + r.capacity, 0),
  }), [routes, passengers]);

  const openAddRoute = () => { setForm({ route_name: '', operator_name: '', operator_phone: '', vehicle_reg: '', capacity: 0, status: 'active', pickup_time: '', dropoff_time: '' }); setAddingRoute(true); };
  const openEditRoute = (r: TransportRoute) => { setForm({ route_name: r.routeName, operator_name: r.operatorName, operator_phone: r.operatorPhone, vehicle_reg: r.vehicleReg, capacity: r.capacity, status: r.status, pickup_time: r.pickupTime, dropoff_time: r.dropoffTime }); setEditingRoute(r); };
  const openAddPassenger = () => { setForm({ route_id: selectedRoute, student_id: '', pickup_point: '', emergency_contact: '', emergency_phone: '', notes: '' }); setAddingPassenger(true); };
  const close = () => { setAddingRoute(false); setEditingRoute(null); setAddingPassenger(false); };

  const saveRoute = async () => { setError(''); if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; } setSaving(true); try { if (editingRoute) await updateRow('transport_routes', editingRoute.id, form); else await insertRow('transport_routes', form, school.id); await refetchRoutes(); close(); } catch (err: any) { console.error('[Transport] Save failed:', err); setError(err?.message || 'Save failed'); } setSaving(false); };
  const savePassenger = async () => { setError(''); if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; } setSaving(true); try { await insertRow('transport_passengers', form, school.id); await refetchPassengers(); close(); } catch (err: any) { console.error('[Transport] Save passenger failed:', err); setError(err?.message || 'Save failed'); } setSaving(false); };
  const remove = async () => { if (!delId.id) return; await deleteRow(delId.table, delId.id); if (delId.table === 'transport_routes') await refetchRoutes(); else await refetchPassengers(); setDelId({ id: '', table: '' }); };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Scholar Transport</h1>
          <p className="text-sm text-muted-foreground">Manage bus routes, operators and passenger lists</p>
        </div>
        <button onClick={openAddRoute} className="lumina-btn-primary text-sm gap-1.5"><Plus size={14} /> Add Route</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-foreground">{stats.totalRoutes}</p><p className="text-xs text-muted-foreground">Routes</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-emerald-600">{stats.activeRoutes}</p><p className="text-xs text-muted-foreground">Active</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-foreground">{stats.totalPassengers}</p><p className="text-xs text-muted-foreground">Passengers</p></div>
        <div className="bg-card border border-border/40 rounded-md px-4 py-3"><p className="text-2xl font-semibold tabular-nums text-foreground">{stats.totalCapacity}</p><p className="text-xs text-muted-foreground">Total Capacity</p></div>
      </div>

      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search routes..." className="lumina-input pl-9 py-2 text-sm w-full max-w-sm" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Routes list */}
        <div className="bg-card border border-border/40 rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-border/40"><p className="text-sm font-medium text-foreground">Routes</p></div>
          {filteredRoutes.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No routes yet.</p>
          ) : (
            <div className="divide-y divide-border/30">
              {filteredRoutes.map(r => {
                const pCount = passengers.filter(p => p.routeId === r.id).length;
                return (
                  <div key={r.id} className={`px-4 py-3 cursor-pointer hover:bg-muted/20 ${selectedRoute === r.id ? 'bg-primary/5' : ''}`} onClick={() => setSelectedRoute(r.id)}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-foreground">{r.routeName}</p>
                        <p className="text-xs text-muted-foreground">{r.operatorName || 'No operator'} · {r.vehicleReg || 'No reg'}</p>
                        <p className="text-xs text-muted-foreground">{r.pickupTime} pickup · {r.dropoffTime} dropoff · {pCount}/{r.capacity} seats</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className={`text-xs ${r.status === 'active' ? 'text-emerald-600' : r.status === 'maintenance' ? 'text-amber-600' : 'text-red-500'}`}>{r.status}</span>
                        <button onClick={e => { e.stopPropagation(); openEditRoute(r); }} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                        <button onClick={e => { e.stopPropagation(); setDelId({ id: r.id, table: 'transport_routes' }); }} className="p-1 rounded hover:bg-muted/50 text-red-500"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Passengers */}
        <div className="bg-card border border-border/40 rounded-md overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
            <p className="text-sm font-medium text-foreground">Passengers {selectedRoute ? `(${routePassengers.length})` : ''}</p>
            {selectedRoute && <button onClick={openAddPassenger} className="text-xs text-primary hover:underline flex items-center gap-1"><Plus size={12} /> Add</button>}
          </div>
          {!selectedRoute ? (
            <p className="p-4 text-sm text-muted-foreground">Select a route to view passengers.</p>
          ) : routePassengers.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No passengers on this route yet.</p>
          ) : (
            <div className="divide-y divide-border/30">
              {routePassengers.map(p => {
                const st = students.find(s => s.id === p.studentId);
                return (
                  <div key={p.id} className="px-4 py-2.5 flex items-center justify-between">
                    <div>
                      <p className="text-sm text-foreground">{st?.name || 'Unknown'}</p>
                      <p className="text-xs text-muted-foreground">{p.pickupPoint || 'No pickup point'}</p>
                    </div>
                    <button onClick={() => setDelId({ id: p.id, table: 'transport_passengers' })} className="p-1 rounded hover:bg-muted/50 text-red-500"><Trash2 size={14} /></button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Route form */}
      {(addingRoute || editingRoute) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-md mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">{editingRoute ? 'Edit Route' : 'Add Route'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div><label className="text-xs text-muted-foreground">Route Name</label><input value={String(form.route_name ?? '')} onChange={e => setForm({ ...form, route_name: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Operator</label><input value={String(form.operator_name ?? '')} onChange={e => setForm({ ...form, operator_name: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Phone</label><input value={String(form.operator_phone ?? '')} onChange={e => setForm({ ...form, operator_phone: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Vehicle Reg</label><input value={String(form.vehicle_reg ?? '')} onChange={e => setForm({ ...form, vehicle_reg: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Capacity</label><input type="number" value={String(form.capacity ?? 0)} onChange={e => setForm({ ...form, capacity: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Pickup Time</label><input type="time" value={String(form.pickup_time ?? '')} onChange={e => setForm({ ...form, pickup_time: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Dropoff Time</label><input type="time" value={String(form.dropoff_time ?? '')} onChange={e => setForm({ ...form, dropoff_time: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div><label className="text-xs text-muted-foreground">Status</label><select value={String(form.status ?? 'active')} onChange={e => setForm({ ...form, status: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="active">Active</option><option value="inactive">Inactive</option><option value="maintenance">Maintenance</option></select></div>
              <div className="flex gap-2 pt-1">
                <button onClick={saveRoute} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">{saving ? <Loader2 size={14} className="animate-spin" /> : null} Save</button>
                <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Passenger form */}
      {addingPassenger && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">Add Passenger</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div><label className="text-xs text-muted-foreground">Student</label><select value={String(form.student_id ?? '')} onChange={e => setForm({ ...form, student_id: e.target.value })} className="lumina-input py-1.5 text-sm w-full"><option value="">Select student</option>{students.filter(s => s.status === 'active').map(s => <option key={s.id} value={s.id}>{s.name} — Grade {s.grade}</option>)}</select></div>
              <div><label className="text-xs text-muted-foreground">Pickup Point</label><input value={String(form.pickup_point ?? '')} onChange={e => setForm({ ...form, pickup_point: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Emergency Contact</label><input value={String(form.emergency_contact ?? '')} onChange={e => setForm({ ...form, emergency_contact: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Emergency Phone</label><input value={String(form.emergency_phone ?? '')} onChange={e => setForm({ ...form, emergency_phone: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div className="flex gap-2 pt-1">
                <button onClick={savePassenger} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">{saving ? <Loader2 size={14} className="animate-spin" /> : null} Add</button>
                <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {delId.id && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-sm mx-4">
            <p className="text-sm font-medium text-foreground mb-2">Delete this item?</p>
            <div className="flex gap-2">
              <button onClick={remove} className="lumina-btn-primary bg-red-600 hover:bg-red-700 flex-1 text-sm py-2">Delete</button>
              <button onClick={() => setDelId({ id: '', table: '' })} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminTransport() {
  return <DashboardLayout><TransportPanel /></DashboardLayout>;
}
