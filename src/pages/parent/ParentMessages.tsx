import { useState, useEffect, useCallback, useRef } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { MessageCircle, Loader2, Send, Pencil, Trash2, SmilePlus, X, Check, Video, ExternalLink } from 'lucide-react';
import { EmojiButton } from '@/components/shared/EmojiPicker';
import { VoiceNoteRecorder, VoiceNotePlayer } from '@/components/shared/VoiceNote';
import type { Message } from '@/types';

const EMOJI_OPTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥'];

function parseReactions(raw: unknown): Record<string, string[]> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, string[]>;
  return {};
}

function mapMessage(r: Record<string, unknown>): Message {
  return {
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    senderId: String(r.sender_id ?? ''),
    senderName: String(r.sender_name ?? ''),
    senderRole: String(r.sender_role ?? ''),
    recipientId: r.recipient_id ? String(r.recipient_id) : undefined,
    content: String(r.content ?? ''),
    messageType: (r.message_type === 'voice' ? 'voice' : 'text') as Message['messageType'],
    voiceUrl: r.voice_url ? String(r.voice_url) : undefined,
    voiceDuration: r.voice_duration ? Number(r.voice_duration) : undefined,
    reactions: parseReactions(r.reactions),
    read: Boolean(r.read),
    createdAt: String(r.created_at ?? ''),
  };
}

interface ParentMeeting {
  id: string;
  title: string;
  starts_at: string;
  meeting_url: string;
  status: 'scheduled' | 'live' | 'ended' | 'cancelled';
  meeting_mode: 'parent_learner' | 'all_parents';
}

