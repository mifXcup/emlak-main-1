-- Migration 22: receipt_events tablosu GRANT düzeltmesi
-- Sorun: receipt_events tablosu oluşturulurken authenticated/anon rollerine GRANT verilmemişti.
-- Servis rolü bile PostgREST üzerinden 403 alıyordu.

GRANT SELECT, INSERT ON public.receipt_events TO authenticated;
GRANT SELECT, INSERT ON public.receipt_events TO anon;
GRANT SELECT, INSERT ON public.receipt_events TO service_role;

-- notifications tablosu body kolonu: tabloda hem message hem body var,
-- body NOT NULL constraint'i var. message ile senkronize et.
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS body TEXT;
UPDATE public.notifications SET body = message WHERE body IS NULL AND message IS NOT NULL;
