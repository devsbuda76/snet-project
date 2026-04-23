-- ============================================================
-- Migration: Tighten messages RLS from wide-open to proper isolation
-- Run this ONLY if you already ran the old add-messages.sql with USING(true)
-- ============================================================

-- Drop the old wide-open policies
DROP POLICY IF EXISTS "messages_select" ON messages;
DROP POLICY IF EXISTS "messages_insert" ON messages;
DROP POLICY IF EXISTS "messages_update" ON messages;
DROP POLICY IF EXISTS "messages_delete" ON messages;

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
