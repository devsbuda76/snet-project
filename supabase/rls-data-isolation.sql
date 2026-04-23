-- ============================================================
-- Snet Learning Hub — Proper Data Isolation RLS
-- Run this in Supabase SQL Editor AFTER rls-policies.sql
-- 
-- Ensures: users only see their own data.
-- System engineers bypass all restrictions.
-- Admins see everything within their school.
-- Parents see only their linked children's data.
-- Learners see only their own data.
-- ============================================================

-- ── Helpers (idempotent) ──
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_email()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT email FROM profiles WHERE id = auth.uid();
$$;

-- ============================================================
-- 1. STUDENTS — role-based isolation within school
-- ============================================================
DROP POLICY IF EXISTS "School isolation for students" ON students;
DROP POLICY IF EXISTS "Admins manage school students" ON students;
DROP POLICY IF EXISTS "Parents read own children" ON students;
DROP POLICY IF EXISTS "Learners read own record" ON students;

-- Admins see all students in their school
CREATE POLICY "Admins manage school students" ON students FOR ALL USING (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
) WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
);

-- Parents see only their own children
CREATE POLICY "Parents read own children" ON students FOR SELECT USING (
  parent_id = auth.uid()
  AND get_my_role() = 'parent'
);

-- Learners see only their own student record
CREATE POLICY "Learners read own record" ON students FOR SELECT USING (
  email = get_my_email()
  AND get_my_role() = 'learner'
);

-- ============================================================
-- 3. TEACHERS — school-scoped, read-only for non-admins
-- ============================================================
DROP POLICY IF EXISTS "School isolation for teachers" ON teachers;
DROP POLICY IF EXISTS "Admins manage school teachers" ON teachers;
DROP POLICY IF EXISTS "Users read school teachers" ON teachers;

-- Admins manage teachers in their school
CREATE POLICY "Admins manage school teachers" ON teachers FOR ALL USING (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
) WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
);

-- Parents and learners can read teachers in their school (for display)
CREATE POLICY "Users read school teachers" ON teachers FOR SELECT USING (
  school_id = get_my_school_id()
  AND get_my_role() IN ('parent', 'learner')
);

-- ============================================================
-- 4. COURSES — school-scoped, readable by all users in school
-- ============================================================
DROP POLICY IF EXISTS "School isolation for courses" ON courses;
DROP POLICY IF EXISTS "Admins manage school courses" ON courses;
DROP POLICY IF EXISTS "Users read school courses" ON courses;

-- Admins manage courses
CREATE POLICY "Admins manage school courses" ON courses FOR ALL USING (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
) WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
);

-- All users can view courses in their school
CREATE POLICY "Users read school courses" ON courses FOR SELECT USING (
  school_id = get_my_school_id()
  AND get_my_role() IN ('parent', 'learner')
);

-- ============================================================
-- 5. ANNOUNCEMENTS — school-scoped, readable by all in school
-- ============================================================
DROP POLICY IF EXISTS "School isolation for announcements" ON announcements;
DROP POLICY IF EXISTS "Admins manage school announcements" ON announcements;
DROP POLICY IF EXISTS "Users read school announcements" ON announcements;

-- Admins manage announcements
CREATE POLICY "Admins manage school announcements" ON announcements FOR ALL USING (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
) WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
);

-- All users can read announcements in their school
CREATE POLICY "Users read school announcements" ON announcements FOR SELECT USING (
  school_id = get_my_school_id()
  AND get_my_role() IN ('parent', 'learner')
);

-- ============================================================
-- 6. PAYMENTS — user-level isolation
-- ============================================================
DROP POLICY IF EXISTS "School isolation for payments" ON payments;
DROP POLICY IF EXISTS "Admins manage school payments" ON payments;
DROP POLICY IF EXISTS "Parents read own payments" ON payments;
DROP POLICY IF EXISTS "Learners read own payments" ON payments;

-- Admins manage payments in their school
CREATE POLICY "Admins manage school payments" ON payments FOR ALL USING (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
) WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
);

-- Parents see only payments linked to their children
CREATE POLICY "Parents read own payments" ON payments FOR SELECT USING (
  get_my_role() = 'parent'
  AND student_id IN (SELECT id FROM students WHERE parent_id = auth.uid())
);

-- Learners see only payments linked to their student record
CREATE POLICY "Learners read own payments" ON payments FOR SELECT USING (
  get_my_role() = 'learner'
  AND student_id IN (SELECT id FROM students WHERE email = get_my_email())
);

-- ============================================================
-- 7. ASSIGNMENTS — user-level isolation
-- ============================================================
DROP POLICY IF EXISTS "assignments_select" ON assignments;
DROP POLICY IF EXISTS "assignments_insert" ON assignments;
DROP POLICY IF EXISTS "assignments_update" ON assignments;
DROP POLICY IF EXISTS "assignments_delete" ON assignments;
DROP POLICY IF EXISTS "Admins manage school assignments" ON assignments;
DROP POLICY IF EXISTS "Learners read own assignments" ON assignments;
DROP POLICY IF EXISTS "Parents read children assignments" ON assignments;

-- Admins manage assignments in their school
CREATE POLICY "Admins manage school assignments" ON assignments FOR ALL USING (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
) WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() = 'admin')
  OR get_my_role() = 'system_engineer'
);

-- Learners see only their own assignments
CREATE POLICY "Learners read own assignments" ON assignments FOR SELECT USING (
  get_my_role() = 'learner'
  AND student_id IN (SELECT id FROM students WHERE email = get_my_email())
);

