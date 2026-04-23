-- Migration: Create messages table for parent-admin communication
-- Run this in the Supabase SQL Editor

CREATE TABLE IF NOT EXISTS messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id),
  sender_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  sender_name text NOT NULL DEFAULT '',
  sender_role text NOT NULL DEFAULT '' CHECK (sender_role IN ('parent', 'admin', 'system_engineer', 'learner', 'teacher')),
  recipient_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  content text NOT NULL,
  reactions jsonb NOT NULL DEFAULT '{}',
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Users see only messages they sent or received; admins see school messages
CREATE POLICY "messages_select" ON messages FOR SELECT USING (
  sender_id = auth.uid()
  OR recipient_id = auth.uid()
  OR (get_my_role() = 'admin' AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Users can only insert messages as themselves
CREATE POLICY "messages_insert" ON messages FOR INSERT WITH CHECK (
  sender_id = auth.uid()
);

-- Users can update their own sent/received messages (edit + mark read)
CREATE POLICY "messages_update" ON messages FOR UPDATE USING (
  sender_id = auth.uid()
  OR recipient_id = auth.uid()
  OR (get_my_role() = 'admin' AND school_id = get_my_school_id())
  OR get_my_role() = 'system_engineer'
);

-- Users can only delete their own sent messages
CREATE POLICY "messages_delete" ON messages FOR DELETE USING (
  sender_id = auth.uid()
  OR get_my_role() = 'system_engineer'
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_messages_school_id ON messages(school_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_recipient_id ON messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);

-- Enable realtime for this table
ALTER TABLE messages REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
