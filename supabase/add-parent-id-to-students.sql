-- Migration: Add parent_id to students for proper referential integrity
-- Run this in the Supabase SQL Editor

-- 1. Add parent_id column referencing profiles
ALTER TABLE students
  ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES profiles(id) ON DELETE SET NULL;

-- 2. Back-fill parent_id from existing parent_email data
UPDATE students s
SET parent_id = p.id
FROM profiles p
WHERE s.parent_email != ''
  AND s.parent_email = p.email
  AND p.role = 'parent'
  AND s.parent_id IS NULL;

-- 3. Index for fast lookups (parent pages query by parent_id)
CREATE INDEX IF NOT EXISTS idx_students_parent_id ON students(parent_id);
