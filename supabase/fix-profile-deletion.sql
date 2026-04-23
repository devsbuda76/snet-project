-- Fix: Ensure profile deletion actually removes the auth user too
-- Run this in the Supabase SQL Editor
--
-- Problem: supabase.auth.admin.deleteUser() requires the service_role key,
-- but the frontend uses the anon key. So the auth user survives deletion,
-- and the next time their session refreshes, loadProfile() auto-creates
-- a new profile row — making it look like deletion doesn't work.
--
-- Solution: A SECURITY DEFINER function that deletes from auth.users,
-- callable by system_engineer role only.

-- 1. Function to fully delete a user (profile + auth)
CREATE OR REPLACE FUNCTION public.delete_user_completely(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller_role text;
BEGIN
  -- Only system engineers can call this
  SELECT role INTO caller_role FROM public.profiles WHERE id = auth.uid();
  IF caller_role IS DISTINCT FROM 'system_engineer' THEN
    RAISE EXCEPTION 'Only system engineers can delete users';
  END IF;

  -- Prevent deleting yourself
  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot delete your own account';
  END IF;

  -- Unlink students from this parent
  UPDATE public.students SET parent_id = NULL WHERE parent_id = target_user_id;

  -- Delete the profile first (to avoid trigger re-creation race)
  DELETE FROM public.profiles WHERE id = target_user_id;

  -- Delete the auth user (this requires SECURITY DEFINER to access auth schema)
  DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;

-- Grant execute to authenticated users (the function itself checks for system_engineer role)
GRANT EXECUTE ON FUNCTION public.delete_user_completely(uuid) TO authenticated;
