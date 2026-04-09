-- ============================================================
-- 21_office_isolation_receipt_undo.sql
-- Office isolation, receipt undo workflow, private document access
-- ============================================================

ALTER TABLE public.receipts
  ADD COLUMN IF NOT EXISTS storage_path TEXT,
  ADD COLUMN IF NOT EXISTS pending_since_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS withdrawn_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS withdrawn_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS withdrawal_reason TEXT,
  ADD COLUMN IF NOT EXISTS decision_revoked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS decision_revoked_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS decision_revocation_reason TEXT,
  ADD COLUMN IF NOT EXISTS replaces_receipt_id UUID REFERENCES public.receipts(id) ON DELETE SET NULL;

UPDATE public.receipts
SET pending_since_at = COALESCE(pending_since_at, created_at, now())
WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS public.property_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  file_url TEXT NOT NULL,
  uploaded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.property_documents
  ADD COLUMN IF NOT EXISTS storage_path TEXT;

CREATE TABLE IF NOT EXISTS public.maintenance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.maintenance_requests(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  note TEXT,
  photo_urls TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_maintenance_logs_request_id
  ON public.maintenance_logs(request_id);

CREATE INDEX IF NOT EXISTS idx_maintenance_logs_created_at
  ON public.maintenance_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS public.receipt_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id UUID NOT NULL REFERENCES public.receipts(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_receipt_events_receipt_id_created_at
  ON public.receipt_events(receipt_id, created_at DESC);

ALTER TABLE public.receipt_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.get_current_user_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT id
  FROM public.users
  WHERE auth_id = auth.uid()
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT role
  FROM public.users
  WHERE auth_id = auth.uid()
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_current_employee_access_level()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT employee_access_level
  FROM public.users
  WHERE auth_id = auth.uid()
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_current_office_owner_id()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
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

CREATE OR REPLACE FUNCTION public.is_full_employee()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT role = 'employee' AND employee_access_level = 'full'
      FROM public.users
      WHERE auth_id = auth.uid()
      LIMIT 1
    ),
    FALSE
  )
$$;

CREATE OR REPLACE FUNCTION public.current_user_can_view_property(target_property_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.properties p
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
        OR p.tenant_id = public.get_current_user_id()
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.current_user_can_manage_property(target_property_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.properties p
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

CREATE OR REPLACE FUNCTION public.current_user_can_view_maintenance_scope(target_scope_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    public.current_user_can_view_property(target_scope_id)
    OR EXISTS (
      SELECT 1
      FROM public.maintenance_requests mr
      WHERE mr.id = target_scope_id
        AND public.current_user_can_view_property(mr.property_id)
    )
$$;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_read" ON public.users;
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
      AND (id = public.get_current_office_owner_id() OR created_by = public.get_current_office_owner_id())
    )
    OR EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE public.current_user_can_view_property(p.id)
        AND public.users.id IN (p.agent_id, p.employee_id, p.landlord_id, p.tenant_id)
    )
  );

DROP POLICY IF EXISTS "users_update_self" ON public.users;
CREATE POLICY "users_update_self" ON public.users
  FOR UPDATE USING (
    id = public.get_current_user_id()
  )
  WITH CHECK (
    id = public.get_current_user_id()
  );

DROP POLICY IF EXISTS "users_update_admin" ON public.users;
CREATE POLICY "users_update_admin" ON public.users
  FOR UPDATE USING (
    public.get_current_user_role() = 'admin'
  )
  WITH CHECK (
    public.get_current_user_role() = 'admin'
  );

DROP POLICY IF EXISTS "props_read" ON public.properties;
CREATE POLICY "props_read" ON public.properties
  FOR SELECT USING (
    public.current_user_can_view_property(id)
  );

DROP POLICY IF EXISTS "props_write" ON public.properties;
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

DROP POLICY IF EXISTS "props_update" ON public.properties;
CREATE POLICY "props_update" ON public.properties
  FOR UPDATE USING (
    public.current_user_can_manage_property(id)
  )
  WITH CHECK (
    public.current_user_can_manage_property(id)
  );

DROP POLICY IF EXISTS "props_delete" ON public.properties;
CREATE POLICY "props_delete" ON public.properties
  FOR DELETE USING (
    public.current_user_can_manage_property(id)
  );

DROP POLICY IF EXISTS "receipts_read" ON public.receipts;
CREATE POLICY "receipts_read" ON public.receipts
  FOR SELECT USING (
    public.current_user_can_view_property(property_id)
  );

DROP POLICY IF EXISTS "receipts_insert" ON public.receipts;
CREATE POLICY "receipts_insert" ON public.receipts
  FOR INSERT WITH CHECK (
    public.current_user_can_view_property(property_id)
  );

DROP POLICY IF EXISTS "receipts_update" ON public.receipts;
CREATE POLICY "receipts_update" ON public.receipts
  FOR UPDATE USING (
    public.current_user_can_view_property(property_id)
  )
  WITH CHECK (
    public.current_user_can_view_property(property_id)
  );

DROP POLICY IF EXISTS "receipts_delete" ON public.receipts;
CREATE POLICY "receipts_delete" ON public.receipts
  FOR DELETE USING (
    public.current_user_can_manage_property(property_id)
  );

DROP POLICY IF EXISTS "receipt_events_read" ON public.receipt_events;
CREATE POLICY "receipt_events_read" ON public.receipt_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.receipts r
      WHERE r.id = receipt_id
        AND public.current_user_can_view_property(r.property_id)
    )
  );

DROP POLICY IF EXISTS "receipt_events_insert" ON public.receipt_events;
CREATE POLICY "receipt_events_insert" ON public.receipt_events
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.receipts r
      WHERE r.id = receipt_id
        AND public.current_user_can_view_property(r.property_id)
    )
  );

