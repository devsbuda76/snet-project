-- Migration: Add voice note support to messages
-- Run this in the Supabase SQL Editor

ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'voice')),
  ADD COLUMN IF NOT EXISTS voice_url text DEFAULT '',
  ADD COLUMN IF NOT EXISTS voice_duration numeric DEFAULT 0;
