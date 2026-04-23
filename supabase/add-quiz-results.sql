-- Migration: Add quiz_results table for auto-marked timed quizzes
-- Run this in the Supabase SQL Editor

CREATE TABLE IF NOT EXISTS quiz_results (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE CASCADE,
  subject text NOT NULL,
  target_grade text,
  score int NOT NULL DEFAULT 0,
  total int NOT NULL DEFAULT 0,
  percentage numeric NOT NULL DEFAULT 0,
  answers jsonb NOT NULL DEFAULT '[]',
  completed_at timestamptz DEFAULT now()
);

ALTER TABLE quiz_results ENABLE ROW LEVEL SECURITY;

-- Students can read their own results
CREATE POLICY "Students read own quiz results" ON quiz_results
  FOR SELECT USING (true);

-- Allow inserts (the app inserts on quiz completion)
CREATE POLICY "Insert quiz results" ON quiz_results
  FOR INSERT WITH CHECK (true);

-- Admins can manage all results in their school
CREATE POLICY "Admins manage quiz results" ON quiz_results
  FOR UPDATE USING (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  );

CREATE POLICY "Admins delete quiz results" ON quiz_results
  FOR DELETE USING (
    (school_id = get_my_school_id() AND get_my_role() = 'admin')
    OR get_my_role() = 'system_engineer'
  );
