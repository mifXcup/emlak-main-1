-- ============================================================
-- 04_storage_policies.sql
-- Storage bucket politikalari
-- Supabase SQL Editor'da calistir
-- ============================================================

-- Bucket'lar yoksa olustur
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('maintenance-photos', 'maintenance-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Mevcut politikalari temizle
DROP POLICY IF EXISTS "storage_receipts_read"  ON storage.objects;
DROP POLICY IF EXISTS "storage_receipts_write" ON storage.objects;
DROP POLICY IF EXISTS "storage_maint_read"     ON storage.objects;
DROP POLICY IF EXISTS "storage_maint_write"    ON storage.objects;
DROP POLICY IF EXISTS "storage_receipts_delete" ON storage.objects;
DROP POLICY IF EXISTS "storage_maint_delete"   ON storage.objects;

-- receipts bucket: herkes okuyabilir, giris yapmis herkes yazabilir
CREATE POLICY "storage_receipts_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'receipts');

CREATE POLICY "storage_receipts_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'receipts' AND auth.uid() IS NOT NULL
  );

CREATE POLICY "storage_receipts_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'receipts' AND auth.uid() IS NOT NULL
  );

-- maintenance-photos bucket: herkes okuyabilir, giris yapmis herkes yazabilir
CREATE POLICY "storage_maint_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'maintenance-photos');

CREATE POLICY "storage_maint_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'maintenance-photos' AND auth.uid() IS NOT NULL
  );

CREATE POLICY "storage_maint_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'maintenance-photos' AND auth.uid() IS NOT NULL
  );