-- Parents see assignments for their children
CREATE POLICY "Parents read children assignments" ON assignments FOR SELECT USING (
  get_my_role() = 'parent'
  AND student_id IN (SELECT id FROM students WHERE parent_id = auth.uid())
);

-- ============================================================
-- 8. NOTIFICATIONS — user-level isolation
-- ============================================================
DROP POLICY IF EXISTS "notifications_select" ON notifications;
DROP POLICY IF EXISTS "notifications_insert" ON notifications;
DROP POLICY IF EXISTS "notifications_update" ON notifications;
DROP POLICY IF EXISTS "notifications_delete" ON notifications;
DROP POLICY IF EXISTS "Users read own notifications" ON notifications;
DROP POLICY IF EXISTS "Admins insert notifications" ON notifications;
DROP POLICY IF EXISTS "Users update own notifications" ON notifications;
DROP POLICY IF EXISTS "Admins delete notifications" ON notifications;

-- Users see only their own notifications
CREATE POLICY "Users read own notifications" ON notifications FOR SELECT USING (
  user_id = auth.uid()
  OR (get_my_role() = 'admin' AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Only admins/system can insert notifications
CREATE POLICY "Admins insert notifications" ON notifications FOR INSERT WITH CHECK (
  (get_my_role() = 'admin' AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Users can update their own (mark as read); admins can update school's
CREATE POLICY "Users update own notifications" ON notifications FOR UPDATE USING (
  user_id = auth.uid()
  OR (get_my_role() = 'admin' AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Admins can delete notifications in their school
CREATE POLICY "Admins delete notifications" ON notifications FOR DELETE USING (
  (get_my_role() = 'admin' AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- ============================================================
-- 9. LESSONS — follows course visibility (school-level)
-- ============================================================
DROP POLICY IF EXISTS "lessons_select" ON lessons;
DROP POLICY IF EXISTS "lessons_insert" ON lessons;
DROP POLICY IF EXISTS "lessons_update" ON lessons;
DROP POLICY IF EXISTS "lessons_delete" ON lessons;
DROP POLICY IF EXISTS "Users read lessons" ON lessons;
DROP POLICY IF EXISTS "Admins manage lessons" ON lessons;
DROP POLICY IF EXISTS "Admins update lessons" ON lessons;
DROP POLICY IF EXISTS "Admins delete lessons" ON lessons;

-- Anyone in the school can read lessons (through course access)
CREATE POLICY "Users read lessons" ON lessons FOR SELECT USING (
  course_id IN (
    SELECT id FROM courses
    WHERE school_id = get_my_school_id()
       OR get_my_role() = 'system_engineer'
  )
);

-- Only admins/system can manage lessons
CREATE POLICY "Admins manage lessons" ON lessons FOR INSERT WITH CHECK (
  course_id IN (
    SELECT id FROM courses
    WHERE (school_id = get_my_school_id() AND get_my_role() = 'admin')
       OR get_my_role() = 'system_engineer'
  )
);
CREATE POLICY "Admins update lessons" ON lessons FOR UPDATE USING (
  course_id IN (
    SELECT id FROM courses
    WHERE (school_id = get_my_school_id() AND get_my_role() = 'admin')
       OR get_my_role() = 'system_engineer'
  )
);
CREATE POLICY "Admins delete lessons" ON lessons FOR DELETE USING (
  course_id IN (
    SELECT id FROM courses
    WHERE (school_id = get_my_school_id() AND get_my_role() = 'admin')
       OR get_my_role() = 'system_engineer'
  )
);

-- ============================================================
-- 10. QUIZ QUESTIONS — follows course visibility (school-level)
-- ============================================================
DROP POLICY IF EXISTS "quiz_questions_select" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_insert" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_update" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_delete" ON quiz_questions;
DROP POLICY IF EXISTS "Users read quiz questions" ON quiz_questions;
DROP POLICY IF EXISTS "Admins manage quiz questions" ON quiz_questions;
DROP POLICY IF EXISTS "Admins update quiz questions" ON quiz_questions;
DROP POLICY IF EXISTS "Admins delete quiz questions" ON quiz_questions;

-- Anyone in the school can read quiz questions (through course access)
CREATE POLICY "Users read quiz questions" ON quiz_questions FOR SELECT USING (
  course_id IN (
    SELECT id FROM courses
    WHERE school_id = get_my_school_id()
       OR get_my_role() = 'system_engineer'
  )
);

-- Only admins/system can manage quiz questions
CREATE POLICY "Admins manage quiz questions" ON quiz_questions FOR INSERT WITH CHECK (
  course_id IN (
    SELECT id FROM courses
    WHERE (school_id = get_my_school_id() AND get_my_role() = 'admin')
       OR get_my_role() = 'system_engineer'
  )
);
CREATE POLICY "Admins update quiz questions" ON quiz_questions FOR UPDATE USING (
  course_id IN (
    SELECT id FROM courses
    WHERE (school_id = get_my_school_id() AND get_my_role() = 'admin')
       OR get_my_role() = 'system_engineer'
  )
);
CREATE POLICY "Admins delete quiz questions" ON quiz_questions FOR DELETE USING (
  course_id IN (
    SELECT id FROM courses
    WHERE (school_id = get_my_school_id() AND get_my_role() = 'admin')
       OR get_my_role() = 'system_engineer'
  )
);
