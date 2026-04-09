-- ============================================================
-- Migration 18: Ad & Content Management System
-- Supabase Dashboard > SQL Editor'da çalıştırın
-- ============================================================
-- Reklam kampanyaları, haberler, testimonial, servis ortakları
-- ve interstitial (tam ekran) reklamlar için tablolar.
-- Admin panelinden yönetilir, dashboard'da gösterilir.
-- ============================================================

-- 1. ad_campaigns tablosu
CREATE TABLE IF NOT EXISTS public.ad_campaigns (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- İçerik türü
  type            text NOT NULL CHECK (type IN (
                    'inline_ad',     -- Dashboard'da proje/reklam kartı
                    'news',          -- Emlak haberi
                    'testimonial',   -- Mutlu müşteri yorumu
                    'service',       -- Servis ortağı (en altta)
                    'interstitial'   -- Tam ekran açılır reklam
                  )),

  -- İçerik alanları (ortak)
  title           text NOT NULL,
  body            text,
  image_url       text,
  link_url        text,
  sort_order      integer DEFAULT 0,

  -- Testimonial özel alanları
  client_name     text,
  client_avatar   text,
  client_rating   numeric(2,1) CHECK (client_rating >= 1.0 AND client_rating <= 5.0),

  -- Service özel alanları
  service_icon    text,          -- MaterialIcons icon adı (örn: 'local-shipping')

  -- Interstitial özel alanlar
  daily_frequency integer DEFAULT 2 CHECK (daily_frequency >= 1 AND daily_frequency <= 10),

  -- Hedefleme
  target_roles      text[] DEFAULT ARRAY['agent','landlord','tenant','employee'],
  target_provinces  text[],      -- null = tüm iller
  target_districts  text[],      -- null = tüm ilçeler
  target_agency_ids uuid[],      -- null = tüm ofisler

  -- Zamanlama
  active      boolean DEFAULT true,
  start_date  date,
  end_date    date,

  -- Meta
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

-- 2. ad_impressions tablosu (interstitial frekans takibi)
CREATE TABLE IF NOT EXISTS public.ad_impressions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_id       uuid NOT NULL REFERENCES public.ad_campaigns(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  shown_date  date DEFAULT CURRENT_DATE,
  show_count  integer DEFAULT 1,
  UNIQUE(ad_id, user_id, shown_date)
);

-- 3. updated_at trigger
CREATE OR REPLACE FUNCTION public.update_ad_campaigns_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_ad_campaigns_updated_at ON public.ad_campaigns;
CREATE TRIGGER update_ad_campaigns_updated_at
  BEFORE UPDATE ON public.ad_campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.update_ad_campaigns_updated_at();

-- 4. RLS Politikaları

-- ad_campaigns: herkes aktif & tarihi geçmemiş olanları okuyabilir
ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ads_read_active" ON public.ad_campaigns;
CREATE POLICY "ads_read_active" ON public.ad_campaigns
  FOR SELECT USING (
    active = true
    AND (start_date IS NULL OR start_date <= CURRENT_DATE)
    AND (end_date IS NULL OR end_date >= CURRENT_DATE)
  );

-- ad_impressions: kullanıcı kendi kayıtlarını okuyabilir/yazabilir
ALTER TABLE public.ad_impressions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "impressions_self_read" ON public.ad_impressions;
CREATE POLICY "impressions_self_read" ON public.ad_impressions
  FOR SELECT USING (
    user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

DROP POLICY IF EXISTS "impressions_self_insert" ON public.ad_impressions;
CREATE POLICY "impressions_self_insert" ON public.ad_impressions
  FOR INSERT WITH CHECK (
    user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

DROP POLICY IF EXISTS "impressions_self_update" ON public.ad_impressions;
CREATE POLICY "impressions_self_update" ON public.ad_impressions
  FOR UPDATE USING (
    user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

-- 5. Tablo seviyesi yetkiler
GRANT SELECT ON public.ad_campaigns TO authenticated, anon;
GRANT ALL ON public.ad_campaigns TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.ad_impressions TO authenticated;
GRANT ALL ON public.ad_impressions TO service_role;

-- 6. İndeksler
CREATE INDEX IF NOT EXISTS idx_ad_campaigns_type ON public.ad_campaigns(type);
CREATE INDEX IF NOT EXISTS idx_ad_campaigns_active ON public.ad_campaigns(active, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_ad_impressions_user_date ON public.ad_impressions(user_id, shown_date);
