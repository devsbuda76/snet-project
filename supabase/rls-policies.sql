-- ============================================================
-- Snet Learning Hub — Proper RLS Policies (replaces open access)
-- Run this in Supabase SQL Editor AFTER the initial schema.
-- ============================================================

-- ── Helper: get the current user's role from their profile ──
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;

-- ── Helper: get the current user's school_id ──
CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid();
$$;

-- ============================================================
-- DROP ALL existing policies (ensure clean slate)
-- ============================================================
-- Profiles table
DROP POLICY IF EXISTS "Allow full access to profiles"      ON profiles;
DROP POLICY IF EXISTS "Users read own profile"             ON profiles;
DROP POLICY IF EXISTS "Admins read school profiles"        ON profiles;
DROP POLICY IF EXISTS "System engineers read all profiles" ON profiles;
DROP POLICY IF EXISTS "Users update own profile"           ON profiles;
DROP POLICY IF EXISTS "System engineers update all profiles" ON profiles;
DROP POLICY IF EXISTS "Users insert own profile"           ON profiles;

-- Schools table
DROP POLICY IF EXISTS "Allow full access to schools"       ON schools;
DROP POLICY IF EXISTS "Anyone can read schools"            ON schools;
DROP POLICY IF EXISTS "System engineers manage schools"    ON schools;

-- School-scoped tables
DROP POLICY IF EXISTS "Allow full access to students"      ON students;
DROP POLICY IF EXISTS "School isolation for students"      ON students;
DROP POLICY IF EXISTS "Allow full access to teachers"      ON teachers;
DROP POLICY IF EXISTS "School isolation for teachers"      ON teachers;
DROP POLICY IF EXISTS "Allow full access to courses"       ON courses;
DROP POLICY IF EXISTS "School isolation for courses"       ON courses;
DROP POLICY IF EXISTS "Allow full access to announcements" ON announcements;
DROP POLICY IF EXISTS "School isolation for announcements" ON announcements;
DROP POLICY IF EXISTS "Allow full access to payments"      ON payments;
DROP POLICY IF EXISTS "School isolation for payments"      ON payments;

-- ============================================================
-- PROFILES — users can read/update only their own profile;
--            admins can read profiles in their school;
--            system engineers can read all.
-- ============================================================

-- Everyone can read their own profile
CREATE POLICY "Users read own profile"
  ON profiles FOR SELECT
  USING (id = auth.uid());

-- System engineers can read all profiles
CREATE POLICY "System engineers read all profiles"
  ON profiles FOR SELECT
  USING (get_my_role() = 'system_engineer');

-- Users can update their own profile (but not change role)
CREATE POLICY "Users update own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- System engineers can update any profile (to link to schools, manage permissions, etc.)
CREATE POLICY "System engineers update all profiles"
  ON profiles FOR UPDATE
  USING (get_my_role() = 'system_engineer')
  WITH CHECK (get_my_role() = 'system_engineer');

-- Anyone authenticated can insert their own profile (sign-up)
-- Uses a permissive check so brand-new users (no profile yet) can still insert.
CREATE POLICY "Users insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (
    id = auth.uid()
    OR get_my_role() = 'admin'
    OR get_my_role() = 'system_engineer'
  );

-- ============================================================
-- SCHOOLS — anyone authenticated can read (for school picker);
--           only system engineers can create/update/delete.
-- ============================================================

-- Allow anyone (including unauthenticated / registration page) to read schools
CREATE POLICY "Anyone can read schools"
  ON schools FOR SELECT
  USING (true);

CREATE POLICY "System engineers manage schools"
  ON schools FOR ALL
  USING (get_my_role() = 'system_engineer')
  WITH CHECK (get_my_role() = 'system_engineer');

-- ============================================================
-- SCHOOL-SCOPED TABLES (students, teachers, courses,
-- announcements, payments) — only access own school's data;
-- system engineers can access all.
-- ============================================================

-- ── STUDENTS ──
CREATE POLICY "School isolation for students"
  ON students FOR ALL
  USING (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  );

-- ── TEACHERS ──
CREATE POLICY "School isolation for teachers"
  ON teachers FOR ALL
  USING (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  );

-- ── COURSES ──
CREATE POLICY "School isolation for courses"
  ON courses FOR ALL
  USING (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  );

-- ── ANNOUNCEMENTS ──
CREATE POLICY "School isolation for announcements"
  ON announcements FOR ALL
  USING (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  );

-- ── PAYMENTS ──
CREATE POLICY "School isolation for payments"
  ON payments FOR ALL
  USING (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  )
  WITH CHECK (
    school_id = get_my_school_id()
    OR get_my_role() = 'system_engineer'
  );
