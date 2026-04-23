-- Migration: Allow learners and teachers to send messages
-- Update the sender_role CHECK constraint to include 'learner' and 'teacher'

ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_sender_role_check;
ALTER TABLE messages ADD CONSTRAINT messages_sender_role_check
  CHECK (sender_role IN ('parent', 'admin', 'system_engineer', 'learner', 'teacher'));
