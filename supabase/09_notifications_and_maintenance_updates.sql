-- ============================================================
-- Migration 09: Bildirim Sistemi + Arıza/Makbuz Akış Güncellemeleri
-- Supabase Dashboard > SQL Editor'de çalıştırın
-- ============================================================

-- 1. push_token kolonu (usePushNotifications.ts zaten yazıyor ama kolon eksikti)
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS push_token TEXT;

-- 2. notifications tablosu
CREATE TABLE IF NOT EXISTS public.notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES public.users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,           -- 'maintenance' | 'receipt'
  title       TEXT NOT NULL,
  message     TEXT NOT NULL,
  related_id  UUID,                    -- maintenance_requests.id veya receipts.id
  read        BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Tablo önceden var idiyse eksik kolonları ekle
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS read       BOOLEAN DEFAULT FALSE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS related_id UUID;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS type       TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS title      TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS message    TEXT;

CREATE INDEX IF NOT EXISTS idx_notif_user   ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notif_unread ON public.notifications(user_id, read);

-- 3. notifications için RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notif_read   ON public.notifications;
DROP POLICY IF EXISTS notif_insert ON public.notifications;
DROP POLICY IF EXISTS notif_update ON public.notifications;

-- Kullanıcı sadece kendi bildirimlerini okur
CREATE POLICY notif_read ON public.notifications
  FOR SELECT USING (
    user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid() LIMIT 1)
  );

-- Herkes (service_role bypass ile) bildirim ekleyebilir; uygulama katmanında kontrol edilir
CREATE POLICY notif_insert ON public.notifications
  FOR INSERT WITH CHECK (true);

-- Kullanıcı kendi bildirimini okundu işaretleyebilir
CREATE POLICY notif_update ON public.notifications
  FOR UPDATE USING (
    user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid() LIMIT 1)
  );

-- 4. maintenance_requests: kiracı red sebebi
ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS tenant_rejection_reason TEXT;

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS tenant_approved_at TIMESTAMPTZ;

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS tenant_rejected_at TIMESTAMPTZ;

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS seen_at TIMESTAMPTZ;

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS seen_by UUID REFERENCES public.users(id);

-- 5. receipts: otomatik onay takibi
ALTER TABLE public.receipts
  ADD COLUMN IF NOT EXISTS auto_approved_at TIMESTAMPTZ;

-- ============================================================
-- 6. pg_cron: 5. günde otomatik makbuz onayı
--    pg_cron, Supabase Pro plan'da aktiftir.
--    Önce SELECT cron.job_name FROM cron.job; ile kontrol edin.
-- ============================================================

-- Mevcut aynı isimli job'ı sil (idempotent)
SELECT cron.unschedule('auto-approve-receipts') WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'auto-approve-receipts'
);

SELECT cron.schedule(
  'auto-approve-receipts',
  '1 0 * * *',
  $$
  DO $body$
  DECLARE r RECORD;
  BEGIN
    FOR r IN
      SELECT
        re.id        AS receipt_id,
        re.property_id,
        re.uploaded_by AS tenant_id,
        pr.agent_id,
        pr.landlord_id
      FROM   public.receipts re
      JOIN   public.properties pr ON pr.id = re.property_id
      WHERE  re.status = 'pending'
        AND  re.created_at < NOW() - INTERVAL '4 days'
    LOOP
      -- Makbuzu otomatik onayla
      UPDATE public.receipts
        SET   status = 'approved',
              auto_approved_at = NOW(),
              updated_at = NOW()
        WHERE id = r.receipt_id;

      -- Kiracıya bildirim
      INSERT INTO public.notifications(user_id, type, title, message, related_id)
        VALUES(
          r.tenant_id, 'receipt',
          'Ödeme Otomatik Onaylandı',
          '4 gün içinde yanıt alınamadığı için ödemeniz otomatik onaylandı.',
          r.receipt_id
        );

      -- Landlord'a bildirim
      IF r.landlord_id IS NOT NULL THEN
        INSERT INTO public.notifications(user_id, type, title, message, related_id)
          VALUES(
            r.landlord_id, 'receipt',
            'Ödeme Otomatik Onaylandı',
            'Bir kiracı ödemesi 4 günlük bekleme sonrası otomatik onaylandı.',
            r.receipt_id
          );
      END IF;

      -- Agent'a bildirim
      IF r.agent_id IS NOT NULL THEN
        INSERT INTO public.notifications(user_id, type, title, message, related_id)
          VALUES(
            r.agent_id, 'receipt',
            'Ödeme Otomatik Onaylandı',
            'Landlord yanıt vermediği için ödeme 4. gün sonunda otomatik onaylandı.',
            r.receipt_id
          );
      END IF;
    END LOOP;
  END;
  $body$ LANGUAGE plpgsql;
  $$
);
