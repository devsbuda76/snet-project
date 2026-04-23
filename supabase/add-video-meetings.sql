-- Migration: Video meetings for parent communication using Jitsi Meet
-- Allows admin/teacher/system_engineer to schedule parent+learner meetings or all-parent meetings.
-- Uses Jitsi Meet (meet.jit.si) as the video conferencing platform.

CREATE TABLE IF NOT EXISTS video_meetings (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  meeting_mode text NOT NULL DEFAULT 'parent_learner' CHECK (meeting_mode IN ('parent_learner', 'all_parents')),
  provider text NOT NULL DEFAULT 'jinx' CHECK (provider IN ('jinx')),  -- 'jinx' = Jitsi Meet
  meeting_url text NOT NULL DEFAULT '',
  meeting_code text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'live', 'ended', 'cancelled')),
  starts_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 30 CHECK (duration_minutes BETWEEN 10 AND 240),
  learner_student_id uuid REFERENCES students(id) ON DELETE SET NULL,
  parent_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  allow_learner_join boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_by_role text NOT NULL DEFAULT '' CHECK (created_by_role IN ('admin', 'teacher', 'system_engineer')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  ended_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_video_meetings_school_starts ON video_meetings(school_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_video_meetings_status ON video_meetings(status);
CREATE INDEX IF NOT EXISTS idx_video_meetings_parent ON video_meetings(parent_profile_id);
CREATE INDEX IF NOT EXISTS idx_video_meetings_learner_student ON video_meetings(learner_student_id);

CREATE OR REPLACE FUNCTION set_video_meetings_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_video_meetings_updated_at ON video_meetings;
CREATE TRIGGER trg_video_meetings_updated_at
BEFORE UPDATE ON video_meetings
FOR EACH ROW
EXECUTE FUNCTION set_video_meetings_updated_at();

ALTER TABLE video_meetings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "video_meetings_select" ON video_meetings;
DROP POLICY IF EXISTS "video_meetings_insert" ON video_meetings;
DROP POLICY IF EXISTS "video_meetings_update" ON video_meetings;
DROP POLICY IF EXISTS "video_meetings_delete" ON video_meetings;

CREATE POLICY "video_meetings_select"
ON video_meetings
FOR SELECT
USING (
  get_my_role() = 'system_engineer'
  OR (
    school_id = get_my_school_id()
    AND get_my_role() IN ('admin', 'teacher')
  )
  OR (
    get_my_role() = 'parent'
    AND school_id = get_my_school_id()
    AND (meeting_mode = 'all_parents' OR parent_profile_id = auth.uid())
  )
  OR (
    get_my_role() = 'learner'
    AND school_id = get_my_school_id()
    AND (
      (meeting_mode = 'all_parents' AND allow_learner_join = true)
      OR (
        meeting_mode = 'parent_learner'
        AND EXISTS (
          SELECT 1
          FROM students s
          JOIN profiles p ON p.id = auth.uid()
          WHERE s.id = learner_student_id
            AND lower(coalesce(s.email, '')) = lower(coalesce(p.email, ''))
        )
      )
    )
  )
);

CREATE POLICY "video_meetings_insert"
ON video_meetings
FOR INSERT
WITH CHECK (
  created_by = auth.uid()
  AND (
    get_my_role() = 'system_engineer'
    OR (
      get_my_role() IN ('admin', 'teacher')
      AND school_id = get_my_school_id()
    )
  )
  AND (
    (meeting_mode = 'all_parents' AND learner_student_id IS NULL AND parent_profile_id IS NULL)
    OR meeting_mode = 'parent_learner'
  )
);

CREATE POLICY "video_meetings_update"
ON video_meetings
FOR UPDATE
USING (
  get_my_role() = 'system_engineer'
  OR (
    get_my_role() IN ('admin', 'teacher')
    AND school_id = get_my_school_id()
  )
)
WITH CHECK (
  get_my_role() = 'system_engineer'
  OR (
    get_my_role() IN ('admin', 'teacher')
    AND school_id = get_my_school_id()
  )
);

CREATE POLICY "video_meetings_delete"
ON video_meetings
FOR DELETE
USING (
  get_my_role() = 'system_engineer'
  OR (
    get_my_role() IN ('admin', 'teacher')
    AND school_id = get_my_school_id()
  )
);

ALTER TABLE video_meetings REPLICA IDENTITY FULL;

-- Add to realtime publication if not already added
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND tablename = 'video_meetings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE video_meetings;
  END IF;
END $$;

-- If table already exists, fix provider constraint to jinx only:
ALTER TABLE video_meetings DROP CONSTRAINT IF EXISTS video_meetings_provider_check;
ALTER TABLE video_meetings ADD CONSTRAINT video_meetings_provider_check CHECK (provider IN ('jinx'));
