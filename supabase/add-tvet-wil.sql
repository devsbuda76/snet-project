-- ============================================================
-- TVET Programmes & WIL (Work Integrated Learning)
-- Run in Supabase SQL Editor
-- Safe to re-run (IF NOT EXISTS + DROP POLICY IF EXISTS)
-- ============================================================

/* ── TVET Programmes ── */
CREATE TABLE IF NOT EXISTS tvet_programmes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  programme_name text NOT NULL,
  programme_type text NOT NULL CHECK (programme_type IN ('ncv','nated','skills','learnerships','occupational')),
  nqf_level int DEFAULT 0 CHECK (nqf_level BETWEEN 0 AND 10),
  duration_months int DEFAULT 12,
  department text DEFAULT '',
  status text DEFAULT 'active' CHECK (status IN ('active','inactive','phasing_out')),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tvet_programmes_school ON tvet_programmes(school_id);

ALTER TABLE tvet_programmes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tvet_programmes_staff_all ON tvet_programmes;
CREATE POLICY tvet_programmes_staff_all ON tvet_programmes FOR ALL TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

DROP POLICY IF EXISTS tvet_programmes_se_all ON tvet_programmes;
CREATE POLICY tvet_programmes_se_all ON tvet_programmes FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

DROP POLICY IF EXISTS tvet_programmes_read_all ON tvet_programmes;
CREATE POLICY tvet_programmes_read_all ON tvet_programmes FOR SELECT TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

/* ── TVET Enrolments ── */
CREATE TABLE IF NOT EXISTS tvet_enrolments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  programme_id uuid REFERENCES tvet_programmes(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE CASCADE,
  level text DEFAULT '',
  start_date date,
  expected_end date,
  status text DEFAULT 'active' CHECK (status IN ('active','completed','withdrawn','failed','repeating')),
  modules_completed int DEFAULT 0,
  modules_total int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tvet_enrolments_programme ON tvet_enrolments(programme_id);
CREATE INDEX IF NOT EXISTS idx_tvet_enrolments_student ON tvet_enrolments(student_id);

ALTER TABLE tvet_enrolments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tvet_enrolments_staff_all ON tvet_enrolments;
CREATE POLICY tvet_enrolments_staff_all ON tvet_enrolments FOR ALL TO authenticated
  USING (
    programme_id IN (
      SELECT tp.id FROM tvet_programmes tp
      WHERE tp.school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
    )
  );

DROP POLICY IF EXISTS tvet_enrolments_se_all ON tvet_enrolments;
CREATE POLICY tvet_enrolments_se_all ON tvet_enrolments FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

DROP POLICY IF EXISTS tvet_enrolments_read_all ON tvet_enrolments;
CREATE POLICY tvet_enrolments_read_all ON tvet_enrolments FOR SELECT TO authenticated
  USING (
    programme_id IN (
      SELECT tp.id FROM tvet_programmes tp
      WHERE tp.school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
    )
  );

-- Learners can view their own enrolments
DROP POLICY IF EXISTS tvet_enrolments_learner_view ON tvet_enrolments;
CREATE POLICY tvet_enrolments_learner_view ON tvet_enrolments FOR SELECT TO authenticated
  USING (
    student_id IN (
      SELECT id FROM students WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
    )
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'learner')
  );

/* ── WIL Placements ── */
CREATE TABLE IF NOT EXISTS wil_placements (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  company_address text DEFAULT '',
  supervisor_name text DEFAULT '',
  supervisor_phone text DEFAULT '',
  supervisor_email text DEFAULT '',
  start_date date,
  end_date date,
  total_hours_required numeric DEFAULT 0,
  status text DEFAULT 'active' CHECK (status IN ('pending','active','completed','withdrawn')),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wil_placements_school ON wil_placements(school_id);
CREATE INDEX IF NOT EXISTS idx_wil_placements_student ON wil_placements(student_id);

ALTER TABLE wil_placements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS wil_placements_staff_all ON wil_placements;
CREATE POLICY wil_placements_staff_all ON wil_placements FOR ALL TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

DROP POLICY IF EXISTS wil_placements_se_all ON wil_placements;
CREATE POLICY wil_placements_se_all ON wil_placements FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

DROP POLICY IF EXISTS wil_placements_read_all ON wil_placements;
CREATE POLICY wil_placements_read_all ON wil_placements FOR SELECT TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

-- Learners can view their own placements
DROP POLICY IF EXISTS wil_placements_learner_view ON wil_placements;
CREATE POLICY wil_placements_learner_view ON wil_placements FOR SELECT TO authenticated
  USING (
    student_id IN (
      SELECT id FROM students WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
    )
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'learner')
  );

/* ── WIL Log Entries ── */
CREATE TABLE IF NOT EXISTS wil_log_entries (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  placement_id uuid REFERENCES wil_placements(id) ON DELETE CASCADE,
  date date NOT NULL DEFAULT CURRENT_DATE,
  hours numeric NOT NULL DEFAULT 0,
  tasks_performed text NOT NULL DEFAULT '',
  skills_practiced text[] DEFAULT '{}',
  supervisor_signed boolean DEFAULT false,
  student_reflection text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wil_log_entries_placement ON wil_log_entries(placement_id);
CREATE INDEX IF NOT EXISTS idx_wil_log_entries_date ON wil_log_entries(date);

ALTER TABLE wil_log_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS wil_log_entries_staff_all ON wil_log_entries;
CREATE POLICY wil_log_entries_staff_all ON wil_log_entries FOR ALL TO authenticated
  USING (
    placement_id IN (
      SELECT wp.id FROM wil_placements wp
      WHERE wp.school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
    )
  );

DROP POLICY IF EXISTS wil_log_entries_se_all ON wil_log_entries;
CREATE POLICY wil_log_entries_se_all ON wil_log_entries FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

DROP POLICY IF EXISTS wil_log_entries_read_all ON wil_log_entries;
CREATE POLICY wil_log_entries_read_all ON wil_log_entries FOR SELECT TO authenticated
  USING (
    placement_id IN (
      SELECT wp.id FROM wil_placements wp
      WHERE wp.school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
    )
  );

-- Learners can view/edit their own log entries
DROP POLICY IF EXISTS wil_log_entries_learner_all ON wil_log_entries;
CREATE POLICY wil_log_entries_learner_all ON wil_log_entries FOR ALL TO authenticated
  USING (
    placement_id IN (
      SELECT wp.id FROM wil_placements wp
      WHERE wp.student_id IN (
        SELECT id FROM students WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
      )
    )
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'learner')
  );

/* ── Realtime ── */
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'tvet_programmes') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE tvet_programmes;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'tvet_enrolments') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE tvet_enrolments;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'wil_placements') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE wil_placements;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'wil_log_entries') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE wil_log_entries;
  END IF;
END $$;
