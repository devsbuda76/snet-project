-- ============================================================
-- SIMPLER Profile Trigger - Direct role assignment, no upsert issues
-- Run this in Supabase SQL Editor
-- ============================================================

-- First, check if old trigger exists and remove it
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create NEW function with explicit role handling
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Log the incoming metadata
  RAISE LOG 'handle_new_user: Creating profile for user %, metadata: %', NEW.id, NEW.raw_user_meta_data;
  
  -- Insert directly without any upsert logic
  INSERT INTO public.profiles (id, name, email, phone, role, school_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', ''), 'learner'),
    NULLIF(NEW.raw_user_meta_data->>'school_id', '')::uuid
  );
  
  RAISE LOG 'handle_new_user: Profile created with role: %', COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', ''), 'learner');
  RETURN NEW;
END;
$$;

-- Create the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Test query to check recent profiles
SELECT id, email, role, school_id FROM profiles ORDER BY created_at DESC LIMIT 5;
