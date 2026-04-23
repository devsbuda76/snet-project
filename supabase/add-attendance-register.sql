-- Attendance register table
-- Stores daily per-student attendance records marked by admins/system engineers

CREATE TABLE IF NOT EXISTS attendance_records (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late', 'excused')),
  note text DEFAULT '',
  marked_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  UNIQUE(student_id, date)
);

-- Enable RLS
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;

-- System engineers can do everything on attendance_records
CREATE POLICY "syseng_all_attendance" ON attendance_records
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

-- Admins can read attendance for their school
CREATE POLICY "admin_select_attendance" ON attendance_records
  FOR SELECT USING (
    school_id IN (
      SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can insert attendance for their school
CREATE POLICY "admin_insert_attendance" ON attendance_records
  FOR INSERT WITH CHECK (
    school_id IN (
      SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can update attendance for their school
CREATE POLICY "admin_update_attendance" ON attendance_records
  FOR UPDATE USING (
    school_id IN (
      SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can delete attendance for their school
CREATE POLICY "admin_delete_attendance" ON attendance_records
  FOR DELETE USING (
    school_id IN (
      SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Learners can read their own attendance
CREATE POLICY "learner_select_own_attendance" ON attendance_records
  FOR SELECT USING (
    student_id IN (
      SELECT s.id FROM students s
      JOIN profiles p ON p.id = auth.uid()
      WHERE s.email = p.email
    )
  );

-- Parents can read their children's attendance
CREATE POLICY "parent_select_child_attendance" ON attendance_records
  FOR SELECT USING (
    student_id IN (
      SELECT id FROM students WHERE parent_id = auth.uid()
    )
  );
