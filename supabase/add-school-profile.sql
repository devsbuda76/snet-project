-- Add school profile fields for letterheads, ID cards and documents
ALTER TABLE schools ADD COLUMN IF NOT EXISTS address text DEFAULT '';
ALTER TABLE schools ADD COLUMN IF NOT EXISTS postal_code text DEFAULT '';
ALTER TABLE schools ADD COLUMN IF NOT EXISTS phone text DEFAULT '';
ALTER TABLE schools ADD COLUMN IF NOT EXISTS email text DEFAULT '';
ALTER TABLE schools ADD COLUMN IF NOT EXISTS website text DEFAULT '';
ALTER TABLE schools ADD COLUMN IF NOT EXISTS registration_number text DEFAULT '';
ALTER TABLE schools ADD COLUMN IF NOT EXISTS principal_name text DEFAULT '';
ALTER TABLE schools ADD COLUMN IF NOT EXISTS logo_url text DEFAULT '';

-- Storage bucket for school logos / assets (public so logos render in PDFs)
INSERT INTO storage.buckets (id, name, public)
VALUES ('school-assets', 'school-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to school-assets
DROP POLICY IF EXISTS "Allow authenticated uploads" ON storage.objects;
CREATE POLICY "Allow authenticated uploads" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'school-assets');

-- Allow authenticated users to update (upsert) their uploads
DROP POLICY IF EXISTS "Allow authenticated updates" ON storage.objects;
CREATE POLICY "Allow authenticated updates" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'school-assets');

-- Allow public reads so logos display everywhere
DROP POLICY IF EXISTS "Allow public reads" ON storage.objects;
CREATE POLICY "Allow public reads" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'school-assets');
