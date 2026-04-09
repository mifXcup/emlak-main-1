-- ============================================================
-- 24_team_hub.sql
-- Gece plani: ekip, gorev ve duyuru altyapisi
-- ============================================================

create table if not exists public.team_tasks (
  id uuid primary key default uuid_generate_v4(),
  office_owner_id uuid not null references public.users(id) on delete cascade,
  created_by uuid references public.users(id) on delete set null,
  assignee_id uuid references public.users(id) on delete set null,
  task_type text not null check (task_type in (
    'property_showing',
    'office_meeting',
    'client_meeting',
    'document_delivery',
    'site_visit'
  )),
  title text not null,
  description text,
  property_id uuid references public.properties(id) on delete set null,
  customer_name text,
  customer_phone text,
  scheduled_at timestamptz not null,
  repeat_enabled boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'cancelled')),
  started_at timestamptz,
  completed_at timestamptz,
  completion_note text,
  completion_photo_urls text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default uuid_generate_v4(),
  office_owner_id uuid not null references public.users(id) on delete cascade,
  created_by uuid references public.users(id) on delete set null,
  title text not null,
  body text not null,
  attachment_path text,
  attachment_kind text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.announcement_recipients (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  read_at timestamptz,
  reminded_at timestamptz,
  reminder_count integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

create index if not exists idx_team_tasks_office_scheduled
  on public.team_tasks(office_owner_id, scheduled_at asc);

create index if not exists idx_team_tasks_assignee_status
  on public.team_tasks(assignee_id, status, scheduled_at asc);

create index if not exists idx_team_tasks_type_completed
  on public.team_tasks(task_type, completed_at desc);

create index if not exists idx_announcements_office_created
  on public.announcements(office_owner_id, created_at desc);

create index if not exists idx_announcement_recipients_user_read
  on public.announcement_recipients(user_id, read_at, reminded_at);

insert into storage.buckets (id, name, public)
values ('task-photos', 'task-photos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('announcement-files', 'announcement-files', true)
on conflict (id) do nothing;

drop policy if exists "storage_task_photos_read" on storage.objects;
drop policy if exists "storage_task_photos_write" on storage.objects;
drop policy if exists "storage_task_photos_delete" on storage.objects;
drop policy if exists "storage_announcement_files_read" on storage.objects;
drop policy if exists "storage_announcement_files_write" on storage.objects;
drop policy if exists "storage_announcement_files_delete" on storage.objects;

create policy "storage_task_photos_read" on storage.objects
  for select using (bucket_id = 'task-photos');

create policy "storage_task_photos_write" on storage.objects
  for insert with check (
    bucket_id = 'task-photos' and auth.uid() is not null
  );

create policy "storage_task_photos_delete" on storage.objects
  for delete using (
    bucket_id = 'task-photos' and auth.uid() is not null
  );

create policy "storage_announcement_files_read" on storage.objects
  for select using (bucket_id = 'announcement-files');

create policy "storage_announcement_files_write" on storage.objects
  for insert with check (
    bucket_id = 'announcement-files' and auth.uid() is not null
  );

create policy "storage_announcement_files_delete" on storage.objects
  for delete using (
    bucket_id = 'announcement-files' and auth.uid() is not null
  );
