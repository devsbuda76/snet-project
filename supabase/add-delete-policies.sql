-- ============================================================
-- Add DELETE and UPDATE policies for Profile Management
-- Run this in Supabase SQL Editor AFTER rls-policies.sql
-- ============================================================

-- Drop any existing policies first (idempotent)
DROP POLICY IF EXISTS "System engineers update all profiles" ON profiles;
DROP POLICY IF EXISTS "System engineers delete all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins delete school profiles" ON profiles;
DROP POLICY IF EXISTS "Admins update school profiles" ON profiles;
DROP POLICY IF EXISTS "Admins read school profiles" ON profiles;

-- Now recreate them

-- System engineers can update any profile (to link to schools, reset passwords, etc.)
CREATE POLICY "System engineers update all profiles"
  ON profiles FOR UPDATE
  USING (get_my_role() = 'system_engineer')
  WITH CHECK (get_my_role() = 'system_engineer');

-- System engineers can delete any profile
CREATE POLICY "System engineers delete all profiles"
  ON profiles FOR DELETE
  USING (get_my_role() = 'system_engineer');

-- Allow cascade deletion of related data when profile is deleted
-- Drop old cascade constraints if they exist
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_parent_id_fkey;
ALTER TABLE students ADD CONSTRAINT students_parent_id_fkey
  FOREIGN KEY (parent_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_sender_id_fkey;
ALTER TABLE messages ADD CONSTRAINT messages_sender_id_fkey
  FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_recipient_id_fkey;
ALTER TABLE messages ADD CONSTRAINT messages_recipient_id_fkey
  FOREIGN KEY (recipient_id) REFERENCES profiles(id) ON DELETE SET NULL;
