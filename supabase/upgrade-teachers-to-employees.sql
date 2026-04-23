-- ============================================================
-- Snet Learning Hub — Upgrade teachers table to Employee Management
-- Run in Supabase SQL Editor
-- ============================================================

-- Add employee_type column (non-destructive — defaults to 'teacher' so existing records stay valid)
ALTER TABLE teachers
  ADD COLUMN IF NOT EXISTS employee_type text NOT NULL DEFAULT 'teacher'
    CHECK (employee_type IN ('teacher','admin','support','principal','counselor','librarian','security','maintenance','other'));

-- Add department column
ALTER TABLE teachers
  ADD COLUMN IF NOT EXISTS department text DEFAULT '';

-- Update existing rows so they keep the 'teacher' type
UPDATE teachers SET employee_type = 'teacher' WHERE employee_type IS NULL OR employee_type = '';

-- Index for filtering by employee type
CREATE INDEX IF NOT EXISTS idx_teachers_employee_type ON teachers(employee_type);
