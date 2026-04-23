import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useTermCalendar, useSchoolEvents } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useMemo } from 'react';
import { Calendar, Plus, Pencil, Trash2, Loader2, X, Flag, GraduationCap, Users } from 'lucide-react';
import type { TermCalendar as TCal, SchoolEvent } from '@/types';

const SA_PUBLIC_HOLIDAYS = [
  { date: '01-01', title: "New Year's Day" },
  { date: '03-21', title: 'Human Rights Day' },
  { date: '04-27', title: 'Freedom Day' },
  { date: '05-01', title: "Workers' Day" },
  { date: '06-16', title: 'Youth Day' },
  { date: '08-09', title: "National Women's Day" },
  { date: '09-24', title: 'Heritage Day' },
  { date: '12-16', title: 'Day of Reconciliation' },
  { date: '12-25', title: 'Christmas Day' },
  { date: '12-26', title: 'Day of Goodwill' },
];

const EVENT_COLORS: Record<string, string> = {
  public_holiday: 'text-red-500',
  school_holiday: 'text-amber-600',
  exam: 'text-purple-600',
  meeting: 'text-blue-600',
  sports: 'text-emerald-600',
  cultural: 'text-pink-600',
  general: 'text-muted-foreground',
  parent_meeting: 'text-indigo-600',
};

const EVENT_TYPES = [
  { value: 'public_holiday', label: 'Public Holiday' },
  { value: 'school_holiday', label: 'School Holiday' },
  { value: 'exam', label: 'Exam' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'sports', label: 'Sports' },
  { value: 'cultural', label: 'Cultural' },
  { value: 'general', label: 'General' },
  { value: 'parent_meeting', label: 'Parent Meeting' },
];

