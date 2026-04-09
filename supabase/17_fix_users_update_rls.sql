-- ============================================================
-- Migration 17: Fix User Profile Update Permissions (RLS)
-- Supabase Dashboard > SQL Editor'da çalıştırın
-- ============================================================
-- Sorun: public.users tablosu için UPDATE politikası eksik,
-- bu yüzden push_token veya profil bilgileri güncellenirken
-- 'permission denied' hatası alınıyor.
-- ============================================================

-- 0. authenticated rolüne push_token güncelleme yetkisi ver (Postgres GRANT)
-- Not: RLS politikaları aşağıda satır bazında kısıtlamayı sağlar; bu sadece tablo seviyesi yetkidir.
GRANT UPDATE (push_token) ON TABLE public.users TO authenticated;

-- 1. Kullanıcıların kendi satırlarını güncellemesine izin ver
DROP POLICY IF EXISTS "users_update_self" ON public.users;
CREATE POLICY "users_update_self" ON public.users
  FOR UPDATE USING (auth_id = auth.uid())
  WITH CHECK (auth_id = auth.uid());

-- 2. Agent ve Employee'lerin kendi altlarındaki kullanıcıları (created_by) güncellemesine izin ver (isteğe bağlı)
DROP POLICY IF EXISTS "users_update_admin" ON public.users;
CREATE POLICY "users_update_admin" ON public.users
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee')
    )
    AND created_by = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

-- Not: auth_id null olan (eski veya manuel eklenen) satırlar varsa 
-- bu politikalar çalışmayabilir. Tüm kullanıcıların auth_id'si dolu olmalıdır.
