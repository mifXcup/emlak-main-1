-- Migration 23: maintenance_logs tablosu GRANT düzeltmesi
-- Sorun: maintenance_logs tablosu oluşturulurken authenticated rolüne SELECT yetkisi verilmemişti.
-- Sonuç: Agent arıza detaylarını yüklerken maintenance_logs sorgusu 403 Forbidden alıyordu.

GRANT SELECT, INSERT, UPDATE ON public.maintenance_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.maintenance_logs TO anon;
GRANT SELECT, INSERT, UPDATE ON public.maintenance_logs TO service_role;
