-- Timetable / Class Schedule
CREATE TABLE IF NOT EXISTS timetables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  grade text NOT NULL,            -- e.g. '10', '11', 'TVET NCV L2'
  subject text NOT NULL,
  teacher_name text,
  day_of_week text NOT NULL CHECK (day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday')),
  start_time time NOT NULL,       -- e.g. 08:00
  end_time time NOT NULL,         -- e.g. 09:00
  room text,
  color text,                     -- hex color for the slot chip
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS timetables_school_id_idx ON timetables(school_id);
CREATE INDEX IF NOT EXISTS timetables_grade_idx ON timetables(grade);

-- RLS
ALTER TABLE timetables ENABLE ROW LEVEL SECURITY;

-- System engineers: full access
CREATE POLICY "system_engineers_all_timetables" ON timetables
  FOR ALL USING (get_my_role() = 'system_engineer');

-- Admins: own school (full CRUD)
CREATE POLICY "admins_school_timetables" ON timetables
  FOR ALL USING (
    get_my_role() = 'admin'
    AND school_id = get_my_school_id()
  );

-- Any authenticated user can read timetables (frontend filters by school + grade)
CREATE POLICY "authenticated_view_timetables" ON timetables
  FOR SELECT USING (auth.uid() IS NOT NULL);
