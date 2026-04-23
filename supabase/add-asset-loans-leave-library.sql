-- Asset / device lending tracker
-- Run in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS asset_loans (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id uuid NOT NULL,
  asset_name text NOT NULL,
  asset_type text NOT NULL CHECK (asset_type IN ('textbook','tablet','laptop','calculator','lab_equipment','sports_equipment','other')),
  serial_number text DEFAULT '',
  borrowed_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  returned_date date,
  condition_out text DEFAULT 'good' CHECK (condition_out IN ('new','good','fair','damaged')),
  condition_in text CHECK (condition_in IN ('good','fair','damaged','lost')),
  notes text DEFAULT '',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_asset_loans_school ON asset_loans(school_id);
CREATE INDEX IF NOT EXISTS idx_asset_loans_student ON asset_loans(student_id);

ALTER TABLE asset_loans ENABLE ROW LEVEL SECURITY;

CREATE POLICY asset_loans_admin_all ON asset_loans FOR ALL TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

CREATE POLICY asset_loans_se_all ON asset_loans FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

-- Staff leave management
CREATE TABLE IF NOT EXISTS staff_leave (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  teacher_id uuid NOT NULL,
  leave_type text NOT NULL CHECK (leave_type IN ('sick','annual','family','study','unpaid','maternity','paternity','other')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text DEFAULT '',
  status text DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  substitute_id uuid,
  reviewed_by uuid REFERENCES auth.users(id),
  review_notes text DEFAULT '',
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_staff_leave_school ON staff_leave(school_id);
CREATE INDEX IF NOT EXISTS idx_staff_leave_teacher ON staff_leave(teacher_id);

ALTER TABLE staff_leave ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_leave_admin_all ON staff_leave FOR ALL TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY staff_leave_se_all ON staff_leave FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

-- Teachers can view/insert their own leave
CREATE POLICY staff_leave_teacher_select ON staff_leave FOR SELECT TO authenticated
  USING (
    teacher_id::text = (SELECT id::text FROM profiles WHERE id = auth.uid() AND role = 'teacher')
    OR school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'teacher')
  );

CREATE POLICY staff_leave_teacher_insert ON staff_leave FOR INSERT TO authenticated
  WITH CHECK (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

-- Digital library
CREATE TABLE IF NOT EXISTS digital_library (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  category text NOT NULL CHECK (category IN ('ebook','past_paper','study_guide','worksheet','notes','other')),
  subject text DEFAULT '',
  grade text DEFAULT '',
  description text DEFAULT '',
  file_url text NOT NULL DEFAULT '',
  file_name text DEFAULT '',
  file_size bigint DEFAULT 0,
  uploaded_by uuid REFERENCES auth.users(id),
  downloads integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_digital_library_school ON digital_library(school_id);

ALTER TABLE digital_library ENABLE ROW LEVEL SECURITY;

CREATE POLICY library_read_all ON digital_library FOR SELECT TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY library_write_staff ON digital_library FOR INSERT TO authenticated
  WITH CHECK (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

CREATE POLICY library_update_staff ON digital_library FOR UPDATE TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

CREATE POLICY library_delete_staff ON digital_library FOR DELETE TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

CREATE POLICY library_se_all ON digital_library FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

-- Add to realtime
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'asset_loans') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE asset_loans;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'staff_leave') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE staff_leave;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'digital_library') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE digital_library;
  END IF;
END $$;
