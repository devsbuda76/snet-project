-- ============================================================
-- Fix: Strict Admin School Isolation
-- Run this in Supabase SQL Editor AFTER add-delete-policies.sql
-- 
-- Purpose: Ensure admins from different schools CANNOT see
-- each other's data at all. Only same-school data accessible.
-- ============================================================

-- ============================================================
-- Drop ALL existing policies (comprehensive cleanup)
-- ============================================================
-- Students
DROP POLICY IF EXISTS "School isolation for students" ON students;
DROP POLICY IF EXISTS "Admins manage own school students" ON students;
DROP POLICY IF EXISTS "Teachers manage own school students" ON students;
DROP POLICY IF EXISTS "Learners see own student record" ON students;
DROP POLICY IF EXISTS "Parents see linked student children" ON students;

-- Teachers
DROP POLICY IF EXISTS "School isolation for teachers" ON teachers;
DROP POLICY IF EXISTS "Admins manage own school teachers" ON teachers;
DROP POLICY IF EXISTS "Teachers see own record" ON teachers;

-- Courses
DROP POLICY IF EXISTS "School isolation for courses" ON courses;
DROP POLICY IF EXISTS "Admins manage own school courses" ON courses;
DROP POLICY IF EXISTS "Teachers access own school courses" ON courses;

-- Announcements
DROP POLICY IF EXISTS "School isolation for announcements" ON announcements;
DROP POLICY IF EXISTS "Admins manage own school announcements" ON announcements;
DROP POLICY IF EXISTS "Teachers post school announcements" ON announcements;
DROP POLICY IF EXISTS "Users see own school announcements" ON announcements;

-- Payments
DROP POLICY IF EXISTS "School isolation for payments" ON payments;
DROP POLICY IF EXISTS "Admins manage own school payments" ON payments;
DROP POLICY IF EXISTS "Users see own school payments" ON payments;

-- ============================================================
-- Now recreate all policies
-- ============================================================

-- ============================================================
-- STUDENTS — strict school isolation
-- ============================================================
-- Admins see/manage only their school's students
CREATE POLICY "Admins manage own school students"
  ON students FOR ALL
  USING (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  );

-- Teachers see/manage only their school's students
CREATE POLICY "Teachers manage own school students"
  ON students FOR ALL
  USING (
    (school_id = get_my_school_id() AND get_my_role() = 'teacher')
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    (school_id = get_my_school_id() AND get_my_role() = 'teacher')
    OR get_my_role() = 'system_engineer'
  );

-- Learners see their own record only
CREATE POLICY "Learners see own student record"
  ON students FOR SELECT
  USING (
    id = auth.uid() OR get_my_role() = 'system_engineer'
  );

-- Parents see their linked children only
CREATE POLICY "Parents see linked student children"
  ON students FOR SELECT
  USING (
    parent_id = auth.uid()
    OR get_my_role() = 'system_engineer'
  );

-- ============================================================
-- TEACHERS — strict school isolation
-- ============================================================
-- Admins see/manage only their school's teachers
CREATE POLICY "Admins manage own school teachers"
  ON teachers FOR ALL
  USING (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  );

-- Teachers see their own record
CREATE POLICY "Teachers see own record"
  ON teachers FOR SELECT
  USING (
    id = auth.uid() OR get_my_role() = 'system_engineer'
  );

-- ============================================================
-- COURSES — strict school isolation
-- ============================================================
-- Admins see/manage only their school's courses
CREATE POLICY "Admins manage own school courses"
  ON courses FOR ALL
  USING (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  );

-- Teachers see/manage their school's courses
CREATE POLICY "Teachers access own school courses"
  ON courses FOR ALL
  USING (
    (school_id = get_my_school_id() AND get_my_role() = 'teacher')
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    (school_id = get_my_school_id() AND get_my_role() = 'teacher')
    OR get_my_role() = 'system_engineer'
  );

-- ============================================================
-- ANNOUNCEMENTS — strict school isolation
-- ============================================================
-- Admins see/manage only their school's announcements
CREATE POLICY "Admins manage own school announcements"
  ON announcements FOR ALL
  USING (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  );

-- Teachers create announcements for their school
CREATE POLICY "Teachers post school announcements"
  ON announcements FOR INSERT
  WITH CHECK (
    (school_id = get_my_school_id() AND get_my_role() = 'teacher')
    OR get_my_role() = 'system_engineer'
  );

-- Learners/Parents see announcements from their school
CREATE POLICY "Users see own school announcements"
  ON announcements FOR SELECT
  USING (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  );

-- ============================================================
-- PAYMENTS — strict school isolation
-- ============================================================
-- Admins see/manage only their school's payments
CREATE POLICY "Admins manage own school payments"
  ON payments FOR ALL
  USING (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  );

-- Students/Parents see payments for their school
CREATE POLICY "Users see own school payments"
  ON payments FOR SELECT
  USING (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  );

-- ============================================================
-- PROFILES — only system engineers can read/update profiles
-- ============================================================
DROP POLICY IF EXISTS "Admins read school profiles" ON profiles;
DROP POLICY IF EXISTS "Admins update school profiles" ON profiles;
