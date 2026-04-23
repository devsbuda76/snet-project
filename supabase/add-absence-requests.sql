-- Absence Requests — parents submit, admin/teacher approve
-- Run in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS absence_requests (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  parent_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text NOT NULL,
  supporting_docs text DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  review_notes text DEFAULT '',
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index for fast queries
CREATE INDEX IF NOT EXISTS idx_absence_requests_school ON absence_requests(school_id);
CREATE INDEX IF NOT EXISTS idx_absence_requests_student ON absence_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_absence_requests_parent ON absence_requests(parent_id);
CREATE INDEX IF NOT EXISTS idx_absence_requests_status ON absence_requests(status);

-- RLS
ALTER TABLE absence_requests ENABLE ROW LEVEL SECURITY;

-- Parents can view & create their own children's requests
CREATE POLICY absence_requests_parent_select ON absence_requests FOR SELECT TO authenticated
  USING (parent_id = auth.uid());

CREATE POLICY absence_requests_parent_insert ON absence_requests FOR INSERT TO authenticated
  WITH CHECK (parent_id = auth.uid());

-- Admin & teacher can view all for their school
CREATE POLICY absence_requests_staff_select ON absence_requests FOR SELECT TO authenticated
  USING (
    school_id IN (
      SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'teacher', 'system_engineer')
    )
  );

-- Admin & teacher can update (approve/reject)
CREATE POLICY absence_requests_staff_update ON absence_requests FOR UPDATE TO authenticated
  USING (
    school_id IN (
      SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'teacher', 'system_engineer')
    )
  );

-- System engineer full access
CREATE POLICY absence_requests_se_all ON absence_requests FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

-- Enable realtime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'absence_requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE absence_requests;
  END IF;
END $$;
