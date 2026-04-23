import { useState, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useAnnouncements } from '@/hooks/useAdminData';
import {
  Megaphone, AlertTriangle, Bell, Info, Pin, ChevronDown, ChevronUp,
  UserCircle, MessageCircle, Send, Loader2,
} from 'lucide-react';
import type { Announcement } from '@/types';

/* ── Reactions config ── */
const REACTIONS = [
  { emoji: '👍', label: 'Like' },
  { emoji: '❤️', label: 'Love' },
  { emoji: '😂', label: 'Haha' },
  { emoji: '😢', label: 'Sad' },
  { emoji: '😡', label: 'Angry' },
] as const;

type ReactionType = typeof REACTIONS[number]['emoji'];

interface StoredReactions {
  [announcementId: string]: { [emoji: string]: string[] }; // emoji -> userId[]
}

interface Comment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

interface StoredComments {
  [announcementId: string]: Comment[];
}

const priorityConfig: Record<string, { icon: typeof AlertTriangle; iconColor: string; border: string; badge: string; badgeBg: string; gradient: string }> = {
  high: { icon: AlertTriangle, iconColor: 'text-red-500', border: 'border-l-red-500', badge: 'text-red-700 dark:text-red-400', badgeBg: 'bg-red-100 dark:bg-red-500/20', gradient: 'from-red-500/8 via-transparent to-transparent' },
  medium: { icon: Bell, iconColor: 'text-amber-500', border: 'border-l-amber-500', badge: 'text-amber-700 dark:text-amber-400', badgeBg: 'bg-amber-100 dark:bg-amber-500/20', gradient: 'from-transparent to-transparent' },
  low: { icon: Info, iconColor: 'text-blue-500', border: 'border-l-blue-500', badge: 'text-blue-700 dark:text-blue-400', badgeBg: 'bg-blue-100 dark:bg-blue-500/20', gradient: 'from-blue-500/8 via-transparent to-transparent' },
};

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return new Date(dateStr).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
}

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

const AVATAR_COLORS = [
  'from-violet-500 to-purple-600',
  'from-blue-500 to-cyan-600',
  'from-emerald-500 to-teal-600',
  'from-orange-500 to-red-600',
  'from-pink-500 to-rose-600',
  'from-indigo-500 to-blue-600',
];

function avatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

/* ── Main Feed Component ── */

interface FeedProps {
  maxItems?: number;
  showHeader?: boolean;
}

