-- ============================================================
-- 25_team_messages.sql
-- Team hub icin ofis ici mesajlasma altyapisi
-- ============================================================

create table if not exists public.team_messages (
  id uuid primary key default uuid_generate_v4(),
  office_id uuid not null references public.users(id) on delete cascade,
  sender_id uuid references public.users(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_team_messages_office_created
  on public.team_messages(office_id, created_at desc);

create index if not exists idx_team_messages_sender_created
  on public.team_messages(sender_id, created_at desc);
