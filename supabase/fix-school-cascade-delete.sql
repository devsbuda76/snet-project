-- ============================================================
-- Migration: Allow school deletion by cascading school_id FKs
-- Run this in Supabase SQL Editor
-- ============================================================

-- Drop and re-add foreign keys with ON DELETE CASCADE

-- PROFILES
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_school_id_fkey;
ALTER TABLE profiles ADD CONSTRAINT profiles_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL;

-- STUDENTS
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_school_id_fkey;
ALTER TABLE students ADD CONSTRAINT students_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;

-- TEACHERS
ALTER TABLE teachers DROP CONSTRAINT IF EXISTS teachers_school_id_fkey;
ALTER TABLE teachers ADD CONSTRAINT teachers_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;

-- COURSES
ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_school_id_fkey;
ALTER TABLE courses ADD CONSTRAINT courses_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;

-- ANNOUNCEMENTS
ALTER TABLE announcements DROP CONSTRAINT IF EXISTS announcements_school_id_fkey;
ALTER TABLE announcements ADD CONSTRAINT announcements_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;

-- PAYMENTS
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_school_id_fkey;
ALTER TABLE payments ADD CONSTRAINT payments_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;

-- MESSAGES
ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_school_id_fkey;
ALTER TABLE messages ADD CONSTRAINT messages_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;

-- ASSIGNMENTS
ALTER TABLE assignments DROP CONSTRAINT IF EXISTS assignments_school_id_fkey;
ALTER TABLE assignments ADD CONSTRAINT assignments_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;

-- NOTIFICATIONS
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_school_id_fkey;
ALTER TABLE notifications ADD CONSTRAINT notifications_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;
