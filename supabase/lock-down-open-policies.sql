-- ============================================================
-- Snet Learning Hub — Lock Down Open RLS Policies
-- Run this in Supabase SQL Editor to replace all remaining
-- USING(true) open-access policies with proper role-based ones.
--
-- Affected tables: assignments, lessons, notifications,
-- quiz_questions, academic_records
-- ============================================================

-- ── Helpers (idempotent) ──
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_email()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT email FROM profiles WHERE id = auth.uid();
$$;

-- ============================================================
-- 1. ASSIGNMENTS — drop open policies, apply role-based
-- ============================================================
DROP POLICY IF EXISTS "assignments_select" ON assignments;
DROP POLICY IF EXISTS "assignments_insert" ON assignments;
DROP POLICY IF EXISTS "assignments_update" ON assignments;
DROP POLICY IF EXISTS "assignments_delete" ON assignments;
-- Also drop the proper ones first to be idempotent
DROP POLICY IF EXISTS "Admins manage school assignments" ON assignments;
DROP POLICY IF EXISTS "Teachers manage school assignments" ON assignments;
DROP POLICY IF EXISTS "Learners read own assignments" ON assignments;
DROP POLICY IF EXISTS "Parents read children assignments" ON assignments;

-- Admins & system engineers: full CRUD in their school
CREATE POLICY "Admins manage school assignments" ON assignments FOR ALL USING (
  (school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher'))
  OR get_my_role() = 'system_engineer'
) WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher'))
  OR get_my_role() = 'system_engineer'
);

-- Learners: read only their own assignments
CREATE POLICY "Learners read own assignments" ON assignments FOR SELECT USING (
  get_my_role() = 'learner'
  AND student_id IN (SELECT id FROM students WHERE email = get_my_email())
);

-- Parents: read assignments for their linked children
CREATE POLICY "Parents read children assignments" ON assignments FOR SELECT USING (
  get_my_role() = 'parent'
  AND student_id IN (SELECT id FROM students WHERE parent_id = auth.uid())
);

-- ============================================================
-- 2. LESSONS — drop open policies, apply role-based
-- ============================================================
DROP POLICY IF EXISTS "lessons_select" ON lessons;
DROP POLICY IF EXISTS "lessons_insert" ON lessons;
DROP POLICY IF EXISTS "lessons_update" ON lessons;
DROP POLICY IF EXISTS "lessons_delete" ON lessons;
DROP POLICY IF EXISTS "Users read lessons" ON lessons;
DROP POLICY IF EXISTS "Admins manage lessons" ON lessons;
DROP POLICY IF EXISTS "Admins update lessons" ON lessons;
DROP POLICY IF EXISTS "Admins delete lessons" ON lessons;

-- All authenticated users in the school can read lessons
CREATE POLICY "Users read lessons" ON lessons FOR SELECT USING (
  course_id IN (
    SELECT id FROM courses WHERE school_id = get_my_school_id()
  )
  OR get_my_role() = 'system_engineer'
);

-- Only admins/teachers/system engineers can manage lessons
CREATE POLICY "Admins manage lessons" ON lessons FOR INSERT WITH CHECK (
  course_id IN (
    SELECT id FROM courses
    WHERE school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher')
  )
  OR get_my_role() = 'system_engineer'
);

CREATE POLICY "Admins update lessons" ON lessons FOR UPDATE USING (
  course_id IN (
    SELECT id FROM courses
    WHERE school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher')
  )
  OR get_my_role() = 'system_engineer'
);

CREATE POLICY "Admins delete lessons" ON lessons FOR DELETE USING (
  course_id IN (
    SELECT id FROM courses
    WHERE school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher')
  )
  OR get_my_role() = 'system_engineer'
);

-- ============================================================
-- 3. NOTIFICATIONS — drop open policies, apply role-based
-- ============================================================
DROP POLICY IF EXISTS "notifications_select" ON notifications;
DROP POLICY IF EXISTS "notifications_insert" ON notifications;
DROP POLICY IF EXISTS "notifications_update" ON notifications;
DROP POLICY IF EXISTS "notifications_delete" ON notifications;
DROP POLICY IF EXISTS "Users read own notifications" ON notifications;
DROP POLICY IF EXISTS "Admins insert notifications" ON notifications;
DROP POLICY IF EXISTS "Users update own notifications" ON notifications;
DROP POLICY IF EXISTS "Admins delete notifications" ON notifications;

