import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  Loader2, Trash2, Shield, AlertTriangle, Search,
  MessageCircle, ChevronDown, ChevronUp,
  Filter, X,
} from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { VoiceNotePlayer } from '@/components/shared/VoiceNote';
import { toast } from 'sonner';

/* ── Types ── */

interface SocialPost {
  id: string;
  schoolId?: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  postType: 'text' | 'voice' | 'image';
  voiceUrl?: string;
  voiceDuration?: number;
  isHidden: boolean;
  isPinned: boolean;
  reactionCount: number;
  commentCount: number;
  createdAt: string;
}

/* ── Helpers ── */

const AVATAR_COLORS = [
  'from-violet-500 to-purple-600',
  'from-blue-500 to-cyan-600',
  'from-emerald-500 to-teal-600',
  'from-orange-500 to-red-600',
  'from-pink-500 to-rose-600',
  'from-indigo-500 to-blue-600',
  'from-amber-500 to-yellow-600',
  'from-fuchsia-500 to-pink-600',
];

function avatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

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
  return new Date(dateStr).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

function mapSocialPost(r: Record<string, unknown>): SocialPost {
  return {
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    authorId: String(r.author_id ?? ''),
    authorName: String(r.author_name ?? ''),
    authorRole: String(r.author_role ?? ''),
    content: String(r.content ?? ''),
    postType: (['text', 'voice', 'image'].includes(String(r.post_type)) ? String(r.post_type) : 'text') as SocialPost['postType'],
    voiceUrl: r.voice_url ? String(r.voice_url) : undefined,
    voiceDuration: r.voice_duration ? Number(r.voice_duration) : undefined,
    isHidden: Boolean(r.is_hidden),
    isPinned: Boolean(r.is_pinned),
    reactionCount: 0,
    commentCount: 0,
    createdAt: String(r.created_at ?? ''),
  };
}

/* ═══════════════════════════════════════════
   Admin Social Feed Monitoring Panel
   ═══════════════════════════════════════ */