export function AnnouncementFeed({ maxItems, showHeader = true }: FeedProps) {
  const { user } = useAuth();
  const { data: announcements, loading } = useAnnouncements();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCommentsFor, setShowCommentsFor] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [showReactionsFor, setShowReactionsFor] = useState<string | null>(null);

  // Local state for reactions & comments (persisted to localStorage)
  const storageKey = `snet-reactions-${user?.schoolId ?? 'global'}`;
  const commentsKey = `snet-comments-${user?.schoolId ?? 'global'}`;

  const [reactions, setReactions] = useState<StoredReactions>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch { return {}; }
  });
  const [comments, setComments] = useState<StoredComments>(() => {
    try { return JSON.parse(localStorage.getItem(commentsKey) || '{}'); } catch { return {}; }
  });

  const saveReactions = (r: StoredReactions) => {
    setReactions(r);
    localStorage.setItem(storageKey, JSON.stringify(r));
  };
  const saveComments = (c: StoredComments) => {
    setComments(c);
    localStorage.setItem(commentsKey, JSON.stringify(c));
  };

  const toggleReaction = (announcementId: string, emoji: ReactionType) => {
    const updated = { ...reactions };
    if (!updated[announcementId]) updated[announcementId] = {};
    if (!updated[announcementId][emoji]) updated[announcementId][emoji] = [];

    const userId = user?.id ?? 'anon';
    const idx = updated[announcementId][emoji].indexOf(userId);
    if (idx >= 0) {
      updated[announcementId][emoji].splice(idx, 1);
    } else {
      // Remove from other emojis first
      for (const e of Object.keys(updated[announcementId])) {
        updated[announcementId][e] = updated[announcementId][e].filter(id => id !== userId);
      }
      updated[announcementId][emoji].push(userId);
    }
    saveReactions(updated);
  };

  const addComment = (announcementId: string) => {
    if (!commentText.trim()) return;
    const updated = { ...comments };
    if (!updated[announcementId]) updated[announcementId] = [];
    updated[announcementId].push({
      id: crypto.randomUUID(),
      userId: user?.id ?? 'anon',
      userName: user?.name ?? 'Anonymous',
      text: commentText.trim(),
      createdAt: new Date().toISOString(),
    });
    saveComments(updated);
    setCommentText('');
  };

  const getReactionSummary = (announcementId: string) => {
    const r = reactions[announcementId] || {};
    const items: { emoji: string; count: number; hasUserReacted: boolean }[] = [];
    const userId = user?.id ?? 'anon';
    for (const [emoji, users] of Object.entries(r)) {
      if (users.length > 0) {
        items.push({ emoji, count: users.length, hasUserReacted: users.includes(userId) });
      }
    }
    return items;
  };

  const getUserReaction = (announcementId: string): string | null => {
    const r = reactions[announcementId] || {};
    const userId = user?.id ?? 'anon';
    for (const [emoji, users] of Object.entries(r)) {
      if (users.includes(userId)) return emoji;
    }
    return null;
  };

  const sorted = useMemo(() => {
    const items = [...announcements].sort((a, b) => {
      if (a.priority === 'high' && b.priority !== 'high') return -1;
      if (b.priority === 'high' && a.priority !== 'high') return 1;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
    return maxItems ? items.slice(0, maxItems) : items;
  }, [announcements, maxItems]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {showHeader && (
        <div className="flex items-center gap-3 mb-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md shadow-primary/20">
            <Megaphone size={18} className="text-primary-foreground" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">News Feed</h2>
            <p className="text-xs text-muted-foreground">{sorted.length} announcement{sorted.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
      )}

      {sorted.length === 0 && (
        <div className="text-center py-16 bg-card rounded-xl border border-border/50">
          <Megaphone size={36} className="mx-auto text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No announcements yet</p>
          <p className="text-xs text-muted-foreground/70 mt-1">Check back later for updates from your school.</p>
        </div>
      )}

      {sorted.map(a => {
        const cfg = priorityConfig[a.priority] || priorityConfig.low;
        const PriorityIcon = cfg.icon;
        const isExpanded = expandedId === a.id;
        const isLong = a.content.length > 180;
        const reactionSummary = getReactionSummary(a.id);
        const userReaction = getUserReaction(a.id);
        const totalReactions = reactionSummary.reduce((sum, r) => sum + r.count, 0);
        const announcementComments = comments[a.id] || [];
        const showingComments = showCommentsFor === a.id;
        const showingReactionPicker = showReactionsFor === a.id;

        return (
          <div
            key={a.id}
            className="bg-card rounded-xl border border-border/50 overflow-hidden shadow-sm hover:shadow-md transition-shadow"
          >
            {/* Post Header */}
            <div className={`p-4 pb-0 bg-gradient-to-r ${cfg.gradient}`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${avatarColor(a.author)} flex items-center justify-center shadow-sm`}>
                  <span className="text-xs font-bold text-white">{getInitials(a.author)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground truncate">{a.author}</span>
                    {a.priority === 'high' && (
                      <span className="flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-widest text-red-500">
                        <Pin size={8} /> Pinned
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{timeAgo(a.date)}</span>
                    <span>·</span>
                    <span className={`px-1.5 py-px rounded-full text-[9px] font-bold uppercase ${cfg.badgeBg} ${cfg.badge}`}>
                      {a.priority}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Post Content */}
            <div className="px-4 pt-3 pb-2">
              <h3 className="text-sm font-bold text-foreground mb-1">{a.title}</h3>
              <p className={`text-[13px] text-muted-foreground leading-relaxed whitespace-pre-wrap ${!isExpanded && isLong ? 'line-clamp-3' : ''}`}>
                {a.content}
              </p>
              {isLong && (
                <button
                  onClick={() => setExpandedId(isExpanded ? null : a.id)}
                  className="text-[12px] font-semibold text-primary hover:text-primary/80 mt-1 transition-colors"
                >
                  {isExpanded ? 'Show less' : 'See more'}
                </button>
              )}
            </div>

            {/* Reaction Summary Bar */}
            {(totalReactions > 0 || announcementComments.length > 0) && (
              <div className="px-4 py-1.5 flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  {reactionSummary.slice(0, 3).map(r => (
                    <span key={r.emoji} className="text-sm">{r.emoji}</span>
                  ))}
                  {totalReactions > 0 && <span className="ml-1">{totalReactions}</span>}
                </div>
                {announcementComments.length > 0 && (
                  <button
                    onClick={() => setShowCommentsFor(showingComments ? null : a.id)}
                    className="hover:underline"
                  >
                    {announcementComments.length} comment{announcementComments.length !== 1 ? 's' : ''}
                  </button>
                )}
              </div>
            )}

            {/* Action Bar */}
            <div className="px-4 border-t border-border/40">
              <div className="flex items-center">
                {/* Like / React button */}
                <div className="relative flex-1">
                  <button
                    onClick={() => {
                      if (userReaction) {
                        toggleReaction(a.id, userReaction as ReactionType);
                      } else {
                        toggleReaction(a.id, '👍');
                      }
                    }}
                    onMouseEnter={() => setShowReactionsFor(a.id)}
                    onMouseLeave={() => setTimeout(() => setShowReactionsFor(prev => prev === a.id ? null : prev), 300)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 w-full text-xs font-semibold transition-colors rounded-md hover:bg-muted/50 ${
                      userReaction ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    <span className="text-base">{userReaction || '👍'}</span>
                    {userReaction ? REACTIONS.find(r => r.emoji === userReaction)?.label ?? 'Like' : 'Like'}
                  </button>

                  {/* Reaction Picker Popup */}
                  {showingReactionPicker && (
                    <div
                      className="absolute bottom-full left-0 mb-1 flex gap-1 bg-card border border-border/60 rounded-full px-2 py-1.5 shadow-lg z-50"
                      onMouseEnter={() => setShowReactionsFor(a.id)}
                      onMouseLeave={() => setShowReactionsFor(null)}
                    >
                      {REACTIONS.map(r => (
                        <button
                          key={r.emoji}
                          onClick={() => {
                            toggleReaction(a.id, r.emoji);
                            setShowReactionsFor(null);
                          }}
                          className="text-xl hover:scale-125 transition-transform p-0.5"
                          title={r.label}
                        >
                          {r.emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Comment button */}
                <button
                  onClick={() => setShowCommentsFor(showingComments ? null : a.id)}
                  className="flex items-center justify-center gap-1.5 py-2.5 flex-1 text-xs font-semibold text-muted-foreground hover:bg-muted/50 rounded-md transition-colors"
                >
                  <MessageCircle size={15} />
                  Comment
                </button>
              </div>
            </div>

            {/* Comments Section */}
            {showingComments && (
              <div className="px-4 pb-3 border-t border-border/30">
                {/* Existing comments */}
                {announcementComments.length > 0 && (
                  <div className="space-y-2 pt-3 mb-3 max-h-60 overflow-y-auto">
                    {announcementComments.map(c => (
                      <div key={c.id} className="flex gap-2">
                        <div className={`w-7 h-7 rounded-full bg-gradient-to-br ${avatarColor(c.userName)} flex items-center justify-center shrink-0`}>
                          <span className="text-[9px] font-bold text-white">{getInitials(c.userName)}</span>
                        </div>
                        <div className="bg-muted/40 rounded-xl px-3 py-2 flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold text-foreground">{c.userName}</span>
                            <span className="text-[10px] text-muted-foreground">{timeAgo(c.createdAt)}</span>
                          </div>
                          <p className="text-[12px] text-foreground/80 mt-0.5">{c.text}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* New comment input */}
                <div className="flex gap-2 items-center">
                  <div className={`w-7 h-7 rounded-full bg-gradient-to-br ${avatarColor(user?.name ?? 'User')} flex items-center justify-center shrink-0`}>
                    <span className="text-[9px] font-bold text-white">{getInitials(user?.name ?? 'U')}</span>
                  </div>
                  <div className="flex-1 flex items-center bg-muted/30 rounded-full border border-border/40 overflow-hidden">
                    <input
                      type="text"
                      value={commentText}
                      onChange={e => setCommentText(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') addComment(a.id); }}
                      placeholder="Write a comment..."
                      className="flex-1 bg-transparent px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/50 outline-none"
                    />
                    <button
                      onClick={() => addComment(a.id)}
                      disabled={!commentText.trim()}
                      className="p-2 text-primary hover:text-primary/80 disabled:text-muted-foreground/30 transition-colors"
                    >
                      <Send size={14} />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
