-- supabase/15_admin_agency_fixes.sql
-- Admin Panel: Agencies tablosuna branding ve plan yönetimi kolonları ekleme + RLS fix

-- 1. Branding kolonları (white-label altyapısı)
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS banner_url TEXT;
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS brand_color_primary TEXT DEFAULT '#D4622B';
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS brand_color_secondary TEXT DEFAULT '#2C1810';

-- 2. Plan & abonelik yönetimi
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS subscription_plan TEXT DEFAULT 'basic'
  CHECK (subscription_plan IN ('free','basic','premium'));
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS max_properties INTEGER DEFAULT 20;
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS contract_start DATE;
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS contract_end DATE;
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS notes TEXT;

-- 3. RLS bug fix: id → auth_id
-- Tüm eski politikaları sil
DROP POLICY IF EXISTS "Admins can view all agencies" ON public.agencies;
DROP POLICY IF EXISTS "Admins can insert agencies" ON public.agencies;
DROP POLICY IF EXISTS "Admins can update agencies" ON public.agencies;
DROP POLICY IF EXISTS "Admins can delete agencies" ON public.agencies;
DROP POLICY IF EXISTS "Users can view their own agency" ON public.agencies;
DROP POLICY IF EXISTS "admins_view_all_agencies" ON public.agencies;
DROP POLICY IF EXISTS "admins_insert_agencies" ON public.agencies;
DROP POLICY IF EXISTS "admins_update_agencies" ON public.agencies;
DROP POLICY IF EXISTS "admins_delete_agencies" ON public.agencies;
DROP POLICY IF EXISTS "users_view_own_agency" ON public.agencies;

-- Admin politikaları: Sadece admin rolü tüm işlemleri yapabilir
CREATE POLICY "admins_view_all_agencies"
ON public.agencies FOR SELECT
USING (
  EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
);

CREATE POLICY "admins_insert_agencies"
ON public.agencies FOR INSERT
WITH CHECK (
  EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
);

CREATE POLICY "admins_update_agencies"
ON public.agencies FOR UPDATE
USING (
  EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
);

CREATE POLICY "admins_delete_agencies"
ON public.agencies FOR DELETE
USING (
  EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
);

-- Agent/Employee politikası: Kendi şirketlerini görebilirler
CREATE POLICY "users_view_own_agency"
ON public.agencies FOR SELECT
USING (
  id = (SELECT agency_id FROM public.users WHERE auth_id = auth.uid())
);

-- 4. Supabase Storage bucket oluşturma (agency branding)
-- Not: Supabase dashboard üzerinden bucket oluşturulabilir, alternatif olarak INSERT ile
INSERT INTO storage.buckets (id, name, public)
VALUES ('agency-branding', 'agency-branding', true)
ON CONFLICT DO NOTHING;

-- 5. Storage RLS Politikaları
DROP POLICY IF EXISTS "agency_branding_public_read" ON storage.objects;
DROP POLICY IF EXISTS "agency_branding_admin_write" ON storage.objects;
DROP POLICY IF EXISTS "agency_branding_admin_delete" ON storage.objects;

-- Public read (herkese açık)
CREATE POLICY "agency_branding_public_read"
ON storage.objects FOR SELECT
USING (bucket_id = 'agency-branding');

-- Admin write (sadece admin yazabilir)
CREATE POLICY "agency_branding_admin_write"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'agency-branding' AND
  EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
);

CREATE POLICY "agency_branding_admin_delete"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'agency-branding' AND
  EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
);
