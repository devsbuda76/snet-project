-- Migration: Add email_logs table for tracking sent emails
-- Run this in the Supabase SQL Editor

CREATE TABLE IF NOT EXISTS email_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  recipients_count integer NOT NULL DEFAULT 0,
  subject text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT 'announcement' CHECK (type IN ('announcement', 'report', 'fee_reminder', 'general')),
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'partial', 'failed')),
  error_message text,
  created_at timestamptz DEFAULT now()
);

-- RLS: Only admins of the school can view their email logs
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "School admins can view their email logs"
  ON email_logs FOR SELECT
  USING (
    school_id IN (
      SELECT school_id FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Allow the service role (Edge Function) to insert
CREATE POLICY "Service role can insert email logs"
  ON email_logs FOR INSERT
  WITH CHECK (true);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_email_logs_school_id ON email_logs(school_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_created_at ON email_logs(created_at DESC);
