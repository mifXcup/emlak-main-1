-- Current DB patch for user preference sync and Package 2 reserved flags.
-- Apply on existing projects that already have the core schema.

ALTER TABLE IF EXISTS public.users
  ADD COLUMN IF NOT EXISTS preferred_currency TEXT,
  ADD COLUMN IF NOT EXISTS preferred_theme TEXT,
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS first_login BOOLEAN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'users'
  ) THEN
    UPDATE public.users
    SET
      preferred_currency = COALESCE(preferred_currency, 'TRY'),
      preferred_theme = COALESCE(preferred_theme, 'system'),
      first_login = COALESCE(first_login, TRUE);

    ALTER TABLE public.users
      ALTER COLUMN preferred_currency SET DEFAULT 'TRY',
      ALTER COLUMN preferred_theme SET DEFAULT 'system',
      ALTER COLUMN first_login SET DEFAULT TRUE,
      ALTER COLUMN first_login SET NOT NULL;

    ALTER TABLE public.users
      DROP CONSTRAINT IF EXISTS users_preferred_currency_check;
    ALTER TABLE public.users
      ADD CONSTRAINT users_preferred_currency_check
      CHECK (preferred_currency IN ('TRY', 'USD', 'EUR'));

    ALTER TABLE public.users
      DROP CONSTRAINT IF EXISTS users_preferred_theme_check;
    ALTER TABLE public.users
      ADD CONSTRAINT users_preferred_theme_check
      CHECK (preferred_theme IN ('light', 'dark', 'system'));
  END IF;
END $$;
