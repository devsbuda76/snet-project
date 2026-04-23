-- ============================================================
-- DEBUG & FIX: Social Feed RLS issues
-- Run this in Supabase SQL Editor
-- ============================================================

-- ─── Step 1: Check if the helper functions exist ───
SELECT proname, pronamespace::regnamespace AS schema, prosrc
FROM pg_proc
WHERE proname IN ('get_my_role', 'get_my_school_id');

-- ─── Step 2: Check the system_engineer's profile ───
SELECT id, email, role, school_id
FROM profiles
WHERE id = '99c50602-17a1-4b27-98ee-d2415c92e7c0';

-- ─── Step 3: List ALL existing policies on social_posts ───
SELECT polname, polcmd,
       pg_get_expr(polqual, polrelid) AS using_expr,
       pg_get_expr(polwithcheck, polrelid) AS with_check_expr
FROM pg_policy
WHERE polrelid = 'social_posts'::regclass;

-- ─── Step 4: Recreate functions with explicit search_path ───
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

-- ─── Step 5: Drop ALL policies on social tables (clean slate) ───
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT polname, relname
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    WHERE relname IN ('social_posts', 'social_comments', 'social_reactions')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', pol.polname, pol.relname);
  END LOOP;
END $$;

-- ─── Step 6: Recreate all policies ───

-- Social Posts
CREATE POLICY "social_posts_select" ON social_posts FOR SELECT USING (
  school_id = public.get_my_school_id()
  OR public.get_my_role() = 'system_engineer'
);

CREATE POLICY "social_posts_insert" ON social_posts FOR INSERT WITH CHECK (
  author_id = auth.uid()
  AND (
    school_id = public.get_my_school_id()
    OR public.get_my_role() = 'system_engineer'
  )
);

CREATE POLICY "social_posts_update" ON social_posts FOR UPDATE USING (
  author_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

CREATE POLICY "social_posts_delete" ON social_posts FOR DELETE USING (
  author_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

-- Social Comments
CREATE POLICY "social_comments_select" ON social_comments FOR SELECT USING (
  school_id = public.get_my_school_id()
  OR public.get_my_role() = 'system_engineer'
);

CREATE POLICY "social_comments_insert" ON social_comments FOR INSERT WITH CHECK (
  author_id = auth.uid()
  AND (
    school_id = public.get_my_school_id()
    OR public.get_my_role() = 'system_engineer'
  )
);

CREATE POLICY "social_comments_update" ON social_comments FOR UPDATE USING (
  author_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

CREATE POLICY "social_comments_delete" ON social_comments FOR DELETE USING (
  author_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

-- Social Reactions
CREATE POLICY "social_reactions_select" ON social_reactions FOR SELECT USING (
  school_id = public.get_my_school_id()
  OR public.get_my_role() = 'system_engineer'
);

CREATE POLICY "social_reactions_insert" ON social_reactions FOR INSERT WITH CHECK (
  user_id = auth.uid()
  AND (
    school_id = public.get_my_school_id()
    OR public.get_my_role() = 'system_engineer'
  )
);

CREATE POLICY "social_reactions_delete" ON social_reactions FOR DELETE USING (
  user_id = auth.uid()
  OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id())
  OR public.get_my_role() = 'system_engineer'
);

-- ─── Step 7: Verify ───
SELECT 'Functions' AS check_type, proname AS name
FROM pg_proc WHERE proname IN ('get_my_role', 'get_my_school_id')
UNION ALL
SELECT 'Policy', polname
FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid
WHERE relname IN ('social_posts', 'social_comments', 'social_reactions');
