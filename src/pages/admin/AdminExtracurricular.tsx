import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DeleteDialog } from '@/components/shared/FormModal';
import { useExtracurriculars, useClubMembers, useClubEvents, useStudents, useTeachers } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import {
  Trophy, Plus, Pencil, Trash2, Search, Users, Calendar,
  X, Loader2, ChevronRight, ChevronDown, MapPin, Clock,
  UserPlus, Medal,
} from 'lucide-react';
import { useState, useMemo } from 'react';
import type { Extracurricular, ClubEvent } from '@/types';

const CLUB_CATEGORIES = [
  { value: 'sport', label: 'Sport' },
  { value: 'cultural', label: 'Cultural' },
  { value: 'academic', label: 'Academic' },
  { value: 'community_service', label: 'Community Service' },
  { value: 'arts', label: 'Arts' },
  { value: 'technology', label: 'Technology' },
  { value: 'other', label: 'Other' },
] as const;

const EVENT_TYPES = [
  { value: 'practice', label: 'Practice' },
  { value: 'match', label: 'Match / Game' },
  { value: 'competition', label: 'Competition' },
  { value: 'performance', label: 'Performance' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'trip', label: 'Trip / Tour' },
  { value: 'other', label: 'Other' },
] as const;

const MEMBER_ROLES = [
  { value: 'member', label: 'Member' },
  { value: 'captain', label: 'Captain' },
  { value: 'vice_captain', label: 'Vice Captain' },
  { value: 'secretary', label: 'Secretary' },
  { value: 'treasurer', label: 'Treasurer' },
] as const;

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const ExtracurricularPanel = () => {
  const { school, user } = useAuth();
  const { t } = useI18n();
  const { data: clubs, refetch: refetchClubs } = useExtracurriculars();
  const { data: allMembers, refetch: refetchMembers } = useClubMembers();
  const { data: allEvents, refetch: refetchEvents } = useClubEvents();
  const { data: students } = useStudents();
  const { data: teachers } = useTeachers();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deletingType, setDeletingType] = useState<'club' | 'member' | 'event'>('club');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [expandedClub, setExpandedClub] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'members' | 'events'>('members');

  // Add Member / Event states
  const [addingMember, setAddingMember] = useState(false);
  const [addingEvent, setAddingEvent] = useState(false);

  const emptyClubForm = {
    name: '', category: 'sport' as string, description: '',
    coach_name: '', meeting_day: 'Monday', meeting_time: '14:00',
    venue: '', max_members: 30, status: 'active' as string, season: '',
  };
  const [clubForm, setClubForm] = useState(emptyClubForm);

  const emptyMemberForm = { student_id: '', role: 'member' as string, joined_date: new Date().toISOString().slice(0, 10) };
  const [memberForm, setMemberForm] = useState(emptyMemberForm);

  const emptyEventForm = {
    title: '', event_type: 'practice' as string, date: new Date().toISOString().slice(0, 10),
    start_time: '14:00', end_time: '16:00', venue: '', opponent: '', result: '', notes: '', status: 'scheduled' as string,
  };
  const [eventForm, setEventForm] = useState(emptyEventForm);

  const studentMap = useMemo(() => new Map(students.map(s => [s.id, s.name])), [students]);
  const teacherMap = useMemo(() => new Map(teachers.map(t => [t.id, t.name])), [teachers]);

  const resetClubForm = () => { setClubForm(emptyClubForm); setEditingId(null); setShowForm(false); };

  const openEditClub = (c: Extracurricular) => {
    setEditingId(c.id);
    setClubForm({
      name: c.name, category: c.category, description: c.description,
      coach_name: c.coachName ?? '', meeting_day: c.meetingDay, meeting_time: c.meetingTime,
      venue: c.venue, max_members: c.maxMembers, status: c.status, season: c.season ?? '',
    });
    setShowForm(true);
  };

  const handleSaveClub = async () => {
    setError('');
    if (!clubForm.name) return;
    if (!school?.id) { setError('No school selected. Use "View As" to select a school first.'); return; }
    setSaving(true);
    try {
      const payload = { ...clubForm, coach_id: null, coach_name: clubForm.coach_name || null, current_members: 0 };
      if (editingId) {
        const { current_members: _, ...updatePayload } = payload;
        await updateRow('extracurriculars', editingId, updatePayload);
      } else {
        await insertRow('extracurriculars', payload, school?.id);
      }
      await refetchClubs();
      resetClubForm();
    } finally { setSaving(false); }
  };

  const handleAddMember = async () => {
    setError('');
    if (!expandedClub || !memberForm.student_id) return;
    if (!school?.id) { setError('No school selected.'); return; }
    setSaving(true);
    try {
      await insertRow('club_members', { club_id: expandedClub, ...memberForm, status: 'active' }, school?.id);
      // Update member count
      const club = clubs.find(c => c.id === expandedClub);
      if (club) await updateRow('extracurriculars', expandedClub, { current_members: club.currentMembers + 1 });
      await refetchMembers();
      await refetchClubs();
      setMemberForm(emptyMemberForm);
      setAddingMember(false);
    } finally { setSaving(false); }
  };

  const handleAddEvent = async () => {
    setError('');
    if (!expandedClub || !eventForm.title) return;
    if (!school?.id) { setError('No school selected.'); return; }
    setSaving(true);
    try {
      await insertRow('club_events', { club_id: expandedClub, ...eventForm, opponent: eventForm.opponent || null, result: eventForm.result || null }, school?.id);
      await refetchEvents();
      setEventForm(emptyEventForm);
      setAddingEvent(false);
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    if (deletingType === 'club') {
      await deleteRow('extracurriculars', deleting);
      await refetchClubs();
      if (expandedClub === deleting) setExpandedClub(null);
    } else if (deletingType === 'member') {
      await deleteRow('club_members', deleting);
      // Decrement member count
      if (expandedClub) {
        const club = clubs.find(c => c.id === expandedClub);
        if (club) await updateRow('extracurriculars', expandedClub, { current_members: Math.max(0, club.currentMembers - 1) });
      }
      await refetchMembers();
      await refetchClubs();
    } else {
      await deleteRow('club_events', deleting);
      await refetchEvents();
    }
    setDeleting(null);
  };

  const handleEventStatus = async (eventId: string, status: string, result?: string) => {
    const payload: Record<string, unknown> = { status };
    if (result !== undefined) payload.result = result;
    await updateRow('club_events', eventId, payload);
    await refetchEvents();
  };

  const filtered = useMemo(() => {
    let f = clubs;
    if (search) {
      const q = search.toLowerCase();
      f = f.filter(c => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || (c.coachName ?? '').toLowerCase().includes(q));
    }
    if (catFilter) f = f.filter(c => c.category === catFilter);
    return f.sort((a, b) => a.name.localeCompare(b.name));
  }, [clubs, search, catFilter]);

  // Stats
  const activeClubs = clubs.filter(c => c.status === 'active').length;
  const totalMembers = clubs.reduce((s, c) => s + c.currentMembers, 0);
  const upcomingEvents = allEvents.filter(e => e.status === 'scheduled' && e.date >= new Date().toISOString().slice(0, 10)).length;

  const expandedClubMembers = useMemo(() => expandedClub ? allMembers.filter(m => m.clubId === expandedClub) : [], [allMembers, expandedClub]);
  const expandedClubEvents = useMemo(() => expandedClub ? allEvents.filter(e => e.clubId === expandedClub).sort((a, b) => b.date.localeCompare(a.date)) : [], [allEvents, expandedClub]);

  const catBadge = (cat: string) => {
    const colors: Record<string, string> = {
      sport: 'lumina-badge-blue', cultural: 'lumina-badge-green',
      academic: 'text-violet-600 bg-violet-50 dark:bg-violet-500/10 px-2 py-0.5 rounded-full text-[10px] font-semibold',
      community_service: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 rounded-full text-[10px] font-semibold',
      arts: 'text-pink-600 bg-pink-50 dark:bg-pink-500/10 px-2 py-0.5 rounded-full text-[10px] font-semibold',
      technology: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-500/10 px-2 py-0.5 rounded-full text-[10px] font-semibold',
    };
    return colors[cat] ?? 'lumina-badge-blue';
  };

  const existingMemberIds = new Set(expandedClubMembers.map(m => m.studentId));

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <Trophy size={16} className="text-emerald-600" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">{t('extra.title', 'Extracurricular Activities')}</h1>
              <p className="text-[13px] text-muted-foreground">{t('extra.subtitle', 'Sports, clubs, cultural activities & events')}</p>
            </div>
          </div>
          <button onClick={() => { resetClubForm(); setShowForm(true); }} className="lumina-btn-primary">
            <Plus size={16} /> {t('extra.createClub', 'Create Club / Team')}
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <Trophy size={18} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{clubs.length}</p>
              <p className="text-xs text-muted-foreground">{t('extra.totalClubs', 'Total Clubs')}</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Medal size={18} className="text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-blue-600">{activeClubs}</p>
              <p className="text-xs text-muted-foreground">{t('extra.activeClubs', 'Active')}</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
              <Users size={18} className="text-violet-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{totalMembers}</p>
              <p className="text-xs text-muted-foreground">{t('extra.totalMembers', 'Total Members')}</p>
            </div>
          </div>
          <div className="lumina-card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Calendar size={18} className="text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-600">{upcomingEvents}</p>
              <p className="text-xs text-muted-foreground">{t('extra.upcomingEvents', 'Upcoming Events')}</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search clubs..." className="lumina-input pl-9 text-sm w-full" />
          </div>
          <select value={catFilter} onChange={e => setCatFilter(e.target.value)} className="lumina-input text-sm py-2 w-40">
            <option value="">All Categories</option>
            {CLUB_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>

        {/* Club Form */}
        {showForm && (
          <div className="lumina-card p-5 space-y-4 border-primary/30">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-foreground">{editingId ? 'Edit Club' : 'Create Club / Team'}</h3>
              <button onClick={resetClubForm} className="p-1 rounded hover:bg-muted/50 text-muted-foreground"><X size={16} /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Name *</label>
                <input value={clubForm.name} onChange={e => setClubForm(p => ({ ...p, name: e.target.value }))} className="lumina-input text-sm w-full mt-1" placeholder="e.g. Soccer 1st Team" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Category *</label>
                <select value={clubForm.category} onChange={e => setClubForm(p => ({ ...p, category: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                  {CLUB_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Coach / Supervisor</label>
                <input value={clubForm.coach_name} onChange={e => setClubForm(p => ({ ...p, coach_name: e.target.value }))} placeholder="e.g. Mr Ndimande" className="lumina-input text-sm w-full mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Meeting Day</label>
                <select value={clubForm.meeting_day} onChange={e => setClubForm(p => ({ ...p, meeting_day: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                  {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Meeting Time</label>
                <input type="time" value={clubForm.meeting_time} onChange={e => setClubForm(p => ({ ...p, meeting_time: e.target.value }))} className="lumina-input text-sm w-full mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Venue</label>
                <input value={clubForm.venue} onChange={e => setClubForm(p => ({ ...p, venue: e.target.value }))} className="lumina-input text-sm w-full mt-1" placeholder="e.g. School hall, Field A" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Max Members</label>
                <input type="number" value={clubForm.max_members} onChange={e => setClubForm(p => ({ ...p, max_members: Number(e.target.value) }))} min={1} className="lumina-input text-sm w-full mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Status</label>
                <select value={clubForm.status} onChange={e => setClubForm(p => ({ ...p, status: e.target.value }))} className="lumina-input text-sm w-full mt-1">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="seasonal">Seasonal</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Season (optional)</label>
                <input value={clubForm.season} onChange={e => setClubForm(p => ({ ...p, season: e.target.value }))} className="lumina-input text-sm w-full mt-1" placeholder="e.g. Summer 2026" />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="text-xs font-medium text-muted-foreground">Description</label>
                <textarea value={clubForm.description} onChange={e => setClubForm(p => ({ ...p, description: e.target.value }))} className="lumina-input text-sm w-full mt-1" rows={2} placeholder="Brief description..." />
              </div>
            </div>
            {error && <p className="text-sm text-destructive mb-2">{error}</p>}
            <div className="flex gap-2">
              <button onClick={handleSaveClub} disabled={saving || !clubForm.name} className="lumina-btn-primary text-sm disabled:opacity-50">
                {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : editingId ? 'Update Club' : 'Create Club'}
              </button>
              <button onClick={resetClubForm} className="lumina-btn-ghost text-sm">Cancel</button>
            </div>
          </div>
        )}

        {/* Clubs List */}
        {filtered.length === 0 && !showForm ? (
          <div className="lumina-card p-8 text-center text-sm text-muted-foreground">
            <Trophy size={32} className="mx-auto mb-2 text-muted-foreground/40" />
            No clubs or teams found. Create one to get started.
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map(club => {
              const isExpanded = expandedClub === club.id;
              return (
                <div key={club.id} className="lumina-card overflow-hidden">
                  {/* Club header */}
                  <div className="flex items-center gap-3 p-4 cursor-pointer hover:bg-muted/10" onClick={() => setExpandedClub(isExpanded ? null : club.id)}>
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                      {club.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-foreground">{club.name}</span>
                        <span className={`${catBadge(club.category)} text-[10px]`}>
                          {CLUB_CATEGORIES.find(c => c.value === club.category)?.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          club.status === 'active' ? 'lumina-badge-green' : club.status === 'seasonal' ? 'lumina-badge-blue' : 'text-gray-500 bg-gray-100 dark:bg-gray-500/20'
                        }`}>
                          {club.status}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {club.coachName ? `Coach: ${club.coachName}` : 'No coach'} · {club.meetingDay} {club.meetingTime}
                        {club.venue ? ` · ${club.venue}` : ''} · {club.currentMembers}/{club.maxMembers} members
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button onClick={e => { e.stopPropagation(); openEditClub(club); }} className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground"><Pencil size={14} /></button>
                      <button onClick={e => { e.stopPropagation(); setDeletingType('club'); setDeleting(club.id); }} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 size={14} /></button>
                      {isExpanded ? <ChevronDown size={16} className="text-muted-foreground" /> : <ChevronRight size={16} className="text-muted-foreground" />}
                    </div>
                  </div>

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div className="border-t border-border">
                      {/* Section tabs */}
                      <div className="flex gap-1 p-2 bg-muted/20">
                        <button onClick={() => setActiveSection('members')} className={`px-3 py-1.5 rounded-md text-xs font-medium ${activeSection === 'members' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
                          <Users size={13} className="inline mr-1" /> Members ({expandedClubMembers.length})
                        </button>
                        <button onClick={() => setActiveSection('events')} className={`px-3 py-1.5 rounded-md text-xs font-medium ${activeSection === 'events' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
                          <Calendar size={13} className="inline mr-1" /> Events ({expandedClubEvents.length})
                        </button>
                      </div>

                      {/* Members */}
                      {activeSection === 'members' && (
                        <div className="p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Club Members</span>
                            <button onClick={() => setAddingMember(!addingMember)} className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
                              <UserPlus size={13} /> Add Member
                            </button>
                          </div>

                          {addingMember && (
                            <div className="flex items-end gap-2 p-3 bg-muted/20 rounded-lg">
                              <div className="flex-1">
                                <label className="text-xs font-medium text-muted-foreground">Student</label>
                                <select value={memberForm.student_id} onChange={e => setMemberForm(p => ({ ...p, student_id: e.target.value }))} className="lumina-input text-xs w-full mt-1">
                                  <option value="">— Select —</option>
                                  {students.filter(s => !existingMemberIds.has(s.id)).sort((a, b) => a.name.localeCompare(b.name)).map(s => (
                                    <option key={s.id} value={s.id}>{s.name} — Grade {s.grade}</option>
                                  ))}
                                </select>
                              </div>
                              <div className="w-28">
                                <label className="text-xs font-medium text-muted-foreground">Role</label>
                                <select value={memberForm.role} onChange={e => setMemberForm(p => ({ ...p, role: e.target.value }))} className="lumina-input text-xs w-full mt-1">
                                  {MEMBER_ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                                </select>
                              </div>
                              <button onClick={handleAddMember} disabled={saving || !memberForm.student_id} className="lumina-btn-primary text-xs py-1.5 px-3 disabled:opacity-50">
                                {saving ? <Loader2 size={12} className="animate-spin" /> : 'Add'}
                              </button>
                              <button onClick={() => setAddingMember(false)} className="lumina-btn-ghost text-xs py-1.5 px-2">Cancel</button>
                            </div>
                          )}

                          {expandedClubMembers.length === 0 ? (
                            <p className="text-xs text-muted-foreground text-center py-4">No members yet</p>
                          ) : (
                            <div className="divide-y divide-border/30">
                              {expandedClubMembers.map(m => (
                                <div key={m.id} className="flex items-center gap-3 py-2">
                                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary text-[10px] font-bold">
                                    {(studentMap.get(m.studentId) ?? '?').charAt(0)}
                                  </div>
                                  <div className="flex-1">
                                    <span className="text-sm font-medium text-foreground">{studentMap.get(m.studentId) ?? 'Unknown'}</span>
                                    <span className="ml-2 text-[10px] text-muted-foreground capitalize">{m.role.replace('_', ' ')}</span>
                                  </div>
                                  <span className="text-[10px] text-muted-foreground">Joined {m.joinedDate}</span>
                                  <button onClick={() => { setDeletingType('member'); setDeleting(m.id); }} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Events */}
                      {activeSection === 'events' && (
                        <div className="p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Events & Schedule</span>
                            <button onClick={() => setAddingEvent(!addingEvent)} className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
                              <Plus size={13} /> Add Event
                            </button>
                          </div>

                          {addingEvent && (
                            <div className="p-3 bg-muted/20 rounded-lg space-y-3">
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Title *</label>
                                  <input value={eventForm.title} onChange={e => setEventForm(p => ({ ...p, title: e.target.value }))} className="lumina-input text-xs w-full mt-1" placeholder="e.g. vs Parktown High" />
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Type</label>
                                  <select value={eventForm.event_type} onChange={e => setEventForm(p => ({ ...p, event_type: e.target.value }))} className="lumina-input text-xs w-full mt-1">
                                    {EVENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                  </select>
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Date</label>
                                  <input type="date" value={eventForm.date} onChange={e => setEventForm(p => ({ ...p, date: e.target.value }))} className="lumina-input text-xs w-full mt-1" />
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Start</label>
                                  <input type="time" value={eventForm.start_time} onChange={e => setEventForm(p => ({ ...p, start_time: e.target.value }))} className="lumina-input text-xs w-full mt-1" />
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">End</label>
                                  <input type="time" value={eventForm.end_time} onChange={e => setEventForm(p => ({ ...p, end_time: e.target.value }))} className="lumina-input text-xs w-full mt-1" />
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Venue</label>
                                  <input value={eventForm.venue} onChange={e => setEventForm(p => ({ ...p, venue: e.target.value }))} className="lumina-input text-xs w-full mt-1" placeholder="Location" />
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Opponent</label>
                                  <input value={eventForm.opponent} onChange={e => setEventForm(p => ({ ...p, opponent: e.target.value }))} className="lumina-input text-xs w-full mt-1" placeholder="Optional" />
                                </div>
                                <div>
                                  <label className="text-xs font-medium text-muted-foreground">Notes</label>
                                  <input value={eventForm.notes} onChange={e => setEventForm(p => ({ ...p, notes: e.target.value }))} className="lumina-input text-xs w-full mt-1" placeholder="Optional" />
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <button onClick={handleAddEvent} disabled={saving || !eventForm.title} className="lumina-btn-primary text-xs py-1.5 px-3 disabled:opacity-50">
                                  {saving ? <Loader2 size={12} className="animate-spin" /> : 'Add Event'}
                                </button>
                                <button onClick={() => setAddingEvent(false)} className="lumina-btn-ghost text-xs py-1.5 px-2">Cancel</button>
                              </div>
                            </div>
                          )}

                          {expandedClubEvents.length === 0 ? (
                            <p className="text-xs text-muted-foreground text-center py-4">No events scheduled</p>
                          ) : (
                            <div className="divide-y divide-border/30">
                              {expandedClubEvents.map(ev => (
                                <div key={ev.id} className="flex items-center gap-3 py-2.5">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm font-medium text-foreground">{ev.title}</span>
                                      <span className="lumina-badge-blue text-[10px]">{EVENT_TYPES.find(t => t.value === ev.eventType)?.label}</span>
                                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                        ev.status === 'completed' ? 'lumina-badge-green' : ev.status === 'cancelled' ? 'lumina-badge-red' : 'text-amber-600 bg-amber-50 dark:bg-amber-500/10'
                                      }`}>{ev.status}</span>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                                      <Calendar size={11} /> {ev.date}
                                      <Clock size={11} /> {ev.startTime}–{ev.endTime}
                                      {ev.venue && <><MapPin size={11} /> {ev.venue}</>}
                                      {ev.opponent && <span>vs {ev.opponent}</span>}
                                      {ev.result && <span className="font-semibold text-foreground">Result: {ev.result}</span>}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {ev.status === 'scheduled' && (
                                      <button onClick={() => {
                                        const result = prompt('Enter result (optional):');
                                        handleEventStatus(ev.id, 'completed', result ?? '');
                                      }} className="lumina-btn-primary text-[10px] py-1 px-2">Complete</button>
                                    )}
                                    <button onClick={() => { setDeletingType('event'); setDeleting(ev.id); }} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <DeleteDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={deletingType === 'club' ? 'Delete club?' : deletingType === 'member' ? 'Remove member?' : 'Delete event?'}
        description={deletingType === 'club' ? 'This will permanently remove this club and all its data.' : deletingType === 'member' ? 'This will remove the student from this club.' : 'This will permanently delete this event.'}
      />
    </>
  );
};

const AdminExtracurricular = () => (
  <DashboardLayout>
    <ExtracurricularPanel />
  </DashboardLayout>
);

export default AdminExtracurricular;
