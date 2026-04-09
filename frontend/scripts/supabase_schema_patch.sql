-- Supabase schema patch for app compatibility
-- Safe/idempotent changes for fields used by the frontend.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

ALTER TABLE IF EXISTS properties
  ADD COLUMN IF NOT EXISTS rent_day SMALLINT,
  ADD COLUMN IF NOT EXISTS dues_amount NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS dues_day SMALLINT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'properties' AND column_name = 'rent_day'
  ) THEN
    ALTER TABLE properties DROP CONSTRAINT IF EXISTS properties_rent_day_check;
    ALTER TABLE properties
      ADD CONSTRAINT properties_rent_day_check CHECK (rent_day IS NULL OR (rent_day >= 1 AND rent_day <= 31));
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'properties' AND column_name = 'dues_day'
  ) THEN
    ALTER TABLE properties DROP CONSTRAINT IF EXISTS properties_dues_day_check;
    ALTER TABLE properties
      ADD CONSTRAINT properties_dues_day_check CHECK (dues_day IS NULL OR (dues_day >= 1 AND dues_day <= 31));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS calendar_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('rent', 'dues', 'reminder')),
  event_date DATE NOT NULL,
  amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_calendar_events_property_id ON calendar_events(property_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_tenant_id ON calendar_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_event_date ON calendar_events(event_date);
CREATE INDEX IF NOT EXISTS idx_calendar_events_status ON calendar_events(status);

-- Verification queries
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'properties' AND column_name IN ('rent_day', 'dues_amount', 'dues_day');
-- SELECT to_regclass('public.calendar_events');
