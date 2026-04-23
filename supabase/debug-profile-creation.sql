-- ============================================================
-- DEBUG: Check what profiles were created and their roles
-- Run this in Supabase SQL Editor to see the recent profiles
-- ============================================================

-- Check most recent profiles and their roles
SELECT 
  id, 
  name, 
  email, 
  role, 
  school_id, 
  created_at
FROM profiles
ORDER BY created_at DESC
LIMIT 10;

-- Check the auth users and their metadata
SELECT 
  id,
  email,
  raw_user_meta_data->>'role' as metadata_role,
  raw_user_meta_data->>'name' as metadata_name,
  raw_user_meta_data->>'school_id' as metadata_school_id,
  created_at
FROM auth.users
ORDER BY created_at DESC
LIMIT 10;

-- Check if trigger is actually defined
SELECT * FROM information_schema.triggers 
WHERE trigger_name = 'on_auth_user_created';

-- Check trigger function
SELECT pg_get_functiondef(
  'public.handle_new_user()'::regprocedure
);

-- Enable logging to see trigger execution
ALTER SYSTEM SET log_min_duration_statement = 0;
SELECT pg_reload_conf();
