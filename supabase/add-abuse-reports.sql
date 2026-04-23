-- Migration: Create abuse_reports table for student abuse/bullying reporting
-- Students can report incidents; admins & parents can view them

CREATE TABLE IF NOT EXISTS abuse_reports (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  student_name text NOT NULL DEFAULT '',

  -- Report details
  report_type text NOT NULL CHECK (report_type IN ('bullying', 'physical_abuse', 'verbal_abuse', 'cyberbullying', 'sexual_harassment', 'discrimination', 'other')),
  description text NOT NULL,
  location text DEFAULT '',
  date_of_incident text DEFAULT '',
  persons_involved text DEFAULT '',
  anonymous boolean DEFAULT false,

  -- Status tracking
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'investigating', 'resolved', 'dismissed')),
  admin_notes text DEFAULT '',
  resolved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,

  created_at timestamptz DEFAULT now()
);

ALTER TABLE abuse_reports ENABLE ROW LEVEL SECURITY;

-- Students can insert reports for their own school; system_engineer can insert any
CREATE POLICY "abuse_reports_insert" ON abuse_reports FOR INSERT
  WITH CHECK (
    (student_id = auth.uid() AND school_id = get_my_school_id())
    OR get_my_role() = 'system_engineer'
  );

-- Students can read their own reports
CREATE POLICY "abuse_reports_student_select" ON abuse_reports FOR SELECT
  USING (student_id = auth.uid());

-- Parents can read reports for their linked children (bridge through email)
CREATE POLICY "abuse_reports_parent_select" ON abuse_reports FOR SELECT
  USING (
    get_my_role() = 'parent'
    AND student_id IN (
      SELECT p.id FROM profiles p
      INNER JOIN students s ON s.email = p.email
      WHERE s.parent_id = auth.uid()
    )
  );

-- Admins can read all reports for their school; system_engineer reads all
CREATE POLICY "abuse_reports_admin_select" ON abuse_reports FOR SELECT
  USING (
    (get_my_role() = 'admin' AND school_id = get_my_school_id())
    OR get_my_role() = 'system_engineer'
  );

-- Admins can update reports (change status, add notes)
CREATE POLICY "abuse_reports_admin_update" ON abuse_reports FOR UPDATE
  USING (
    (get_my_role() = 'admin' AND school_id = get_my_school_id())
    OR get_my_role() = 'system_engineer'
  );

-- Only system_engineer can delete
CREATE POLICY "abuse_reports_delete" ON abuse_reports FOR DELETE
  USING (get_my_role() = 'system_engineer');

-- Indexes
CREATE INDEX IF NOT EXISTS idx_abuse_reports_school_id ON abuse_reports(school_id);
CREATE INDEX IF NOT EXISTS idx_abuse_reports_student_id ON abuse_reports(student_id);
CREATE INDEX IF NOT EXISTS idx_abuse_reports_status ON abuse_reports(status);
CREATE INDEX IF NOT EXISTS idx_abuse_reports_created_at ON abuse_reports(created_at DESC);

-- Enable realtime
ALTER TABLE abuse_reports REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE abuse_reports;
