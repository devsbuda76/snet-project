-- ============================================================
-- Migration: Social Feed (Posts, Comments, Reactions)
-- Dedicated tables for the learner social feed.
-- Run this in the Supabase SQL Editor.
-- ============================================================

-- 1. SOCIAL POSTS
CREATE TABLE IF NOT EXISTS social_posts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  author_name text NOT NULL DEFAULT '',
  author_role text NOT NULL DEFAULT 'learner'
    CHECK (author_role IN ('learner', 'teacher', 'admin', 'parent', 'system_engineer')),
  content text NOT NULL DEFAULT '',
  post_type text NOT NULL DEFAULT 'text'
    CHECK (post_type IN ('text', 'voice', 'image')),
  image_url text,
  voice_url text,
  voice_duration numeric DEFAULT 0,
  is_pinned boolean NOT NULL DEFAULT false,
  is_hidden boolean NOT NULL DEFAULT false,       -- admin moderation soft-hide
  hidden_reason text,                              -- optional moderation note
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. SOCIAL COMMENTS
CREATE TABLE IF NOT EXISTS social_comments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  author_name text NOT NULL DEFAULT '',
  author_role text NOT NULL DEFAULT 'learner'
    CHECK (author_role IN ('learner', 'teacher', 'admin', 'parent', 'system_engineer')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. SOCIAL REACTIONS (polymorphic — works for posts AND comments)
CREATE TABLE IF NOT EXISTS social_reactions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  post_id uuid REFERENCES social_posts(id) ON DELETE CASCADE,
  comment_id uuid REFERENCES social_comments(id) ON DELETE CASCADE,
  emoji text NOT NULL,                             -- e.g. '👍', '❤️', '😂'
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Each user can react with a given emoji only once per target
  CONSTRAINT one_reaction_per_target CHECK (
    (post_id IS NOT NULL AND comment_id IS NULL) OR
    (post_id IS NULL AND comment_id IS NOT NULL)
  ),
  CONSTRAINT unique_post_reaction UNIQUE (user_id, post_id, emoji),
  CONSTRAINT unique_comment_reaction UNIQUE (user_id, comment_id, emoji)
);

-- ============================================================
-- Row Level Security
-- ============================================================

ALTER TABLE social_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_reactions ENABLE ROW LEVEL SECURITY;

-- ── Helper: get caller's school_id (safe if function doesn't exist) ──
CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;

-- ── Social Posts ──

-- SELECT: same-school users see posts; admins/system_engineer see all school posts
DROP POLICY IF EXISTS "social_posts_select" ON social_posts;
CREATE POLICY "social_posts_select" ON social_posts FOR SELECT USING (
  school_id = public.get_my_school_id()
  OR public.get_my_role() = 'system_engineer'
);

-- INSERT: authenticated users can post to their own school; system_engineer to any
DROP POLICY IF EXISTS "social_posts_insert" ON social_posts;
CREATE POLICY "social_posts_insert" ON social_posts FOR INSERT WITH CHECK (
  author_id = auth.uid()
  AND (
    school_id = public.get_my_school_id()
    OR public.get_my_role() = 'system_engineer'
  )
);

-- UPDATE: authors can edit their own posts; admins can hide/pin
DROP POLICY IF EXISTS "social_posts_update" ON social_posts;
CREATE POLICY "social_posts_update" ON social_posts FOR UPDATE USING (
  author_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

-- DELETE: authors can delete own; admins can delete school posts
DROP POLICY IF EXISTS "social_posts_delete" ON social_posts;
CREATE POLICY "social_posts_delete" ON social_posts FOR DELETE USING (
  author_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

-- ── Social Comments ──

DROP POLICY IF EXISTS "social_comments_select" ON social_comments;
CREATE POLICY "social_comments_select" ON social_comments FOR SELECT USING (
  school_id = public.get_my_school_id()
  OR public.get_my_role() = 'system_engineer'
);

DROP POLICY IF EXISTS "social_comments_insert" ON social_comments;
CREATE POLICY "social_comments_insert" ON social_comments FOR INSERT WITH CHECK (
  author_id = auth.uid()
  AND (
    school_id = public.get_my_school_id()
    OR public.get_my_role() = 'system_engineer'
  )
);

DROP POLICY IF EXISTS "social_comments_update" ON social_comments;
CREATE POLICY "social_comments_update" ON social_comments FOR UPDATE USING (
  author_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

DROP POLICY IF EXISTS "social_comments_delete" ON social_comments;
CREATE POLICY "social_comments_delete" ON social_comments FOR DELETE USING (
  author_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

-- ── Social Reactions ──

DROP POLICY IF EXISTS "social_reactions_select" ON social_reactions;
CREATE POLICY "social_reactions_select" ON social_reactions FOR SELECT USING (
  school_id = public.get_my_school_id()
  OR public.get_my_role() = 'system_engineer'
);

DROP POLICY IF EXISTS "social_reactions_insert" ON social_reactions;
CREATE POLICY "social_reactions_insert" ON social_reactions FOR INSERT WITH CHECK (
  user_id = auth.uid()
  AND (
    school_id = public.get_my_school_id()
    OR public.get_my_role() = 'system_engineer'
  )
);

-- Users can only remove their own reactions
DROP POLICY IF EXISTS "social_reactions_delete" ON social_reactions;
CREATE POLICY "social_reactions_delete" ON social_reactions FOR DELETE USING (
  user_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

-- ============================================================
-- Indexes
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_social_posts_school     ON social_posts(school_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_author     ON social_posts(author_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_created    ON social_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_posts_school_ts  ON social_posts(school_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_comments_post    ON social_comments(post_id);
CREATE INDEX IF NOT EXISTS idx_social_comments_author  ON social_comments(author_id);
CREATE INDEX IF NOT EXISTS idx_social_comments_created ON social_comments(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_reactions_post    ON social_reactions(post_id);
CREATE INDEX IF NOT EXISTS idx_social_reactions_comment ON social_reactions(comment_id);
CREATE INDEX IF NOT EXISTS idx_social_reactions_user    ON social_reactions(user_id);

-- ============================================================
-- Realtime
-- ============================================================

ALTER TABLE social_posts REPLICA IDENTITY FULL;
ALTER TABLE social_comments REPLICA IDENTITY FULL;
ALTER TABLE social_reactions REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'social_posts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE social_posts;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'social_comments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE social_comments;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'social_reactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE social_reactions;
  END IF;
END $$;

-- ============================================================
-- Auto-update updated_at trigger
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS social_posts_updated_at ON social_posts;
CREATE TRIGGER social_posts_updated_at
  BEFORE UPDATE ON social_posts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS social_comments_updated_at ON social_comments;
CREATE TRIGGER social_comments_updated_at
  BEFORE UPDATE ON social_comments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