const ParentMessages = () => {
  const { user, school, realRole, viewAs } = useAuth();
  const isViewingAs = realRole === 'system_engineer' && viewAs !== null;
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [emojiPickerFor, setEmojiPickerFor] = useState<string | null>(null);
  const [hoveredMsg, setHoveredMsg] = useState<string | null>(null);
  const [meetings, setMeetings] = useState<ParentMeeting[]>([]);
  const [activeMeeting, setActiveMeeting] = useState<{ url: string; title: string } | null>(null);
  const popupRef = useRef<Window | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const fetchMessages = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order('created_at', { ascending: true });
    if (data) setMessages(data.map(r => mapMessage(r as Record<string, unknown>)));
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  const fetchMeetings = useCallback(async () => {
    if (!school?.id) return;
    const { data } = await supabase
      .from('video_meetings')
      .select('id, title, starts_at, meeting_url, status, meeting_mode')
      .in('status', ['scheduled', 'live'])
      .eq('school_id', school.id)
      .order('starts_at', { ascending: true })
      .limit(3);
    setMeetings((data ?? []) as ParentMeeting[]);
  }, [school?.id]);

  useEffect(() => {
    fetchMeetings();
  }, [fetchMeetings]);

  // Realtime subscription
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel('parent-messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const msg = mapMessage(payload.new as Record<string, unknown>);
        if (msg.senderId === user.id || msg.recipientId === user.id) {
          setMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (payload) => {
        const updated = mapMessage(payload.new as Record<string, unknown>);
        setMessages(prev => prev.map(m => m.id === updated.id ? updated : m));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, (payload) => {
        const oldId = String((payload.old as Record<string, unknown>).id);
        setMessages(prev => prev.filter(m => m.id !== oldId));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  // Mark admin messages as read when viewed
  useEffect(() => {
    if (!user?.id || messages.length === 0) return;
    const unreadIds = messages.filter(m => m.recipientId === user.id && !m.read).map(m => m.id);
    if (unreadIds.length > 0) {
      supabase.from('messages').update({ read: true }).in('id', unreadIds).then();
    }
  }, [messages, user?.id]);

  // Auto-scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus edit input
  useEffect(() => {
    if (editingId) editInputRef.current?.focus();
  }, [editingId]);

  const handleSend = async () => {
    if (!newMessage.trim() || !user?.id || sending) return;
    setSending(true);
    const content = newMessage.trim();
    setNewMessage('');
    const { data } = await supabase.from('messages').insert({
      school_id: school?.id ?? null,
      sender_id: user.id,
      sender_name: user.name || user.email,
      sender_role: 'parent',
      content,
    }).select().single();
    if (data) {
      const msg = mapMessage(data as Record<string, unknown>);
      setMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
    }
    setSending(false);
  };

  const handleEdit = async (id: string) => {
    if (!editContent.trim()) return;
    await supabase.from('messages').update({ content: editContent.trim() }).eq('id', id);
    setMessages(prev => prev.map(m => m.id === id ? { ...m, content: editContent.trim() } : m));
    setEditingId(null);
    setEditContent('');
  };

  const handleDelete = async (id: string) => {
    await supabase.from('messages').delete().eq('id', id);
    setMessages(prev => prev.filter(m => m.id !== id));
  };

  const handleReaction = async (msgId: string, emoji: string) => {
    const msg = messages.find(m => m.id === msgId);
    if (!msg || !user?.id) return;
    const reactions = { ...msg.reactions };
    const users = reactions[emoji] || [];
    if (users.includes(user.id)) {
      reactions[emoji] = users.filter(u => u !== user.id);
      if (reactions[emoji].length === 0) delete reactions[emoji];
    } else {
      reactions[emoji] = [...users, user.id];
    }
    await supabase.from('messages').update({ reactions }).eq('id', msgId);
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, reactions } : m));
    setEmojiPickerFor(null);
  };

  const openMeeting = (url: string, meetingTitle: string) => {
    if (!url) return;
    if (popupRef.current && !popupRef.current.closed) popupRef.current.close();
    const popup = window.open(url, 'jinx-meeting', 'width=1280,height=800,left=80,top=80,resizable=yes,scrollbars=yes');
    if (!popup) { window.open(url, '_blank', 'noopener,noreferrer'); return; }
    popupRef.current = popup;
    setActiveMeeting({ url, title: meetingTitle });
    const timer = setInterval(() => { if (popup.closed) { clearInterval(timer); setActiveMeeting(null); } }, 1000);
  };

  const handleVoiceSend = async (blob: Blob, durationSec: number) => {
    if (!user?.id || sending) return;
    setSending(true);
    // Upload to Supabase Storage
    const fileName = `voice-${user.id}-${Date.now()}.webm`;
    const { data: upload, error: uploadErr } = await supabase.storage
      .from('voice-notes')
      .upload(fileName, blob, { contentType: 'audio/webm;codecs=opus' });
    if (uploadErr || !upload) { setSending(false); return; }
    const { data: urlData } = supabase.storage.from('voice-notes').getPublicUrl(fileName);
    const voiceUrl = urlData?.publicUrl ?? '';
    const { data } = await supabase.from('messages').insert({
      school_id: school?.id ?? null,
      sender_id: user.id,
      sender_name: user.name || user.email,
      sender_role: 'parent',
      content: '🎤 Voice note',
      message_type: 'voice',
      voice_url: voiceUrl,
      voice_duration: durationSec,
    }).select().single();
    if (data) {
      const msg = mapMessage(data as Record<string, unknown>);
      setMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
    }
    setSending(false);
  };

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      {activeMeeting && (
        <div className="fixed bottom-4 right-4 z-50 bg-zinc-900 text-white rounded-xl shadow-2xl px-4 py-3 flex items-center gap-3 max-w-sm">
          <Video size={16} className="text-emerald-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold truncate">{activeMeeting.title}</p>
            <p className="text-[11px] text-white/60">Video meeting in progress</p>
          </div>
          <button onClick={() => openMeeting(activeMeeting.url, activeMeeting.title)} title="Reopen meeting window" className="shrink-0 text-white/70 hover:text-white">
            <ExternalLink size={14} />
          </button>
          <button onClick={() => { popupRef.current?.close(); setActiveMeeting(null); }} className="shrink-0 text-white/50 hover:text-white text-sm leading-none">✕</button>
        </div>
      )}
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">Messages</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">Communicate with your child's school</p>
        </div>

        <div className="lumina-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <Video size={16} className="text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Upcoming video meetings</h2>
          </div>
          {meetings.length === 0 ? (
            <p className="text-xs text-muted-foreground">No upcoming meetings yet.</p>
          ) : (
            <div className="space-y-2">
              {meetings.map(m => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 border border-border/40 rounded-md px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">{m.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(m.starts_at).toLocaleString('en-ZA')} • {m.meeting_mode === 'all_parents' ? 'All parents' : 'Parent + learner'}
                    </p>
                  </div>
                  <button onClick={() => openMeeting(m.meeting_url, m.title)} className="lumina-btn-secondary text-xs px-3 py-1.5 flex items-center gap-1">
                    <ExternalLink size={12} /> Join Meeting
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lumina-card flex flex-col" style={{ height: 'calc(100vh - 240px)', minHeight: '400px' }}>
          {/* Messages area */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {messages.length > 0 ? (
              <>
                {messages.map(msg => {
                  const isMe = msg.senderId === user?.id;
                  const isHovered = hoveredMsg === msg.id;
                  const reactionEntries = Object.entries(msg.reactions).filter(([, u]) => u.length > 0);

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}
                      onMouseEnter={() => setHoveredMsg(msg.id)}
                      onMouseLeave={() => { setHoveredMsg(null); if (emojiPickerFor === msg.id) setEmojiPickerFor(null); }}
                    >
                      <div className="relative max-w-[75%]">
                        {/* Action buttons */}
                        {isHovered && editingId !== msg.id && (
                          <div className={`absolute ${isMe ? 'left-0 -translate-x-full pr-1' : 'right-0 translate-x-full pl-1'} top-0 flex items-center gap-0.5 z-10`}>
                            <button onClick={() => setEmojiPickerFor(emojiPickerFor === msg.id ? null : msg.id)} className="p-1 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground transition-colors" title="React">
                              <SmilePlus size={14} />
                            </button>
                            {isMe && (
                              <>
                                <button onClick={() => { setEditingId(msg.id); setEditContent(msg.content); }} className="p-1 rounded-md hover:bg-muted/70 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                                  <Pencil size={14} />
                                </button>
                                <button onClick={() => handleDelete(msg.id)} className="p-1 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        )}

                        {/* Emoji picker */}
                        {emojiPickerFor === msg.id && (
                          <div className={`absolute ${isMe ? 'right-0' : 'left-0'} -top-10 z-20 flex items-center gap-0.5 bg-card border border-border rounded-lg shadow-lg px-1.5 py-1`}>
                            {EMOJI_OPTIONS.map(e => (
                              <button key={e} onClick={() => handleReaction(msg.id, e)} className="text-base hover:scale-125 transition-transform px-0.5">{e}</button>
                            ))}
                          </div>
                        )}

                        {/* Message bubble */}
                        <div className={`rounded-xl px-4 py-2.5 ${isMe ? 'bg-blue-500 text-white rounded-br-sm' : 'bg-amber-400 text-amber-950 rounded-bl-sm'}`}>
                          {!isMe && <p className="text-[11px] font-semibold mb-0.5 opacity-70">{msg.senderName} · {msg.senderRole}</p>}

                          {editingId === msg.id ? (
                            <div className="flex items-center gap-2">
                              <input
                                ref={editInputRef}
                                value={editContent}
                                onChange={e => setEditContent(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') handleEdit(msg.id); if (e.key === 'Escape') setEditingId(null); }}
                                className="flex-1 bg-transparent border-b border-primary-foreground/30 text-sm outline-none py-0.5"
                              />
                              <button onClick={() => handleEdit(msg.id)} className="p-0.5"><Check size={14} /></button>
                              <button onClick={() => setEditingId(null)} className="p-0.5"><X size={14} /></button>
                            </div>
                          ) : msg.messageType === 'voice' && msg.voiceUrl ? (
                            <VoiceNotePlayer url={msg.voiceUrl} duration={msg.voiceDuration ?? 0} isOwn={isMe} />
                          ) : (
                            <p className="text-sm leading-relaxed">{msg.content}</p>
                          )}

                          <p className={`text-[10px] mt-1 ${isMe ? 'text-white/70' : 'text-amber-950/60'}`}>
                            {new Date(msg.createdAt).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                            {isMe && msg.read && ' · Read'}
                          </p>
                        </div>

                        {/* Reactions */}
                        {reactionEntries.length > 0 && (
                          <div className={`flex flex-wrap gap-1 mt-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                            {reactionEntries.map(([emoji, users]) => (
                              <button
                                key={emoji}
                                onClick={() => handleReaction(msg.id, emoji)}
                                className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs border transition-colors ${
                                  users.includes(user?.id ?? '') ? 'bg-primary/10 border-primary/30' : 'bg-muted/50 border-border/50 hover:bg-muted'
                                }`}
                              >
                                <span>{emoji}</span>
                                <span className="text-[10px] text-muted-foreground font-medium">{users.length}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <MessageCircle size={40} className="text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No messages yet.</p>
                <p className="text-xs text-muted-foreground mt-1">Send a message to your child's school below.</p>
              </div>
            )}
          </div>

          {/* Compose area */}
          <div className="border-t border-border/40 p-3">
            {isViewingAs ? (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400">
                <span className="text-sm">👁️</span>
                <p className="text-xs font-medium">View-only mode — messaging is disabled while impersonating a parent account.</p>
              </div>
            ) : (
              <div className="flex items-end gap-2">
                <div className="relative">
                  <EmojiButton onSelect={(emoji) => setNewMessage(prev => prev + emoji)} />
                </div>
                <div className="flex-1 flex items-end gap-2">
                  <textarea
                    value={newMessage}
                    onChange={e => setNewMessage(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                    placeholder="Type a message..."
                    rows={1}
                    className="lumina-input flex-1 text-sm resize-none min-h-[40px] max-h-[120px] py-2.5"
                    style={{ height: 'auto', overflow: 'hidden' }}
                    onInput={e => { const t = e.currentTarget; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; }}
                  />
                </div>
                {newMessage.trim() ? (
                  <button onClick={handleSend} disabled={sending} className="p-2.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors">
                    <Send size={18} />
                  </button>
                ) : (
                  <VoiceNoteRecorder onSend={handleVoiceSend} disabled={sending} />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ParentMessages;
