-- ============================================================
-- 08_fix_rls_recursion.sql
-- "infinite recursion detected in policy for relation users" hatasını düzeltir
--
-- SORUN: users_read policy'si EXISTS(SELECT FROM public.users ...) içeriyor
--        Bu public.users'ı sorgularken kendi policy'sini yeniden tetikliyor → sonsuz döngü
--
-- ÇÖZÜM: SECURITY DEFINER fonksiyon RLS'yi bypass ederek rolü döndürür
--         Tüm policy'ler bu fonksiyonu kullanır → recursion yok
-- ============================================================

-- ── 1. Yardımcı fonksiyon: mevcut kullanıcının rolünü al ────
--    SECURITY DEFINER = RLS bypass ederek çalışır → recursion olmaz
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE auth_id = auth.uid() LIMIT 1
$$;

-- ── 2. Mevcut policy'leri kaldır (tüm tablolar) ─────────────
DROP POLICY IF EXISTS "users_read"      ON public.users;
DROP POLICY IF EXISTS "props_read"      ON public.properties;
DROP POLICY IF EXISTS "props_write"     ON public.properties;
DROP POLICY IF EXISTS "props_update"    ON public.properties;
DROP POLICY IF EXISTS "receipts_read"   ON public.receipts;
DROP POLICY IF EXISTS "receipts_insert" ON public.receipts;
DROP POLICY IF EXISTS "receipts_update" ON public.receipts;
DROP POLICY IF EXISTS "maint_read"      ON public.maintenance_requests;
DROP POLICY IF EXISTS "maint_insert"    ON public.maintenance_requests;
DROP POLICY IF EXISTS "maint_update"    ON public.maintenance_requests;

-- ── 3. USERS ────────────────────────────────────────────────
-- Kendi satırını OKU; agent/employee herkesi okur
-- get_current_user_role() SECURITY DEFINER olduğu için recursion yok
CREATE POLICY "users_read" ON public.users
  FOR SELECT USING (
    auth_id = auth.uid()
    OR get_current_user_role() IN ('agent', 'employee')
  );

-- ── 4. PROPERTIES ───────────────────────────────────────────
CREATE POLICY "props_read" ON public.properties
  FOR SELECT USING (
    get_current_user_role() IN ('agent', 'employee')
    OR landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
    OR tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

CREATE POLICY "props_write" ON public.properties
  FOR INSERT WITH CHECK (
    get_current_user_role() IN ('agent', 'employee')
  );

CREATE POLICY "props_update" ON public.properties
  FOR UPDATE USING (
    get_current_user_role() IN ('agent', 'employee')
  );

-- ── 5. RECEIPTS ─────────────────────────────────────────────
CREATE POLICY "receipts_read" ON public.receipts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        get_current_user_role() IN ('agent', 'employee')
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

CREATE POLICY "receipts_insert" ON public.receipts
  FOR INSERT WITH CHECK (
    get_current_user_role() IN ('agent', 'employee', 'tenant')
  );

CREATE POLICY "receipts_update" ON public.receipts
  FOR UPDATE USING (
    get_current_user_role() IN ('agent', 'employee', 'landlord')
  );

-- ── 6. MAINTENANCE_REQUESTS ─────────────────────────────────
CREATE POLICY "maint_read" ON public.maintenance_requests
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        get_current_user_role() IN ('agent', 'employee')
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

CREATE POLICY "maint_insert" ON public.maintenance_requests
  FOR INSERT WITH CHECK (
    get_current_user_role() IN ('agent', 'employee', 'tenant')
  );

CREATE POLICY "maint_update" ON public.maintenance_requests
  FOR UPDATE USING (
    get_current_user_role() IN ('agent', 'employee', 'landlord')
  );

-- ── 7. CALENDAR_EVENTS (varsa) ───────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'calendar_events') THEN
    DROP POLICY IF EXISTS "cal_read"   ON public.calendar_events;
    DROP POLICY IF EXISTS "cal_insert" ON public.calendar_events;
    DROP POLICY IF EXISTS "cal_update" ON public.calendar_events;

    EXECUTE $pol$
      CREATE POLICY "cal_read" ON public.calendar_events
        FOR SELECT USING (
          get_current_user_role() IN ('agent', 'employee')
          OR tenant_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
          OR property_id IN (
            SELECT id FROM public.properties
            WHERE landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
          )
        )
    $pol$;

    EXECUTE $pol$
      CREATE POLICY "cal_insert" ON public.calendar_events
        FOR INSERT WITH CHECK (get_current_user_role() IN ('agent', 'employee'))
    $pol$;

    EXECUTE $pol$
      CREATE POLICY "cal_update" ON public.calendar_events
        FOR UPDATE USING (get_current_user_role() IN ('agent', 'employee'))
    $pol$;
  END IF;
END $$;

-- ── 8. NOTIFICATIONS (varsa) ─────────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
    DROP POLICY IF EXISTS "notif_read"   ON public.notifications;
    DROP POLICY IF EXISTS "notif_insert" ON public.notifications;
    DROP POLICY IF EXISTS "notif_update" ON public.notifications;

    EXECUTE $pol$
      CREATE POLICY "notif_read" ON public.notifications
        FOR SELECT USING (
          user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    $pol$;

    EXECUTE $pol$
      CREATE POLICY "notif_insert" ON public.notifications
        FOR INSERT WITH CHECK (get_current_user_role() IN ('agent', 'employee'))
    $pol$;

    EXECUTE $pol$
      CREATE POLICY "notif_update" ON public.notifications
        FOR UPDATE USING (
          user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        )
    $pol$;
  END IF;
END $$;

-- ── Doğrulama ────────────────────────────────────────────────
-- Fonksiyonun var olduğunu kontrol et:
-- SELECT proname, prosecdef FROM pg_proc WHERE proname = 'get_current_user_role';
-- Aktif policy'leri listele:
-- SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename;
