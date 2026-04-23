-- ============================================================
-- Fix: Add school_id to tvet_enrolments & wil_log_entries
-- These tables were missing school_id, causing 400 errors
-- when the frontend filters by school_id.
-- Run in Supabase SQL Editor AFTER add-tvet-wil.sql
-- ============================================================

-- Add school_id column to tvet_enrolments
ALTER TABLE tvet_enrolments
  ADD COLUMN IF NOT EXISTS school_id uuid REFERENCES schools(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_tvet_enrolments_school ON tvet_enrolments(school_id);

-- Add school_id column to wil_log_entries
ALTER TABLE wil_log_entries
  ADD COLUMN IF NOT EXISTS school_id uuid REFERENCES schools(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_wil_log_entries_school ON wil_log_entries(school_id);

-- Update existing rows: backfill school_id from parent tables
UPDATE tvet_enrolments te
SET school_id = tp.school_id
FROM tvet_programmes tp
WHERE te.programme_id = tp.id
  AND te.school_id IS NULL;

UPDATE wil_log_entries wle
SET school_id = wp.school_id
FROM wil_placements wp
WHERE wle.placement_id = wp.id
  AND wle.school_id IS NULL;
