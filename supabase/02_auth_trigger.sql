-- ============================================================
-- 02_auth_trigger.sql
-- auth.users'a yeni kayit gelince public.users'a otomatik ekle
-- Supabase SQL Editor'da calistir
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  new_role TEXT := COALESCE(NEW.raw_user_meta_data->>'role', 'tenant');
BEGIN
  INSERT INTO public.users (auth_id, email, role, full_name, phone, city, district, employee_access_level, active, created_at)
  VALUES (
    NEW.id,
    NEW.email,
    new_role,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.raw_user_meta_data->>'phone',
    NULLIF(NEW.raw_user_meta_data->>'city', ''),
    NULLIF(NEW.raw_user_meta_data->>'district', ''),
    CASE
      WHEN new_role = 'employee' THEN COALESCE(NULLIF(NEW.raw_user_meta_data->>'employee_access_level', ''), 'limited')
      ELSE NULL
    END,
    true,
    NOW()
  )
  ON CONFLICT (auth_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Eski trigger varsa kaldir, yenisini olustur
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Dogrulama: trigger olusturuldu mu?
-- SELECT trigger_name, event_manipulation, event_object_table
-- FROM information_schema.triggers
-- WHERE trigger_name = 'on_auth_user_created';
