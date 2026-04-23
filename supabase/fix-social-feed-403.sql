-- ============================================================
-- FIX: Social Feed 403 on Insert
-- The 403 means RLS is blocking the INSERT.
-- Root cause: get_my_role() / get_my_school_id() return NULL
-- because the helper functions aren't owned by postgres
-- (SECURITY DEFINER runs as the function owner).
--
-- Run this ENTIRE script in Supabase SQL Editor (Dashboard → SQL).
-- ============================================================

-- ── 1. Recreate helper functions with correct ownership ──

CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid();
$$;
ALTER FUNCTION public.get_my_school_id() OWNER TO postgres;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;
ALTER FUNCTION public.get_my_role() OWNER TO postgres;

-- ── 2. Grant execute on helper functions ──

GRANT EXECUTE ON FUNCTION public.get_my_school_id() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_role()      TO authenticated, anon, service_role;

-- ── 3. Grant table permissions ──

GRANT SELECT, INSERT, UPDATE, DELETE ON social_posts     TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON social_comments  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON social_reactions TO authenticated;

-- ── 4. Drop ALL existing social policies (clean slate) ──

DO $$
DECLARE pol RECORD;
BEGIN
  FOR pol IN
    SELECT p.polname, c.relname
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    WHERE c.relname IN ('social_posts','social_comments','social_reactions')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', pol.polname, pol.relname);
    RAISE NOTICE 'Dropped policy % on %', pol.polname, pol.relname;
  END LOOP;
END $$;

-- ── 5. Enable RLS ──

ALTER TABLE social_posts     ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_comments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_reactions ENABLE ROW LEVEL SECURITY;

-- ── 6. Recreate social_posts policies ──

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

-- ── 7. Recreate social_comments policies ──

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

-- ── 8. Recreate social_reactions policies ──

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
  OR public.get_my_role() = 'system_engineer'
);

-- ── 9. Recreate debug RPC so the frontend can diagnose ──

CREATE OR REPLACE FUNCTION public.debug_social_rls(test_school_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_role text;
  v_school_id uuid;
BEGIN
  v_uid := auth.uid();
  v_role := public.get_my_role();
  v_school_id := public.get_my_school_id();

  RETURN jsonb_build_object(
    'auth_uid', v_uid,
    'get_my_role_result', v_role,
    'get_my_school_id_result', v_school_id,
    'test_school_id_passed', test_school_id,
    'school_id_matches', (test_school_id = v_school_id),
    'is_system_engineer', (v_role = 'system_engineer'),
    'insert_would_pass', (
      (test_school_id = v_school_id) OR (v_role = 'system_engineer')
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.debug_social_rls(uuid) TO authenticated, anon, service_role;

-- ── 10. Verification ──

SELECT proname, 
       (SELECT rolname FROM pg_roles WHERE oid = p.proowner) AS owner,
       prosecdef AS security_definer
FROM pg_proc p
WHERE proname IN ('get_my_role', 'get_my_school_id', 'debug_social_rls')
  AND pronamespace = 'public'::regnamespace;

SELECT polname, 
       CASE polcmd WHEN 'r' THEN 'SELECT' WHEN 'a' THEN 'INSERT' WHEN 'w' THEN 'UPDATE' WHEN 'd' THEN 'DELETE' END AS command,
       CASE WHEN polpermissive THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END AS type
FROM pg_policy
WHERE polrelid IN ('social_posts'::regclass, 'social_comments'::regclass, 'social_reactions'::regclass)
ORDER BY polrelid::regclass::text, polname;
