-- Migration: Add Teacher Role Permissions
-- Run this separately to enable teacher access to assignments, quizzes, and announcements
-- Execute in Supabase SQL Editor or via CLI: npx supabase db sql < add-teacher-role-permissions.sql

-- =====================================================
-- TEACHER ROLE PERMISSIONS MIGRATION
-- =====================================================

-- 1. Update assignments policy to allow teachers
DROP POLICY IF EXISTS "Admins manage school assignments" ON assignments;
CREATE POLICY "Admins and teachers manage school assignments" ON assignments FOR ALL USING (
  (school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher'))
  OR get_my_role() = 'system_engineer'
) WITH CHECK (
  (school_id = get_my_school_id() AND get_my_role() IN ('admin', 'teacher'))
  OR get_my_role() = 'system_engineer'
);

-- 2. Update quiz_questions policy to allow teachers
DROP POLICY IF EXISTS "quiz_questions_select" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_insert" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_update" ON quiz_questions;
DROP POLICY IF EXISTS "quiz_questions_delete" ON quiz_questions;

CREATE POLICY "Teachers and admins manage quiz questions" ON quiz_questions FOR ALL USING (
  get_my_role() IN ('admin', 'teacher') OR get_my_role() = 'system_engineer'
) WITH CHECK (
  get_my_role() IN ('admin', 'teacher') OR get_my_role() = 'system_engineer'
);

-- 3. Update announcements policy to allow teachers to read
DROP POLICY IF EXISTS "Users read school announcements" ON announcements;
CREATE POLICY "Users read school announcements" ON announcements FOR SELECT USING (
  school_id = get_my_school_id()
  AND get_my_role() IN ('parent', 'learner', 'teacher', 'admin')
);

-- 4. Ensure teachers can access academic_records (marks) - already open policies
-- Academic records already allow full access, which is correct for teachers

-- 5. Optional: Add teacher-specific policies for other tables if needed
-- Teachers should be able to read courses in their school
DROP POLICY IF EXISTS "School isolation for courses" ON courses;
CREATE POLICY "School isolation for courses" ON courses FOR SELECT USING (
  school_id = get_my_school_id()
  OR get_my_role() = 'system_engineer'
);

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Teacher role permissions migration completed successfully!';
  RAISE NOTICE 'Teachers can now access: assignments, quiz questions, announcements, courses, and academic records';
END $$;