-- Users see own notifications; admins see school's; SE sees all
CREATE POLICY "Users read own notifications" ON notifications FOR SELECT USING (
  user_id = auth.uid()
  OR (get_my_role() IN ('admin', 'teacher') AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Only admins/teachers/system can create notifications
CREATE POLICY "Admins insert notifications" ON notifications FOR INSERT WITH CHECK (
  (get_my_role() IN ('admin', 'teacher') AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Users can mark own as read; admins can update school's
CREATE POLICY "Users update own notifications" ON notifications FOR UPDATE USING (
  user_id = auth.uid()
  OR (get_my_role() IN ('admin', 'teacher') AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Admins can delete notifications in their school
CREATE POLICY "Admins delete notifications" ON notifications FOR DELETE USING (
  (get_my_role() IN ('admin', 'teacher') AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- ============================================================
-- 4. QUIZ QUESTIONS — drop open policies, apply role-based
-- ============================================================
DROP POLICY IF EXISTS "quiz_questions_select" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_insert" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_update" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_delete" ON quiz_questions;
DROP POLICY IF EXISTS "Users read quiz questions" ON quiz_questions;
DROP POLICY IF EXISTS "Admins manage quiz questions" ON quiz_questions;
DROP POLICY IF EXISTS "Admins update quiz questions" ON quiz_questions;
DROP POLICY IF EXISTS "Admins delete quiz questions" ON quiz_questions;

-- All users in the school can read quiz questions
CREATE POLICY "Users read quiz questions" ON quiz_questions FOR SELECT USING (
  course_id IN (
    SELECT id FROM courses WHERE school_id = get_my_school_id()
  )
  OR get_my_role() = 'system_engineer'
);

-- Only admins/teachers can manage quiz questions
CREATE POLICY "Admins manage quiz questions" ON quiz_questions FOR INSERT WITH CHECK (
  course_id IN (
    SELECT id FROM courses
    WHERE school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher')
  )
  OR get_my_role() = 'system_engineer'
);

CREATE POLICY "Admins update quiz questions" ON quiz_questions FOR UPDATE USING (
  course_id IN (
    SELECT id FROM courses
    WHERE school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher')
  )
  OR get_my_role() = 'system_engineer'
);

CREATE POLICY "Admins delete quiz questions" ON quiz_questions FOR DELETE USING (
  course_id IN (
    SELECT id FROM courses
    WHERE school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher')
  )
  OR get_my_role() = 'system_engineer'
);

-- ============================================================
-- 5. ACADEMIC RECORDS — drop open policies, apply role-based
-- ============================================================
DROP POLICY IF EXISTS "Read academic records" ON academic_records;
DROP POLICY IF EXISTS "Insert academic records" ON academic_records;
DROP POLICY IF EXISTS "Update academic records" ON academic_records;
DROP POLICY IF EXISTS "Delete academic records" ON academic_records;
DROP POLICY IF EXISTS "Admins manage academic records" ON academic_records;
DROP POLICY IF EXISTS "Teachers manage academic records" ON academic_records;
DROP POLICY IF EXISTS "Learners read own academic records" ON academic_records;
DROP POLICY IF EXISTS "Parents read children academic records" ON academic_records;

-- Admins & teachers: full CRUD for their school's records
CREATE POLICY "Admins manage academic records" ON academic_records FOR ALL USING (
  (school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher'))
  OR get_my_role() = 'system_engineer'
) WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher'))
  OR get_my_role() = 'system_engineer'
);

-- Learners: read only their own academic records
CREATE POLICY "Learners read own academic records" ON academic_records FOR SELECT USING (
  get_my_role() = 'learner'
  AND student_id IN (SELECT id FROM students WHERE email = get_my_email())
);

-- Parents: read their children's academic records
CREATE POLICY "Parents read children academic records" ON academic_records FOR SELECT USING (
  get_my_role() = 'parent'
  AND student_id IN (SELECT id FROM students WHERE parent_id = auth.uid())
);

-- ============================================================
-- 6. Also remove the "Allow full access to profiles" from
-- seed-system-engineer.sql approach (already in rls-policies.sql)
-- ============================================================
DROP POLICY IF EXISTS "Allow full access to profiles" ON profiles;

-- ============================================================
-- VERIFY: List all policies to confirm no USING(true) remain
-- ============================================================
-- Run this query after the migration to verify:
-- SELECT schemaname, tablename, policyname, permissive, cmd, qual
-- FROM pg_policies WHERE schemaname = 'public'
-- ORDER BY tablename, policyname;
