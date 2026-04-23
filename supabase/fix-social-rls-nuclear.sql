-- ============================================================
-- NUCLEAR FIX v3: Social Feed RLS
-- Root causes found:
--   1. profiles has RLS → inline subqueries fail
--   2. SECURITY DEFINER functions may not be owned by postgres
--   3. authenticated role may lack table/function permissions
-- Paste and run this ENTIRE script in Supabase SQL Editor.
-- ============================================================

-- ── Step 1: Fix helper functions (in-place, preserving dependents) ──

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

-- ── Step 2: GRANT table permissions to authenticated role ──
-- (Supabase's ALTER DEFAULT PRIVILEGES may not cover these tables)

GRANT SELECT, INSERT, UPDATE, DELETE ON social_posts     TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON social_comments  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON social_reactions  TO authenticated;

-- Also grant to anon and service_role for completeness
GRANT SELECT ON social_posts     TO anon;
GRANT SELECT ON social_comments  TO anon;
GRANT SELECT ON social_reactions TO anon;
GRANT ALL ON social_posts     TO service_role;
GRANT ALL ON social_comments  TO service_role;
GRANT ALL ON social_reactions TO service_role;

-- ── Step 3: GRANT EXECUTE on helper functions ──

GRANT EXECUTE ON FUNCTION public.get_my_school_id() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_role()      TO authenticated, anon, service_role;

-- ── Step 4: Drop ALL existing social policies (clean slate) ──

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

-- ── Step 5: RLS on ──

ALTER TABLE social_posts    ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_reactions ENABLE ROW LEVEL SECURITY;

-- ════════════════════════════════════════════════════════════
-- SOCIAL POSTS policies
-- ════════════════════════════════════════════════════════════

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

-- ════════════════════════════════════════════════════════════
-- SOCIAL COMMENTS policies
-- ════════════════════════════════════════════════════════════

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

-- ════════════════════════════════════════════════════════════
-- SOCIAL REACTIONS policies
-- ════════════════════════════════════════════════════════════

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

-- ── Step 6: Verify everything ──

-- Check function ownership
SELECT proname AS function_name,
       (SELECT rolname FROM pg_roles WHERE oid = p.proowner) AS owner,
       prosecdef AS security_definer
FROM pg_proc p
WHERE proname IN ('get_my_role','get_my_school_id')
  AND pronamespace = 'public'::regnamespace;

-- Check table grants for authenticated role
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_name IN ('social_posts','social_comments','social_reactions')
  AND grantee = 'authenticated'
ORDER BY table_name, privilege_type;

-- Check policy count
SELECT c.relname AS table_name, count(*) AS policy_count
FROM pg_policy pol
JOIN pg_class c ON c.oid = pol.polrelid
WHERE c.relname IN ('social_posts','social_comments','social_reactions')
GROUP BY c.relname;

-- Expected output:
--   Functions: get_my_role (postgres, true), get_my_school_id (postgres, true)
--   Grants: 4 rows per table (SELECT, INSERT, UPDATE, DELETE) for authenticated
--   Policies: social_posts=4, social_comments=4, social_reactions=3
