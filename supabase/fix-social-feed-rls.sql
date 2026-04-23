-- Fix: Allow system_engineer to INSERT into social tables for any school
-- Run this in Supabase SQL Editor AFTER the initial add-social-feed.sql

-- Drop existing INSERT policies
DROP POLICY IF EXISTS "social_posts_insert" ON social_posts;
DROP POLICY IF EXISTS "social_comments_insert" ON social_comments;
DROP POLICY IF EXISTS "social_reactions_insert" ON social_reactions;

-- Recreate with system_engineer bypass
CREATE POLICY "social_posts_insert" ON social_posts FOR INSERT WITH CHECK (
  author_id = auth.uid()
  AND (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  )
);

CREATE POLICY "social_comments_insert" ON social_comments FOR INSERT WITH CHECK (
  author_id = auth.uid()
  AND (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  )
);

CREATE POLICY "social_reactions_insert" ON social_reactions FOR INSERT WITH CHECK (
  user_id = auth.uid()
  AND (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  )
);
