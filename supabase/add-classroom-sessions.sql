-- ════════════════════════════════════════════════════
-- Live Classroom Sessions
-- Creates the classroom_sessions table + RLS policies
-- ════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS classroom_sessions (
  id              uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id       uuid REFERENCES schools(id) ON DELETE CASCADE,
  teacher_id      uuid REFERENCES profiles(id) ON DELETE SET NULL,
  teacher_name    text NOT NULL DEFAULT '',
  grade           text NOT NULL DEFAULT '',
  subject         text NOT NULL DEFAULT '',
  title           text NOT NULL DEFAULT '',
  description     text,
  status          text NOT NULL DEFAULT 'scheduled'
                    CHECK (status IN ('scheduled', 'live', 'ended')),
  scheduled_at    timestamptz,
  started_at      timestamptz,
  ended_at        timestamptz,
  board_state     jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at      timestamptz DEFAULT now()
);

ALTER TABLE classroom_sessions ENABLE ROW LEVEL SECURITY;

-- All users in the same school can view sessions; system_engineer sees all
CREATE POLICY "View classroom sessions"
ON classroom_sessions FOR SELECT
USING (
  (SELECT school_id FROM profiles WHERE id = auth.uid()) = school_id
  OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'system_engineer'
);

-- Only admins / system_engineer can create sessions
CREATE POLICY "Create classroom sessions"
ON classroom_sessions FOR INSERT
WITH CHECK (
  (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'system_engineer')
);

-- Admins and the owning teacher can update (start/end/save board)
CREATE POLICY "Update classroom sessions"
ON classroom_sessions FOR UPDATE
USING (
  (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'system_engineer')
  OR teacher_id = auth.uid()
);

-- Only admins / system_engineer can delete
CREATE POLICY "Delete classroom sessions"
ON classroom_sessions FOR DELETE
USING (
  (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'system_engineer')
);

-- Realtime enabled
ALTER PUBLICATION supabase_realtime ADD TABLE classroom_sessions;
