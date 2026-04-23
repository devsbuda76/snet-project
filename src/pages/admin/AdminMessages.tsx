import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { supabase } from '@/lib/supabase';
import { MessageSquare, Loader2, Send, ArrowLeft, Inbox, Circle, Pencil, Trash2, SmilePlus, X, Check } from 'lucide-react';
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

interface Conversation {
  parentId: string;
  parentName: string;
  parentRole: string;
  lastMessage: string;
  lastTime: string;
  unreadCount: number;
  messages: Message[];
}

export const MessagesPanel = () => {
  const { t } = useI18n();
  const { user, school, realRole } = useAuth();
  const isSystemEngineer = realRole === 'system_engineer';
  const [allMessages, setAllMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeParentId, setActiveParentId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [emojiPickerFor, setEmojiPickerFor] = useState<string | null>(null);
  const [hoveredMsg, setHoveredMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    let query = supabase.from('messages').select('*').order('created_at', { ascending: true });
    if (!isSystemEngineer && school?.id) {
      query = query.eq('school_id', school.id);
    }
    const { data } = await query;
    if (data) setAllMessages(data.map(r => mapMessage(r as Record<string, unknown>)));
    setLoading(false);
  }, [school?.id, isSystemEngineer]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel('admin-messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const msg = mapMessage(payload.new as Record<string, unknown>);
        if (isSystemEngineer || msg.schoolId === school?.id) {
          setAllMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (payload) => {
        const updated = mapMessage(payload.new as Record<string, unknown>);
        setAllMessages(prev => prev.map(m => m.id === updated.id ? updated : m));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, (payload) => {
        const oldId = String((payload.old as Record<string, unknown>).id);
        setAllMessages(prev => prev.filter(m => m.id !== oldId));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [school?.id, isSystemEngineer]);

  // Group messages into conversations by parent
  const conversations = useMemo<Conversation[]>(() => {
    const byParent = new Map<string, Message[]>();

    allMessages.forEach(m => {
      // Determine the non-admin user in this message (parent or learner)
      const isFromUser = m.senderRole === 'parent' || m.senderRole === 'learner';
      const userId = isFromUser ? m.senderId : (m.recipientId ?? '');
      if (!userId) return;

      const list = byParent.get(userId) || [];
      list.push(m);
      byParent.set(userId, list);
    });

    return Array.from(byParent.entries()).map(([parentId, msgs]) => {
      const userMsg = msgs.find(m => m.senderRole === 'parent' || m.senderRole === 'learner');
      const last = msgs[msgs.length - 1];
      const unread = msgs.filter(m => (m.senderRole === 'parent' || m.senderRole === 'learner') && !m.read).length;
      return {
        parentId,
        parentName: userMsg?.senderName || 'User',
        parentRole: userMsg?.senderRole || 'parent',
        lastMessage: last.content,
        lastTime: last.createdAt,
        unreadCount: unread,
        messages: msgs,
      };
    }).sort((a, b) => new Date(b.lastTime).getTime() - new Date(a.lastTime).getTime());
  }, [allMessages]);

  const activeConvo = conversations.find(c => c.parentId === activeParentId);

  // Mark parent messages as read when conversation is opened
  useEffect(() => {
    if (!activeConvo) return;
    const unreadIds = activeConvo.messages
      .filter(m => m.senderRole === 'parent' && !m.read)
      .map(m => m.id);
    if (unreadIds.length > 0) {
      supabase.from('messages').update({ read: true }).in('id', unreadIds).then(() => {
        setAllMessages(prev => prev.map(m => unreadIds.includes(m.id) ? { ...m, read: true } : m));
      });
    }
  }, [activeConvo]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConvo?.messages.length]);

  const handleSend = async () => {
    if (!newMessage.trim() || !user?.id || !activeParentId || sending) return;
    setSending(true);
    const content = newMessage.trim();
    setNewMessage('');
    const { data } = await supabase.from('messages').insert({
      school_id: activeConvo?.messages[0]?.schoolId ?? school?.id ?? null,
      sender_id: user.id,
      sender_name: user.name || user.email,
      sender_role: realRole ?? 'admin',
      recipient_id: activeParentId,
      content,
    }).select().single();
    if (data) {
      const msg = mapMessage(data as Record<string, unknown>);
      setAllMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
    }
    setSending(false);
  };

  const handleEdit = async (id: string) => {
    if (!editContent.trim()) return;
    await supabase.from('messages').update({ content: editContent.trim() }).eq('id', id);
    setAllMessages(prev => prev.map(m => m.id === id ? { ...m, content: editContent.trim() } : m));
    setEditingId(null);
    setEditContent('');
  };

  const handleDelete = async (id: string) => {
    await supabase.from('messages').delete().eq('id', id);
    setAllMessages(prev => prev.filter(m => m.id !== id));
  };

  const handleReaction = async (msgId: string, emoji: string) => {
    const msg = allMessages.find(m => m.id === msgId);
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
    setAllMessages(prev => prev.map(m => m.id === msgId ? { ...m, reactions } : m));
    setEmojiPickerFor(null);
  };

  const handleVoiceSend = async (blob: Blob, durationSec: number) => {
    if (!user?.id || !activeParentId || sending) return;
    setSending(true);
    const fileName = `voice-${user.id}-${Date.now()}.webm`;
    const { data: upload, error: uploadErr } = await supabase.storage
      .from('voice-notes')
      .upload(fileName, blob, { contentType: 'audio/webm;codecs=opus' });
    if (uploadErr || !upload) { setSending(false); return; }
    const { data: urlData } = supabase.storage.from('voice-notes').getPublicUrl(fileName);
    const voiceUrl = urlData?.publicUrl ?? '';
    const { data } = await supabase.from('messages').insert({
      school_id: activeConvo?.messages[0]?.schoolId ?? school?.id ?? null,
      sender_id: user.id,
      sender_name: user.name || user.email,
      sender_role: realRole ?? 'admin',
      recipient_id: activeParentId,
      content: '🎤 Voice note',
      message_type: 'voice',
      voice_url: voiceUrl,
      voice_duration: durationSec,
    }).select().single();
    if (data) {
      const msg = mapMessage(data as Record<string, unknown>);
      setAllMessages(prev => prev.some(m => m.id === msg.id) ? prev : [...prev, msg]);
    }
    setSending(false);
  };

  // Focus edit input
  useEffect(() => {
    if (editingId) editInputRef.current?.focus();
  }, [editingId]);

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div>;
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md shadow-primary/20">
            <MessageSquare size={16} className="text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">{t('messages.title', 'Messages')}</h1>
            <p className="text-[13px] text-muted-foreground">
              {conversations.length} conversation{conversations.length !== 1 ? 's' : ''}
              {totalUnread > 0 && <span className="text-primary font-medium"> · {totalUnread} unread</span>}
            </p>
          </div>
        </div>

        <div className="lumina-card overflow-hidden flex" style={{ height: 'calc(100vh - 220px)', minHeight: '450px' }}>
          {/* Conversation list */}
          <div className={`${activeParentId ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-80 border-r border-border/40`}>
            <div className="p-3 border-b border-border/40">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Inbox</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              {conversations.length > 0 ? (
                conversations.map(c => (
                  <button
                    key={c.parentId}
                    onClick={() => setActiveParentId(c.parentId)}
                    className={`w-full text-left px-4 py-3.5 border-b border-border/20 transition-colors hover:bg-muted/40 ${
                      activeParentId === c.parentId ? 'bg-primary/5 border-l-2 border-l-primary' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground truncate">{c.parentName}</span>
                          <span className="shrink-0 text-[10px] font-medium text-muted-foreground capitalize">{c.parentRole}</span>
                          {c.unreadCount > 0 && (
                            <span className="shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                              {c.unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">{c.lastMessage}</p>
                      </div>
                      <span className="text-[10px] text-muted-foreground shrink-0 mt-0.5">
                        {formatTime(c.lastTime)}
                      </span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center p-6">
                  <Inbox size={36} className="text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">No messages yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Parent & learner messages will appear here.</p>
                </div>
              )}
            </div>
          </div>

          {/* Message thread */}
          <div className={`${activeParentId ? 'flex' : 'hidden md:flex'} flex-col flex-1`}>
            {activeConvo ? (
              <>
                {/* Thread header */}
                <div className="flex items-center gap-3 px-4 py-3 border-b border-border/40 bg-muted/20">
                  <button
                    onClick={() => setActiveParentId(null)}
                    className="md:hidden p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-xs font-bold text-primary">{activeConvo.parentName.charAt(0).toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{activeConvo.parentName}</p>
                    <p className="text-[11px] text-muted-foreground capitalize">{activeConvo.parentRole}</p>
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {activeConvo.messages.map(msg => {
                    const isAdmin = msg.senderRole !== 'parent' && msg.senderRole !== 'learner';
                    const isMine = msg.senderId === user?.id;
                    const reactions = msg.reactions;
                    const reactionEntries = Object.entries(reactions).filter(([, u]) => u.length > 0);
                    return (
                      <div
                        key={msg.id}
                        className={`group relative flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                        onMouseEnter={() => setHoveredMsg(msg.id)}
                        onMouseLeave={() => { setHoveredMsg(null); if (emojiPickerFor === msg.id) setEmojiPickerFor(null); }}
                      >
                        <div className="relative max-w-[75%]">
                          <div className={`rounded-xl px-4 py-2.5 ${isAdmin ? 'bg-amber-400 text-amber-950 rounded-br-sm' : 'bg-blue-500 text-white rounded-bl-sm'}`}>
                            {!isAdmin && <p className="text-[11px] font-semibold mb-0.5 opacity-70">{msg.senderName}</p>}
                            {editingId === msg.id ? (
                              <div className="flex items-center gap-2">
                                <input
                                  ref={editInputRef}
                                  value={editContent}
                                  onChange={e => setEditContent(e.target.value)}
                                  onKeyDown={e => { if (e.key === 'Enter') handleEdit(msg.id); if (e.key === 'Escape') { setEditingId(null); setEditContent(''); } }}
                                  className="bg-transparent border-b border-current text-sm flex-1 outline-none"
                                />
                                <button onClick={() => handleEdit(msg.id)}><Check size={14} /></button>
                                <button onClick={() => { setEditingId(null); setEditContent(''); }}><X size={14} /></button>
                              </div>
                            ) : msg.messageType === 'voice' && msg.voiceUrl ? (
                              <VoiceNotePlayer url={msg.voiceUrl} duration={msg.voiceDuration ?? 0} isOwn={isAdmin} />
                            ) : (
                              <p className="text-sm leading-relaxed">{msg.content}</p>
                            )}
                            <div className={`flex items-center gap-1.5 mt-1 ${isAdmin ? 'text-amber-950/60' : 'text-white/70'}`}>
                              <span className="text-[10px]">
                                {new Date(msg.createdAt).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              {isAdmin && msg.read && <Circle size={6} className="fill-current" />}
                            </div>
                          </div>
                          {/* Reactions display */}
                          {reactionEntries.length > 0 && (
                            <div className={`flex flex-wrap gap-1 mt-1 ${isAdmin ? 'justify-end' : 'justify-start'}`}>
                              {reactionEntries.map(([emoji, users]) => (
                                <button
                                  key={emoji}
                                  onClick={() => handleReaction(msg.id, emoji)}
                                  className={`text-xs px-1.5 py-0.5 rounded-full border transition-colors ${users.includes(user?.id ?? '') ? 'bg-primary/20 border-primary/40' : 'bg-muted border-border'}`}
                                >
                                  {emoji} {users.length}
                                </button>
                              ))}
                            </div>
                          )}
                          {/* Hover actions */}
                          {hoveredMsg === msg.id && editingId !== msg.id && (
                            <div className={`absolute top-0 ${isAdmin ? 'left-0 -translate-x-full' : 'right-0 translate-x-full'} flex items-center gap-0.5 px-1`}>
                              <button onClick={() => setEmojiPickerFor(emojiPickerFor === msg.id ? null : msg.id)} className="p-1 rounded hover:bg-muted/80 text-muted-foreground"><SmilePlus size={14} /></button>
                              {isMine && <button onClick={() => { setEditingId(msg.id); setEditContent(msg.content); }} className="p-1 rounded hover:bg-muted/80 text-muted-foreground"><Pencil size={14} /></button>}
                              {isMine && <button onClick={() => handleDelete(msg.id)} className="p-1 rounded hover:bg-destructive/20 text-destructive"><Trash2 size={14} /></button>}
                            </div>
                          )}
                          {/* Emoji picker */}
                          {emojiPickerFor === msg.id && (
                            <div className={`absolute ${isAdmin ? 'right-0' : 'left-0'} top-full mt-1 z-10 bg-popover border border-border rounded-lg shadow-lg p-2 flex gap-1`}>
                              {EMOJI_OPTIONS.map(em => (
                                <button key={em} onClick={() => handleReaction(msg.id, em)} className="text-lg hover:scale-125 transition-transform">{em}</button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </div>

                {/* Reply */}
                <div className="border-t border-border/40 p-3">
                  <div className="flex items-end gap-2">
                    <div className="relative">
                      <EmojiButton onSelect={(emoji) => setNewMessage(prev => prev + emoji)} />
                    </div>
                    <div className="flex-1 flex items-end gap-2">
                      <textarea
                        value={newMessage}
                        onChange={e => setNewMessage(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                        placeholder="Type a reply..."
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
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-6">
                <MessageSquare size={40} className="text-muted-foreground/20 mb-3" />
                <p className="text-sm font-medium text-muted-foreground">Select a conversation</p>
                <p className="text-xs text-muted-foreground mt-1">Choose a conversation from the list to view messages.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays === 0) return d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return d.toLocaleDateString('en-ZA', { weekday: 'short' });
  return d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
}

const AdminMessages = () => (
  <DashboardLayout><MessagesPanel /></DashboardLayout>
);

export default AdminMessages;