export function TermCalendarPanel() {
  const { school } = useAuth();
  const { data: terms, loading: loadingTerms, refetch: refetchTerms } = useTermCalendar();
  const { data: events, loading: loadingEvents, refetch: refetchEvents } = useSchoolEvents();
  const loading = loadingTerms || loadingEvents;

  const [yearFilter, setYearFilter] = useState(new Date().getFullYear());
  const [editingTerm, setEditingTerm] = useState<TCal | null>(null);
  const [addingTerm, setAddingTerm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<SchoolEvent | null>(null);
  const [addingEvent, setAddingEvent] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [delId, setDelId] = useState<{ id: string; table: string }>({ id: '', table: '' });

  const filteredTerms = useMemo(() => terms.filter(t => t.year === yearFilter).sort((a, b) => a.term - b.term), [terms, yearFilter]);
  const filteredEvents = useMemo(() => events.filter(e => e.date.startsWith(String(yearFilter))).sort((a, b) => a.date.localeCompare(b.date)), [events, yearFilter]);

  const currentYear = new Date().getFullYear();
  const today = new Date().toISOString().slice(0, 10);
  const currentTerm = filteredTerms.find(t => today >= t.startDate && today <= t.endDate);

  const openAddTerm = () => { setForm({ year: yearFilter, term: 1, start_date: '', end_date: '', exam_start: '', exam_end: '' }); setAddingTerm(true); };
  const openEditTerm = (t: TCal) => { setForm({ year: t.year, term: t.term, start_date: t.startDate, end_date: t.endDate, exam_start: t.examStart, exam_end: t.examEnd }); setEditingTerm(t); };
  const openAddEvent = () => { setForm({ title: '', date: '', end_date: '', event_type: 'general', description: '' }); setAddingEvent(true); };
  const openEditEvent = (e: SchoolEvent) => { setForm({ title: e.title, date: e.date, end_date: e.endDate, event_type: e.eventType, description: e.description }); setEditingEvent(e); };
  const close = () => { setAddingTerm(false); setEditingTerm(null); setAddingEvent(false); setEditingEvent(null); };

  const saveTerm = async () => {
    setError('');
    if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; }
    setSaving(true);
    try {
      if (editingTerm) await updateRow('term_calendar', editingTerm.id, form);
      else await insertRow('term_calendar', form, school.id);
      await refetchTerms();
      close();
    } catch (err: any) { console.error('[TermCalendar] Save failed:', err); setError(err?.message || 'Save failed'); }
    setSaving(false);
  };

  const saveEvent = async () => {
    setError('');
    if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; }
    setSaving(true);
    try {
      if (editingEvent) await updateRow('school_events', editingEvent.id, form);
      else await insertRow('school_events', form, school.id);
      await refetchEvents();
      close();
    } catch (err: any) { console.error('[TermCalendar] Save event failed:', err); setError(err?.message || 'Save failed'); }
    setSaving(false);
  };

  const seedHolidays = async () => {
    setSaving(true);
    for (const h of SA_PUBLIC_HOLIDAYS) {
      const dateStr = `${yearFilter}-${h.date}`;
      const exists = events.some(e => e.date === dateStr && e.eventType === 'public_holiday');
      if (!exists && school?.id) {
        await insertRow('school_events', { title: h.title, date: dateStr, event_type: 'public_holiday', description: 'SA Public Holiday' }, school.id);
      }
    }
    await refetchEvents();
    setSaving(false);
  };

  const remove = async () => {
    if (!delId.id) return;
    await deleteRow(delId.table, delId.id);
    if (delId.table === 'term_calendar') await refetchTerms();
    else await refetchEvents();
    setDelId({ id: '', table: '' });
  };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-muted-foreground" size={24} /></div>;

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">SA Term Calendar</h1>
          <p className="text-sm text-muted-foreground">
            {currentTerm ? `Currently in Term ${currentTerm.term}` : 'Manage term dates, holidays and school events'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={yearFilter} onChange={e => setYearFilter(Number(e.target.value))} className="lumina-input py-2 text-sm">
            {[currentYear - 1, currentYear, currentYear + 1].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* Term dates */}
      <div className="bg-card border border-border/40 rounded-md overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
          <p className="text-sm font-medium text-foreground">Term Dates — {yearFilter}</p>
          <button onClick={openAddTerm} className="text-xs text-primary hover:underline flex items-center gap-1"><Plus size={12} /> Add Term</button>
        </div>
        {filteredTerms.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No terms configured for {yearFilter}.</p>
        ) : (
          <div className="divide-y divide-border/30">
            {filteredTerms.map(t => {
              const isActive = today >= t.startDate && today <= t.endDate;
              return (
                <div key={t.id} className={`px-4 py-3 flex items-center justify-between ${isActive ? 'bg-primary/5' : ''}`}>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Term {t.term} {isActive && <span className="text-xs text-primary ml-1">current</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">{t.startDate} → {t.endDate}</p>
                    {t.examStart && <p className="text-xs text-purple-600">Exams: {t.examStart} → {t.examEnd}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => openEditTerm(t)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                    <button onClick={() => setDelId({ id: t.id, table: 'term_calendar' })} className="p-1 rounded hover:bg-muted/50 text-red-500"><Trash2 size={14} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Events */}
      <div className="bg-card border border-border/40 rounded-md overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/40">
          <p className="text-sm font-medium text-foreground">School Events & Holidays</p>
          <div className="flex items-center gap-2">
            <button onClick={seedHolidays} disabled={saving} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
              <Flag size={12} /> Seed SA Holidays
            </button>
            <button onClick={openAddEvent} className="text-xs text-primary hover:underline flex items-center gap-1"><Plus size={12} /> Add Event</button>
          </div>
        </div>
        {filteredEvents.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No events for {yearFilter}. Use "Seed SA Holidays" to add public holidays.</p>
        ) : (
          <div className="divide-y divide-border/30">
            {filteredEvents.map(e => (
              <div key={e.id} className="px-4 py-2.5 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium ${EVENT_COLORS[e.eventType] || ''}`}>{EVENT_TYPES.find(t => t.value === e.eventType)?.label}</span>
                    <span className="text-sm text-foreground">{e.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{e.date}{e.endDate && e.endDate !== e.date ? ` → ${e.endDate}` : ''}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => openEditEvent(e)} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                  <button onClick={() => setDelId({ id: e.id, table: 'school_events' })} className="p-1 rounded hover:bg-muted/50 text-red-500"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Term form */}
      {(addingTerm || editingTerm) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">{editingTerm ? 'Edit Term' : 'Add Term'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Year</label><input type="number" value={String(form.year ?? yearFilter)} onChange={e => setForm({ ...form, year: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Term</label><select value={String(form.term ?? 1)} onChange={e => setForm({ ...form, term: Number(e.target.value) })} className="lumina-input py-1.5 text-sm w-full">{[1,2,3,4].map(t => <option key={t} value={t}>Term {t}</option>)}</select></div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Start Date</label><input type="date" value={String(form.start_date ?? '')} onChange={e => setForm({ ...form, start_date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">End Date</label><input type="date" value={String(form.end_date ?? '')} onChange={e => setForm({ ...form, end_date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Exam Start</label><input type="date" value={String(form.exam_start ?? '')} onChange={e => setForm({ ...form, exam_start: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">Exam End</label><input type="date" value={String(form.exam_end ?? '')} onChange={e => setForm({ ...form, exam_end: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div className="flex gap-2 pt-1">
                <button onClick={saveTerm} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">{saving ? <Loader2 size={14} className="animate-spin" /> : null} Save</button>
                <button onClick={close} className="lumina-btn-secondary flex-1 text-sm py-2">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Event form */}
      {(addingEvent || editingEvent) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card border border-border rounded-md p-5 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-foreground">{editingEvent ? 'Edit Event' : 'Add Event'}</p>
              <button onClick={close} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div><label className="text-xs text-muted-foreground">Title</label><input value={String(form.title ?? '')} onChange={e => setForm({ ...form, title: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              <div className="grid grid-cols-2 gap-2.5">
                <div><label className="text-xs text-muted-foreground">Date</label><input type="date" value={String(form.date ?? '')} onChange={e => setForm({ ...form, date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
                <div><label className="text-xs text-muted-foreground">End Date</label><input type="date" value={String(form.end_date ?? '')} onChange={e => setForm({ ...form, end_date: e.target.value })} className="lumina-input py-1.5 text-sm w-full" /></div>
              </div>
              <div><label className="text-xs text-muted-foreground">Type</label><select value={String(form.event_type ?? 'general')} onChange={e => setForm({ ...form, event_type: e.target.value })} className="lumina-input py-1.5 text-sm w-full">{EVENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
              <div><label className="text-xs text-muted-foreground">Description</label><textarea value={String(form.description ?? '')} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} className="lumina-input py-1.5 text-sm w-full" /></div>
              <div className="flex gap-2 pt-1">
                <button onClick={saveEvent} disabled={saving} className="lumina-btn-primary flex-1 text-sm py-2">{saving ? <Loader2 size={14} className="animate-spin" /> : null} Save</button>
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

export default function AdminTermCalendar() {
  return <DashboardLayout><TermCalendarPanel /></DashboardLayout>;
}
