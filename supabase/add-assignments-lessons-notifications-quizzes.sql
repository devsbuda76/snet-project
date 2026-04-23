-- Migration: Add assignments, lessons, notifications, quiz_questions tables
-- Run this in the Supabase SQL Editor

-- 1. ASSIGNMENTS (linked to students and courses)
CREATE TABLE IF NOT EXISTS assignments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id),
  student_id uuid REFERENCES students(id) ON DELETE CASCADE,
  title text NOT NULL,
  course text NOT NULL DEFAULT '',
  due_date text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'graded')),
  grade numeric,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;
-- Proper RLS policies are applied by lock-down-open-policies.sql

-- 2. LESSONS (linked to courses)
CREATE TABLE IF NOT EXISTS lessons (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id uuid REFERENCES courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  duration text NOT NULL DEFAULT '',
  completed boolean NOT NULL DEFAULT false,
  type text NOT NULL DEFAULT 'video' CHECK (type IN ('video', 'reading', 'quiz')),
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
-- Proper RLS policies are applied by lock-down-open-policies.sql

-- 3. NOTIFICATIONS (linked to user profiles)
CREATE TABLE IF NOT EXISTS notifications (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  time text NOT NULL DEFAULT '',
  read boolean NOT NULL DEFAULT false,
  type text NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'warning', 'success')),
  created_at timestamptz DEFAULT now()
);
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
-- Proper RLS policies are applied by lock-down-open-policies.sql

-- 4. QUIZ QUESTIONS (linked to courses)
CREATE TABLE IF NOT EXISTS quiz_questions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id uuid REFERENCES courses(id) ON DELETE CASCADE,
  question text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]',
  correct_answer int NOT NULL DEFAULT 0,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE quiz_questions ENABLE ROW LEVEL SECURITY;
-- Proper RLS policies are applied by lock-down-open-policies.sql