export const SocialFeedPanel = () => {
  const { school } = useAuth();
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; postId: string; postContent: string }>({
    open: false, postId: '', postContent: '',
  });
  const [deleting, setDeleting] = useState(false);

  const fetchPosts = useCallback(async () => {
    if (!school?.id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('social_posts')
      .select('*')
      .eq('school_id', school.id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (!data || error) { setLoading(false); return; }
    const mapped = data.map(r => mapSocialPost(r as Record<string, unknown>));
    const postIds = mapped.map(p => p.id);
    const [reactionsRes, commentsRes] = await Promise.all([
      supabase.from('social_reactions').select('post_id').in('post_id', postIds),
      supabase.from('social_comments').select('post_id').in('post_id', postIds),
    ]);
    const rxnCounts = new Map<string, number>();
    for (const r of (reactionsRes.data || []) as Record<string, unknown>[]) {
      const pid = String(r.post_id);
      rxnCounts.set(pid, (rxnCounts.get(pid) || 0) + 1);
    }
    const cmtCounts = new Map<string, number>();
    for (const r of (commentsRes.data || []) as Record<string, unknown>[]) {
      const pid = String(r.post_id);
      cmtCounts.set(pid, (cmtCounts.get(pid) || 0) + 1);
    }
    setPosts(mapped.map(p => ({ ...p, reactionCount: rxnCounts.get(p.id) || 0, commentCount: cmtCounts.get(p.id) || 0 })));
    setLoading(false);
  }, [school?.id]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  // Realtime
  useEffect(() => {
    if (!school?.id) return;
    const channel = supabase
      .channel('admin-social-monitor')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'social_posts' }, (payload) => {
        const row = payload.new as Record<string, unknown>;
        if (String(row.school_id) === school.id) {
          const post = mapSocialPost(row);
          setPosts(prev => prev.some(p => p.id === post.id) ? prev : [post, ...prev]);
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'social_posts' }, (payload) => {
        const updated = mapSocialPost(payload.new as Record<string, unknown>);
        setPosts(prev => prev.map(p => p.id === updated.id ? { ...updated, reactionCount: p.reactionCount, commentCount: p.commentCount } : p));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'social_posts' }, (payload) => {
        const oldId = String((payload.old as Record<string, unknown>).id);
        setPosts(prev => prev.filter(p => p.id !== oldId));
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [school?.id]);

  const handleDeletePost = async () => {
    if (!deleteDialog.postId) return;
    setDeleting(true);
    const { error } = await supabase.from('social_posts').delete().eq('id', deleteDialog.postId);
    if (error) {
      toast.error('Failed to delete post');
    } else {
      setPosts(prev => prev.filter(p => p.id !== deleteDialog.postId));
      toast.success('Post removed from social feed');
    }
    setDeleting(false);
    setDeleteDialog({ open: false, postId: '', postContent: '' });
  };

  // Filter logic
  const filtered = useMemo(() => {
    return posts.filter(p => {
      const matchesSearch = !search
        || p.authorName.toLowerCase().includes(search.toLowerCase())
        || p.content.toLowerCase().includes(search.toLowerCase());
      const matchesRole = !roleFilter || p.authorRole === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [posts, search, roleFilter]);

  // Stats
  const stats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const todayPosts = posts.filter(p => p.createdAt.slice(0, 10) === today).length;
    const uniquePosters = new Set(posts.map(p => p.authorId)).size;
    const totalReactions = posts.reduce((sum, p) => sum + p.reactionCount, 0);
    return { total: posts.length, todayPosts, uniquePosters, totalReactions };
  }, [posts]);

  // Unique roles for filter
  const roles = useMemo(() => {
    const r = new Set(posts.map(p => p.authorRole));
    return Array.from(r).sort();
  }, [posts]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-md">
            <Shield size={16} className="text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">Social Feed Monitor</h2>
            <p className="text-[13px] text-muted-foreground">Review and moderate student posts in real time</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="lumina-card p-3 text-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Total Posts</p>
          <p className="text-xl font-bold text-foreground mt-0.5">{stats.total}</p>
        </div>
        <div className="lumina-card p-3 text-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Today</p>
          <p className="text-xl font-bold text-primary mt-0.5">{stats.todayPosts}</p>
        </div>
        <div className="lumina-card p-3 text-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Unique Posters</p>
          <p className="text-xl font-bold text-foreground mt-0.5">{stats.uniquePosters}</p>
        </div>
        <div className="lumina-card p-3 text-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Reactions</p>
          <p className="text-xl font-bold text-foreground mt-0.5">{stats.totalReactions}</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/50" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search posts or students..."
            className="lumina-input text-sm pl-9 w-full"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-foreground">
              <X size={14} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-muted-foreground" />
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            className="lumina-input text-sm py-1.5"
          >
            <option value="">All Roles</option>
            {roles.map(r => (
              <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
            ))}
          </select>
        </div>
        <span className="text-xs text-muted-foreground ml-auto">
          {filtered.length} post{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Empty State */}
      {filtered.length === 0 && (
        <div className="text-center py-16 lumina-card">
          <MessageCircle size={36} className="mx-auto text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-foreground">{search || roleFilter ? 'No matching posts' : 'No social feed posts yet'}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {search || roleFilter ? 'Try adjusting your search or filter' : 'Posts will appear here when students start sharing'}
          </p>
        </div>
      )}

      {/* Post Feed */}
      <div className="space-y-3">
        {filtered.map(post => {
          const isExpanded = expandedPost === post.id;
          const isLong = post.content.length > 200;

          return (
            <div
              key={post.id}
              className={`bg-card rounded-xl border overflow-hidden hover:shadow-sm transition-shadow ${post.isHidden ? 'border-amber-500/30 opacity-70' : 'border-border/50'}`}
            >
              <div className="p-4">
                {/* Post Header */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${avatarColor(post.authorName)} flex items-center justify-center shadow-sm`}>
                      <span className="text-[10px] font-bold text-white">{getInitials(post.authorName)}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">{post.authorName}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                          {post.authorRole === 'learner' ? 'Student' : post.authorRole.charAt(0).toUpperCase() + post.authorRole.slice(1)}
                        </span>
                        {post.isHidden && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-600 font-medium">Hidden</span>}
                      </div>
                      <span className="text-[11px] text-muted-foreground">{timeAgo(post.createdAt)}</span>
                    </div>
                  </div>

                  {/* Moderation Actions */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setDeleteDialog({
                        open: true,
                        postId: post.id,
                        postContent: post.content.slice(0, 100) + (post.content.length > 100 ? '...' : ''),
                      })}
                      className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                      title="Remove post"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Post Content */}
                {post.postType === 'voice' && post.voiceUrl ? (
                  <div className="max-w-xs">
                    <VoiceNotePlayer url={post.voiceUrl} duration={post.voiceDuration ?? 0} isOwn={false} />
                  </div>
                ) : (
                  <>
                    <p className={`text-[13px] text-foreground leading-relaxed whitespace-pre-wrap ${!isExpanded && isLong ? 'line-clamp-3' : ''}`}>
                      {post.content}
                    </p>
                    {isLong && (
                      <button
                        onClick={() => setExpandedPost(isExpanded ? null : post.id)}
                        className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-primary/80 mt-1 transition-colors"
                      >
                        {isExpanded ? <><ChevronUp size={12} /> Show less</> : <><ChevronDown size={12} /> Show more</>}
                      </button>
                    )}
                  </>
                )}

                {/* Engagement stats */}
                {(post.reactionCount > 0 || post.commentCount > 0) && (
                  <div className="flex items-center gap-3 mt-3 pt-2 border-t border-border/30 text-[11px] text-muted-foreground">
                    {post.reactionCount > 0 && (
                      <span>{post.reactionCount} reaction{post.reactionCount !== 1 ? 's' : ''}</span>
                    )}
                    {post.commentCount > 0 && (
                      <span>{post.commentCount} comment{post.commentCount !== 1 ? 's' : ''}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialog.open} onOpenChange={open => { if (!open) setDeleteDialog({ open: false, postId: '', postContent: '' }); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle size={18} className="text-destructive" />
              Remove Post
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this post from the student social feed. This action cannot be undone.
              <br /><br />
              <span className="text-xs bg-muted/50 rounded-lg px-3 py-2 block italic text-muted-foreground">
                "{deleteDialog.postContent}"
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeletePost}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? <Loader2 size={14} className="animate-spin mr-1" /> : <Trash2 size={14} className="mr-1" />}
              Remove Post
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
