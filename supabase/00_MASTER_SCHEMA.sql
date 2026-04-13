-- ============================================================
-- 00_MASTER_SCHEMA.sql
-- EstateFlow — Sifirdan Supabase Kurulum Paketi
-- Supabase SQL Editor'da TEK SEFERDE calistir.
-- Tum tablolar CREATE TABLE IF NOT EXISTS ile idempotent.
-- Surum: 2026-04-13 | Migration 26 sonrasi tam durum
-- ============================================================

-- ============================================================
-- BOLUM 0: EXTENSIONS
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ============================================================
-- BOLUM 1: TEMEL TABLOLAR (bagimlilik sirasi)
-- Siralama: agencies -> users -> properties -> receipts ->
--   maintenance_requests -> notifications -> calendar_events ->
--   property_documents -> receipt_events -> maintenance_logs ->
--   ad_campaigns -> ad_impressions ->
--   team_tasks -> announcements -> announcement_recipients ->
--   team_messages
-- ============================================================

-- ── 1.1 agencies ────────────────────────────────────────────
-- Emlakci ofisi veya sirket. users.agency_id bu tabloya FK.
CREATE TABLE IF NOT EXISTS public.agencies (
  id                     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity_type            TEXT NOT NULL DEFAULT 'office'
                           CHECK (entity_type IN ('office', 'company')),
  name                   TEXT NOT NULL,
  location               TEXT NOT NULL,
  address                TEXT,
  active_regions         TEXT[]   DEFAULT '{}',
  contact_email          TEXT,
  contact_phone          TEXT,
  logo_url               TEXT,
  banner_url             TEXT,
  brand_color_primary    TEXT     DEFAULT '#D4622B',
  brand_color_secondary  TEXT     DEFAULT '#2C1810',
  subscription_plan      TEXT     DEFAULT 'basic'
                           CHECK (subscription_plan IN ('free', 'basic', 'premium')),
  max_properties         INTEGER  DEFAULT 20,
  contract_start         DATE,
  contract_end           DATE,
  notes                  TEXT,
  status                 TEXT     DEFAULT 'active'
                           CHECK (status IN ('active', 'suspended', 'inactive')),
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.2 users ────────────────────────────────────────────────
-- Tum kullanici profilleri. auth.users ile auth_id uzerinden eslesir.
-- UYARI: Bu tablo sifirdan CREATE edilir; mevcut sistemde
--        01_schema_migration oncesi elle olusturulmustu.
CREATE TABLE IF NOT EXISTS public.users (
  id                     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_id                UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email                  TEXT UNIQUE NOT NULL,
  full_name              TEXT NOT NULL DEFAULT '',
  phone                  TEXT,
  role                   TEXT NOT NULL DEFAULT 'tenant'
                           CHECK (role IN ('admin', 'agent', 'employee', 'landlord', 'tenant')),
  agency_id              UUID REFERENCES public.agencies(id) ON DELETE SET NULL,
  created_by             UUID REFERENCES public.users(id) ON DELETE SET NULL,
  employee_access_level  TEXT
                           CHECK (
                             employee_access_level IS NULL
                             OR employee_access_level IN ('full', 'limited')
                           ),
  avatar_url             TEXT,
  brand_color_primary    TEXT,
  brand_color_secondary  TEXT,
  city                   TEXT,
  district               TEXT,
  push_token             TEXT,
  active                 BOOLEAN NOT NULL DEFAULT TRUE,
  preferred_currency     TEXT     DEFAULT 'TRY'
                           CHECK (preferred_currency IN ('TRY', 'USD', 'EUR')),
  preferred_theme        TEXT     DEFAULT 'system'
                           CHECK (preferred_theme IN ('light', 'dark', 'system')),
  -- Package 2 runtime integration is pending; keep these fields schema-ready.
  terms_accepted_at      TIMESTAMPTZ,
  first_login            BOOLEAN  NOT NULL DEFAULT TRUE,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.3 properties ───────────────────────────────────────────
-- Mulk kayitlari.
-- UYARI: Bu tablonun CREATE TABLE ifadesi hicbir migration
--        dosyasinda yoktu; sadece ALTER TABLE ile guncellenmisti.
CREATE TABLE IF NOT EXISTS public.properties (
  id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_id           UUID REFERENCES public.users(id) ON DELETE SET NULL,
  employee_id        UUID REFERENCES public.users(id) ON DELETE SET NULL,
  landlord_id        UUID REFERENCES public.users(id) ON DELETE SET NULL,
  tenant_id          UUID REFERENCES public.users(id) ON DELETE SET NULL,
  address            TEXT NOT NULL,
  city               TEXT NOT NULL,
  district           TEXT NOT NULL,
  property_type      TEXT NOT NULL,        -- apartment, house, commercial
  description        TEXT,
  status             TEXT NOT NULL DEFAULT 'vacant'
                       CHECK (status IN ('vacant', 'occupied', 'maintenance')),
  monthly_rent       NUMERIC NOT NULL,
  dues_amount        NUMERIC,
  dues_day           INTEGER,
  rent_day           INTEGER,
  deposit_amount     NUMERIC,
  deposit_currency   TEXT DEFAULT 'TRY'
                       CHECK (deposit_currency IN ('TRY', 'USD', 'EUR')),
  contract_start     DATE,
  contract_end       DATE,
  contract_duration  INTEGER,
  area               NUMERIC,
  heating            TEXT,
  amenities          JSONB,
  is_furnished       BOOLEAN,
  images             TEXT[],
  -- Kiracı onboarding belge URL'leri (07_tenant_docs)
  identity_doc_url   TEXT,
  income_doc_url     TEXT,
  contract_doc_url   TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.4 receipts ─────────────────────────────────────────────
-- Odeme ve dekont kayitlari.
-- UYARI: Bu tablonun CREATE TABLE ifadesi hicbir migration
--        dosyasinda yoktu.
CREATE TABLE IF NOT EXISTS public.receipts (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id                UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  uploaded_by                UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  reviewed_by                UUID REFERENCES public.users(id) ON DELETE SET NULL,
  replaces_receipt_id        UUID REFERENCES public.receipts(id) ON DELETE SET NULL,
  withdrawn_by               UUID REFERENCES public.users(id) ON DELETE SET NULL,
  decision_revoked_by        UUID REFERENCES public.users(id) ON DELETE SET NULL,
  receipt_type               TEXT NOT NULL
                               CHECK (receipt_type IN ('rent', 'dues', 'other')),
  amount                     NUMERIC NOT NULL,
  month                      TEXT NOT NULL,      -- YYYY-MM
  status                     TEXT NOT NULL DEFAULT 'pending'
                               CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  document_url               TEXT,
  storage_path               TEXT,
  notes                      TEXT,
  uploader_name              TEXT,
  reviewer_name              TEXT,
  auto_approved_at           TIMESTAMPTZ,
  pending_since_at           TIMESTAMPTZ,
  withdrawn_at               TIMESTAMPTZ,
  withdrawal_reason          TEXT,
  decision_revoked_at        TIMESTAMPTZ,
  decision_revocation_reason TEXT,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.5 maintenance_requests ─────────────────────────────────
-- Bakim ve ariza talepleri.
-- UYARI: Bu tablonun CREATE TABLE ifadesi hicbir migration
--        dosyasinda yoktu.
CREATE TABLE IF NOT EXISTS public.maintenance_requests (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id              UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  created_by               UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  title                    TEXT NOT NULL,
  description              TEXT NOT NULL,
  status                   TEXT NOT NULL DEFAULT 'pending'
                             CHECK (status IN ('pending', 'in_progress', 'completed', 'rejected')),
  priority                 TEXT NOT NULL DEFAULT 'medium'
                             CHECK (priority IN ('low', 'medium', 'high')),
  photo_urls               TEXT[]   DEFAULT '{}',
  creator_name             TEXT,
  creator_role             TEXT,
  issue_type               TEXT,
  seen_at                  TIMESTAMPTZ,
  seen_by                  UUID REFERENCES public.users(id) ON DELETE SET NULL,
  tenant_approved_at       TIMESTAMPTZ,
  tenant_rejected_at       TIMESTAMPTZ,
  tenant_rejection_reason  TEXT,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.6 notifications ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,    -- maintenance | receipt | task | announcement | team_message
  title       TEXT NOT NULL,
  message     TEXT NOT NULL,
  body        TEXT,             -- message ile senkronize, bazi istemciler body bekler
  related_id  UUID,             -- ilgili kaydin id'si (maintenance, receipt, task vb.)
  read        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.7 calendar_events ──────────────────────────────────────
-- UYARI: Bu tablonun CREATE TABLE ifadesi hicbir migration
--        dosyasinda yoktu. Supabase'de muhtemelen elle olusturulmustu.
CREATE TABLE IF NOT EXISTS public.calendar_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES public.users(id) ON DELETE SET NULL,
  tenant_id   UUID REFERENCES public.users(id) ON DELETE SET NULL,
  title       TEXT NOT NULL,
  event_type  TEXT,
  event_date  TIMESTAMPTZ NOT NULL,
  status      TEXT DEFAULT 'active',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.8 property_documents ───────────────────────────────────
CREATE TABLE IF NOT EXISTS public.property_documents (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id  UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  category     TEXT NOT NULL,
  title        TEXT NOT NULL,
  file_url     TEXT NOT NULL,
  storage_path TEXT,
  uploaded_by  UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.9 receipt_events ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.receipt_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id  UUID NOT NULL REFERENCES public.receipts(id) ON DELETE CASCADE,
  event_type  TEXT NOT NULL,
  actor_id    UUID REFERENCES public.users(id) ON DELETE SET NULL,
  detail      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.10 maintenance_logs ────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.maintenance_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id  UUID NOT NULL REFERENCES public.maintenance_requests(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  user_name   TEXT NOT NULL,
  user_role   TEXT NOT NULL,
  note        TEXT,
  photo_urls  TEXT[]   DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.11 ad_campaigns ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.ad_campaigns (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type             TEXT NOT NULL
                     CHECK (type IN ('inline_ad', 'news', 'testimonial', 'service', 'interstitial')),
  title            TEXT,
  body             TEXT,
  image_url        TEXT,
  link_url         TEXT,
  sort_order       INTEGER  DEFAULT 0,
  -- Testimonial alanlari
  client_name      TEXT,
  client_avatar    TEXT,
  client_rating    NUMERIC(2,1)
                     CHECK (client_rating IS NULL OR (client_rating >= 1.0 AND client_rating <= 5.0)),
  client_title     TEXT,
  client_company   TEXT,
  -- Service alanlari
  service_icon     TEXT,
  -- Interstitial alanlari
  daily_frequency  INTEGER  DEFAULT 2
                     CHECK (daily_frequency IS NULL OR (daily_frequency >= 1 AND daily_frequency <= 10)),
  lock_duration    INTEGER  DEFAULT 0,
  modal_width_pct  INTEGER  DEFAULT 85,
  image_height_pct INTEGER  DEFAULT 35,
  start_hour       INTEGER  DEFAULT 7,
  -- Advertiser / Company alanlari (AdminCampaignPayload ile eslesiyor)
  company_name        TEXT,
  company_description TEXT,
  company_logo        TEXT,
  company_banner      TEXT,
  contact_email       TEXT,
  contact_phone       TEXT,
  contact_address     TEXT,
  contact_website     TEXT,
  -- Hedefleme
  target_roles      TEXT[]   DEFAULT ARRAY['agent','landlord','tenant','employee'],
  target_provinces  TEXT[],
  target_districts  TEXT[],
  target_agency_ids UUID[],
  -- Zamanlama
  active      BOOLEAN  NOT NULL DEFAULT TRUE,
  start_date  DATE,
  end_date    DATE,
  -- Meta
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.12 ad_impressions ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.ad_impressions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_id         UUID NOT NULL REFERENCES public.ad_campaigns(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  shown_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  show_count    INTEGER NOT NULL DEFAULT 1,
  last_shown_at TIMESTAMPTZ,
  UNIQUE(ad_id, user_id, shown_date)
);

-- ── 1.13 team_tasks ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.team_tasks (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  office_owner_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_by           UUID REFERENCES public.users(id) ON DELETE SET NULL,
  assignee_id          UUID REFERENCES public.users(id) ON DELETE SET NULL,
  task_type            TEXT NOT NULL
                         CHECK (task_type IN (
                           'property_showing', 'office_meeting', 'client_meeting',
                           'document_delivery', 'site_visit'
                         )),
  title                TEXT NOT NULL,
  description          TEXT,
  property_id          UUID REFERENCES public.properties(id) ON DELETE SET NULL,
  customer_name        TEXT,
  customer_phone       TEXT,
  scheduled_at         TIMESTAMPTZ NOT NULL,
  repeat_enabled       BOOLEAN NOT NULL DEFAULT FALSE,
  status               TEXT NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  started_at           TIMESTAMPTZ,
  completed_at         TIMESTAMPTZ,
  completion_note      TEXT,
  completion_photo_urls TEXT[] NOT NULL DEFAULT '{}',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.14 announcements ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.announcements (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  office_owner_id  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_by       UUID REFERENCES public.users(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  body             TEXT NOT NULL,
  attachment_path  TEXT,
  attachment_kind  TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 1.15 announcement_recipients ─────────────────────────────
CREATE TABLE IF NOT EXISTS public.announcement_recipients (
  announcement_id UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  read_at         TIMESTAMPTZ,
  reminded_at     TIMESTAMPTZ,
  reminder_count  INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (announcement_id, user_id)
);

-- ── 1.16 team_messages ───────────────────────────────────────
-- team_messages icin RLS politikalari eksiktir (kritik bulgu #5)
CREATE TABLE IF NOT EXISTS public.team_messages (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  office_id  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  sender_id  UUID REFERENCES public.users(id) ON DELETE SET NULL,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================
-- BOLUM 2: UNIQUE INDEX'LER
-- ============================================================

-- Bir kiraci en fazla bir mulke atanabilir
CREATE UNIQUE INDEX IF NOT EXISTS properties_unique_tenant_id
  ON public.properties(tenant_id)
  WHERE tenant_id IS NOT NULL;


-- ============================================================
-- BOLUM 3: PERFORMANS INDEX'LERİ
-- ============================================================

-- users
CREATE INDEX IF NOT EXISTS idx_users_auth_id        ON public.users(auth_id);
CREATE INDEX IF NOT EXISTS idx_users_role           ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_users_agency_id      ON public.users(agency_id);
CREATE INDEX IF NOT EXISTS idx_users_created_by     ON public.users(created_by);

-- properties
CREATE INDEX IF NOT EXISTS idx_properties_agent_id    ON public.properties(agent_id);
CREATE INDEX IF NOT EXISTS idx_properties_landlord_id ON public.properties(landlord_id);
CREATE INDEX IF NOT EXISTS idx_properties_tenant_id   ON public.properties(tenant_id);
CREATE INDEX IF NOT EXISTS idx_properties_employee_id ON public.properties(employee_id);
CREATE INDEX IF NOT EXISTS idx_properties_status      ON public.properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_city        ON public.properties(city);
CREATE INDEX IF NOT EXISTS idx_properties_is_furnished
  ON public.properties(is_furnished)
  WHERE is_furnished IS NOT NULL;

-- receipts
CREATE INDEX IF NOT EXISTS idx_receipts_property_id   ON public.receipts(property_id);
CREATE INDEX IF NOT EXISTS idx_receipts_uploaded_by   ON public.receipts(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_receipts_status        ON public.receipts(status);
CREATE INDEX IF NOT EXISTS idx_receipts_month         ON public.receipts(month);
CREATE INDEX IF NOT EXISTS idx_receipts_created_at    ON public.receipts(created_at DESC);

-- maintenance_requests
CREATE INDEX IF NOT EXISTS idx_maint_property_id   ON public.maintenance_requests(property_id);
CREATE INDEX IF NOT EXISTS idx_maint_created_by    ON public.maintenance_requests(created_by);
CREATE INDEX IF NOT EXISTS idx_maint_status        ON public.maintenance_requests(status);
CREATE INDEX IF NOT EXISTS idx_maint_created_at    ON public.maintenance_requests(created_at DESC);

-- notifications
CREATE INDEX IF NOT EXISTS idx_notif_user   ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notif_unread ON public.notifications(user_id, read);

-- calendar_events
CREATE INDEX IF NOT EXISTS idx_cal_property_id ON public.calendar_events(property_id);
CREATE INDEX IF NOT EXISTS idx_cal_event_date  ON public.calendar_events(event_date);

-- receipt_events
CREATE INDEX IF NOT EXISTS idx_receipt_events_receipt_id_created_at
  ON public.receipt_events(receipt_id, created_at DESC);

-- maintenance_logs
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_request_id
  ON public.maintenance_logs(request_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_logs_created_at
  ON public.maintenance_logs(created_at DESC);

-- ad_campaigns
CREATE INDEX IF NOT EXISTS idx_ad_campaigns_type        ON public.ad_campaigns(type);
CREATE INDEX IF NOT EXISTS idx_ad_campaigns_active      ON public.ad_campaigns(active, start_date, end_date);

-- ad_impressions
CREATE INDEX IF NOT EXISTS idx_ad_impressions_user_date ON public.ad_impressions(user_id, shown_date);

-- team_tasks
CREATE INDEX IF NOT EXISTS idx_team_tasks_office_scheduled
  ON public.team_tasks(office_owner_id, scheduled_at ASC);
CREATE INDEX IF NOT EXISTS idx_team_tasks_assignee_status
  ON public.team_tasks(assignee_id, status, scheduled_at ASC);
CREATE INDEX IF NOT EXISTS idx_team_tasks_type_completed
  ON public.team_tasks(task_type, completed_at DESC);

-- announcements
CREATE INDEX IF NOT EXISTS idx_announcements_office_created
  ON public.announcements(office_owner_id, created_at DESC);

-- announcement_recipients
CREATE INDEX IF NOT EXISTS idx_announcement_recipients_user_read
  ON public.announcement_recipients(user_id, read_at, reminded_at);

-- team_messages
CREATE INDEX IF NOT EXISTS idx_team_messages_office_created
  ON public.team_messages(office_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_team_messages_sender_created
  ON public.team_messages(sender_id, created_at DESC);


-- ============================================================
-- BOLUM 4: YARDIMCI FONKSIYONLAR (RLS icin)
-- SECURITY DEFINER: RLS'yi bypass ederek rol bilgisini okur,
-- bu sayede users tablosunda recursive policy tetiklenmez.
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_current_user_id()
RETURNS UUID
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT id FROM public.users WHERE auth_id = auth.uid() LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE auth_id = auth.uid() LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_current_employee_access_level()
RETURNS TEXT
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT employee_access_level FROM public.users WHERE auth_id = auth.uid() LIMIT 1
$$;

-- Employee'nin bagli oldugu office sahibinin id'si
-- Agent ise kendi id'sini dondurur; employee ise created_by'yi dondurur
CREATE OR REPLACE FUNCTION public.get_current_office_owner_id()
RETURNS UUID
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT
    CASE
      WHEN role = 'employee' THEN COALESCE(created_by, id)
      ELSE id
    END
  FROM public.users
  WHERE auth_id = auth.uid()
  LIMIT 1
$$;

-- Employee full access kontrolu
CREATE OR REPLACE FUNCTION public.is_full_employee()
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role = 'employee' AND employee_access_level = 'full'
     FROM public.users WHERE auth_id = auth.uid() LIMIT 1),
    FALSE
  )
$$;

-- Mulke erisim hakkini kontrol eder (admin/agent/full-employee/atanmis/landlord/tenant)
CREATE OR REPLACE FUNCTION public.current_user_can_view_property(target_property_id UUID)
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.properties p
    WHERE p.id = target_property_id
      AND (
        public.get_current_user_role() = 'admin'
        OR (
          public.get_current_user_role() = 'agent'
          AND p.agent_id = public.get_current_user_id()
        )
        OR (
          public.get_current_user_role() = 'employee'
          AND public.is_full_employee()
          AND p.agent_id = public.get_current_office_owner_id()
        )
        OR p.employee_id = public.get_current_user_id()
        OR p.landlord_id = public.get_current_user_id()
        OR p.tenant_id   = public.get_current_user_id()
      )
  )
$$;

-- Mulku yonetme hakkini kontrol eder (admin/agent/full-employee)
CREATE OR REPLACE FUNCTION public.current_user_can_manage_property(target_property_id UUID)
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.properties p
    WHERE p.id = target_property_id
      AND (
        public.get_current_user_role() = 'admin'
        OR (
          public.get_current_user_role() = 'agent'
          AND p.agent_id = public.get_current_user_id()
        )
        OR (
          public.get_current_user_role() = 'employee'
          AND public.is_full_employee()
          AND p.agent_id = public.get_current_office_owner_id()
        )
      )
  )
$$;

-- Maintenance scope goruntu hakkini kontrol eder
CREATE OR REPLACE FUNCTION public.current_user_can_view_maintenance_scope(target_scope_id UUID)
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT
    public.current_user_can_view_property(target_scope_id)
    OR EXISTS (
      SELECT 1 FROM public.maintenance_requests mr
      WHERE mr.id = target_scope_id
        AND public.current_user_can_view_property(mr.property_id)
    )
$$;

-- Office izolasyon fonksiyonu: team scope kontrolu
CREATE OR REPLACE FUNCTION public.current_user_office_owner_id()
RETURNS UUID
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT public.get_current_office_owner_id()
$$;


-- ============================================================
-- BOLUM 5: TRIGGER FONKSIYONLARI
-- ============================================================

-- auth.users INSERT tetikleyicisi: profil otomatik olustur
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  new_role TEXT := COALESCE(NEW.raw_user_meta_data->>'role', 'tenant');
BEGIN
  INSERT INTO public.users (
    auth_id, email, role, full_name, phone,
    city, district, employee_access_level, active, created_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    new_role,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.raw_user_meta_data->>'phone',
    NULLIF(NEW.raw_user_meta_data->>'city', ''),
    NULLIF(NEW.raw_user_meta_data->>'district', ''),
    CASE
      WHEN new_role = 'employee'
        THEN COALESCE(NULLIF(NEW.raw_user_meta_data->>'employee_access_level', ''), 'limited')
      ELSE NULL
    END,
    TRUE,
    NOW()
  )
  ON CONFLICT (auth_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- updated_at otomatik guncelleme fonksiyonu
CREATE OR REPLACE FUNCTION public.update_modified_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- agencies updated_at trigger
DROP TRIGGER IF EXISTS handle_updated_at ON public.agencies;
CREATE TRIGGER handle_updated_at
  BEFORE UPDATE ON public.agencies
  FOR EACH ROW EXECUTE FUNCTION public.update_modified_column();

-- ad_campaigns updated_at trigger
CREATE OR REPLACE FUNCTION public.update_ad_campaigns_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_ad_campaigns_updated_at ON public.ad_campaigns;
CREATE TRIGGER update_ad_campaigns_updated_at
  BEFORE UPDATE ON public.ad_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.update_ad_campaigns_updated_at();

-- calendar_events otomatik temizlik fonksiyonu (12_fix baz alan)
CREATE OR REPLACE FUNCTION public.cleanup_old_calendar_events()
RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM public.calendar_events
  WHERE event_date < NOW() - INTERVAL '30 days';
END;
$$;


-- ============================================================
-- BOLUM 6: ROW LEVEL SECURITY — ETKINLESTIR
-- ============================================================

ALTER TABLE public.users                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agencies              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_requests  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_documents    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipt_events        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_campaigns          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_impressions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_tasks            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_recipients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_messages         ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- BOLUM 7: RLS POLİTİKALARI
-- Son aktif politika versiyonu: Migration 21 + duzeltmeler
-- ============================================================

-- ── USERS ───────────────────────────────────────────────────
DROP POLICY IF EXISTS "users_read"         ON public.users;
DROP POLICY IF EXISTS "users_insert"       ON public.users;
DROP POLICY IF EXISTS "users_update_self"  ON public.users;
DROP POLICY IF EXISTS "users_update_admin" ON public.users;

-- Kendi satiri, admin, agent (kendi olusturduklari), full employee
CREATE POLICY "users_read" ON public.users
  FOR SELECT USING (
    auth_id = auth.uid()
    OR public.get_current_user_role() = 'admin'
    OR (
      public.get_current_user_role() = 'agent'
      AND (id = public.get_current_user_id() OR created_by = public.get_current_user_id())
    )
    OR (
      public.get_current_user_role() = 'employee'
      AND public.is_full_employee()
      AND (
        id = public.get_current_office_owner_id()
        OR created_by = public.get_current_office_owner_id()
      )
    )
    OR EXISTS (
      SELECT 1 FROM public.properties p
      WHERE public.current_user_can_view_property(p.id)
        AND public.users.id IN (p.agent_id, p.employee_id, p.landlord_id, p.tenant_id)
    )
  );

-- Sadece trigger veya backend (service_role) ekleyebilir; istemciden INSERT yok
-- INSERT policy kasitli olarak tanimlanmadi.

-- Kullanici kendi satirini guncelleyebilir
CREATE POLICY "users_update_self" ON public.users
  FOR UPDATE USING (id = public.get_current_user_id())
  WITH CHECK (id = public.get_current_user_id());

-- Admin tum kullanicilari guncelleyebilir
CREATE POLICY "users_update_admin" ON public.users
  FOR UPDATE USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');


-- ── AGENCIES ────────────────────────────────────────────────
DROP POLICY IF EXISTS "admins_view_all_agencies"  ON public.agencies;
DROP POLICY IF EXISTS "admins_insert_agencies"    ON public.agencies;
DROP POLICY IF EXISTS "admins_update_agencies"    ON public.agencies;
DROP POLICY IF EXISTS "admins_delete_agencies"    ON public.agencies;
DROP POLICY IF EXISTS "users_view_own_agency"     ON public.agencies;
-- Eski adlar (14 migration'dan)
DROP POLICY IF EXISTS "Admins can view all agencies"    ON public.agencies;
DROP POLICY IF EXISTS "Admins can insert agencies"      ON public.agencies;
DROP POLICY IF EXISTS "Admins can update agencies"      ON public.agencies;
DROP POLICY IF EXISTS "Admins can delete agencies"      ON public.agencies;
DROP POLICY IF EXISTS "Users can view their own agency" ON public.agencies;

CREATE POLICY "admins_view_all_agencies" ON public.agencies
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "admins_insert_agencies" ON public.agencies
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "admins_update_agencies" ON public.agencies
  FOR UPDATE
  USING (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin'));

CREATE POLICY "admins_delete_agencies" ON public.agencies
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.users WHERE auth_id = auth.uid() AND role = 'admin')
  );

-- Agent ve Employee kendi ofisini gorebilir
CREATE POLICY "users_view_own_agency" ON public.agencies
  FOR SELECT USING (
    id = (SELECT agency_id FROM public.users WHERE auth_id = auth.uid())
  );


-- ── PROPERTIES ──────────────────────────────────────────────
DROP POLICY IF EXISTS "props_read"   ON public.properties;
DROP POLICY IF EXISTS "props_write"  ON public.properties;
DROP POLICY IF EXISTS "props_update" ON public.properties;
DROP POLICY IF EXISTS "props_delete" ON public.properties;

CREATE POLICY "props_read" ON public.properties
  FOR SELECT USING (public.current_user_can_view_property(id));

CREATE POLICY "props_write" ON public.properties
  FOR INSERT WITH CHECK (
    public.get_current_user_role() = 'admin'
    OR (
      public.get_current_user_role() = 'agent'
      AND agent_id = public.get_current_user_id()
    )
    OR (
      public.get_current_user_role() = 'employee'
      AND public.is_full_employee()
      AND agent_id = public.get_current_office_owner_id()
    )
  );

CREATE POLICY "props_update" ON public.properties
  FOR UPDATE USING (public.current_user_can_manage_property(id))
  WITH CHECK (public.current_user_can_manage_property(id));

CREATE POLICY "props_delete" ON public.properties
  FOR DELETE USING (public.current_user_can_manage_property(id));


-- ── RECEIPTS ────────────────────────────────────────────────
DROP POLICY IF EXISTS "receipts_read"   ON public.receipts;
DROP POLICY IF EXISTS "receipts_insert" ON public.receipts;
DROP POLICY IF EXISTS "receipts_update" ON public.receipts;
DROP POLICY IF EXISTS "receipts_delete" ON public.receipts;

CREATE POLICY "receipts_read" ON public.receipts
  FOR SELECT USING (public.current_user_can_view_property(property_id));

CREATE POLICY "receipts_insert" ON public.receipts
  FOR INSERT WITH CHECK (public.current_user_can_view_property(property_id));

CREATE POLICY "receipts_update" ON public.receipts
  FOR UPDATE USING (public.current_user_can_view_property(property_id))
  WITH CHECK (public.current_user_can_view_property(property_id));

CREATE POLICY "receipts_delete" ON public.receipts
  FOR DELETE USING (public.current_user_can_manage_property(property_id));


-- ── RECEIPT_EVENTS ──────────────────────────────────────────
DROP POLICY IF EXISTS "receipt_events_read"   ON public.receipt_events;
DROP POLICY IF EXISTS "receipt_events_insert" ON public.receipt_events;

CREATE POLICY "receipt_events_read" ON public.receipt_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.receipts r
      WHERE r.id = receipt_id
        AND public.current_user_can_view_property(r.property_id)
    )
  );

CREATE POLICY "receipt_events_insert" ON public.receipt_events
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.receipts r
      WHERE r.id = receipt_id
        AND public.current_user_can_view_property(r.property_id)
    )
  );


-- ── MAINTENANCE_REQUESTS ────────────────────────────────────
DROP POLICY IF EXISTS "maint_read"   ON public.maintenance_requests;
DROP POLICY IF EXISTS "maint_insert" ON public.maintenance_requests;
DROP POLICY IF EXISTS "maint_update" ON public.maintenance_requests;
DROP POLICY IF EXISTS "maint_delete" ON public.maintenance_requests;

CREATE POLICY "maint_read" ON public.maintenance_requests
  FOR SELECT USING (public.current_user_can_view_property(property_id));

CREATE POLICY "maint_insert" ON public.maintenance_requests
  FOR INSERT WITH CHECK (public.current_user_can_view_property(property_id));

CREATE POLICY "maint_update" ON public.maintenance_requests
  FOR UPDATE USING (public.current_user_can_view_property(property_id))
  WITH CHECK (public.current_user_can_view_property(property_id));

CREATE POLICY "maint_delete" ON public.maintenance_requests
  FOR DELETE USING (public.current_user_can_manage_property(property_id));


-- ── MAINTENANCE_LOGS ────────────────────────────────────────
DROP POLICY IF EXISTS "logs_read"   ON public.maintenance_logs;
DROP POLICY IF EXISTS "logs_insert" ON public.maintenance_logs;

CREATE POLICY "logs_read" ON public.maintenance_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.maintenance_requests mr
      WHERE mr.id = request_id
        AND public.current_user_can_view_property(mr.property_id)
    )
  );

CREATE POLICY "logs_insert" ON public.maintenance_logs
  FOR INSERT WITH CHECK (
    user_id = public.get_current_user_id()
    AND EXISTS (
      SELECT 1 FROM public.maintenance_requests mr
      WHERE mr.id = request_id
        AND public.current_user_can_view_property(mr.property_id)
    )
  );


-- ── NOTIFICATIONS ───────────────────────────────────────────
DROP POLICY IF EXISTS "notif_read"   ON public.notifications;
DROP POLICY IF EXISTS "notif_insert" ON public.notifications;
DROP POLICY IF EXISTS "notif_update" ON public.notifications;

-- Kullanici sadece kendi bildirimlerini okur
CREATE POLICY "notif_read" ON public.notifications
  FOR SELECT USING (
    user_id = public.get_current_user_id()
  );

-- Backend service_role bypass ile yazar; istemci katmaninda kontrol
-- TRUE = service_role harimdaki authenticated kullanicinin da yazmasina izin ver.
-- RLS bypass zaten service_role ile otomatik yapilir.
CREATE POLICY "notif_insert" ON public.notifications
  FOR INSERT WITH CHECK (TRUE);

-- Kullanici kendi bildirimini okundu isaretle
CREATE POLICY "notif_update" ON public.notifications
  FOR UPDATE USING (user_id = public.get_current_user_id());


-- ── CALENDAR_EVENTS ─────────────────────────────────────────
DROP POLICY IF EXISTS "cal_read"   ON public.calendar_events;
DROP POLICY IF EXISTS "cal_insert" ON public.calendar_events;
DROP POLICY IF EXISTS "cal_update" ON public.calendar_events;
DROP POLICY IF EXISTS "cal_delete" ON public.calendar_events;

CREATE POLICY "cal_read" ON public.calendar_events
  FOR SELECT USING (public.current_user_can_view_property(property_id));

CREATE POLICY "cal_insert" ON public.calendar_events
  FOR INSERT WITH CHECK (public.current_user_can_manage_property(property_id));

CREATE POLICY "cal_update" ON public.calendar_events
  FOR UPDATE USING (public.current_user_can_manage_property(property_id))
  WITH CHECK (public.current_user_can_manage_property(property_id));

CREATE POLICY "cal_delete" ON public.calendar_events
  FOR DELETE USING (public.current_user_can_manage_property(property_id));


-- ── PROPERTY_DOCUMENTS ──────────────────────────────────────
DROP POLICY IF EXISTS "docs_read"   ON public.property_documents;
DROP POLICY IF EXISTS "docs_insert" ON public.property_documents;
DROP POLICY IF EXISTS "docs_update" ON public.property_documents;
DROP POLICY IF EXISTS "docs_delete" ON public.property_documents;

CREATE POLICY "docs_read" ON public.property_documents
  FOR SELECT USING (public.current_user_can_view_property(property_id));

CREATE POLICY "docs_insert" ON public.property_documents
  FOR INSERT WITH CHECK (
    uploaded_by = public.get_current_user_id()
    AND public.current_user_can_manage_property(property_id)
  );

CREATE POLICY "docs_update" ON public.property_documents
  FOR UPDATE USING (public.current_user_can_manage_property(property_id))
  WITH CHECK (public.current_user_can_manage_property(property_id));

CREATE POLICY "docs_delete" ON public.property_documents
  FOR DELETE USING (public.current_user_can_manage_property(property_id));


-- ── AD_CAMPAIGNS ────────────────────────────────────────────
DROP POLICY IF EXISTS "ads_read_active"  ON public.ad_campaigns;
DROP POLICY IF EXISTS "ads_admin_all"    ON public.ad_campaigns;

-- Herkes aktif & tarih araligindaki kampanyalari okuyabilir
CREATE POLICY "ads_read_active" ON public.ad_campaigns
  FOR SELECT USING (
    active = TRUE
    AND (start_date IS NULL OR start_date <= CURRENT_DATE)
    AND (end_date IS NULL OR end_date >= CURRENT_DATE)
  );

-- Admin tum kampanyalari yonetebilir (backend service_role ile de calisir)
CREATE POLICY "ads_admin_all" ON public.ad_campaigns
  FOR ALL USING (public.get_current_user_role() = 'admin')
  WITH CHECK (public.get_current_user_role() = 'admin');


-- ── AD_IMPRESSIONS ──────────────────────────────────────────
DROP POLICY IF EXISTS "impressions_self_read"   ON public.ad_impressions;
DROP POLICY IF EXISTS "impressions_self_insert" ON public.ad_impressions;
DROP POLICY IF EXISTS "impressions_self_update" ON public.ad_impressions;

CREATE POLICY "impressions_self_read" ON public.ad_impressions
  FOR SELECT USING (user_id = public.get_current_user_id());

CREATE POLICY "impressions_self_insert" ON public.ad_impressions
  FOR INSERT WITH CHECK (user_id = public.get_current_user_id());

CREATE POLICY "impressions_self_update" ON public.ad_impressions
  FOR UPDATE USING (user_id = public.get_current_user_id());


-- ── TEAM_TASKS ──────────────────────────────────────────────
-- Uyari: 24_team_hub.sql'de team_tasks icin RLS tanimlanmamisti.
-- Bu eksiklik burada giderildi.
DROP POLICY IF EXISTS "team_tasks_read"   ON public.team_tasks;
DROP POLICY IF EXISTS "team_tasks_insert" ON public.team_tasks;
DROP POLICY IF EXISTS "team_tasks_update" ON public.team_tasks;
DROP POLICY IF EXISTS "team_tasks_delete" ON public.team_tasks;

-- Office sahibi ve ofis calisanlari gorevleri gorebilir
CREATE POLICY "team_tasks_read" ON public.team_tasks
  FOR SELECT USING (
    office_owner_id = public.get_current_office_owner_id()
    OR assignee_id = public.get_current_user_id()
    OR public.get_current_user_role() = 'admin'
  );

-- Office sahibi veya full employee gorev olusturabilir
CREATE POLICY "team_tasks_insert" ON public.team_tasks
  FOR INSERT WITH CHECK (
    office_owner_id = public.get_current_user_id()
    OR (
      public.is_full_employee()
      AND office_owner_id = public.get_current_office_owner_id()
    )
    OR public.get_current_user_role() = 'admin'
  );

-- Gorev atananlar ve office sahibi guncelleyebilir
CREATE POLICY "team_tasks_update" ON public.team_tasks
  FOR UPDATE USING (
    office_owner_id = public.get_current_office_owner_id()
    OR assignee_id = public.get_current_user_id()
    OR public.get_current_user_role() = 'admin'
  )
  WITH CHECK (
    office_owner_id = public.get_current_office_owner_id()
    OR assignee_id = public.get_current_user_id()
    OR public.get_current_user_role() = 'admin'
  );

-- Sadece office sahibi silebilir
CREATE POLICY "team_tasks_delete" ON public.team_tasks
  FOR DELETE USING (
    office_owner_id = public.get_current_user_id()
    OR public.get_current_user_role() = 'admin'
  );


-- ── ANNOUNCEMENTS ───────────────────────────────────────────
-- Uyari: 24_team_hub.sql'de announcements icin RLS tanimlanmamisti.
DROP POLICY IF EXISTS "announcements_read"   ON public.announcements;
DROP POLICY IF EXISTS "announcements_insert" ON public.announcements;
DROP POLICY IF EXISTS "announcements_update" ON public.announcements;
DROP POLICY IF EXISTS "announcements_delete" ON public.announcements;

-- Office sahibi/calisanlari ve admin gorebilir
CREATE POLICY "announcements_read" ON public.announcements
  FOR SELECT USING (
    office_owner_id = public.get_current_office_owner_id()
    OR public.get_current_user_role() = 'admin'
  );

CREATE POLICY "announcements_insert" ON public.announcements
  FOR INSERT WITH CHECK (
    office_owner_id = public.get_current_user_id()
    OR (
      public.is_full_employee()
      AND office_owner_id = public.get_current_office_owner_id()
    )
    OR public.get_current_user_role() = 'admin'
  );

CREATE POLICY "announcements_update" ON public.announcements
  FOR UPDATE USING (
    office_owner_id = public.get_current_office_owner_id()
    OR public.get_current_user_role() = 'admin'
  )
  WITH CHECK (
    office_owner_id = public.get_current_office_owner_id()
    OR public.get_current_user_role() = 'admin'
  );

CREATE POLICY "announcements_delete" ON public.announcements
  FOR DELETE USING (
    office_owner_id = public.get_current_user_id()
    OR public.get_current_user_role() = 'admin'
  );


-- ── ANNOUNCEMENT_RECIPIENTS ─────────────────────────────────
-- Uyari: 24_team_hub.sql'de announcement_recipients icin RLS yoktu.
DROP POLICY IF EXISTS "ann_recipients_read"   ON public.announcement_recipients;
DROP POLICY IF EXISTS "ann_recipients_insert" ON public.announcement_recipients;
DROP POLICY IF EXISTS "ann_recipients_update" ON public.announcement_recipients;

-- Alici kendi kaydini gorebilir; office sahibi/admin hepsini
CREATE POLICY "ann_recipients_read" ON public.announcement_recipients
  FOR SELECT USING (
    user_id = public.get_current_user_id()
    OR EXISTS (
      SELECT 1 FROM public.announcements a
      WHERE a.id = announcement_id
        AND a.office_owner_id = public.get_current_office_owner_id()
    )
    OR public.get_current_user_role() = 'admin'
  );

-- Backend/service_role ekleyebilir (TRUE with check)
CREATE POLICY "ann_recipients_insert" ON public.announcement_recipients
  FOR INSERT WITH CHECK (TRUE);

-- Kullanici kendi okuma durumunu guncelleyebilir
CREATE POLICY "ann_recipients_update" ON public.announcement_recipients
  FOR UPDATE USING (user_id = public.get_current_user_id())
  WITH CHECK (user_id = public.get_current_user_id());


-- ── TEAM_MESSAGES ───────────────────────────────────────────
-- Uyari: 25_team_messages.sql'de RLS tanimlanmamisti.
DROP POLICY IF EXISTS "team_messages_read"   ON public.team_messages;
DROP POLICY IF EXISTS "team_messages_insert" ON public.team_messages;

-- Ayni ofis sahibine bagli kullanicilar mesajlari gorebilir
CREATE POLICY "team_messages_read" ON public.team_messages
  FOR SELECT USING (
    office_id = public.get_current_office_owner_id()
    OR public.get_current_user_role() = 'admin'
  );

-- Ayni ofis sahibine bagli kullanicilar mesaj gonderebilir
CREATE POLICY "team_messages_insert" ON public.team_messages
  FOR INSERT WITH CHECK (
    office_id = public.get_current_office_owner_id()
    AND sender_id = public.get_current_user_id()
  );


-- ============================================================
-- BOLUM 8: POSTGRES GRANT'LER
-- Tablolarin PostgREST uzerinden erisilebilir olmasi icin.
-- service_role zaten tum yetkilere sahiptir; bunlar
-- authenticated ve anon rolleri icindir.
-- ============================================================

-- ad_campaigns: herkes okuyabilir (RLS aktif zaten sinirlayacak)
GRANT SELECT ON public.ad_campaigns TO authenticated, anon;
GRANT ALL    ON public.ad_campaigns TO service_role;

-- ad_impressions: authenticated okur/yazar
GRANT SELECT, INSERT, UPDATE ON public.ad_impressions TO authenticated;
GRANT ALL                    ON public.ad_impressions TO service_role;

-- receipt_events: authenticated okur/ekler
GRANT SELECT, INSERT ON public.receipt_events TO authenticated;
GRANT SELECT, INSERT ON public.receipt_events TO anon;
GRANT ALL            ON public.receipt_events TO service_role;

-- maintenance_logs: authenticated okur/ekler
GRANT SELECT, INSERT, UPDATE ON public.maintenance_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.maintenance_logs TO anon;
GRANT ALL                    ON public.maintenance_logs TO service_role;

-- users: push_token guncelleme yetkisi
GRANT UPDATE (push_token) ON TABLE public.users TO authenticated;

-- team_tasks, announcements, announcement_recipients, team_messages
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_tasks              TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.announcements           TO authenticated;
GRANT SELECT, INSERT, UPDATE         ON public.announcement_recipients TO authenticated;
GRANT SELECT, INSERT                 ON public.team_messages           TO authenticated;
GRANT ALL ON public.team_tasks, public.announcements,
            public.announcement_recipients, public.team_messages
  TO service_role;


-- ============================================================
-- BOLUM 9: STORAGE BUCKET'LARI
-- SQL uzerinden INSERT ile olusturulur.
-- Tum bucket'lar varsayilan olarak private (public=false)
-- olarak tanimlanir — 21_office_isolation_receipt_undo
-- kararini esas alir.
--
-- NOT: Supabase Dashboard > Storage'dan da olusturulabilir.
--      AUDIT_REPORT.md'de manuel adim olarak listelenmistir.
-- ============================================================

-- Hassas belgeler: private
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', FALSE)
ON CONFLICT (id) DO UPDATE SET public = FALSE;

INSERT INTO storage.buckets (id, name, public)
VALUES ('property-documents', 'property-documents', FALSE)
ON CONFLICT (id) DO UPDATE SET public = FALSE;

INSERT INTO storage.buckets (id, name, public)
VALUES ('maintenance-photos', 'maintenance-photos', FALSE)
ON CONFLICT (id) DO UPDATE SET public = FALSE;

-- Genel erisim: public
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('agency-branding', 'agency-branding', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('ad-media', 'ad-media', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('property-images', 'property-images', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('tenant-documents', 'tenant-documents', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('task-photos', 'task-photos', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('announcement-files', 'announcement-files', TRUE)
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- BOLUM 11: pg_cron GOREVLERI (Supabase Pro gerektirir)
-- Pro plan'da SELECT cron.schedule(...) ile ekle.
-- Free plan'da bu blogu atlayip manuel/backend
-- ile zamanla ya da skip et.
-- ============================================================

-- Auto-approve receipts: Her gun saat 00:01'de
-- SELECT cron.schedule(
--   'auto-approve-receipts',
--   '1 0 * * *',
--   $$
--   UPDATE public.receipts
--     SET status = 'approved', auto_approved_at = NOW(), updated_at = NOW()
--   WHERE status = 'pending'
--     AND created_at < NOW() - INTERVAL '4 days';
--   $$
-- );

-- Cleanup old calendar events: Her gun saat 02:00'da
-- SELECT cron.schedule(
--   'cleanup-old-calendar-events',
--   '0 2 * * *',
--   'SELECT public.cleanup_old_calendar_events()'
-- );


-- ============================================================
-- BOLUM 12: DOGRULAMA SORGULARI
-- Calistirdiktan sonra asagidakileri kontrol et:
-- ============================================================

-- Tablolar olusturuldu mu?
-- SELECT table_name FROM information_schema.tables
-- WHERE table_schema = 'public' ORDER BY table_name;

-- RLS aktif mi?
-- SELECT tablename, rowsecurity FROM pg_tables
-- WHERE schemaname = 'public' ORDER BY tablename;

-- Politikalar listesi:
-- SELECT tablename, policyname, cmd FROM pg_policies
-- WHERE schemaname = 'public' ORDER BY tablename, policyname;

-- Fonksiyonlar var mi?
-- SELECT proname FROM pg_proc
-- WHERE pronamespace = 'public'::regnamespace ORDER BY proname;

-- Trigger var mi?
-- SELECT trigger_name, event_object_table
-- FROM information_schema.triggers
-- WHERE trigger_schema = 'public' OR event_object_schema = 'auth'
-- ORDER BY trigger_name;

-- Storage bucket'lari:
-- SELECT id, name, public FROM storage.buckets ORDER BY id;
