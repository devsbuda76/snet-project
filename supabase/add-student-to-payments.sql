-- Migration: Link payments to students
-- Run this in the Supabase SQL Editor if you already have the payments table

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS student_id uuid REFERENCES students(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS student_name text DEFAULT '';
