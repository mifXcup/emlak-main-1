-- ============================================================
-- 01_schema_migration.sql
-- users tablosuna email + auth_id ekle; mevcut kayitlara email uret
-- Supabase SQL Editor'da calistir
-- ============================================================

-- 1. email ve auth_id kolonlarini ekle
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS email   TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS auth_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE;

-- 2. Mevcut kayitlara gecici email uret (username@emlak.local formati)
UPDATE public.users
SET email = username || '@emlak.local'
WHERE email IS NULL;

-- 3. email NOT NULL yap (migration sonrasi)
ALTER TABLE public.users
  ALTER COLUMN email SET NOT NULL;

-- Dogrulama sorgusu:
-- SELECT id, username, email, auth_id, role FROM public.users LIMIT 10;
