-- ============================================================
-- DIAGNOSTIC: Social Feed RLS Debug
-- Run this in Supabase SQL Editor to find the root cause.
-- ============================================================

-- 1. Check function owners (MUST be postgres + SECURITY DEFINER)
SELECT proname AS function_name,
       pronamespace::regnamespace AS schema,
       (SELECT rolname FROM pg_roles WHERE oid = p.proowner) AS owner,
       prosecdef AS security_definer,
       proconfig AS function_config
FROM pg_proc p
WHERE proname IN ('get_my_role', 'get_my_school_id')
  AND pronamespace = 'public'::regnamespace;

-- 2. Check if system_engineer profile exists and has correct role
SELECT id, email, role, school_id
FROM profiles
WHERE id = '99c50602-17a1-4b27-98ee-d2415c92e7c0';

-- 3. Check table grants for authenticated
SELECT grantee, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE table_name IN ('social_posts','social_comments','social_reactions')
  AND grantee = 'authenticated'
ORDER BY table_name, privilege_type;

-- 4. Check ALL policies on social_posts (look for conflicting RESTRICTIVE policies)
SELECT polname,
       CASE polcmd WHEN 'r' THEN 'SELECT' WHEN 'a' THEN 'INSERT' WHEN 'w' THEN 'UPDATE' WHEN 'd' THEN 'DELETE' WHEN '*' THEN 'ALL' END AS command,
       CASE WHEN polpermissive THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END AS type,
       pg_get_expr(polqual, polrelid) AS using_expr,
       pg_get_expr(polwithcheck, polrelid) AS with_check_expr
FROM pg_policy
WHERE polrelid = 'social_posts'::regclass;

-- 5. Create a debug RPC function the frontend can call
CREATE OR REPLACE FUNCTION public.debug_social_rls(test_school_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER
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

-- 6. Simulate the PostgREST call as this specific user
-- (SET LOCAL works within a single statement block in Supabase SQL Editor)
DO $$
DECLARE
  v_uid uuid;
  v_role text;
  v_school_id uuid;
BEGIN
  -- Simulate the JWT as PostgREST would
  PERFORM set_config('request.jwt.claims', 
    '{"sub": "99c50602-17a1-4b27-98ee-d2415c92e7c0", "role": "authenticated"}', 
    true);
  PERFORM set_config('role', 'authenticated', true);

  v_uid := auth.uid();
  v_role := public.get_my_role();
  v_school_id := public.get_my_school_id();

  RAISE NOTICE '═══════════════════════════════════════';
  RAISE NOTICE 'auth.uid()          = %', v_uid;
  RAISE NOTICE 'get_my_role()       = %', v_role;
  RAISE NOTICE 'get_my_school_id()  = %', v_school_id;
  RAISE NOTICE 'is system_engineer? = %', (v_role = 'system_engineer');
  RAISE NOTICE '═══════════════════════════════════════';
  
  IF v_role IS NULL THEN
    RAISE NOTICE 'PROBLEM: get_my_role() returned NULL!';
    RAISE NOTICE 'This means the SECURITY DEFINER function cannot read profiles.';
    RAISE NOTICE 'Check function owner is postgres (superuser).';
  ELSIF v_role != 'system_engineer' THEN
    RAISE NOTICE 'PROBLEM: get_my_role() returned "%" instead of "system_engineer"', v_role;
  ELSE
    RAISE NOTICE 'Functions look correct. Issue may be elsewhere.';
  END IF;
END $$;
