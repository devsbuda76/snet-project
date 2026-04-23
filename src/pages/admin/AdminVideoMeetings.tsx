import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { CalendarPlus2, Loader2, PlayCircle, Square, Ban, Video, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

type MeetingMode = 'parent_learner' | 'all_parents';
type MeetingStatus = 'scheduled' | 'live' | 'ended' | 'cancelled';

interface VideoMeetingRow {
  id: string;
  school_id: string;
  title: string;
  description: string;
  meeting_mode: MeetingMode;
  provider: string;
  meeting_url: string;
  meeting_code: string;
  status: MeetingStatus;
  starts_at: string;
  duration_minutes: number;
  learner_student_id: string | null;
  parent_profile_id: string | null;
  allow_learner_join: boolean;
  created_by_role: 'admin' | 'teacher' | 'system_engineer';
  created_at: string;
}

interface StudentRow {
  id: string;
  name: string;
  grade: string;
  parent_id: string | null;
}

function toLocalDateTimeInput(iso: string) {
  const d = new Date(iso);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

export function VideoMeetingsPanel() {
  const { user, role, realRole, school } = useAuth();
  const isInitiatorRole = role === 'admin' || role === 'teacher' || realRole === 'system_engineer';

  const [meetings, setMeetings] = useState<VideoMeetingRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeMeeting, setActiveMeeting] = useState<{ url: string; title: string } | null>(null);
  const popupRef = useRef<Window | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [meetingMode, setMeetingMode] = useState<MeetingMode>('parent_learner');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [meetingCode, setMeetingCode] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [learnerQuery, setLearnerQuery] = useState('');
  const [allowLearnerJoin, setAllowLearnerJoin] = useState(true);
  const [autoGenerate, setAutoGenerate] = useState(true);

  const fetchMeetings = useCallback(async () => {
    if (!school?.id && realRole !== 'system_engineer') {
      setMeetings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    let query = supabase
      .from('video_meetings')
      .select('*')
      .order('starts_at', { ascending: true });

    if (school?.id) {
      query = query.eq('school_id', school.id);
    }

    const { data, error } = await query;
    if (error) {
      toast.error('Failed to load meetings: ' + error.message);
      setMeetings([]);
    } else {
      setMeetings((data ?? []) as VideoMeetingRow[]);
    }
    setLoading(false);
  }, [school?.id, realRole]);

  const fetchStudents = useCallback(async () => {
    if (!school?.id) {
      setStudents([]);
      return;
    }

    const { data, error } = await supabase
      .from('students')
      .select('id, name, grade, parent_id')
      .eq('school_id', school.id)
      .order('name', { ascending: true });

    if (error) {
      toast.error('Failed to load learners: ' + error.message);
      setStudents([]);
      return;
    }
    setStudents((data ?? []) as StudentRow[]);
  }, [school?.id]);

  useEffect(() => {
    fetchMeetings();
    fetchStudents();
  }, [fetchMeetings, fetchStudents]);

  useEffect(() => {
    const channel = supabase
      .channel('video-meetings-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'video_meetings' }, () => {
        fetchMeetings();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchMeetings]);

  const upcomingMeetings = useMemo(
    () => meetings.filter(m => m.status === 'scheduled' || m.status === 'live'),
    [meetings],
  );

  const pastMeetings = useMemo(
    () => meetings.filter(m => m.status === 'ended' || m.status === 'cancelled').slice(-8).reverse(),
    [meetings],
  );

  const suggestedLearner = useMemo(() => students.find(s => Boolean(s.parent_id)) ?? null, [students]);

  const getLearnerLabel = (s: StudentRow) => `${s.name} (${s.grade})`;

  const generateJinxUrl = () => {
    // Generate unique meeting room name
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    const schoolPrefix = school?.name?.replace(/[^a-zA-Z0-9]/g, '').substring(0, 10) || 'School';
    const roomName = `${schoolPrefix}-${timestamp}${random}`;
    // Use Jitsi Meet public instance - works instantly without setup
    return `https://meet.jit.si/${roomName}`;
  };

  const resolveTypedLearner = useCallback((typedValue: string) => {
    const q = typedValue.trim().toLowerCase();
    if (!q) return null;

    const exactLabel = students.find(s => getLearnerLabel(s).toLowerCase() === q);
    if (exactLabel) return exactLabel;

    const exactName = students.find(s => s.name.trim().toLowerCase() === q);
    if (exactName) return exactName;

    const partialName = students.find(s => s.name.toLowerCase().includes(q));
    return partialName ?? null;
  }, [students]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setMeetingMode('parent_learner');
    setMeetingUrl('');
    setMeetingCode('');
    setStartsAt('');
    setDurationMinutes(30);
    setLearnerQuery('');
    setAllowLearnerJoin(true);
    setAutoGenerate(true);
  };

  const createMeeting = async () => {
    if (!isInitiatorRole) {
      toast.error('Only admin, teacher, or system engineer can create meetings.');
      return;
    }
    if (!user?.id || !school?.id) {
      toast.error('No active school selected.');
      return;
    }
    if (!title.trim() || !startsAt) {
      toast.error('Please add title and start time.');
      return;
    }
    
    // Auto-generate Jinx URL or validate manual URL
    let finalMeetingUrl = '';
    if (autoGenerate) {
      finalMeetingUrl = generateJinxUrl();
    } else {
      const url = meetingUrl.trim();
      if (!url) {
        toast.error('Please enter a meeting link or enable auto-generate.');
        return;
      }
      if (!/^https?:\/\//i.test(url)) {
        toast.error('Meeting link must start with http:// or https://');
        return;
      }
      finalMeetingUrl = url;
    }
    
    const typedLearner = resolveTypedLearner(learnerQuery);
    const finalLearner = meetingMode === 'parent_learner'
      ? (typedLearner ?? suggestedLearner)
      : null;

    if (meetingMode === 'parent_learner' && !finalLearner) {
      toast.error('No learner could be auto-suggested. Add learners first, or select one manually.');
      return;
    }

    setSaving(true);
    const { error } = await supabase.from('video_meetings').insert({
      school_id: school.id,
      title: title.trim(),
      description: description.trim(),
      meeting_mode: meetingMode,
      provider: 'jinx',
      meeting_url: finalMeetingUrl,
      meeting_code: meetingCode.trim(),
      starts_at: new Date(startsAt).toISOString(),
      duration_minutes: durationMinutes,
      learner_student_id: meetingMode === 'parent_learner' ? finalLearner?.id ?? null : null,
      parent_profile_id: meetingMode === 'parent_learner' ? finalLearner?.parent_id ?? null : null,
      allow_learner_join: allowLearnerJoin,
      created_by: user.id,
      created_by_role: realRole === 'system_engineer' ? 'system_engineer' : role,
    });

    if (error) {
      toast.error('Could not create meeting: ' + error.message);
    } else {
      toast.success('Meeting scheduled.');
      resetForm();
      fetchMeetings();
    }
    setSaving(false);
  };

  const updateStatus = async (meetingId: string, status: MeetingStatus) => {
    const payload: Record<string, unknown> = { status };
    if (status === 'ended') {
      payload.ended_at = new Date().toISOString();
    }

    const { error } = await supabase.from('video_meetings').update(payload).eq('id', meetingId);
    if (error) {
      toast.error('Failed to update meeting: ' + error.message);
    } else {
      fetchMeetings();
    }
  };

  const renderTarget = (m: VideoMeetingRow) => {
    if (m.meeting_mode === 'all_parents') {
      return 'All parents';
    }

    const student = students.find(s => s.id === m.learner_student_id);
    if (!student) return 'Parent + learner';
    return `Parent + ${student.name} (${student.grade})`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-56">
        <Loader2 className="animate-spin text-primary" size={26} />
      </div>
    );
  }

  const openMeeting = (url: string, meetingTitle: string) => {
    if (!url) {
      toast.error('No meeting link set for this meeting.');
      return;
    }
    // Close any existing popup
    if (popupRef.current && !popupRef.current.closed) {
      popupRef.current.close();
    }
    const popup = window.open(
      url,
      'jinx-meeting',
      'width=1280,height=800,left=80,top=80,resizable=yes,scrollbars=yes'
    );
    if (!popup) {
      // Popup blocked — fall back to new tab
      window.open(url, '_blank', 'noopener,noreferrer');
      toast.info('Meeting opened in a new tab (popup was blocked).');
      return;
    }
    popupRef.current = popup;
    setActiveMeeting({ url, title: meetingTitle });
    // Watch for popup close
    const timer = setInterval(() => {
      if (popup.closed) {
        clearInterval(timer);
        setActiveMeeting(null);
      }
    }, 1000);
  };

  return (
    <>
    {activeMeeting && (
      <div className="fixed bottom-4 right-4 z-50 bg-zinc-900 text-white rounded-xl shadow-2xl px-4 py-3 flex items-center gap-3 max-w-sm">
        <Video size={16} className="text-emerald-400 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold truncate">{activeMeeting.title}</p>
          <p className="text-[11px] text-white/60">Video meeting in progress</p>
        </div>
        <button
          onClick={() => openMeeting(activeMeeting.url, activeMeeting.title)}
          title="Reopen meeting window"
          className="shrink-0 text-white/70 hover:text-white"
        >
          <ExternalLink size={14} />
        </button>
        <button
          onClick={() => { popupRef.current?.close(); setActiveMeeting(null); }}
          className="shrink-0 text-white/50 hover:text-white text-sm leading-none"
        >
          ✕
        </button>
      </div>
    )}
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Video size={18} /> Video Meetings
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Schedule parent meetings (with learner optional) or all-parent online sessions.
          </p>
        </div>
      </div>

      {isInitiatorRole ? (
        <div className="lumina-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <CalendarPlus2 size={15} /> Schedule Meeting
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Title</label>
              <input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Parent consultation: Grade 10"
                className="lumina-input mt-1 text-sm w-full"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Meeting Mode</label>
              <select
                value={meetingMode}
                onChange={e => setMeetingMode(e.target.value as MeetingMode)}
                className="lumina-input mt-1 text-sm w-full"
              >
                <option value="parent_learner">Parent + learner meeting</option>
                <option value="all_parents">All-parent online meeting</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground">Description</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={2}
              placeholder="Reason, agenda, and expectations"
              className="lumina-input mt-1 text-sm w-full"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Start time</label>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={e => setStartsAt(e.target.value)}
                className="lumina-input mt-1 text-sm w-full"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Duration (minutes)</label>
              <input
                type="number"
                min={10}
                max={240}
                value={durationMinutes}
                onChange={e => setDurationMinutes(Number(e.target.value) || 30)}
                className="lumina-input mt-1 text-sm w-full"
              />
            </div>
          </div>

          {meetingMode === 'parent_learner' && (
            <div>
              <label className="text-xs text-muted-foreground">Learner (type to search, optional)</label>
              <input
                list="meeting-learner-options"
                value={learnerQuery}
                onChange={e => setLearnerQuery(e.target.value)}
                placeholder={suggestedLearner ? `Suggested: ${getLearnerLabel(suggestedLearner)}` : 'Type learner name'}
                className="lumina-input mt-1 text-sm w-full"
              />
              <datalist id="meeting-learner-options">
                {students.map(s => (
                  <option key={s.id} value={getLearnerLabel(s)} />
                ))}
              </datalist>
              <p className="text-[11px] text-muted-foreground mt-1">
                Leave blank to use suggested learner automatically.
              </p>
            </div>
          )}

          <div>
            <label className="inline-flex items-center gap-2 text-sm text-foreground mb-2">
              <input
                type="checkbox"
                checked={autoGenerate}
                onChange={e => setAutoGenerate(e.target.checked)}
              />
              Auto-generate Jitsi meeting URL
            </label>
            <p className="text-[11px] text-muted-foreground ml-5">
              When enabled, a unique Jitsi Meet room link will be created automatically (uses meet.jit.si)
            </p>
          </div>

          {!autoGenerate && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Jitsi meeting link</label>
                <input
                  value={meetingUrl}
                  onChange={e => setMeetingUrl(e.target.value)}
                  placeholder="https://meet.jit.si/YourRoomName"
                  className="lumina-input mt-1 text-sm w-full"
                />
                <p className="text-[11px] text-muted-foreground mt-1">Full URL required (http:// or https://)</p>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Meeting code (optional)</label>
                <input
                  value={meetingCode}
                  onChange={e => setMeetingCode(e.target.value)}
                  placeholder="123-456-789"
                  className="lumina-input mt-1 text-sm w-full"
                />
              </div>
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={allowLearnerJoin}
              onChange={e => setAllowLearnerJoin(e.target.checked)}
            />
            Allow learner to join meeting
          </label>

          <div>
            <button
              onClick={createMeeting}
              disabled={saving}
              className="lumina-btn-primary text-sm px-4 py-2"
            >
              {saving ? 'Scheduling...' : 'Schedule meeting'}
            </button>
          </div>
        </div>
      ) : (
        <div className="lumina-card p-4 text-sm text-muted-foreground">
          You can join meetings here, but only admin, teacher, or system engineer can schedule them.
        </div>
      )}

      <div className="lumina-card p-4">
        <h3 className="text-sm font-semibold text-foreground mb-3">Upcoming / Live</h3>
        {upcomingMeetings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No upcoming meetings.</p>
        ) : (
          <div className="space-y-2.5">
            {upcomingMeetings.map(m => (
              <div key={m.id} className="border border-border/50 rounded-lg p-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">{m.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Date(m.starts_at).toLocaleString('en-ZA')} • {m.duration_minutes} min • {renderTarget(m)}
                  </p>
                  {m.description && <p className="text-xs text-muted-foreground mt-1">{m.description}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openMeeting(m.meeting_url, m.title)}
                    className="lumina-btn-secondary text-xs px-3 py-1.5 flex items-center gap-1"
                  >
                    <ExternalLink size={12} /> Join Meeting
                  </button>
                  {isInitiatorRole && m.status === 'scheduled' && (
                    <button onClick={() => updateStatus(m.id, 'live')} className="text-xs px-3 py-1.5 rounded-md bg-emerald-500/15 text-emerald-700 flex items-center gap-1">
                      <PlayCircle size={13} /> Go live
                    </button>
                  )}
                  {isInitiatorRole && m.status === 'live' && (
                    <button onClick={() => updateStatus(m.id, 'ended')} className="text-xs px-3 py-1.5 rounded-md bg-amber-500/15 text-amber-700 flex items-center gap-1">
                      <Square size={13} /> End
                    </button>
                  )}
                  {isInitiatorRole && m.status === 'scheduled' && (
                    <button onClick={() => updateStatus(m.id, 'cancelled')} className="text-xs px-3 py-1.5 rounded-md bg-destructive/10 text-destructive flex items-center gap-1">
                      <Ban size={13} /> Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="lumina-card p-4">
        <h3 className="text-sm font-semibold text-foreground mb-3">Recent history</h3>
        {pastMeetings.length === 0 ? (
          <p className="text-sm text-muted-foreground">No meeting history yet.</p>
        ) : (
          <div className="space-y-2">
            {pastMeetings.map(m => (
              <div key={m.id} className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/30 pb-2 last:border-b-0 last:pb-0">
                <span className="text-foreground font-medium">{m.title}</span>
                <span>{new Date(m.starts_at).toLocaleString('en-ZA')}</span>
                <span className="capitalize">{m.status}</span>
                <span>{renderTarget(m)}</span>
                {m.meeting_code && <span>Code: {m.meeting_code}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
    </>
  );
}
