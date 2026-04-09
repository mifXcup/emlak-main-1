-- ============================================================
-- Migration 16: Maintenance Logs System (Work Log + Photos)
-- Supabase Dashboard > SQL Editor'da çalıştırın
-- ============================================================
-- Amaç:
-- - Emlakçı/çalışan tarafından yapılan işlerin kaydı
-- - Her işin notları, fotoğrafları, kimlerin yaptığı, ne zaman
-- - Tüm taraflar (kiracı, ev sahibi, emlakçı) görebilir

-- ============================================================
-- 1. MAINTENANCE_LOGS TABLOSU
-- ============================================================
CREATE TABLE IF NOT EXISTS public.maintenance_logs (
  id          uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  request_id  uuid NOT NULL REFERENCES public.maintenance_requests(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES public.users(id),
  user_name   text NOT NULL,
  user_role   text NOT NULL,
  note        text,
  photo_urls  text[] DEFAULT '{}',
  created_at  timestamptz DEFAULT now() NOT NULL
);

-- ============================================================
-- 2. RLS POLİCİESİ
-- ============================================================
ALTER TABLE public.maintenance_logs ENABLE ROW LEVEL SECURITY;

-- Okuma: talebe bağlı mülkün tüm tarafları görebilir
DROP POLICY IF EXISTS "logs_read" ON public.maintenance_logs;
CREATE POLICY "logs_read" ON public.maintenance_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.maintenance_requests mr
      JOIN public.properties p ON p.id = mr.property_id
      WHERE mr.id = request_id AND (
        get_current_user_role() = 'agent'
        OR p.landlord_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.tenant_id   = (SELECT id FROM public.users WHERE auth_id = auth.uid())
        OR p.employee_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
      )
    )
  );

-- Ekleme: sadece agent/employee kendi adına ekleyebilir
DROP POLICY IF EXISTS "logs_insert" ON public.maintenance_logs;
CREATE POLICY "logs_insert" ON public.maintenance_logs
  FOR INSERT WITH CHECK (
    get_current_user_role() IN ('agent', 'employee')
    AND user_id = (SELECT id FROM public.users WHERE auth_id = auth.uid())
  );

-- ============================================================
-- 3. STORAGE BUCKET: maintenance-photos
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('maintenance-photos', 'maintenance-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Okuma: herkes okuyabilir (public bucket)
DROP POLICY IF EXISTS "maint_photos_read" ON storage.objects;
CREATE POLICY "maint_photos_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'maintenance-photos');

-- Yükleme: sadece agent/employee yükleyebilir
DROP POLICY IF EXISTS "maint_photos_upload" ON storage.objects;
CREATE POLICY "maint_photos_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'maintenance-photos'
    AND get_current_user_role() IN ('agent', 'employee')
  );

-- Silme: sadece agent/employee silebilir
DROP POLICY IF EXISTS "maint_photos_delete" ON storage.objects;
CREATE POLICY "maint_photos_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'maintenance-photos'
    AND get_current_user_role() IN ('agent', 'employee')
  );

-- ============================================================
-- 4. İNDEKS (performans için)
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_request_id
ON public.maintenance_logs(request_id);

CREATE INDEX IF NOT EXISTS idx_maintenance_logs_created_at
ON public.maintenance_logs(created_at DESC);
