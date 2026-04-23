-- ============================================================
-- VERIFY: Check if social feed RLS fix was applied
-- Run this FIRST in Supabase SQL Editor to check status.
-- ============================================================

-- 1. Do the helper functions exist and are they owned by postgres?
SELECT proname AS function_name,
       (SELECT rolname FROM pg_roles WHERE oid = p.proowner) AS owner,
       prosecdef AS is_security_definer
FROM pg_proc p
WHERE proname IN ('get_my_role', 'get_my_school_id')
  AND pronamespace = 'public'::regnamespace;
-- ✅ Expected: Both owned by "postgres" with is_security_definer = true
-- ❌ If empty or owner != postgres → run fix-social-feed-403.sql

-- 2. Does the authenticated role have INSERT on social_posts?
SELECT table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_name = 'social_posts'
  AND grantee = 'authenticated'
  AND privilege_type = 'INSERT';
-- ✅ Expected: 1 row with INSERT
-- ❌ If empty → run fix-social-feed-403.sql

-- 3. Does the INSERT policy exist on social_posts?
SELECT polname, 
       pg_get_expr(polwithcheck, polrelid) AS with_check
FROM pg_policy
WHERE polrelid = 'social_posts'::regclass
  AND polcmd = 'a';  -- 'a' = INSERT
-- ✅ Expected: "social_posts_insert" with system_engineer check
-- ❌ If empty or missing system_engineer → run fix-social-feed-403.sql

-- 4. Does debug_social_rls function exist?
SELECT proname FROM pg_proc
WHERE proname = 'debug_social_rls'
  AND pronamespace = 'public'::regnamespace;
-- ✅ Expected: 1 row
-- ❌ If empty → run fix-social-feed-403.sql
