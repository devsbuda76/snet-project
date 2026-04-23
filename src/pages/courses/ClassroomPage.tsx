import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { ClassroomSession, DrawStroke } from '@/types';
import {
  Loader2, ArrowLeft, Play, Square, Trash2, Undo2, Send,
  Pen, Eraser, Minus, RectangleHorizontal, Circle, Type,
  Users, MessageSquare, Hand, ChevronDown, Video, VideoOff, PhoneOff,
} from 'lucide-react';
import { toast } from 'sonner';

// ── Drawing tool types ──
type Tool = 'pen' | 'eraser' | 'line' | 'rect' | 'circle' | 'text';
const COLORS = ['#1e293b','#ef4444','#f97316','#eab308','#22c55e','#3b82f6','#8b5cf6','#ec4899','#ffffff'];
const SIZES  = [2, 4, 8, 14, 22];

// ── Draw a single stroke onto a canvas context ──
// NOTE: coords in the stroke are logical (CSS) pixels; context is pre-scaled by DPR.
function renderStroke(ctx: CanvasRenderingContext2D, stroke: DrawStroke) {
  if (!stroke.points.length) return;
  ctx.save();

  if (stroke.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle  = stroke.color;
  }
  ctx.lineWidth   = stroke.size;
  ctx.lineCap     = 'round';
  ctx.lineJoin    = 'round';

  const pts = stroke.points;

  if (stroke.tool === 'pen' || stroke.tool === 'eraser') {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    if (pts.length > 1) ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
  } else if (stroke.tool === 'line') {
    const last = pts[pts.length - 1];
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  } else if (stroke.tool === 'rect') {
    const last = pts[pts.length - 1];
    ctx.beginPath();
    ctx.rect(pts[0].x, pts[0].y, last.x - pts[0].x, last.y - pts[0].y);
    ctx.stroke();
  } else if (stroke.tool === 'circle') {
    const last = pts[pts.length - 1];
    const rx = Math.abs(last.x - pts[0].x) / 2;
    const ry = Math.abs(last.y - pts[0].y) / 2;
    const cx = (pts[0].x + last.x) / 2;
    const cy = (pts[0].y + last.y) / 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx || 1, ry || 1, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (stroke.tool === 'text' && stroke.text) {
    ctx.font = `${stroke.size * 4}px sans-serif`;
    ctx.fillText(stroke.text, pts[0].x, pts[0].y);
  }
  ctx.restore();
}

// ── Replay all strokes onto a canvas ──
function replayBoard(ctx: CanvasRenderingContext2D, strokes: DrawStroke[]) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  strokes.forEach(s => renderStroke(ctx, s));
}

// ── Chat message type ──
interface ChatMsg { id: string; senderId: string; senderName: string; text: string; ts: number; }

