-- ============================================================
-- 03_rls_policies.sql
-- Row Level Security politikalari
-- UYARI: 01_schema_migration.sql ve migration script calistirildigtan
-- SONRA bu dosyayi calistir (auth_id dolu olmali)
-- ============================================================

-- RLS'i etkinlestir
ALTER TABLE public.users               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;

-- Mevcut politikalari temizle (idempotent)
DROP POLICY IF EXISTS "users_read"          ON public.users;
DROP POLICY IF EXISTS "users_insert"        ON public.users;
DROP POLICY IF EXISTS "props_read"          ON public.properties;
DROP POLICY IF EXISTS "props_write"         ON public.properties;
DROP POLICY IF EXISTS "props_update"        ON public.properties;
DROP POLICY IF EXISTS "receipts_read"       ON public.receipts;
DROP POLICY IF EXISTS "receipts_insert"     ON public.receipts;
DROP POLICY IF EXISTS "receipts_update"     ON public.receipts;
DROP POLICY IF EXISTS "maint_read"          ON public.maintenance_requests;
DROP POLICY IF EXISTS "maint_insert"        ON public.maintenance_requests;
DROP POLICY IF EXISTS "maint_update"        ON public.maintenance_requests;

-- ── USERS ──────────────────────────────────────────────────
-- Kendi satirini okur; agent sadece kendi olusturduklari kullaniciyi gorur
CREATE POLICY "users_read" ON public.users
  FOR SELECT USING (
    auth_id = auth.uid()
    OR (
      EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role = 'agent')
      AND created_by = (SELECT id FROM public.users WHERE auth_id = auth.uid())
    )
  );

-- Sadece trigger veya backend (service role) ekleyebilir
-- Anon key ile INSERT yok

-- ── PROPERTIES ─────────────────────────────────────────────
-- agent tumunu, landlord/tenant kendi olani gorur
CREATE POLICY "props_read" ON public.properties
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role = 'agent')
    OR landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
    OR tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

-- Sadece agent ekleyebilir
CREATE POLICY "props_write" ON public.properties
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role = 'agent')
  );

-- Sadece agent guncelleyebilir
CREATE POLICY "props_update" ON public.properties
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role = 'agent')
  );

-- ── RECEIPTS ───────────────────────────────────────────────
-- Property'ye erisimi olana okuma
CREATE POLICY "receipts_read" ON public.receipts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role = 'agent')
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

-- agent ve tenant olusturabilir
CREATE POLICY "receipts_insert" ON public.receipts
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'tenant')
    )
  );

-- agent ve landlord onaylayabilir
CREATE POLICY "receipts_update" ON public.receipts
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'landlord')
    )
  );

-- ── MAINTENANCE_REQUESTS ────────────────────────────────────
-- Property'ye erisimi olana okuma
CREATE POLICY "maint_read" ON public.maintenance_requests
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role = 'agent')
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

-- agent ve tenant olusturabilir
CREATE POLICY "maint_insert" ON public.maintenance_requests
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'tenant')
    )
  );

-- agent ve landlord guncelleyebilir
CREATE POLICY "maint_update" ON public.maintenance_requests
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_id = auth.uid() AND u.role IN ('agent', 'landlord')
    )
  );

-- ── CALENDAR_EVENTS (varsa) ─────────────────────────────────
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'calendar_events') THEN
    ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

    EXECUTE 'CREATE POLICY "cal_read" ON public.calendar_events FOR SELECT USING (
      EXISTS (SELECT 1 FROM public.users u WHERE u.auth_id = auth.uid() AND u.role = ''agent'')
      OR tenant_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
    )';
  END IF;
END $$;
