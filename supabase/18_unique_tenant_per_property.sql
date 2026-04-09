-- ============================================================
-- Migration 18: Kiracı tek mülk kuralı (tenant_id unique)
-- Supabase Dashboard > SQL Editor'de çalıştırın
-- ============================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT tenant_id
    FROM public.properties
    WHERE tenant_id IS NOT NULL
    GROUP BY tenant_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate tenant assignments exist in public.properties. Resolve duplicates before applying unique constraint.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS properties_unique_tenant_id
  ON public.properties (tenant_id)
  WHERE tenant_id IS NOT NULL;

