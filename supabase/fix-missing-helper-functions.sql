-- ============================================================
-- DIAGNOSTIC + FIX: Missing get_my_role / get_my_school_id
-- The verification showed only debug_social_rls exists.
-- Run ALL of this in Supabase SQL Editor.
-- ============================================================

-- ── DIAGNOSTIC: Find these functions ANYWHERE ──

SELECT proname, pronamespace::regnamespace AS schema,
       (SELECT rolname FROM pg_roles WHERE oid = p.proowner) AS owner,
       prosecdef AS security_definer,
       pg_get_functiondef(p.oid) AS full_definition
FROM pg_proc p
WHERE proname IN ('get_my_role', 'get_my_school_id');

-- ── DIAGNOSTIC: Check if profiles table exists ──
SELECT EXISTS (
  SELECT 1 FROM information_schema.tables 
  WHERE table_schema = 'public' AND table_name = 'profiles'
) AS profiles_exists;

-- ── DIAGNOSTIC: Check profiles columns ──
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'profiles'
  AND column_name IN ('id', 'role', 'school_id');

-- ── DIAGNOSTIC: Check if auth.uid() is available ──
SELECT EXISTS (
  SELECT 1 FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'auth' AND p.proname = 'uid'
) AS auth_uid_exists;

-- ── NOW FIX: Replace existing functions with correct ownership ──

CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid();
$$;
ALTER FUNCTION public.get_my_school_id() OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.get_my_school_id() TO authenticated, anon, service_role;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;
ALTER FUNCTION public.get_my_role() OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, anon, service_role;

-- ── VERIFY they now exist ──
SELECT proname AS function_name,
       (SELECT rolname FROM pg_roles WHERE oid = p.proowner) AS owner,
       prosecdef AS is_security_definer
FROM pg_proc p
WHERE proname IN ('get_my_role', 'get_my_school_id')
  AND pronamespace = 'public'::regnamespace;

-- ── Grant table permissions (in case missing) ──
GRANT SELECT, INSERT, UPDATE, DELETE ON social_posts     TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON social_comments  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON social_reactions TO authenticated;

-- ── Drop and recreate social policies ──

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

ALTER TABLE social_posts     ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_comments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_reactions ENABLE ROW LEVEL SECURITY;

-- social_posts
CREATE POLICY "social_posts_select" ON social_posts FOR SELECT USING (
  school_id = public.get_my_school_id() OR public.get_my_role() = 'system_engineer'
);
CREATE POLICY "social_posts_insert" ON social_posts FOR INSERT WITH CHECK (
  author_id = auth.uid() AND (school_id = public.get_my_school_id() OR public.get_my_role() = 'system_engineer')
);
CREATE POLICY "social_posts_update" ON social_posts FOR UPDATE USING (
  author_id = auth.uid() OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id()) OR public.get_my_role() = 'system_engineer'
);
CREATE POLICY "social_posts_delete" ON social_posts FOR DELETE USING (
  author_id = auth.uid() OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id()) OR public.get_my_role() = 'system_engineer'
);

-- social_comments
CREATE POLICY "social_comments_select" ON social_comments FOR SELECT USING (
  school_id = public.get_my_school_id() OR public.get_my_role() = 'system_engineer'
);
CREATE POLICY "social_comments_insert" ON social_comments FOR INSERT WITH CHECK (
  author_id = auth.uid() AND (school_id = public.get_my_school_id() OR public.get_my_role() = 'system_engineer')
);
CREATE POLICY "social_comments_update" ON social_comments FOR UPDATE USING (
  author_id = auth.uid() OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id()) OR public.get_my_role() = 'system_engineer'
);
CREATE POLICY "social_comments_delete" ON social_comments FOR DELETE USING (
  author_id = auth.uid() OR (public.get_my_role() = 'admin' AND school_id = public.get_my_school_id()) OR public.get_my_role() = 'system_engineer'
);

-- social_reactions
CREATE POLICY "social_reactions_select" ON social_reactions FOR SELECT USING (
  school_id = public.get_my_school_id() OR public.get_my_role() = 'system_engineer'
);
CREATE POLICY "social_reactions_insert" ON social_reactions FOR INSERT WITH CHECK (
  user_id = auth.uid() AND (school_id = public.get_my_school_id() OR public.get_my_role() = 'system_engineer')
);
CREATE POLICY "social_reactions_delete" ON social_reactions FOR DELETE USING (
  user_id = auth.uid() OR public.get_my_role() = 'system_engineer'
);

-- ── FINAL VERIFICATION ──
SELECT '✅ Functions' AS check_type, proname AS name,
       (SELECT rolname FROM pg_roles WHERE oid = p.proowner) AS owner
FROM pg_proc p
WHERE proname IN ('get_my_role', 'get_my_school_id')
  AND pronamespace = 'public'::regnamespace
UNION ALL
SELECT '✅ Policies', polname, polrelid::regclass::text
FROM pg_policy
WHERE polrelid IN ('social_posts'::regclass, 'social_comments'::regclass, 'social_reactions'::regclass)
ORDER BY 1, 2;
