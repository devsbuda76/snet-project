-- Migration: Add subject text field to quiz_questions + fix RLS
-- Run this in the Supabase SQL Editor

-- 1. Add subject and school_id columns
ALTER TABLE quiz_questions
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS target_grade text,
  ADD COLUMN IF NOT EXISTS school_id uuid REFERENCES schools(id) ON DELETE CASCADE;

-- 2. Make course_id nullable (quizzes can now use subject name instead)
ALTER TABLE quiz_questions ALTER COLUMN course_id DROP NOT NULL;

-- 3. Back-fill subject from existing course titles
UPDATE quiz_questions q
SET subject = c.title
FROM courses c
WHERE q.course_id = c.id
  AND q.subject IS NULL;

-- 4. Back-fill school_id from linked course
UPDATE quiz_questions q
SET school_id = c.school_id
FROM courses c
WHERE q.course_id = c.id
  AND q.school_id IS NULL;

-- 5. Fix RLS policies to support subject-based (no course_id) quiz questions
DROP POLICY IF EXISTS "quiz_questions_select" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_insert" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_update" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_delete" ON quiz_questions;
DROP POLICY IF EXISTS "Users read quiz questions" ON quiz_questions;
DROP POLICY IF EXISTS "Admins manage quiz questions" ON quiz_questions;
DROP POLICY IF EXISTS "Admins update quiz questions" ON quiz_questions;
DROP POLICY IF EXISTS "Admins delete quiz questions" ON quiz_questions;

CREATE POLICY "Users read quiz questions" ON quiz_questions FOR SELECT USING (
  school_id = get_my_school_id()
  OR get_my_role() = 'system_engineer'
);

CREATE POLICY "Admins manage quiz questions" ON quiz_questions FOR INSERT WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
);

CREATE POLICY "Admins update quiz questions" ON quiz_questions FOR UPDATE USING (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
);

CREATE POLICY "Admins delete quiz questions" ON quiz_questions FOR DELETE USING (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
);
