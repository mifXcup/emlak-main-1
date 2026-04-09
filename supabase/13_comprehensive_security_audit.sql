-- ============================================================
-- Migration 13: Comprehensive Security Audit & Role-Based Access Fix
-- Supabase Dashboard > SQL Editor'da çalıştırın
-- ============================================================
-- BUG FIXES:
-- 1. Employee rolü RLS policies'ye eklenmemiş
-- 2. calendar_events'lerde employee filtresi yok
-- 3. notifications tablosu RLS politikası eksik ise ekle
-- 4. property_documents RLS politikası eksik ise ekle

-- ============================================================
-- 0. HELPER FUNCTION (Migration 08 backup)
-- ============================================================
-- Ensure function exists (CREATE OR REPLACE is idempotent)
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE auth_id = auth.uid() LIMIT 1
$$;

-- ============================================================
-- 1. PROPERTIES RLS - Employee rolü desteği ekle
-- ============================================================
DROP POLICY IF EXISTS "props_read" ON public.properties;
CREATE POLICY "props_read" ON public.properties
  FOR SELECT USING (
    -- Agent tüm properties'leri görür
    get_current_user_role() = 'agent'
    -- Landlord sadece kendi properties'lerini görür
    OR landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
    -- Tenant sadece kendi property'sini görür
    OR tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
    -- Employee sadece atandığı properties'leri görür
    OR employee_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

-- ============================================================
-- 2. RECEIPTS RLS - Employee ekle
-- ============================================================
DROP POLICY IF EXISTS "receipts_read" ON public.receipts;
CREATE POLICY "receipts_read" ON public.receipts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        -- Agent tüm property'lerin receipts'lerini görür
        get_current_user_role() = 'agent'
        -- Landlord kendi property'lerinin receipts'lerini görür
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        -- Tenant kendi property'sinin receipts'lerini görür
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        -- Employee atandığı property'lerin receipts'lerini görür
        OR p.employee_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "receipts_update" ON public.receipts;
CREATE POLICY "receipts_update" ON public.receipts
  FOR UPDATE USING (
    get_current_user_role() IN ('agent', 'landlord', 'employee')
  );

-- ============================================================
-- 3. MAINTENANCE_REQUESTS RLS - Employee ekle
-- ============================================================
DROP POLICY IF EXISTS "maint_read" ON public.maintenance_requests;
CREATE POLICY "maint_read" ON public.maintenance_requests
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        -- Agent tüm property'lerin maintenance requests'lerini görür
        get_current_user_role() = 'agent'
        -- Landlord kendi property'lerinin requests'lerini görür
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        -- Tenant kendi property'sinin requests'lerini görür
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        -- Employee atandığı property'lerin requests'lerini görür
        OR p.employee_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS "maint_update" ON public.maintenance_requests;
CREATE POLICY "maint_update" ON public.maintenance_requests
  FOR UPDATE USING (
    get_current_user_role() IN ('agent', 'landlord', 'employee')
  );

-- ============================================================
-- 4. CALENDAR_EVENTS RLS - Migration 09'dan zaten var, atla
-- ============================================================
-- Calendar events RLS already configured in migration 09

-- ============================================================
-- 5. NOTIFICATIONS RLS - Migration 09'dan zaten var, atla
-- ============================================================
-- Notifications RLS already configured in migration 09

-- ============================================================
-- 6. PROPERTY_DOCUMENTS RLS - Oluştur (varsa drop)
-- ============================================================
DROP POLICY IF EXISTS "docs_read" ON public.property_documents;
DROP POLICY IF EXISTS "docs_insert" ON public.property_documents;
DROP POLICY IF EXISTS "docs_update" ON public.property_documents;
DROP POLICY IF EXISTS "docs_delete" ON public.property_documents;

CREATE POLICY "docs_read" ON public.property_documents
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.properties p
      WHERE p.id = property_id AND (
        get_current_user_role() = 'agent'
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.employee_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

CREATE POLICY "docs_insert" ON public.property_documents
  FOR INSERT WITH CHECK (
    get_current_user_role() IN ('agent', 'landlord', 'tenant', 'employee')
  );

CREATE POLICY "docs_update" ON public.property_documents
  FOR UPDATE USING (
    uploaded_by = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

CREATE POLICY "docs_delete" ON public.property_documents
  FOR DELETE USING (
    uploaded_by = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

-- ============================================================
-- 7. USERS RLS - Migration 08 ile aynı, recursion yok
-- ============================================================
DROP POLICY IF EXISTS "users_read" ON public.users;
CREATE POLICY "users_read" ON public.users
  FOR SELECT USING (
    auth_id = auth.uid()
    OR get_current_user_role() IN ('agent', 'employee')
  );

-- ============================================================
-- 8. Storage RLS - property-images bucket kontrolleri
-- ============================================================
DROP POLICY IF EXISTS "property_images_read" ON storage.objects;
DROP POLICY IF EXISTS "property_images_upload" ON storage.objects;
DROP POLICY IF EXISTS "property_images_delete" ON storage.objects;

CREATE POLICY "property_images_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'property-images'
  );

CREATE POLICY "property_images_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'property-images' AND
    get_current_user_role() IN ('agent', 'employee')
  );

CREATE POLICY "property_images_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'property-images' AND
    get_current_user_role() IN ('agent', 'employee')
  );

-- ============================================================
-- 9. VALIDATION & CONSTRAINTS
-- ============================================================

-- Properties: employee_id constraint (varsa DROP, sonra ADD)
ALTER TABLE public.properties DROP CONSTRAINT IF EXISTS fk_employee_id;
ALTER TABLE public.properties
  ADD CONSTRAINT fk_employee_id FOREIGN KEY (employee_id)
  REFERENCES public.users(id) ON DELETE SET NULL;

-- Notifications: related_id NULL olabilir (property silinmiş ama notification kalır)
-- Already nullable, no change needed

-- Maintenance requests: created_by NOT NULL (zorunlu)
ALTER TABLE public.maintenance_requests
  ALTER COLUMN created_by SET NOT NULL;

-- Receipts: uploaded_by NOT NULL (zorunlu)
ALTER TABLE public.receipts
  ALTER COLUMN uploaded_by SET NOT NULL;

-- ============================================================
-- 10. VERIFICATION & DIAGNOSTICS
-- ============================================================

-- Mülksüz kullanıcıları bul (tüm roller)
-- SELECT
--   u.id, u.email, u.role, u.created_at,
--   COUNT(p.id) as property_count
-- FROM public.users u
-- LEFT JOIN public.properties p ON
--   (u.role = 'agent' AND p.agent_id = u.id) OR
--   (u.role = 'landlord' AND p.landlord_id = u.id) OR
--   (u.role = 'tenant' AND p.tenant_id = u.id) OR
--   (u.role = 'employee' AND p.employee_id = u.id)
-- WHERE u.active = true
-- GROUP BY u.id
-- HAVING COUNT(p.id) = 0
-- ORDER BY u.created_at DESC;

-- Orphan records (veriler silinmiş ama bildirim/talep kalık)
-- SELECT COUNT(*) FROM public.notifications n
-- WHERE NOT EXISTS (SELECT 1 FROM public.properties p WHERE p.id = n.related_id)
--   AND n.type IN ('maintenance', 'receipt');

-- Employee görünürlüğü test
-- SELECT p.id, p.title, p.employee_id, p.agent_id
-- FROM public.properties p
-- WHERE p.employee_id IS NOT NULL
-- LIMIT 5;
