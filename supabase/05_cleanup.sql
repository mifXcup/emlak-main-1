-- ============================================================
-- 05_cleanup.sql
-- UYARI: Tum kullanicilar Auth'a tasindiktan ve frontend
-- guncellendikten SONRA calistir!
-- ============================================================

-- password kolonunu kaldir (Supabase Auth hash'liyor artik)
ALTER TABLE public.users DROP COLUMN IF EXISTS password;

-- username kolonunu kaldir (email kullaniliyor artik)
ALTER TABLE public.users DROP COLUMN IF EXISTS username;

-- Dogrulama:
-- SELECT column_name FROM information_schema.columns
-- WHERE table_name = 'users' AND table_schema = 'public'
-- ORDER BY ordinal_position;
