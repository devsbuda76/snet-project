-- Migration: Create school_applications table for public applications
-- Applicants fill out a form (no account needed), admins review & approve

CREATE TABLE IF NOT EXISTS school_applications (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),

  -- Student details (same as students table)
  name text NOT NULL,
  email text NOT NULL,
  grade text NOT NULL DEFAULT '',
  date_of_birth text DEFAULT '',
  gender text DEFAULT '' CHECK (gender IN ('', 'male', 'female', 'other')),
  id_number text DEFAULT '',
  phone text DEFAULT '',
  subjects text[] DEFAULT '{}',
  home_language text DEFAULT '',

  -- Parent / Guardian
  parent_name text DEFAULT '',
  parent_email text DEFAULT '',
  parent_phone text DEFAULT '',
  parent_relationship text DEFAULT '' CHECK (parent_relationship IN ('', 'mother', 'father', 'guardian', 'other')),

  -- Address & Medical
  address text DEFAULT '',
  city text DEFAULT '',
  province text DEFAULT '',
  postal_code text DEFAULT '',
  medical_aid text DEFAULT '',
  allergies text DEFAULT '',

  -- Supporting documents (Supabase Storage public URLs)
  doc_id_copy text DEFAULT '',
  doc_academic_records text DEFAULT '',
  doc_parent_id text DEFAULT '',
  doc_proof_of_address text DEFAULT '',
  doc_other text DEFAULT '',

  -- Metadata
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  rejection_reason text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE school_applications ENABLE ROW LEVEL SECURITY;

-- Anyone can insert (public application form — no auth required)
CREATE POLICY "applications_insert" ON school_applications FOR INSERT
  WITH CHECK (true);

-- Admins can read applications for their school; system_engineer reads all
CREATE POLICY "applications_select" ON school_applications FOR SELECT USING (
  (get_my_role() = 'admin' AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Public can look up their own application by id_number (for tracking)
CREATE POLICY "applications_track_by_id_number" ON school_applications FOR SELECT
  USING (id_number IS NOT NULL AND id_number != '');

-- Admins can update (approve/reject) for their school
CREATE POLICY "applications_update" ON school_applications FOR UPDATE USING (
  (get_my_role() = 'admin' AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Only system_engineer can delete
CREATE POLICY "applications_delete" ON school_applications FOR DELETE USING (
  get_my_role() = 'system_engineer'
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_applications_school_id ON school_applications(school_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON school_applications(status);
CREATE INDEX IF NOT EXISTS idx_applications_created_at ON school_applications(created_at DESC);

-- Enable realtime
ALTER TABLE school_applications REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE school_applications;

-- ─── Storage bucket for application documents ─────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('application-docs', 'application-docs', true)
ON CONFLICT (id) DO NOTHING;

-- Allow anyone to upload to application-docs (public application form)
CREATE POLICY "application_docs_insert" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'application-docs');

-- Allow anyone to read application docs
CREATE POLICY "application_docs_select" ON storage.objects FOR SELECT
  USING (bucket_id = 'application-docs');

-- Only admins / system_engineer can delete application docs
CREATE POLICY "application_docs_delete" ON storage.objects FOR DELETE
  USING (
    bucket_id = 'application-docs'
    AND (get_my_role() = 'admin' OR get_my_role() = 'system_engineer')
  );
