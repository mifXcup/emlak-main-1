-- ============================================================
-- Migration 12: Mülksüz Kullanıcı Uyarıları & Notification Kontrolleri
-- Supabase Dashboard > SQL Editor'da çalıştırın
-- ============================================================
-- Bu migration aşağıdaki sorunları düzeltir:
-- 1. Mülksüz agent/employee/landlord/tenant'lara ödeme/arıza bildirim gitmesi
-- 2. users.created_by ve users.phone nullable olması
-- 3. calendar_events otomatik temizliği

-- ============================================================
-- 1. users tablosunda eksik kolonları kontrol et ve ekle
-- ============================================================
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone TEXT;

-- ============================================================
-- 2. calendar_events tablosu için oto-temizlik trigger'ı
--    Geçmiş tarihli event'leri 30 günde bir temizle
-- ============================================================
CREATE OR REPLACE FUNCTION public.cleanup_old_calendar_events()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM public.calendar_events
  WHERE event_date < NOW() - INTERVAL '30 days';
END;
$$;

-- pg_cron job: Her gün saat 2'de çalış
SELECT cron.schedule(
  'cleanup-old-calendar-events',
  '0 2 * * *',
  'SELECT public.cleanup_old_calendar_events()'
);

-- ============================================================
-- 3. Bildirim tablosunda mülk var mı kontrol eden constraint
--    (optional ama önerilir)
-- ============================================================
-- Bu kısım frontend'de zaten kontrol ediliyor, SQL'de ekstra constraint değil

-- ============================================================
-- 4. users.id ve email NOT NULL olması gereken kontroller
-- ============================================================
ALTER TABLE public.users ALTER COLUMN email SET NOT NULL;
ALTER TABLE public.users ALTER COLUMN auth_id SET NOT NULL;

-- ============================================================
-- 5. Mülksüz kullanıcıların ödeme/arıza tabloları temizliği
--    (isteğe bağlı - sadece orphan records için)
-- ============================================================
-- Herhangi bir property'ye bağlı olmayan maintenance_requests'leri temizle
DELETE FROM public.maintenance_requests mr
WHERE NOT EXISTS (
  SELECT 1 FROM public.properties p WHERE p.id = mr.property_id
);

-- Herhangi bir property'ye bağlı olmayan receipts'leri temizle
DELETE FROM public.receipts r
WHERE NOT EXISTS (
  SELECT 1 FROM public.properties p WHERE p.id = r.property_id
);

-- ============================================================
-- 6. Calendar events temizleme (geçmiş tarihli ve orphan)
-- ============================================================
DELETE FROM public.calendar_events ce
WHERE NOT EXISTS (
  SELECT 1 FROM public.properties p WHERE p.id = ce.property_id
) OR ce.event_date < NOW() - INTERVAL '90 days';

-- ============================================================
-- VERIFICATION QUERIES (çalıştırıp sonuçları kontrol et)
-- ============================================================

-- Orphan bildirimler (property silinmiş ama notification kalık)
-- SELECT COUNT(*) FROM public.notifications n
-- WHERE NOT EXISTS (
--   SELECT 1 FROM public.properties p WHERE p.id = n.related_id
--   UNION ALL
--   SELECT 1 FROM public.maintenance_requests m WHERE m.id = n.related_id
--   UNION ALL
--   SELECT 1 FROM public.receipts r WHERE r.id = n.related_id
-- ) AND (n.type = 'maintenance' OR n.type = 'receipt');

-- Mülksüz kullanıcılar
-- SELECT u.id, u.email, u.role, COUNT(p.id) as property_count
-- FROM public.users u
-- LEFT JOIN public.properties p ON (
--   (u.role = 'agent' AND p.agent_id = u.id) OR
--   (u.role = 'landlord' AND p.landlord_id = u.id) OR
--   (u.role = 'tenant' AND p.tenant_id = u.id) OR
--   (u.role = 'employee' AND p.employee_id = u.id)
-- )
-- GROUP BY u.id
-- HAVING COUNT(p.id) = 0;
