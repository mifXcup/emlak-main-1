ALTER TABLE public.agencies
ADD COLUMN IF NOT EXISTS entity_type TEXT;

UPDATE public.agencies
SET entity_type = 'office'
WHERE entity_type IS NULL OR TRIM(entity_type) = '';

ALTER TABLE public.agencies
ALTER COLUMN entity_type SET DEFAULT 'office';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'agencies_entity_type_check'
  ) THEN
    ALTER TABLE public.agencies
    ADD CONSTRAINT agencies_entity_type_check
    CHECK (entity_type IN ('office', 'company'));
  END IF;
END $$;

ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS brand_color_primary TEXT;

ALTER TABLE public.users
ADD COLUMN IF NOT EXISTS brand_color_secondary TEXT;
