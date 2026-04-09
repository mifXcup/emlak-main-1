ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS employee_access_level TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_employee_access_level_check'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_employee_access_level_check
      CHECK (
        employee_access_level IS NULL
        OR employee_access_level IN ('full', 'limited')
      );
  END IF;
END $$;