const ClassroomPage = () => {
  const { id: sessionId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, role } = useAuth();
  const isTeacher = role === 'admin' || role === 'system_engineer';

  const [session, setSession]     = useState<ClassroomSession | null>(null);
  const [loading, setLoading]     = useState(true);
  const [chatOpen, setChatOpen]   = useState(true);
  const [chatMsg, setChatMsg]     = useState('');
  const [chatMsgs, setChatMsgs]   = useState<ChatMsg[]>([]);
  const [online, setOnline]       = useState<{id:string;name:string}[]>([]);
  const [handRaised, setHandRaised] = useState(false);
  const [raisedHands, setRaisedHands] = useState<string[]>([]);
  const [saving, setSaving]       = useState(false);
  const [callActive, setCallActive] = useState(false); // a call has been started by teacher
  const [callOpen, setCallOpen]   = useState(false);   // this user is showing the Jitsi iframe
  const [pipMinimized, setPipMinimized] = useState(false); // PiP collapsed to header only
  const [pipPos, setPipPos]       = useState<{ x: number; y: number } | null>(null);
  const pipRef    = useRef<HTMLDivElement>(null);
  const pipDragRef = useRef<{ ox: number; oy: number; sx: number; sy: number } | null>(null);
  const [textInput, setTextInput] = useState('');
  const [textPos, setTextPos]     = useState<{x:number;y:number}|null>(null);

  // Drawing state
  const [tool, setTool]   = useState<Tool>('pen');
  const [color, setColor] = useState('#1e293b');
  const [size, setSize]   = useState(4);
  const boardRef   = useRef<HTMLCanvasElement>(null); // permanent strokes
  const previewRef = useRef<HTMLCanvasElement>(null); // current stroke preview
  const containerRef = useRef<HTMLDivElement>(null);
  const strokesRef = useRef<DrawStroke[]>([]);        // local mirror of boardState
  const drawing    = useRef(false);
  const currentStroke = useRef<DrawStroke | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // ── Load session ──
  useEffect(() => {
    if (!sessionId) return;
    supabase.from('classroom_sessions').select('*').eq('id', sessionId).single()
      .then(({ data }) => {
        if (data) {
          const s: ClassroomSession = {
            id: String(data.id),
            schoolId: data.school_id ?? undefined,
            teacherId: data.teacher_id ?? undefined,
            teacherName: String(data.teacher_name ?? ''),
            grade: String(data.grade ?? ''),
            subject: String(data.subject ?? ''),
            title: String(data.title ?? ''),
            description: data.description ?? undefined,
            status: (data.status as ClassroomSession['status']),
            scheduledAt: data.scheduled_at ?? undefined,
            startedAt:   data.started_at   ?? undefined,
            endedAt:     data.ended_at     ?? undefined,
            boardState:  Array.isArray(data.board_state) ? data.board_state : [],
            createdAt: String(data.created_at ?? ''),
          };
          setSession(s);
          strokesRef.current = s.boardState;
        }
        setLoading(false);
      });
  }, [sessionId]);

  // ── Replay saved board state once canvas is ready ──
  useEffect(() => {
    if (!boardRef.current || !session) return;
    const ctx = boardRef.current.getContext('2d');
    if (ctx) replayBoard(ctx, strokesRef.current);
  }, [session, loading]);

  // ── Supabase Realtime: session status + board sync ──
  useEffect(() => {
    if (!sessionId || !user?.id) return;

    const channel = supabase.channel(`classroom:${sessionId}`, { config: { broadcast: { self: false } } });

    // Presence — who is online
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<{ id: string; name: string }>();
      const users = Object.values(state).flat();
      setOnline(users);
    });

    // Broadcast: stroke from teacher
    channel.on('broadcast', { event: 'stroke' }, ({ payload }) => {
      const stroke = payload as DrawStroke;
      strokesRef.current = [...strokesRef.current, stroke];
      const ctx = boardRef.current?.getContext('2d');
      if (ctx) renderStroke(ctx, stroke);
    });

    // Broadcast: clear board
    channel.on('broadcast', { event: 'clear' }, () => {
      strokesRef.current = [];
      const ctx = boardRef.current?.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    });

    // Broadcast: undo
    channel.on('broadcast', { event: 'undo' }, () => {
      strokesRef.current = strokesRef.current.slice(0, -1);
      const ctx = boardRef.current?.getContext('2d');
      if (ctx) replayBoard(ctx, strokesRef.current);
    });

    // Broadcast: chat message
    channel.on('broadcast', { event: 'chat' }, ({ payload }) => {
      setChatMsgs(prev => [...prev, payload as ChatMsg]);
    });

    // Broadcast: raise hand
    channel.on('broadcast', { event: 'raise_hand' }, ({ payload }) => {
      const p = payload as { name: string; raised: boolean };
      setRaisedHands(prev => p.raised ? [...prev.filter(n => n !== p.name), p.name] : prev.filter(n => n !== p.name));
    });

    // Broadcast: voice call started by teacher — auto-open the call for everyone
    channel.on('broadcast', { event: 'call_start' }, () => {
      setCallActive(true);
      setCallOpen(true);
      setPipMinimized(false);
      toast.info('📞 Voice & video call started — you have been connected.');
    });

    // Broadcast: voice call ended
    channel.on('broadcast', { event: 'call_end' }, () => {
      setCallActive(false);
      setCallOpen(false);
    });

    // DB change: session status changed
    channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'classroom_sessions', filter: `id=eq.${sessionId}` }, (payload) => {
      const raw = payload.new as Record<string, unknown>;
      setSession(prev => prev ? { ...prev, status: raw.status as ClassroomSession['status'], startedAt: raw.started_at ? String(raw.started_at) : prev.startedAt, endedAt: raw.ended_at ? String(raw.ended_at) : prev.endedAt } : prev);
      if (raw.status === 'ended' && !isTeacher) {
        toast.info('The teacher has ended this class.');
      }
    });

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({ id: user.id, name: user.name || user.email });
      }
    });

    return () => { supabase.removeChannel(channel); };
  }, [sessionId, user?.id, isTeacher]);

  // Auto-scroll chat
  useEffect(() => { chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMsgs]);

  // ── Default PiP position when call opens (bottom-right of canvas) ──
  useEffect(() => {
    if (!callOpen) { setPipPos(null); setPipMinimized(false); return; }
    if (containerRef.current) {
      const { width, height } = containerRef.current.getBoundingClientRect();
      setPipPos({ x: Math.max(0, width - 336), y: Math.max(0, height - 256) });
    }
  }, [callOpen]);

  // ── Canvas sizing — HiDPI-aware ──
  const resizeCanvas = useCallback(() => {
    const container = containerRef.current;
    const board   = boardRef.current;
    const preview = previewRef.current;
    if (!container || !board || !preview) return;
    const { width, height } = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    // Only resize when CSS size actually changed
    if (board.style.width === `${width}px` && board.style.height === `${height}px`) return;

    // Set CSS display size
    board.style.width   = `${width}px`;   board.style.height   = `${height}px`;
    preview.style.width = `${width}px`;   preview.style.height = `${height}px`;
    // Set backing store size (physical pixels)
    board.width   = Math.round(width  * dpr);
    board.height  = Math.round(height * dpr);
    preview.width = Math.round(width  * dpr);
    preview.height= Math.round(height * dpr);
    // Scale context so we can draw in CSS-pixel coordinates
    const bCtx = board.getContext('2d');
    if (bCtx) { bCtx.scale(dpr, dpr); replayBoard(bCtx, strokesRef.current); }
    const pCtx = preview.getContext('2d');
    if (pCtx) pCtx.scale(dpr, dpr);
  }, []);

  useEffect(() => {
    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [resizeCanvas]);

  // ── Pointer helpers — returns CSS-pixel coords relative to canvas ──
  const getPos = (e: React.PointerEvent): {x:number;y:number} => {
    const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const broadcast = (event: string, payload: unknown) => {
    supabase.channel(`classroom:${sessionId}`).send({ type: 'broadcast', event, payload });
  };

  // ── Drawing event handlers — use Pointer Events for smooth, low-latency input ──
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isTeacher || session?.status !== 'live') return;
    if (tool === 'text') {
      const pos = getPos(e);
      setTextPos(pos);
      return;
    }
    // Capture pointer so we keep receiving events even outside the canvas
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const pos = getPos(e);
    currentStroke.current = {
      id: crypto.randomUUID(),
      tool, color, size,
      points: [pos],
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !currentStroke.current || !previewRef.current) return;
    const pos = getPos(e);
    // Use getCoalescedEvents for maximum smoothness (captures every intermediate point)
    const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    const rect = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
    for (const ce of coalesced) {
      currentStroke.current.points.push({ x: ce.clientX - rect.left, y: ce.clientY - rect.top });
    }
    // Fallback: push current pos if getCoalescedEvents not available
    if (!e.nativeEvent.getCoalescedEvents) {
      currentStroke.current.points.push(pos);
    }

    const ctx = previewRef.current.getContext('2d')!;
    ctx.clearRect(0, 0, previewRef.current.width, previewRef.current.height);
    renderStroke(ctx, currentStroke.current);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !currentStroke.current) return;
    drawing.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);

    const stroke = currentStroke.current;
    currentStroke.current = null;
    if (stroke.points.length < 2 && stroke.tool !== 'pen') return;

    // Commit to board canvas
    const boardCtx = boardRef.current?.getContext('2d');
    if (boardCtx) renderStroke(boardCtx, stroke);

    // Clear preview
    const preCtx = previewRef.current?.getContext('2d');
    if (preCtx) preCtx.clearRect(0, 0, previewRef.current!.width, previewRef.current!.height);

    // Save locally + broadcast
    strokesRef.current = [...strokesRef.current, stroke];
    broadcast('stroke', stroke);
  };

  const commitText = () => {
    if (!textPos || !textInput.trim()) { setTextPos(null); setTextInput(''); return; }
    const stroke: DrawStroke = {
      id: crypto.randomUUID(),
      tool: 'text', color, size,
      points: [textPos],
      text: textInput.trim(),
    };
    const ctx = boardRef.current?.getContext('2d');
    if (ctx) renderStroke(ctx, stroke);
    strokesRef.current = [...strokesRef.current, stroke];
    broadcast('stroke', stroke);
    setTextPos(null);
    setTextInput('');
  };

  const handleClear = () => {
    strokesRef.current = [];
    const ctx = boardRef.current?.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    broadcast('clear', {});
  };

  const handleUndo = () => {
    strokesRef.current = strokesRef.current.slice(0, -1);
    const ctx = boardRef.current?.getContext('2d');
    if (ctx) replayBoard(ctx, strokesRef.current);
    broadcast('undo', {});
  };

  // ── Session controls ──
  const startSession = async () => {
    if (!sessionId) return;
    const { error } = await supabase.from('classroom_sessions').update({ status: 'live', started_at: new Date().toISOString() }).eq('id', sessionId);
    if (error) { toast.error('Could not start session'); return; }
    setSession(prev => prev ? { ...prev, status: 'live', startedAt: new Date().toISOString() } : prev);
  };

  const endSession = async () => {
    if (!sessionId) return;
    setSaving(true);
    const { error } = await supabase.from('classroom_sessions').update({
      status: 'ended',
      ended_at: new Date().toISOString(),
      board_state: strokesRef.current,
    }).eq('id', sessionId);
    setSaving(false);
    if (error) { toast.error('Could not end session'); return; }
    broadcast('call_end', {});
    setCallActive(false);
    setCallOpen(false);
    setSession(prev => prev ? { ...prev, status: 'ended' } : prev);
    toast.success('Session ended and board saved.');
  };

  // ── Chat ──
  const sendChat = () => {
    if (!chatMsg.trim() || !user) return;
    const msg: ChatMsg = { id: crypto.randomUUID(), senderId: user.id, senderName: user.name || user.email, text: chatMsg.trim(), ts: Date.now() };
    setChatMsgs(prev => [...prev, msg]);
    broadcast('chat', msg);
    setChatMsg('');
  };

  const toggleHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    broadcast('raise_hand', { name: user?.name || user?.email, raised: next });
  };

  const startCall = () => {
    setCallActive(true);
    setCallOpen(true);
    broadcast('call_start', {});
    toast.success('Voice & video call started. Students can now join.');
  };

  const endCall = () => {
    setCallActive(false);
    setCallOpen(false);
    broadcast('call_end', {});
    toast.info('Voice call ended.');
  };

  // ── PiP drag handlers ──
  const onPipDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const pip = pipRef.current;
    const container = containerRef.current;
    if (!pip || !container) return;
    const pr = pip.getBoundingClientRect();
    const cr = container.getBoundingClientRect();
    // Snapshot current CSS position relative to container
    const sx = pr.left - cr.left;
    const sy = pr.top  - cr.top;
    pipDragRef.current = { ox: e.clientX, oy: e.clientY, sx, sy };
    setPipPos({ x: sx, y: sy }); // switch from bottom/right anchoring to left/top
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPipDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!pipDragRef.current || !containerRef.current) return;
    const { width, height } = containerRef.current.getBoundingClientRect();
    const dx = e.clientX - pipDragRef.current.ox;
    const dy = e.clientY - pipDragRef.current.oy;
    setPipPos({
      x: Math.max(0, Math.min(width  - 320, pipDragRef.current.sx + dx)),
      y: Math.max(0, Math.min(height - 240, pipDragRef.current.sy + dy)),
    });
  };

  const onPipDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    pipDragRef.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  if (loading) return (
    <DashboardLayout>
      <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div>
    </DashboardLayout>
  );

  if (!session) return (
    <DashboardLayout>
      <div className="text-center py-24">
        <p className="text-muted-foreground">Classroom session not found.</p>
        <button onClick={() => navigate(-1)} className="mt-4 lumina-btn-outline">Go Back</button>
      </div>
    </DashboardLayout>
  );

  const statusBadge = {
    scheduled: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    live:      'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    ended:     'bg-muted/50 text-muted-foreground border-border',
  }[session.status];

  return (
    <DashboardLayout>
      <div className="flex flex-col h-[calc(100vh-4rem)] gap-0">

        {/* ── Top bar ── */}
        <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border bg-card shrink-0">
          <button onClick={() => navigate(-1)} className="lumina-btn-ghost p-1.5 mr-1">
            <ArrowLeft size={16} />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm font-semibold text-foreground truncate">{session.title}</h1>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusBadge}`}>
                {session.status === 'live' ? '● LIVE' : session.status.toUpperCase()}
              </span>
              <span className="text-xs text-muted-foreground">{session.subject} · Grade {session.grade}</span>
              {raisedHands.length > 0 && (
                <span className="flex items-center gap-1 text-xs text-amber-600 font-medium">
                  <Hand size={12} /> {raisedHands.join(', ')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">{session.teacherName}</p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground px-2 py-1">
              <Users size={13} /> {online.length}
            </span>
            {!isTeacher && (
              <button
                onClick={toggleHand}
                className={`lumina-btn-ghost flex items-center gap-1.5 text-xs px-2.5 py-1.5 ${handRaised ? 'text-amber-600 bg-amber-500/10' : ''}`}
              >
                <Hand size={14} /> {handRaised ? 'Lower Hand' : 'Raise Hand'}
              </button>
            )}
            {isTeacher && session.status === 'scheduled' && (
              <button onClick={startSession} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 font-medium">
                <Play size={13} /> Start Class
              </button>
            )}
            {isTeacher && session.status === 'live' && (
              <button onClick={endSession} disabled={saving} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90 font-medium disabled:opacity-60">
                {saving ? <Loader2 size={13} className="animate-spin" /> : <Square size={13} />} End Class
              </button>
            )}
            {isTeacher && session.status === 'live' && !callActive && (
              <button onClick={startCall} className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 font-medium">
                <Video size={13} /> Start Call
              </button>
            )}
            {isTeacher && callActive && (
              <>
                <button onClick={() => setCallOpen(o => !o)} className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 border border-emerald-500/30 font-medium">
                  {callOpen ? <VideoOff size={13} /> : <Video size={13} />}
                  {callOpen ? 'Hide Call' : 'Show Call'}
                </button>
                <button onClick={endCall} title="End call for everyone" className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-600 border border-red-500/30 font-medium hover:bg-red-500/20">
                  <PhoneOff size={13} /> End Call
                </button>
              </>
            )}
            <button onClick={() => setChatOpen(o => !o)} className="lumina-btn-ghost p-1.5">
              <MessageSquare size={16} />
            </button>
          </div>
        </div>

        {/* ── Main area ── */}
        <div className="flex flex-1 overflow-hidden">

          {/* ════════════════════════════════════════
              LEARNER VIEW — full-size Jitsi panel
              ════════════════════════════════════════ */}
          {!isTeacher && (
            <div className="flex flex-col flex-1 min-w-0 overflow-hidden bg-black">
              {session.status === 'scheduled' && (
                <div className="flex-1 flex flex-col items-center justify-center bg-background">
                  <div className="lumina-card p-6 text-center max-w-sm">
                    <div className="w-14 h-14 rounded-full bg-blue-500/10 flex items-center justify-center mx-auto mb-3">
                      <Play size={24} className="text-blue-500 ml-1" />
                    </div>
                    <h3 className="font-semibold text-foreground mb-1">Class Not Started</h3>
                    <p className="text-sm text-muted-foreground">
                      {session.scheduledAt
                        ? `Scheduled for ${new Date(session.scheduledAt).toLocaleString('en-ZA')}`
                        : 'Waiting for the teacher to start the class.'}
                    </p>
                  </div>
                </div>
              )}
              {session.status === 'ended' && (
                <div className="flex-1 flex flex-col items-center justify-center bg-background">
                  <div className="lumina-card p-5 text-center max-w-xs">
                    <p className="text-sm font-medium text-foreground">This class has ended.</p>
                    <p className="text-xs text-muted-foreground mt-1">Thank you for attending.</p>
                  </div>
                </div>
              )}
              {session.status === 'live' && (
                <iframe
                  src={`https://meet.jit.si/snet-classroom-${sessionId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=false&config.startWithVideoMuted=false&userInfo.displayName=${encodeURIComponent(user?.name || user?.email || 'Guest')}`}
                  allow="camera; microphone; fullscreen; display-capture; autoplay"
                  className="flex-1 w-full border-0"
                  title="Live Class"
                />
              )}
            </div>
          )}

          {/* ════════════════════════════════════════
              TEACHER / ADMIN VIEW — whiteboard
              ════════════════════════════════════════ */}
          {isTeacher && (
          <div className="flex flex-col flex-1 min-w-0 overflow-hidden bg-white dark:bg-zinc-900">
            {/* Toolbar (teacher only, live only) */}
            {isTeacher && session.status === 'live' && (
              <div className="flex items-center gap-1 p-2 border-b border-border bg-card flex-wrap">
                {/* Tools */}
                {([['pen','Pen',Pen],['eraser','Eraser',Eraser],['line','Line',Minus],['rect','Box',RectangleHorizontal],['circle','Circle',Circle],['text','Text',Type]] as [Tool,string,React.ElementType][]).map(([t, label, Icon]) => (
                  <button key={t} title={label} onClick={() => setTool(t)}
                    className={`p-2 rounded-lg transition-colors ${tool === t ? 'bg-primary text-primary-foreground' : 'hover:bg-muted text-muted-foreground hover:text-foreground'}`}>
                    <Icon size={15} />
                  </button>
                ))}
                <div className="w-px h-6 bg-border mx-1" />

                {/* Colors */}
                {COLORS.map(c => (
                  <button key={c} onClick={() => setColor(c)}
                    title={c}
                    className={`w-5 h-5 rounded-full border-2 transition-transform hover:scale-125 ${color === c ? 'border-primary scale-125' : 'border-transparent'}`}
                    style={{ background: c === '#ffffff' ? '#f1f5f9' : c }} />
                ))}
                <div className="w-px h-6 bg-border mx-1" />

                {/* Sizes */}
                {SIZES.map(s => (
                  <button key={s} onClick={() => setSize(s)} title={`${s}px`}
                    className={`flex items-center justify-center w-7 h-7 rounded-lg transition-colors ${size === s ? 'bg-primary/10 text-primary' : 'hover:bg-muted text-muted-foreground'}`}>
                    <div className="rounded-full bg-current" style={{ width: Math.min(s, 14), height: Math.min(s, 14) }} />
                  </button>
                ))}
                <div className="w-px h-6 bg-border mx-1" />

                <button onClick={handleUndo} title="Undo" className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                  <Undo2 size={15} />
                </button>
                <button onClick={handleClear} title="Clear board" className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                  <Trash2 size={15} />
                </button>
              </div>
            )}

            {/* Status overlay for non-live sessions */}
            {session.status === 'scheduled' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-background/80 backdrop-blur-sm pointer-events-none">
                <div className="lumina-card p-6 text-center max-w-sm pointer-events-auto">
                  <div className="w-14 h-14 rounded-full bg-blue-500/10 flex items-center justify-center mx-auto mb-3">
                    <Play size={24} className="text-blue-500 ml-1" />
                  </div>
                  <h3 className="font-semibold text-foreground mb-1">Class Not Started</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    {session.scheduledAt
                      ? `Scheduled for ${new Date(session.scheduledAt).toLocaleString('en-ZA')}`
                      : 'Waiting for the teacher to start the class.'}
                  </p>
                  {isTeacher && (
                    <button onClick={startSession} className="lumina-btn-primary w-full flex items-center justify-center gap-2">
                      <Play size={15} /> Start Class Now
                    </button>
                  )}
                </div>
              </div>
            )}

            {session.status === 'ended' && (
              <div className="flex items-center gap-2 px-3 py-2 bg-muted/60 border-b border-border text-xs text-muted-foreground shrink-0">
                <span className="font-medium text-foreground">Class ended.</span>
                Whiteboard saved — read-only review mode.
              </div>
            )}

            {/* Canvas area */}
            <div
              ref={containerRef}
              className="relative flex-1 overflow-hidden"
              style={{ cursor: isTeacher && session.status === 'live' ? (tool === 'eraser' ? 'cell' : tool === 'text' ? 'text' : 'crosshair') : 'default' }}
            >
              <canvas ref={boardRef}   className="absolute inset-0 w-full h-full" />
              <canvas
                ref={previewRef}
                className="absolute inset-0 w-full h-full"
                style={{ touchAction: 'none' }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerLeave={onPointerUp}
              />
              {/* Text input popup */}
              {textPos && (
                <div className="absolute z-20 flex gap-1" style={{ left: textPos.x, top: textPos.y }}>
                  <input
                    autoFocus
                    value={textInput}
                    onChange={e => setTextInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') commitText(); if (e.key === 'Escape') { setTextPos(null); setTextInput(''); } }}
                    placeholder="Type text, press Enter"
                    className="border border-primary rounded px-2 py-1 text-sm bg-card shadow-lg outline-none min-w-[160px]"
                    style={{ fontSize: size * 4, color }}
                  />
                  <button onClick={commitText} className="p-1.5 rounded bg-primary text-primary-foreground text-xs">✓</button>
                </div>
              )}

              {/* ── Jitsi Meet voice & video overlay (draggable picture-in-picture) ── */}
              {callOpen && session.status === 'live' && (
                <div
                  ref={pipRef}
                  className="absolute z-30 rounded-xl shadow-2xl border border-border bg-black select-none transition-[height] duration-200"
                  style={{
                    width: 320,
                    height: pipMinimized ? 32 : 240,
                    overflow: pipMinimized ? 'visible' : 'hidden',
                    ...(pipPos
                      ? { left: pipPos.x, top: pipPos.y }
                      : { right: 16, bottom: 16 }),
                  }}
                >
                  {/* Drag-handle header bar */}
                  <div
                    className="absolute top-0 left-0 right-0 z-40 flex items-center justify-between px-2 py-1.5 bg-black/80 cursor-grab active:cursor-grabbing rounded-xl"
                    style={{ borderRadius: pipMinimized ? '0.75rem' : '0.75rem 0.75rem 0 0' }}
                    onPointerDown={onPipDragStart}
                    onPointerMove={onPipDragMove}
                    onPointerUp={onPipDragEnd}
                    onPointerCancel={onPipDragEnd}
                  >
                    <span className="flex items-center gap-1.5 text-[10px] text-white/80 font-medium pointer-events-none">
                      <span className="text-white/30 text-[10px] mr-0.5">⠿</span>
                      <Video size={10} className="text-emerald-400" /> Voice &amp; Video Call
                      {pipMinimized && <span className="text-white/40 ml-1">(minimised)</span>}
                    </span>
                    <div className="flex items-center gap-0.5" onPointerDown={e => e.stopPropagation()}>
                      {/* Minimise / Restore toggle */}
                      <button
                        onClick={() => setPipMinimized(m => !m)}
                        title={pipMinimized ? 'Restore' : 'Minimise'}
                        className="w-5 h-5 flex items-center justify-center rounded text-white/60 hover:text-white hover:bg-white/20 text-xs cursor-pointer"
                      >
                        {pipMinimized ? '▲' : '▼'}
                      </button>
                      {/* Close */}
                      <button
                        onClick={() => setCallOpen(false)}
                        title="Close call panel"
                        className="w-5 h-5 flex items-center justify-center rounded text-white/60 hover:text-white hover:bg-white/20 text-xs cursor-pointer"
                      >✕</button>
                    </div>
                  </div>
                  {/* iframe — hidden when minimised */}
                  {!pipMinimized && (
                    <iframe
                      src={`https://meet.jit.si/snet-classroom-${sessionId}#config.prejoinPageEnabled=false&config.startWithAudioMuted=false&config.startWithVideoMuted=false&userInfo.displayName=${encodeURIComponent(user?.name || user?.email || 'Guest')}`}
                      allow="camera; microphone; fullscreen; display-capture; autoplay"
                      className="w-full h-full border-0"
                      style={{ paddingTop: 32 }}
                      title="Voice & Video Call"
                    />
                  )}
                </div>
              )}
            </div>
          </div>
          )} {/* end isTeacher whiteboard */}

          {/* ── Chat sidebar ── */}
          {chatOpen && (
            <div className="w-64 border-l border-border flex flex-col bg-card shrink-0">
              <div className="flex items-center justify-between px-3 py-2 border-b border-border">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <MessageSquare size={13} /> Chat
                </span>
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <Users size={11} /> {online.length} online
                </div>
              </div>

              {/* Online list (collapsible) */}
              {online.length > 0 && (
                <details className="border-b border-border">
                  <summary className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] text-muted-foreground cursor-pointer hover:bg-muted/30 list-none">
                    <ChevronDown size={11} /> Participants
                  </summary>
                  <div className="px-3 pb-2 space-y-0.5">
                    {online.map(u => (
                      <div key={u.id} className="flex items-center gap-1.5 text-[11px] text-foreground">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                        {u.name}
                        {raisedHands.includes(u.name) && <Hand size={10} className="text-amber-500 ml-auto" />}
                      </div>
                    ))}
                  </div>
                </details>
              )}

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {chatMsgs.length === 0 && (
                  <p className="text-[11px] text-muted-foreground text-center mt-4">No messages yet</p>
                )}
                {chatMsgs.map(m => (
                  <div key={m.id} className={`text-[11px] ${m.senderId === user?.id ? 'text-right' : ''}`}>
                    <span className="font-semibold text-foreground">{m.senderId === user?.id ? 'You' : m.senderName}</span>
                    <p className={`inline-block px-2 py-1 rounded-lg mt-0.5 leading-snug max-w-full break-words
                      ${m.senderId === user?.id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-foreground'}`}>
                      {m.text}
                    </p>
                  </div>
                ))}
                <div ref={chatBottomRef} />
              </div>

              {/* Compose */}
              <div className="border-t border-border p-2 flex gap-1.5">
                <input
                  value={chatMsg}
                  onChange={e => setChatMsg(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') sendChat(); }}
                  placeholder={session.status === 'ended' ? 'Class ended' : 'Message...'}
                  disabled={session.status === 'ended'}
                  className="flex-1 text-xs px-2 py-1.5 rounded-lg bg-muted/50 border border-border outline-none focus:border-primary disabled:opacity-50"
                />
                <button onClick={sendChat} disabled={!chatMsg.trim() || session.status === 'ended'}
                  className="p-1.5 rounded-lg bg-primary text-primary-foreground disabled:opacity-40">
                  <Send size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ClassroomPage;
