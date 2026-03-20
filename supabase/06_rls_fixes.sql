-- ============================================================
-- 06_rls_fixes.sql
-- RLS politika düzeltmeleri — idempotent (tekrar çalıştırılabilir)
-- Supabase SQL Editor'da çalıştır
--
-- Düzeltilen sorunlar:
--   1. employee rolü tüm tablolarda eksikti
--   2. calendar_events INSERT/UPDATE policy yoktu (silent fail)
--   3. cal_read landlord'u kapsamıyordu
-- ============================================================

-- ── USERS ───────────────────────────────────────────────────
DROP POLICY IF EXISTS "users_read" ON public.users;

-- Kendisi VEYA agent VEYA employee okuyabilir
CREATE POLICY "users_read" ON public.users
  FOR SELECT USING (
    auth_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee')
    )
  );

-- ── PROPERTIES ──────────────────────────────────────────────
DROP POLICY IF EXISTS "props_read"   ON public.properties;
DROP POLICY IF EXISTS "props_write"  ON public.properties;
DROP POLICY IF EXISTS "props_update" ON public.properties;

-- agent/employee tümünü, landlord/tenant kendi olanı görür
CREATE POLICY "props_read" ON public.properties
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee'))
    OR landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
    OR tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

-- agent veya employee ekleyebilir
CREATE POLICY "props_write" ON public.properties
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee'))
  );

-- agent veya employee güncelleyebilir
CREATE POLICY "props_update" ON public.properties
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee'))
  );

-- ── RECEIPTS ────────────────────────────────────────────────
DROP POLICY IF EXISTS "receipts_read"   ON public.receipts;
DROP POLICY IF EXISTS "receipts_insert" ON public.receipts;
DROP POLICY IF EXISTS "receipts_update" ON public.receipts;

-- Property'ye erişimi olana okuma
CREATE POLICY "receipts_read" ON public.receipts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee'))
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

-- agent, employee ve tenant oluşturabilir
CREATE POLICY "receipts_insert" ON public.receipts
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee', 'tenant')
    )
  );

-- agent, employee ve landlord onaylayabilir
CREATE POLICY "receipts_update" ON public.receipts
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee', 'landlord')
    )
  );

-- ── MAINTENANCE_REQUESTS ────────────────────────────────────
DROP POLICY IF EXISTS "maint_read"   ON public.maintenance_requests;
DROP POLICY IF EXISTS "maint_insert" ON public.maintenance_requests;
DROP POLICY IF EXISTS "maint_update" ON public.maintenance_requests;

-- Property'ye erişimi olana okuma
CREATE POLICY "maint_read" ON public.maintenance_requests
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee'))
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

-- agent, employee ve tenant oluşturabilir
CREATE POLICY "maint_insert" ON public.maintenance_requests
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee', 'tenant')
    )
  );

-- agent, employee ve landlord güncelleyebilir
CREATE POLICY "maint_update" ON public.maintenance_requests
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee', 'landlord')
    )
  );

-- ── CALENDAR_EVENTS ─────────────────────────────────────────
-- Tablo varsa politikaları güncelle
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'calendar_events') THEN

    ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

    -- Eski politikaları temizle
    DROP POLICY IF EXISTS "cal_read"   ON public.calendar_events;
    DROP POLICY IF EXISTS "cal_insert" ON public.calendar_events;
    DROP POLICY IF EXISTS "cal_update" ON public.calendar_events;

    -- SELECT: agent/employee VEYA kendi kiracısı VEYA mülk sahibi
    EXECUTE $pol$
      CREATE POLICY "cal_read" ON public.calendar_events
        FOR SELECT USING (
          EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee')
          )
          OR tenant_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
          OR property_id IN (
            SELECT id FROM public.properties
            WHERE landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
          )
        )
    $pol$;

    -- INSERT: agent veya employee ekleyebilir (kiracı ekleme sırasında)
    EXECUTE $pol$
      CREATE POLICY "cal_insert" ON public.calendar_events
        FOR INSERT WITH CHECK (
          EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee')
          )
        )
    $pol$;

    -- UPDATE: agent veya employee durum güncelleyebilir
    EXECUTE $pol$
      CREATE POLICY "cal_update" ON public.calendar_events
        FOR UPDATE USING (
          EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee')
          )
        )
    $pol$;

  END IF;
END $$;

-- ── NOTIFICATIONS (varsa) ────────────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN

    ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "notif_read"   ON public.notifications;
    DROP POLICY IF EXISTS "notif_insert" ON public.notifications;
    DROP POLICY IF EXISTS "notif_update" ON public.notifications;

    -- Kullanıcı kendi bildirimlerini okur
    EXECUTE $pol$
      CREATE POLICY "notif_read" ON public.notifications
        FOR SELECT USING (
          user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    $pol$;

    -- agent/employee bildirim oluşturabilir
    EXECUTE $pol$
      CREATE POLICY "notif_insert" ON public.notifications
        FOR INSERT WITH CHECK (
          EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'employee')
          )
        )
    $pol$;

    -- Kullanıcı kendi bildirimini okundu olarak işaretler
    EXECUTE $pol$
      CREATE POLICY "notif_update" ON public.notifications
        FOR UPDATE USING (
          user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    $pol$;

  END IF;
END $$;

-- ── Doğrulama sorgusu ────────────────────────────────────────
-- Çalıştırdıktan sonra politikaları listele:
-- SELECT schemaname, tablename, policyname, cmd, qual
-- FROM pg_policies
-- WHERE schemaname = 'public'
-- ORDER BY tablename, policyname;