DROP POLICY IF EXISTS "maint_read" ON public.maintenance_requests;
CREATE POLICY "maint_read" ON public.maintenance_requests
  FOR SELECT USING (
    public.current_user_can_view_property(property_id)
  );

DROP POLICY IF EXISTS "maint_insert" ON public.maintenance_requests;
CREATE POLICY "maint_insert" ON public.maintenance_requests
  FOR INSERT WITH CHECK (
    public.current_user_can_view_property(property_id)
  );

DROP POLICY IF EXISTS "maint_update" ON public.maintenance_requests;
CREATE POLICY "maint_update" ON public.maintenance_requests
  FOR UPDATE USING (
    public.current_user_can_view_property(property_id)
  )
  WITH CHECK (
    public.current_user_can_view_property(property_id)
  );

DROP POLICY IF EXISTS "maint_delete" ON public.maintenance_requests;
CREATE POLICY "maint_delete" ON public.maintenance_requests
  FOR DELETE USING (
    public.current_user_can_manage_property(property_id)
  );

DROP POLICY IF EXISTS "logs_read" ON public.maintenance_logs;
CREATE POLICY "logs_read" ON public.maintenance_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.maintenance_requests mr
      WHERE mr.id = request_id
        AND public.current_user_can_view_property(mr.property_id)
    )
  );

DROP POLICY IF EXISTS "logs_insert" ON public.maintenance_logs;
CREATE POLICY "logs_insert" ON public.maintenance_logs
  FOR INSERT WITH CHECK (
    user_id = public.get_current_user_id()
    AND EXISTS (
      SELECT 1
      FROM public.maintenance_requests mr
      WHERE mr.id = request_id
        AND public.current_user_can_view_property(mr.property_id)
    )
  );

DROP POLICY IF EXISTS "docs_read" ON public.property_documents;
CREATE POLICY "docs_read" ON public.property_documents
  FOR SELECT USING (
    public.current_user_can_view_property(property_id)
  );

DROP POLICY IF EXISTS "docs_insert" ON public.property_documents;
CREATE POLICY "docs_insert" ON public.property_documents
  FOR INSERT WITH CHECK (
    uploaded_by = public.get_current_user_id()
    AND public.current_user_can_manage_property(property_id)
  );

DROP POLICY IF EXISTS "docs_update" ON public.property_documents;
CREATE POLICY "docs_update" ON public.property_documents
  FOR UPDATE USING (
    public.current_user_can_manage_property(property_id)
  )
  WITH CHECK (
    public.current_user_can_manage_property(property_id)
  );

DROP POLICY IF EXISTS "docs_delete" ON public.property_documents;
CREATE POLICY "docs_delete" ON public.property_documents
  FOR DELETE USING (
    public.current_user_can_manage_property(property_id)
  );

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'calendar_events'
  ) THEN
    EXECUTE 'ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS "cal_read" ON public.calendar_events';
    EXECUTE '' ||
      'CREATE POLICY "cal_read" ON public.calendar_events ' ||
      'FOR SELECT USING (public.current_user_can_view_property(property_id))';
    EXECUTE 'DROP POLICY IF EXISTS "cal_insert" ON public.calendar_events';
    EXECUTE '' ||
      'CREATE POLICY "cal_insert" ON public.calendar_events ' ||
      'FOR INSERT WITH CHECK (public.current_user_can_manage_property(property_id))';
    EXECUTE 'DROP POLICY IF EXISTS "cal_update" ON public.calendar_events';
    EXECUTE '' ||
      'CREATE POLICY "cal_update" ON public.calendar_events ' ||
      'FOR UPDATE USING (public.current_user_can_manage_property(property_id)) ' ||
      'WITH CHECK (public.current_user_can_manage_property(property_id))';
    EXECUTE 'DROP POLICY IF EXISTS "cal_delete" ON public.calendar_events';
    EXECUTE '' ||
      'CREATE POLICY "cal_delete" ON public.calendar_events ' ||
      'FOR DELETE USING (public.current_user_can_manage_property(property_id))';
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('receipts', 'receipts', false),
  ('property-documents', 'property-documents', false),
  ('maintenance-photos', 'maintenance-photos', false)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DROP POLICY IF EXISTS "storage_receipts_read" ON storage.objects;
DROP POLICY IF EXISTS "storage_receipts_write" ON storage.objects;
DROP POLICY IF EXISTS "storage_receipts_delete" ON storage.objects;
DROP POLICY IF EXISTS "storage_docs_read" ON storage.objects;
DROP POLICY IF EXISTS "storage_docs_write" ON storage.objects;
DROP POLICY IF EXISTS "storage_docs_delete" ON storage.objects;
DROP POLICY IF EXISTS "maint_photos_read" ON storage.objects;
DROP POLICY IF EXISTS "maint_photos_upload" ON storage.objects;
DROP POLICY IF EXISTS "maint_photos_delete" ON storage.objects;

CREATE POLICY "storage_receipts_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'receipts'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.current_user_can_view_property(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "storage_receipts_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'receipts'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.current_user_can_view_property(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "storage_receipts_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'receipts'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.current_user_can_manage_property(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "storage_docs_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'property-documents'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.current_user_can_view_property(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "storage_docs_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'property-documents'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.current_user_can_manage_property(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "storage_docs_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'property-documents'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.current_user_can_manage_property(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "maint_photos_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'maintenance-photos'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.current_user_can_view_maintenance_scope(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "maint_photos_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'maintenance-photos'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.current_user_can_view_maintenance_scope(split_part(name, '/', 1)::uuid)
  );

CREATE POLICY "maint_photos_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'maintenance-photos'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND public.current_user_can_view_maintenance_scope(split_part(name, '/', 1)::uuid)
  );
