-- User feedback table
-- Run in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS user_feedback (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('bug', 'feature', 'improvement', 'other')),
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  message text NOT NULL CHECK (char_length(message) >= 10),
  page_url text DEFAULT '',
  status text DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'in_progress', 'resolved', 'dismissed')),
  admin_notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_feedback_school ON user_feedback(school_id);
CREATE INDEX IF NOT EXISTS idx_feedback_user ON user_feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_feedback_status ON user_feedback(status);

-- RLS
ALTER TABLE user_feedback ENABLE ROW LEVEL SECURITY;

-- Users can insert their own feedback
CREATE POLICY feedback_own_insert ON user_feedback FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Users can view their own feedback
CREATE POLICY feedback_own_select ON user_feedback FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Admin can view all feedback for their school
CREATE POLICY feedback_admin_select ON user_feedback FOR SELECT TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Admin can update feedback status/notes for their school
CREATE POLICY feedback_admin_update ON user_feedback FOR UPDATE TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- System engineer can view all feedback
CREATE POLICY feedback_se_select ON user_feedback FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

-- System engineer can update any feedback
CREATE POLICY feedback_se_update ON user_feedback FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

-- Add to realtime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'user_feedback'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE user_feedback;
  END IF;
END $$;
