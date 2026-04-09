-- ============================================================
-- Fix Storage Bucket Policies for Admin Operations
-- ============================================================
-- This SQL fixes the "Permission Denied" error for image uploads
-- Run in Supabase SQL Editor

-- 1. DELETE EXISTING POLICIES (agency-branding bucket)
-- ====================================================
DROP POLICY IF EXISTS "agency-branding-read" ON storage.objects;
DROP POLICY IF EXISTS "agency-branding-insert" ON storage.objects;
DROP POLICY IF EXISTS "agency-branding-update" ON storage.objects;
DROP POLICY IF EXISTS "agency-branding-delete" ON storage.objects;
DROP POLICY IF EXISTS "agency-branding-public" ON storage.objects;
DROP POLICY IF EXISTS "agency-branding-admin" ON storage.objects;

-- 2. DELETE EXISTING POLICIES (avatars bucket)
-- =============================================
DROP POLICY IF EXISTS "avatars-read" ON storage.objects;
DROP POLICY IF EXISTS "avatars-insert" ON storage.objects;
DROP POLICY IF EXISTS "avatars-update" ON storage.objects;
DROP POLICY IF EXISTS "avatars-delete" ON storage.objects;
DROP POLICY IF EXISTS "avatars-public" ON storage.objects;
DROP POLICY IF EXISTS "avatars-admin" ON storage.objects;

-- 3. AGENCY-BRANDING BUCKET POLICIES
-- ===================================

-- Public read access (everyone can view)
CREATE POLICY "agency-branding-public-read"
ON storage.objects FOR SELECT
USING (bucket_id = 'agency-branding');

-- Service role (admin) can upload
CREATE POLICY "agency-branding-admin-insert"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'agency-branding'
  AND auth.role() = 'service_role'
);

-- Service role (admin) can update
CREATE POLICY "agency-branding-admin-update"
ON storage.objects FOR UPDATE
USING (bucket_id = 'agency-branding' AND auth.role() = 'service_role')
WITH CHECK (bucket_id = 'agency-branding' AND auth.role() = 'service_role');

-- Service role (admin) can delete
CREATE POLICY "agency-branding-admin-delete"
ON storage.objects FOR DELETE
USING (bucket_id = 'agency-branding' AND auth.role() = 'service_role');

-- 4. AVATARS BUCKET POLICIES
-- ==========================

-- Public read access (everyone can view)
CREATE POLICY "avatars-public-read"
ON storage.objects FOR SELECT
USING (bucket_id = 'avatars');

-- Service role (admin) can upload
CREATE POLICY "avatars-admin-insert"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'avatars'
  AND auth.role() = 'service_role'
);

-- Service role (admin) can update
CREATE POLICY "avatars-admin-update"
ON storage.objects FOR UPDATE
USING (bucket_id = 'avatars' AND auth.role() = 'service_role')
WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'service_role');

-- Service role (admin) can delete
CREATE POLICY "avatars-admin-delete"
ON storage.objects FOR DELETE
USING (bucket_id = 'avatars' AND auth.role() = 'service_role');

-- 5. ENABLE RLS ON STORAGE OBJECTS
-- ================================
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- VERIFY: You should see 8 new policies (4 per bucket)
-- ============================================================
-- SELECT * FROM pg_policies WHERE tablename = 'objects';
