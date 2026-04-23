-- Fix: Allow parents to auto-link students
-- Run this in the Supabase SQL Editor
--
-- Problem: Parents cannot SELECT or UPDATE students where parent_email matches
-- but parent_id is still NULL. The existing "Parents read own children" policy
-- only allows SELECT where parent_id = auth.uid(), creating a chicken-and-egg
-- problem — parent can't link because they can't see unlinked students.

-- 1. Ensure parent_id column exists
ALTER TABLE students
  ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_students_parent_id ON students(parent_id);

-- 2. Drop the old parent SELECT policy and replace with one that also covers pending children
DROP POLICY IF EXISTS "Parents read own children" ON students;

CREATE POLICY "Parents read own children" ON students FOR SELECT USING (
  get_my_role() = 'parent'
  AND (
    parent_id = auth.uid()
    OR (
      lower(parent_email) = lower(get_my_email())
      AND parent_id IS NULL
    )
  )
);

-- 3. Add UPDATE policy so parents can set parent_id on their pending students
DROP POLICY IF EXISTS "Parents link own children" ON students;

CREATE POLICY "Parents link own children" ON students FOR UPDATE USING (
  get_my_role() = 'parent'
  AND lower(parent_email) = lower(get_my_email())
  AND parent_id IS NULL
) WITH CHECK (
  get_my_role() = 'parent'
  AND parent_id = auth.uid()
);

-- 4. Back-fill: link any existing unlinked students to their parent profiles
UPDATE students s
SET parent_id = p.id
FROM profiles p
WHERE lower(s.parent_email) = lower(p.email)
  AND p.role = 'parent'
  AND s.parent_id IS NULL;
