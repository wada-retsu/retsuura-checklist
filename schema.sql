-- れつうらチェックリスト (retsuura-checklist) schema
-- Run in the Supabase SQL Editor for project dylfcivhonwjtfpdeosb (same project as retsuura-budget).
-- The frontend uses the publishable key + logged-in users (RLS below).

create table if not exists public.daily_checks (
  date date not null,
  item_key text not null,
  done boolean not null default false,
  done_at timestamptz,
  updated_by text,
  primary key (date, item_key)
);

create table if not exists public.checklist_days (
  date date primary key,
  manga_note text,
  memo text,
  updated_by text,
  updated_at timestamptz
);

alter table public.daily_checks enable row level security;
alter table public.checklist_days enable row level security;

-- One permissive policy for authenticated users (shared couple checklist:
-- both logged-in users can read and edit the same data).
drop policy if exists "authenticated full access" on public.daily_checks;
create policy "authenticated full access" on public.daily_checks
  for all to authenticated using (true) with check (true);

drop policy if exists "authenticated full access" on public.checklist_days;
create policy "authenticated full access" on public.checklist_days
  for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.daily_checks to authenticated, service_role;
grant select, insert, update, delete on public.checklist_days to authenticated, service_role;

-- Web Push 用テーブル
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  label text,
  created_at timestamptz default now()
);

create table if not exists public.checklist_settings (
  id int primary key,
  notify_enabled boolean not null default true,
  notify_time time not null default '21:30',
  last_notified_date date
);

alter table public.push_subscriptions enable row level security;
alter table public.checklist_settings enable row level security;

drop policy if exists "authenticated full access" on public.push_subscriptions;
create policy "authenticated full access" on public.push_subscriptions
  for all to authenticated using (true) with check (true);

drop policy if exists "authenticated full access" on public.checklist_settings;
create policy "authenticated full access" on public.checklist_settings
  for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.push_subscriptions to authenticated, service_role;
grant select, insert, update, delete on public.checklist_settings to authenticated, service_role;

insert into public.checklist_settings (id, notify_enabled, notify_time)
values (1, true, '21:30')
on conflict (id) do nothing;
