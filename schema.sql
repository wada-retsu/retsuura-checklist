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
