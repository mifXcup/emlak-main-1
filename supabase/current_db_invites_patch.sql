-- Apply to an existing EstateFlow database before deploying invite V1.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('pending', 'active'));

CREATE TABLE IF NOT EXISTS public.invites (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  office_owner_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_by          UUID REFERENCES public.users(id) ON DELETE SET NULL,
  role                TEXT NOT NULL CHECK (role IN ('tenant', 'landlord')),
  contact_label       TEXT NOT NULL,
  token_hash          TEXT NOT NULL UNIQUE,
  code_hash           TEXT,
  prefill_full_name   TEXT,
  prefill_phone       TEXT,
  prefill_email       TEXT,
  expires_at          TIMESTAMPTZ NOT NULL,
  used_at             TIMESTAMPTZ,
  used_by             UUID REFERENCES public.users(id) ON DELETE SET NULL,
  revoked_at          TIMESTAMPTZ,
  revoked_by          UUID REFERENCES public.users(id) ON DELETE SET NULL,
  last_reminded_at    TIMESTAMPTZ,
  reminder_count      INTEGER NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.invites
  ADD COLUMN IF NOT EXISTS code_hash TEXT,
  ADD COLUMN IF NOT EXISTS prefill_full_name TEXT,
  ADD COLUMN IF NOT EXISTS prefill_phone TEXT,
  ADD COLUMN IF NOT EXISTS prefill_email TEXT;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS invited_via_invite_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_invited_via_invite_id_fkey'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_invited_via_invite_id_fkey
      FOREIGN KEY (invited_via_invite_id) REFERENCES public.invites(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.invite_events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_id       UUID REFERENCES public.invites(id) ON DELETE SET NULL,
  event_type      TEXT NOT NULL
                    CHECK (event_type IN ('created', 'registered', 'reminded', 'approved', 'rejected', 'label_updated', 'revoked')),
  actor_id        UUID REFERENCES public.users(id) ON DELETE SET NULL,
  target_user_id  UUID REFERENCES public.users(id) ON DELETE SET NULL,
  payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_status ON public.users(status);
CREATE INDEX IF NOT EXISTS idx_users_invited_via ON public.users(invited_via_invite_id);
CREATE INDEX IF NOT EXISTS idx_invites_office_status ON public.invites(office_owner_id, used_at, revoked_at, expires_at);
CREATE INDEX IF NOT EXISTS idx_invites_created_by ON public.invites(created_by);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invites_code_hash ON public.invites(code_hash) WHERE code_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_invite_events_invite ON public.invite_events(invite_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invite_events_target ON public.invite_events(target_user_id, created_at DESC);

ALTER TABLE public.invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invites_read"   ON public.invites;
DROP POLICY IF EXISTS "invites_insert" ON public.invites;
DROP POLICY IF EXISTS "invites_update" ON public.invites;
DROP POLICY IF EXISTS "invite_events_read"   ON public.invite_events;
DROP POLICY IF EXISTS "invite_events_insert" ON public.invite_events;

CREATE POLICY "invites_read" ON public.invites
  FOR SELECT USING (
    public.get_current_user_role() = 'admin'
    OR office_owner_id = public.get_current_office_owner_id()
    OR used_by = public.get_current_user_id()
  );

CREATE POLICY "invites_insert" ON public.invites
  FOR INSERT WITH CHECK (
    public.get_current_user_role() = 'admin'
    OR office_owner_id = public.get_current_user_id()
    OR (
      public.is_full_employee()
      AND office_owner_id = public.get_current_office_owner_id()
    )
  );

CREATE POLICY "invites_update" ON public.invites
  FOR UPDATE USING (
    public.get_current_user_role() = 'admin'
    OR office_owner_id = public.get_current_office_owner_id()
  )
  WITH CHECK (
    public.get_current_user_role() = 'admin'
    OR office_owner_id = public.get_current_office_owner_id()
  );

CREATE POLICY "invite_events_read" ON public.invite_events
  FOR SELECT USING (
    public.get_current_user_role() = 'admin'
    OR EXISTS (
      SELECT 1 FROM public.invites i
      WHERE i.id = invite_id
        AND i.office_owner_id = public.get_current_office_owner_id()
    )
  );

CREATE POLICY "invite_events_insert" ON public.invite_events
  FOR INSERT WITH CHECK (public.get_current_user_role() = 'admin');

GRANT SELECT ON public.invites, public.invite_events TO authenticated;
GRANT ALL ON public.invites, public.invite_events TO service_role;
