-- Migration 19: Interstitial Reklam Ayarları
-- lock_duration    : X butonu kaç saniye sonra görünür (0 = anında)
-- modal_width_pct  : Modal genişliği ekran genişliğinin yüzdesi (60-95)
-- image_height_pct : Görsel yüksekliği ekran yüksekliğinin yüzdesi (20-50)
-- start_hour       : Reklamın gösterilmeye başlanacağı saat (0-23, varsayılan 7)

ALTER TABLE public.ad_campaigns
  ADD COLUMN IF NOT EXISTS lock_duration    integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS modal_width_pct  integer DEFAULT 85,
  ADD COLUMN IF NOT EXISTS image_height_pct integer DEFAULT 35,
  ADD COLUMN IF NOT EXISTS start_hour       integer DEFAULT 7;

COMMENT ON COLUMN public.ad_campaigns.lock_duration    IS 'Interstitial: X butonu kaç saniye sonra aktif olur (0=anında)';
COMMENT ON COLUMN public.ad_campaigns.modal_width_pct  IS 'Interstitial: Modal genişliği (ekran genişliğinin %si, 60-95)';
COMMENT ON COLUMN public.ad_campaigns.image_height_pct IS 'Interstitial: Görsel yüksekliği (ekran yüksekliğinin %si, 20-50)';
COMMENT ON COLUMN public.ad_campaigns.start_hour       IS 'Interstitial: Günde ilk kez gösterileceği en erken saat (0-23, varsayılan 7=sabah 07:00)';

-- ad_impressions tablosuna son gösterim zamanı ekleniyor
-- Gösterimler arası minimum 2 saat zorunlu kılmak için kullanılır
ALTER TABLE public.ad_impressions
  ADD COLUMN IF NOT EXISTS last_shown_at timestamptz;

COMMENT ON COLUMN public.ad_impressions.last_shown_at IS 'Reklamın bu kullanıcıya en son gösterildiği zaman (aralık kontrolü için)';
