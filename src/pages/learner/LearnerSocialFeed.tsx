import { useState, useEffect, useCallback, useRef } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  Loader2, Send, Pencil, Trash2, Check,
  MessageCircle, ThumbsUp, MoreHorizontal, ChevronDown,
  Globe, Search, Mail, ArrowLeft, Smile, Users,
} from 'lucide-react';
import { toast } from 'sonner';

/* ═══════════════════════════════════════════
   Types
   ════════════════════════════════════════ */

interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string;
}

interface ReactionGroup { emoji: string; userIds: string[] }

interface Post {
  id: string;
  schoolId?: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  isPinned: boolean;
  isHidden: boolean;
  createdAt: string;
  comments: PostComment[];
  reactions: ReactionGroup[];
}

interface DmThread {
  oderId: string;
  otherName: string;
  otherRole: string;
  lastMessage: string;
  lastAt: string;
  unread: number;
}

interface DmMessage {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  createdAt: string;
  read: boolean;
}

/* ═══════════════════════════════════════════
   Constants & Helpers
   ════════════════════════════════════════ */

const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '👏'] as const;

const AVATAR_COLORS = [
  'from-violet-500 to-purple-600',
  'from-blue-500 to-cyan-600',
  'from-emerald-500 to-teal-600',
  'from-orange-500 to-red-600',
  'from-pink-500 to-rose-600',
  'from-indigo-500 to-blue-600',
  'from-amber-500 to-yellow-600',
  'from-fuchsia-500 to-pink-600',
  'from-rose-500 to-red-600',
  'from-teal-500 to-cyan-600',
];

function avatarColor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}
function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function timeAgo(dateStr: string) {
  const s = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  const days = Math.floor(s / 86400);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
}

