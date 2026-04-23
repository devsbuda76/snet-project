-- ============================================================
-- Fix: Improved profile trigger to correctly handle role metadata
-- Run this in Supabase SQL Editor to replace the old trigger
-- ============================================================

-- Drop the old trigger first
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create improved function that properly handles metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  user_role text;
  user_school_id uuid;
BEGIN
  -- Extract role from metadata, default to 'learner' only if completely missing
  user_role := NEW.raw_user_meta_data->>'role';
  IF user_role IS NULL OR user_role = '' THEN
    user_role := 'learner';
  END IF;
  
  -- Extract school_id from metadata
  user_school_id := (NEW.raw_user_meta_data->>'school_id')::uuid;
  
  -- Insert profile with correct metadata values
  INSERT INTO public.profiles (id, name, email, phone, role, school_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    user_role,
    user_school_id
  )
  ON CONFLICT (id) DO UPDATE SET
    role = EXCLUDED.role,
    name = EXCLUDED.name,
    phone = EXCLUDED.phone,
    school_id = EXCLUDED.school_id
  WHERE profiles.role = 'learner'; -- Only update if current role is default learner
  
  RETURN NEW;
END;
$$;

-- Create the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
