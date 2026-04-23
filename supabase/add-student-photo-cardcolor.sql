-- Add student profile photo + card colour preference
ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_url text DEFAULT '';
ALTER TABLE students ADD COLUMN IF NOT EXISTS card_color text DEFAULT '';

-- Reuse existing school-assets bucket for student photos
-- (bucket created in add-school-profile.sql)
