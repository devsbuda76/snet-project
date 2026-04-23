-- ============================================================
-- DIAGNOSE: Why INSERT still fails when debug says it should pass
-- The helper functions work but something else blocks the INSERT.
-- Possible causes:
--   1. RESTRICTIVE policies from other migrations
--   2. Policy drop block silently failed
--   3. .select() after insert requires SELECT policy too
-- Run this in Supabase SQL Editor and share ALL output.
-- ============================================================

-- 1. Show ALL policies on social_posts (look for RESTRICTIVE ones)
SELECT polname AS policy_name,
       CASE polcmd 
         WHEN 'r' THEN 'SELECT' 
         WHEN 'a' THEN 'INSERT' 
         WHEN 'w' THEN 'UPDATE' 
         WHEN 'd' THEN 'DELETE' 
         WHEN '*' THEN 'ALL' 
       END AS command,
       CASE WHEN polpermissive THEN 'PERMISSIVE' ELSE '🚫 RESTRICTIVE' END AS type,
       pg_get_expr(polqual, polrelid) AS using_expr,
       pg_get_expr(polwithcheck, polrelid) AS with_check_expr
FROM pg_policy
WHERE polrelid = 'social_posts'::regclass
ORDER BY polcmd, polname;

-- 2. Count total policies (should be exactly 4 after our fix)
SELECT count(*) AS total_policies_on_social_posts
FROM pg_policy WHERE polrelid = 'social_posts'::regclass;

-- 3. Check for policies on ALL social tables
SELECT c.relname AS table_name, count(*) AS policy_count
FROM pg_policy p
JOIN pg_class c ON c.oid = p.polrelid
WHERE c.relname IN ('social_posts','social_comments','social_reactions')
GROUP BY c.relname;

-- 4. Check if any trigger could block the insert
SELECT tgname, tgtype, tgenabled, 
       pg_get_triggerdef(t.oid) AS trigger_def
FROM pg_trigger t
WHERE tgrelid = 'social_posts'::regclass
  AND NOT tgisinternal;
