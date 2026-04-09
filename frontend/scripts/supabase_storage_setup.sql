-- Supabase scale setup for media-heavy workloads
-- Safe for projects where some columns are not created yet.

-- 0) Ensure role columns exist on properties (needed by app filters)
alter table if exists public.properties
  add column if not exists agent_id uuid,
  add column if not exists landlord_id uuid,
  add column if not exists tenant_id uuid;

-- Add FKs only if tables/columns exist
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='users' AND column_name='id'
  ) THEN
    ALTER TABLE public.properties
      DROP CONSTRAINT IF EXISTS properties_agent_id_fkey,
      DROP CONSTRAINT IF EXISTS properties_landlord_id_fkey,
      DROP CONSTRAINT IF EXISTS properties_tenant_id_fkey;

    ALTER TABLE public.properties
      ADD CONSTRAINT properties_agent_id_fkey FOREIGN KEY (agent_id) REFERENCES public.users(id) ON DELETE SET NULL,
      ADD CONSTRAINT properties_landlord_id_fkey FOREIGN KEY (landlord_id) REFERENCES public.users(id) ON DELETE SET NULL,
      ADD CONSTRAINT properties_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 1) Storage buckets for large files
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('maintenance-photos', 'maintenance-photos', true)
on conflict (id) do nothing;

-- 2) Core table indexes for high-volume reads
create index if not exists idx_receipts_property_status_created
  on public.receipts(property_id, status, created_at desc);

create index if not exists idx_receipts_uploaded_by_created
  on public.receipts(uploaded_by, created_at desc);

create index if not exists idx_maintenance_property_status_created
  on public.maintenance_requests(property_id, status, created_at desc);

create index if not exists idx_maintenance_created_by_created
  on public.maintenance_requests(created_by, created_at desc);

create index if not exists idx_properties_agent_status
  on public.properties(agent_id, status);

create index if not exists idx_properties_landlord_status
  on public.properties(landlord_id, status);

create index if not exists idx_properties_tenant_status
  on public.properties(tenant_id, status);

-- 3) Verification
-- select column_name from information_schema.columns where table_name='properties' and column_name in ('agent_id','landlord_id','tenant_id');
-- select * from storage.buckets where id in ('receipts', 'maintenance-photos');
