-- ============================================================
-- 07_tenant_docs.sql
-- Kiracı onboarding belgelerini saklamak için:
--   1. properties tablosuna 3 URL kolonu ekle
--   2. tenant-documents storage bucket oluştur
-- Supabase SQL Editor'da çalıştır
-- ============================================================

-- ── 1. properties tablosuna belge URL kolonları ─────────────
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS identity_doc_url  TEXT,
  ADD COLUMN IF NOT EXISTS income_doc_url    TEXT,
  ADD COLUMN IF NOT EXISTS contract_doc_url  TEXT;

-- ── 2. tenant-documents bucket oluştur ──────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('tenant-documents', 'tenant-documents', true)
ON CONFLICT (id) DO NOTHING;

-- Mevcut politikaları temizle
DROP POLICY IF EXISTS "storage_tenant_docs_read"   ON storage.objects;
DROP POLICY IF EXISTS "storage_tenant_docs_write"  ON storage.objects;
DROP POLICY IF EXISTS "storage_tenant_docs_delete" ON storage.objects;

-- Herkes okuyabilir (belgeler public URL ile görüntülenir)
CREATE POLICY "storage_tenant_docs_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'tenant-documents');

-- Giriş yapmış kullanıcı yükleyebilir
CREATE POLICY "storage_tenant_docs_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'tenant-documents' AND auth.uid() IS NOT NULL
  );

-- Giriş yapmış kullanıcı silebilir
CREATE POLICY "storage_tenant_docs_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'tenant-documents' AND auth.uid() IS NOT NULL
  );

-- ── Doğrulama ────────────────────────────────────────────────
-- SELECT column_name FROM information_schema.columns
-- WHERE table_name = 'properties' AND column_name LIKE '%_doc_%';
