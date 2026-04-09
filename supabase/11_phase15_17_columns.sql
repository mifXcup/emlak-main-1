-- ============================================================
-- Migration 11: Phase 15 + Phase 17 Eksik Kolonlar
-- Supabase Dashboard > SQL Editor'de çalıştırın
-- ============================================================

-- ── PHASE 15: properties tablosuna eksik kolonlar ─────────────────────────────

-- Mülke atanan çalışan (agent ≠ employee ayrımı)
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS employee_id UUID REFERENCES public.users(id) ON DELETE SET NULL;

-- Depozito para birimi
ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS deposit_currency TEXT DEFAULT 'TRY'
  CHECK (deposit_currency IN ('TRY', 'USD', 'EUR'));

-- ── PHASE 17: users tablosuna avatar_url ──────────────────────────────────────

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- ── PHASE 17: avatars storage bucket ─────────────────────────────────────────

-- Bucket oluştur (public: herkes okuyabilir)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS politikaları
DROP POLICY IF EXISTS "avatars_public_read"   ON storage.objects;
DROP POLICY IF EXISTS "avatars_auth_write"    ON storage.objects;
DROP POLICY IF EXISTS "avatars_auth_update"   ON storage.objects;
DROP POLICY IF EXISTS "avatars_auth_delete"   ON storage.objects;

CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "avatars_auth_write" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');

CREATE POLICY "avatars_auth_update" ON storage.objects
  FOR UPDATE USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');

CREATE POLICY "avatars_auth_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');

-- ── PHASE 18: receipts + maintenance eksik kolonlar ──────────────────────────

-- Makbuz yükleyenin adı
ALTER TABLE public.receipts
  ADD COLUMN IF NOT EXISTS uploader_name TEXT;

-- Arıza detayları
ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS creator_name TEXT;

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS creator_role TEXT;

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS issue_type TEXT;

-- ── Doğrulama sorguları ───────────────────────────────────────────────────────
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'properties' ORDER BY ordinal_position;
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'users' ORDER BY ordinal_position;
-- SELECT * FROM storage.buckets WHERE id = 'avatars';