function fullDate(d: string) {
  return new Date(d).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function mapPost(r: Record<string, unknown>): Post {
  return {
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    authorId: String(r.author_id ?? ''),
    authorName: String(r.author_name ?? ''),
    authorRole: String(r.author_role ?? ''),
    content: String(r.content ?? ''),
    isPinned: Boolean(r.is_pinned),
    isHidden: Boolean(r.is_hidden),
    createdAt: String(r.created_at ?? ''),
    comments: [],
    reactions: [],
  };
}

function mapComment(r: Record<string, unknown>): PostComment {
  return {
    id: String(r.id), postId: String(r.post_id ?? ''),
    authorId: String(r.author_id ?? ''), authorName: String(r.author_name ?? ''),
    authorRole: String(r.author_role ?? ''), content: String(r.content ?? ''),
    createdAt: String(r.created_at ?? ''),
  };
}

function groupReactions(rows: Record<string, unknown>[]): ReactionGroup[] {
  const map = new Map<string, string[]>();
  for (const r of rows) {
    const emoji = String(r.emoji ?? ''), uid = String(r.user_id ?? '');
    if (!emoji || !uid) continue;
    const list = map.get(emoji) || [];
    list.push(uid);
    map.set(emoji, list);
  }
  return Array.from(map.entries()).map(([emoji, userIds]) => ({ emoji, userIds }));
}

function roleBadge(role: string) {
  const map: Record<string, { label: string; cls: string }> = {
    learner: { label: 'Student', cls: 'bg-blue-500/15 text-blue-600 dark:text-blue-400' },
    teacher: { label: 'Teacher', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
    admin: { label: 'Admin', cls: 'bg-purple-500/15 text-purple-600 dark:text-purple-400' },
    system_engineer: { label: 'Staff', cls: 'bg-orange-500/15 text-orange-600 dark:text-orange-400' },
    parent: { label: 'Parent', cls: 'bg-pink-500/15 text-pink-600 dark:text-pink-400' },
  };
  const b = map[role] || { label: role, cls: 'bg-muted text-muted-foreground' };
  return <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${b.cls}`}>{b.label}</span>;
}

/* ═══════════════════════════════════════════
   Avatar Component
   ════════════════════════════════════════ */

function SocialAvatar({ name, size = 'md', onClick }: { name: string; size?: 'sm' | 'md' | 'lg'; onClick?: () => void }) {
  const s = size === 'sm' ? 'w-8 h-8 text-[10px]' : size === 'lg' ? 'w-12 h-12 text-sm' : 'w-10 h-10 text-xs';
  return (
    <button
      onClick={onClick}
      type="button"
      className={`${s} rounded-full bg-gradient-to-br ${avatarColor(name)} flex items-center justify-center shrink-0 font-bold text-white shadow-sm ${onClick ? 'cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all' : 'cursor-default'}`}
    >
      {initials(name)}
    </button>
  );
}

/* ═══════════════════════════════════════════
   Quick Emoji Picker (inline)
   ════════════════════════════════════════ */

const QUICK_EMOJIS = ['😊', '😂', '🔥', '💯', '👏', '😭', '🤔', '❤️', '🙌', '💪', '📚', '✨', '🎓', '👀', '😤', '🤝'];

function InlineEmojiPicker({ open, onSelect, onClose }: { open: boolean; onSelect: (e: string) => void; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="absolute bottom-full left-0 mb-2 bg-card border border-border/60 rounded-2xl p-2 shadow-xl z-50 animate-in fade-in-0 zoom-in-95 duration-150"
      onMouseLeave={onClose}>
      <div className="grid grid-cols-8 gap-0.5">
        {QUICK_EMOJIS.map(e => (
          <button key={e} onClick={() => { onSelect(e); onClose(); }}
            className="w-8 h-8 flex items-center justify-center text-lg hover:bg-muted/60 rounded-lg transition-colors hover:scale-110">
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   PostComposer — Facebook-style create box
   ════════════════════════════════════════ */

function PostComposer({ userName, schoolId, onPosted }: {
  userName: string;
  schoolId: string;
  onPosted: (post: Post) => void;
}) {
  const [content, setContent] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [posting, setPosting] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const handlePost = async () => {
    if (!content.trim() || posting) return;
    setPosting(true);
    const { data, error } = await supabase.rpc('create_social_post', {
      p_school_id: schoolId,
      p_content: content.trim(),
      p_post_type: 'text',
    });
    if (error) {
      toast.error('Failed to post — ' + error.message);
      setPosting(false);
      return;
    }
    if (data) onPosted(mapPost(data as Record<string, unknown>));
    setContent('');
    setExpanded(false);
    setPosting(false);
  };

  return (
    <div className="bg-card rounded-2xl border border-border/40 shadow-sm">
      <div className="p-4">
        <div className="flex gap-3 items-start">
          <SocialAvatar name={userName} />
          <div className="flex-1 min-w-0">
            {expanded ? (
              <textarea
                ref={textRef}
                autoFocus
                value={content}
                onChange={e => setContent(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handlePost(); }}
                placeholder="What's on your mind? Ask a question, share a tip..."
                rows={4}
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 outline-none resize-none leading-relaxed"
              />
            ) : (
              <button
                onClick={() => { setExpanded(true); setTimeout(() => textRef.current?.focus(), 50); }}
                className="w-full text-left bg-muted/30 hover:bg-muted/50 rounded-full px-4 py-2.5 text-sm text-muted-foreground/60 transition-colors"
              >
                What's on your mind, {userName.split(' ')[0]}?
              </button>
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-3 flex items-center justify-between border-t border-border/20 pt-3">
          <div className="relative">
            <button
              onClick={() => setShowEmoji(v => !v)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/40 px-3 py-1.5 rounded-full transition-colors"
            >
              <Smile size={16} /> Emoji
            </button>
            <InlineEmojiPicker open={showEmoji} onSelect={e => setContent(p => p + e)} onClose={() => setShowEmoji(false)} />
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { setExpanded(false); setContent(''); }}
              className="text-xs text-muted-foreground hover:text-foreground px-3 py-2 rounded-full transition-colors">
              Cancel
            </button>
            <button
              onClick={handlePost}
              disabled={!content.trim() || posting}
              className="flex items-center gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold px-5 py-2 rounded-full disabled:opacity-40 transition-all"
            >
              {posting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Post
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   PostCard — Facebook-style post with social interactions
   ════════════════════════════════════════ */

function PostCard({ post, userId, schoolId, onUpdate, onDelete, onOpenDm }: {
  post: Post;
  userId: string;
  schoolId: string;
  onUpdate: (updated: Post) => void;
  onDelete: (id: string) => void;
  onOpenDm: (id: string, name: string) => void;
}) {
  const isMe = post.authorId === userId;
  const { user } = useAuth();
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showReactions, setShowReactions] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [showAllComments, setShowAllComments] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const totalReactions = post.reactions.reduce((s, g) => s + g.userIds.length, 0);
  const userReaction = post.reactions.find(g => g.userIds.includes(userId))?.emoji ?? null;

  // Close menu on outside click
  useEffect(() => {
    if (!showMenu) return;
    const handler = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setShowMenu(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showMenu]);

  const handleReaction = async (emoji: string) => {
    const toggleEmoji = emoji === userReaction ? '' : emoji;
    const { data, error } = await supabase.rpc('toggle_social_reaction', {
      p_post_id: post.id, p_school_id: schoolId, p_emoji: toggleEmoji,
    });
    if (error) return;
    const rxns = (data as { reactions: Record<string, unknown>[] })?.reactions || [];
    onUpdate({ ...post, reactions: groupReactions(rxns) });
    setShowReactions(false);
  };

  const handleComment = async () => {
    if (!commentText.trim() || !user) return;
    const { data, error } = await supabase.rpc('create_social_comment', {
      p_post_id: post.id, p_school_id: schoolId, p_content: commentText.trim(),
    });
    if (error) { toast.error('Comment failed'); return; }
    if (data) onUpdate({ ...post, comments: [...post.comments, mapComment(data as Record<string, unknown>)] });
    setCommentText('');
  };

  const handleEdit = async () => {
    if (!editContent.trim()) return;
    const { error } = await supabase.rpc('update_social_post', { p_post_id: post.id, p_content: editContent.trim() });
    if (error) { toast.error('Edit failed'); return; }
    onUpdate({ ...post, content: editContent.trim() });
    setEditing(false);
  };

  const handleDelete = async () => {
    const { error } = await supabase.rpc('delete_social_post', { p_post_id: post.id });
    if (error) { toast.error('Delete failed'); return; }
    onDelete(post.id);
  };

  const visibleComments = showAllComments ? post.comments : post.comments.slice(-3);

  return (
    <div className="bg-card rounded-2xl border border-border/30 shadow-sm hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="p-4 pb-0">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <SocialAvatar name={post.authorName} onClick={!isMe ? () => onOpenDm(post.authorId, post.authorName) : undefined} />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={!isMe ? () => onOpenDm(post.authorId, post.authorName) : undefined}
                  className={`text-sm font-semibold text-foreground ${!isMe ? 'hover:underline cursor-pointer' : ''}`}
                >
                  {post.authorName}
                </button>
                {roleBadge(post.authorRole)}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Globe size={11} className="text-muted-foreground/50" />
                <span className="text-[11px] text-muted-foreground" title={fullDate(post.createdAt)}>{timeAgo(post.createdAt)}</span>
              </div>
            </div>
          </div>
          <div className="relative" ref={menuRef}>
            <button onClick={() => setShowMenu(v => !v)}
              className="p-2 rounded-full hover:bg-muted/60 text-muted-foreground/60 hover:text-muted-foreground transition-colors">
              <MoreHorizontal size={18} />
            </button>
            {showMenu && (
              <div className="absolute right-0 top-full mt-1 bg-card border border-border/60 rounded-xl shadow-xl z-30 py-1.5 min-w-[160px] animate-in fade-in-0 zoom-in-95 duration-150">
                {isMe && (
                  <>
                    <button onClick={() => { setEditing(true); setEditContent(post.content); setShowMenu(false); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-foreground hover:bg-muted/50 transition-colors">
                      <Pencil size={14} /> Edit post
                    </button>
                    <button onClick={() => { handleDelete(); setShowMenu(false); }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-destructive hover:bg-destructive/10 transition-colors">
                      <Trash2 size={14} /> Delete post
                    </button>
                  </>
                )}
                {!isMe && (
                  <button onClick={() => { onOpenDm(post.authorId, post.authorName); setShowMenu(false); }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-foreground hover:bg-muted/50 transition-colors">
                    <Mail size={14} /> Message {post.authorName.split(' ')[0]}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="px-4 pt-3 pb-3">
        {editing ? (
          <div className="space-y-2">
            <textarea value={editContent} onChange={e => setEditContent(e.target.value)} rows={3}
              className="w-full bg-muted/30 rounded-xl px-4 py-3 text-sm text-foreground outline-none border border-border/40 focus:border-primary/40 resize-none" />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setEditing(false)} className="text-xs text-muted-foreground hover:text-foreground px-4 py-2 rounded-full">Cancel</button>
              <button onClick={handleEdit} className="flex items-center gap-1 bg-primary text-primary-foreground text-xs font-semibold px-4 py-2 rounded-full">
                <Check size={13} /> Save
              </button>
            </div>
          </div>
        ) : (
          <p className="text-[14px] text-foreground leading-relaxed whitespace-pre-wrap">{post.content}</p>
        )}
      </div>

      {/* Reaction & comment summary */}
      {(totalReactions > 0 || post.comments.length > 0) && (
        <div className="mx-4 py-2 flex items-center justify-between text-xs text-muted-foreground border-b border-border/20">
          {totalReactions > 0 ? (
            <div className="flex items-center gap-1">
              <div className="flex -space-x-0.5">
                {post.reactions.slice(0, 3).map(g => (
                  <span key={g.emoji} className="text-sm bg-muted/40 rounded-full w-5 h-5 flex items-center justify-center">{g.emoji}</span>
                ))}
              </div>
              <span className="ml-1.5 font-medium">{totalReactions}</span>
            </div>
          ) : <div />}
          {post.comments.length > 0 && (
            <button onClick={() => setShowComments(true)} className="hover:underline font-medium">
              {post.comments.length} comment{post.comments.length !== 1 ? 's' : ''}
            </button>
          )}
        </div>
      )}

      {/* Action bar */}
      <div className="px-2 py-1">
        <div className="flex items-center">
          {/* Like button with hover reactions */}
          <div className="relative flex-1">
            <button
              onClick={() => handleReaction('👍')}
              onMouseEnter={() => setShowReactions(true)}
              onMouseLeave={() => setTimeout(() => setShowReactions(false), 400)}
              className={`flex items-center justify-center gap-2 py-2.5 w-full text-xs font-semibold transition-all rounded-lg hover:bg-muted/50
                ${userReaction ? 'text-blue-500' : 'text-muted-foreground'}`}
            >
              {userReaction ? (
                <><span className="text-base animate-in zoom-in-50 duration-200">{userReaction}</span> Liked</>
              ) : (
                <><ThumbsUp size={16} /> Like</>
              )}
            </button>
            {showReactions && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 flex gap-1 bg-card border border-border/40 rounded-full px-3 py-2 shadow-xl z-50 animate-in fade-in-0 zoom-in-95 duration-200"
                onMouseEnter={() => setShowReactions(true)} onMouseLeave={() => setShowReactions(false)}>
                {REACTIONS.map(r => (
                  <button key={r} onClick={() => handleReaction(r)}
                    className={`text-xl hover:scale-150 transition-transform duration-150 p-1 ${userReaction === r ? 'scale-125' : ''}`}>
                    {r}
                  </button>
                ))}
              </div>
            )}
          </div>
          {/* Comment button */}
          <button onClick={() => setShowComments(v => !v)}
            className="flex items-center justify-center gap-2 py-2.5 flex-1 text-xs font-semibold text-muted-foreground hover:bg-muted/50 rounded-lg transition-colors">
            <MessageCircle size={16} /> Comment
          </button>
          {/* Message button */}
          {!isMe && (
            <button onClick={() => onOpenDm(post.authorId, post.authorName)}
              className="flex items-center justify-center gap-2 py-2.5 flex-1 text-xs font-semibold text-muted-foreground hover:bg-muted/50 rounded-lg transition-colors">
              <Mail size={16} /> Message
            </button>
          )}
        </div>
      </div>

      {/* Comments section */}
      {showComments && (
        <div className="px-4 pb-4 border-t border-border/20">
          {post.comments.length > 3 && !showAllComments && (
            <button onClick={() => setShowAllComments(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground py-2.5 transition-colors">
              <ChevronDown size={14} /> View all {post.comments.length} comments
            </button>
          )}
          {visibleComments.length > 0 && (
            <div className="space-y-3 pt-3">
              {visibleComments.map(c => (
                <div key={c.id} className="flex gap-2.5 group">
                  <SocialAvatar name={c.authorName} size="sm"
                    onClick={c.authorId !== userId ? () => onOpenDm(c.authorId, c.authorName) : undefined} />
                  <div className="flex-1 min-w-0">
                    <div className="bg-muted/30 rounded-2xl px-3.5 py-2.5 inline-block max-w-full">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[12px] font-semibold text-foreground">{c.authorName}</span>
                        {roleBadge(c.authorRole)}
                      </div>
                      <p className="text-[13px] text-foreground/85 leading-relaxed">{c.content}</p>
                    </div>
                    <div className="flex items-center gap-4 px-3 mt-1">
                      <span className="text-[10px] text-muted-foreground/70">{timeAgo(c.createdAt)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {/* Comment input */}
          <div className="flex gap-2.5 items-start pt-3 mt-1">
            <SocialAvatar name={user?.name ?? 'U'} size="sm" />
            <div className="flex-1 flex items-center bg-muted/30 rounded-full border border-border/30 overflow-hidden hover:border-border/50 focus-within:border-primary/40 transition-colors">
              <input
                type="text"
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleComment(); } }}
                placeholder="Write a comment..."
                className="flex-1 bg-transparent px-4 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/40 outline-none"
              />
              <button onClick={handleComment} disabled={!commentText.trim()}
                className="p-2.5 text-primary hover:text-primary/80 disabled:text-muted-foreground/20 transition-colors">
                <Send size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════
   DM Inbox — Private messaging panel
   ════════════════════════════════════════ */

function DmInbox({ userId, userName, initialDmTarget }: {
  userId: string;
  userName: string;
  initialDmTarget?: { id: string; name: string } | null;
}) {
  const [threads, setThreads] = useState<DmThread[]>([]);
  const [activeThread, setActiveThread] = useState<{ id: string; name: string } | null>(initialDmTarget ?? null);
  const [messages, setMessages] = useState<DmMessage[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch DM threads
  const fetchThreads = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
      .order('created_at', { ascending: false });

    if (!data) { setLoading(false); return; }

    const threadMap = new Map<string, DmThread>();
    for (const r of data as Record<string, unknown>[]) {
      const sId = String(r.sender_id), rId = String(r.recipient_id);
      const otherId = sId === userId ? rId : sId;
      const otherName = String(r.sender_id === userId ? '' : r.sender_name) || 'User';
      const otherRole = String(r.sender_role ?? 'learner');

      if (!threadMap.has(otherId)) {
        threadMap.set(otherId, {
          oderId: otherId,
          otherName,
          otherRole,
          lastMessage: String(r.content ?? ''),
          lastAt: String(r.created_at ?? ''),
          unread: (rId === userId && !r.read) ? 1 : 0,
        });
      } else {
        const t = threadMap.get(otherId)!;
        if (rId === userId && !r.read) t.unread++;
      }
    }
    setThreads(Array.from(threadMap.values()));
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchThreads(); }, [fetchThreads]);

  // Fetch conversation
  const fetchConversation = useCallback(async (otherId: string) => {
    const { data } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${userId},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${userId})`)
      .order('created_at', { ascending: true });

    if (data) {
      setMessages(data.map((r: Record<string, unknown>) => ({
        id: String(r.id), senderId: String(r.sender_id),
        senderName: String(r.sender_name ?? ''), content: String(r.content ?? ''),
        createdAt: String(r.created_at ?? ''), read: Boolean(r.read),
      })));
      // Mark unread as read
      await supabase.from('messages').update({ read: true })
        .eq('recipient_id', userId).eq('sender_id', otherId).eq('read', false);
    }
    setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 100);
  }, [userId]);

  useEffect(() => {
    if (activeThread) fetchConversation(activeThread.id);
  }, [activeThread, fetchConversation]);

  // Realtime
  useEffect(() => {
    const channel = supabase.channel('dm-inbox')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const r = payload.new as Record<string, unknown>;
        if (String(r.sender_id) === userId || String(r.recipient_id) === userId) {
          fetchThreads();
          if (activeThread && (String(r.sender_id) === activeThread.id || String(r.recipient_id) === activeThread.id)) {
            fetchConversation(activeThread.id);
          }
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, activeThread, fetchThreads, fetchConversation]);

  const handleSend = async () => {
    if (!text.trim() || !activeThread || sending) return;
    setSending(true);
    const { error } = await supabase.rpc('send_direct_message', {
      p_recipient_id: activeThread.id,
      p_content: text.trim(),
    });
    if (error) {
      toast.error('Message failed — ' + error.message);
    } else {
      setText('');
      fetchConversation(activeThread.id);
    }
    setSending(false);
  };

  // Thread list view
  if (!activeThread) {
    return (
      <div className="bg-card rounded-2xl border border-border/30 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border/20">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2"><Mail size={16} /> Direct Messages</h3>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader2 className="animate-spin text-primary" size={24} /></div>
        ) : threads.length === 0 ? (
          <div className="text-center py-12 px-4">
            <Mail size={36} className="mx-auto text-muted-foreground/20 mb-3" />
            <p className="text-sm font-medium text-foreground">No conversations yet</p>
            <p className="text-xs text-muted-foreground mt-1">Click &quot;Message&quot; on a post to start a private chat</p>
          </div>
        ) : (
          <div className="divide-y divide-border/10">
            {threads.map(t => (
              <button
                key={t.oderId}
                onClick={() => setActiveThread({ id: t.oderId, name: t.otherName })}
                className="w-full flex items-center gap-3 p-4 hover:bg-muted/30 transition-colors text-left"
              >
                <div className="relative">
                  <SocialAvatar name={t.otherName} size="md" />
                  {t.unread > 0 && (
                    <div className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                      <span className="text-[9px] font-bold text-primary-foreground">{t.unread}</span>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-semibold ${t.unread > 0 ? 'text-foreground' : 'text-foreground/80'}`}>{t.otherName}</span>
                    <span className="text-[10px] text-muted-foreground">{timeAgo(t.lastAt)}</span>
                  </div>
                  <p className={`text-xs truncate mt-0.5 ${t.unread > 0 ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>
                    {t.lastMessage}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Conversation view
  return (
    <div className="bg-card rounded-2xl border border-border/30 shadow-sm overflow-hidden flex flex-col" style={{ height: '500px' }}>
      {/* Header */}
      <div className="flex items-center gap-3 p-4 border-b border-border/20 shrink-0">
        <button onClick={() => { setActiveThread(null); fetchThreads(); }}
          className="p-1.5 rounded-full hover:bg-muted/50 text-muted-foreground transition-colors">
          <ArrowLeft size={18} />
        </button>
        <SocialAvatar name={activeThread.name} size="sm" />
        <div className="flex-1 min-w-0">
          <span className="text-sm font-semibold text-foreground">{activeThread.name}</span>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.map(m => {
          const mine = m.senderId === userId;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${mine
                ? 'bg-primary text-primary-foreground rounded-br-md'
                : 'bg-muted/50 text-foreground rounded-bl-md'
              }`}>
                <p className="text-[13px] leading-relaxed">{m.content}</p>
                <p className={`text-[10px] mt-1 ${mine ? 'text-primary-foreground/60' : 'text-muted-foreground/60'}`}>
                  {timeAgo(m.createdAt)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input */}
      <div className="p-3 border-t border-border/20 shrink-0">
        <div className="flex items-center gap-2 bg-muted/30 rounded-full border border-border/30 px-3">
          <input
            type="text"
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleSend(); }}
            placeholder={`Message ${activeThread.name.split(' ')[0]}...`}
            className="flex-1 bg-transparent py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/40 outline-none"
          />
          <button onClick={handleSend} disabled={!text.trim() || sending}
            className="p-2 text-primary hover:text-primary/80 disabled:text-muted-foreground/20 transition-colors">
            {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   Main Page — Student Social Hub
   ════════════════════════════════════════ */

const LearnerSocialFeed = () => {
  const { user, school, role, viewAs, realRole } = useAuth();
  const isImpersonating = !!viewAs;
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'feed' | 'inbox'>('feed');
  const [searchQuery, setSearchQuery] = useState('');
  const [dmTarget, setDmTarget] = useState<{ id: string; name: string } | null>(null);

  const schoolId = school?.id ?? '';

  const fetchPosts = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);

    let q = supabase.from('social_posts').select('*')
      .eq('school_id', schoolId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50);
    if (isImpersonating || (role !== 'admin' && role !== 'system_engineer')) {
      q = q.eq('is_hidden', false);
    }

    const { data: postsData } = await q;
    if (!postsData || postsData.length === 0) { setPosts([]); setLoading(false); return; }

    const mapped = postsData.map(r => mapPost(r as Record<string, unknown>));
    const postIds = mapped.map(p => p.id);

    const [commentsRes, reactionsRes] = await Promise.all([
      supabase.from('social_comments').select('*').in('post_id', postIds).order('created_at', { ascending: true }),
      supabase.from('social_reactions').select('*').in('post_id', postIds),
    ]);

    const commentsMap = new Map<string, PostComment[]>();
    for (const r of (commentsRes.data || []) as Record<string, unknown>[]) {
      const c = mapComment(r);
      const arr = commentsMap.get(c.postId) || [];
      arr.push(c);
      commentsMap.set(c.postId, arr);
    }

    const reactionsMap = new Map<string, Record<string, unknown>[]>();
    for (const r of (reactionsRes.data || []) as Record<string, unknown>[]) {
      const pid = String(r.post_id ?? '');
      const arr = reactionsMap.get(pid) || [];
      arr.push(r);
      reactionsMap.set(pid, arr);
    }

    setPosts(mapped.map(p => ({
      ...p,
      comments: commentsMap.get(p.id) || [],
      reactions: groupReactions(reactionsMap.get(p.id) || []),
    })));
    setLoading(false);
  }, [schoolId, role, isImpersonating]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  // Realtime
  useEffect(() => {
    if (!schoolId) return;
    const channel = supabase.channel('social-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'social_posts' }, (payload) => {
        const row = payload.new as Record<string, unknown>;
        if (String(row.school_id) === schoolId) {
          const post = mapPost(row);
          setPosts(prev => prev.some(p => p.id === post.id) ? prev : [post, ...prev]);
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'social_posts' }, (payload) => {
        const updated = mapPost(payload.new as Record<string, unknown>);
        setPosts(prev => prev.map(p => p.id === updated.id ? { ...updated, comments: p.comments, reactions: p.reactions } : p));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'social_posts' }, (payload) => {
        const oldId = String((payload.old as Record<string, unknown>).id);
        setPosts(prev => prev.filter(p => p.id !== oldId));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'social_comments' }, (payload) => {
        const c = mapComment(payload.new as Record<string, unknown>);
        setPosts(prev => prev.map(p =>
          p.id === c.postId && !p.comments.some(x => x.id === c.id) ? { ...p, comments: [...p.comments, c] } : p
        ));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'social_reactions' }, () => { fetchPosts(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [schoolId, fetchPosts]);

  const handlePosted = (post: Post) => setPosts(prev => prev.some(p => p.id === post.id) ? prev : [post, ...prev]);
  const handleUpdate = (updated: Post) => setPosts(prev => prev.map(p => p.id === updated.id ? updated : p));
  const handleDeletePost = (id: string) => setPosts(prev => prev.filter(p => p.id !== id));
  const openDm = (id: string, name: string) => { setDmTarget({ id, name }); setTab('inbox'); };

  // Filter posts by search
  const filteredPosts = searchQuery.trim()
    ? posts.filter(p =>
        p.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.authorName.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : posts;

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              <Users size={22} className="text-primary" /> Community
            </h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">Connect, learn &amp; help each other</p>
          </div>
        </div>

        {/* Impersonation banner */}
        {isImpersonating && (
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl px-4 py-3 flex items-center gap-3">
            <span className="text-blue-500 text-lg">👁</span>
            <div className="flex-1">
              <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                Impersonating {viewAs.role === 'learner' ? 'Learner' : viewAs.role}{viewAs.user ? ` (${viewAs.user.name})` : ''}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Viewing {viewAs.school?.name ?? 'school'} feed.</p>
            </div>
          </div>
        )}

        {/* Tab navigation */}
        <div className="flex items-center gap-1 bg-muted/30 rounded-xl p-1">
          <button
            onClick={() => setTab('feed')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all
              ${tab === 'feed' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <Globe size={16} /> Feed
          </button>
          <button
            onClick={() => { setTab('inbox'); setDmTarget(null); }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all relative
              ${tab === 'inbox' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <Mail size={16} /> Inbox
          </button>
        </div>

        {/* Feed Tab */}
        {tab === 'feed' && (
          <>
            {/* Search */}
            <div className="relative">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/40" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search posts or people..."
                className="w-full bg-muted/30 border border-border/30 rounded-full pl-11 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary/40 transition-colors"
              />
            </div>

            {/* Post composer */}
            {user && schoolId && (
              <PostComposer
                userName={user.name || user.email}
                schoolId={schoolId}
                onPosted={handlePosted}
              />
            )}

            {/* Posts */}
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="animate-spin text-primary" size={28} />
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="text-center py-20 bg-card rounded-2xl border border-border/30">
                <MessageCircle size={44} className="mx-auto text-muted-foreground/20 mb-4" />
                <p className="text-base font-semibold text-foreground">
                  {searchQuery ? 'No matching posts' : 'No posts yet'}
                </p>
                <p className="text-sm text-muted-foreground mt-1.5">
                  {searchQuery ? 'Try a different search term' : 'Be the first to share something with your school!'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredPosts.map(post => (
                  <PostCard
                    key={post.id}
                    post={post}
                    userId={user?.id ?? ''}
                    schoolId={schoolId}
                    onUpdate={handleUpdate}
                    onDelete={handleDeletePost}
                    onOpenDm={openDm}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* Inbox Tab */}
        {tab === 'inbox' && user && (
          <DmInbox
            userId={user.id}
            userName={user.name || user.email}
            initialDmTarget={dmTarget}
          />
        )}
      </div>
    </DashboardLayout>
  );
};

export default LearnerSocialFeed;