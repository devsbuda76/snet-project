-- Migration: Upgrade assignments to be grade-based (mass) with file attachments
-- Run this in the Supabase SQL Editor

-- 1. Add new columns for grade-based targeting and file attachments
ALTER TABLE assignments
  ADD COLUMN IF NOT EXISTS target_grade text,
  ADD COLUMN IF NOT EXISTS term text,
  ADD COLUMN IF NOT EXISTS attachment_url text,
  ADD COLUMN IF NOT EXISTS attachment_name text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS total_marks numeric;

-- 2. Make student_id nullable (assignments are now per grade, not per student)
ALTER TABLE assignments ALTER COLUMN student_id DROP NOT NULL;

-- 3. Create a storage bucket for assignment attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('assignments', 'assignments', true)
ON CONFLICT (id) DO NOTHING;

-- 4. Storage policies for the assignments bucket
CREATE POLICY "assignments_storage_select" ON storage.objects
  FOR SELECT USING (bucket_id = 'assignments');

CREATE POLICY "assignments_storage_insert" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'assignments');

CREATE POLICY "assignments_storage_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'assignments');

CREATE POLICY "assignments_storage_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'assignments');
