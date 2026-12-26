begin;
create table public.urara_profiles (
 effective_from date primary key,
 sex text not null check (sex in ('female','male')),
 age_years integer not null check (age_years > 0),
 height_cm numeric(5,2) not null check (height_cm > 0),
 weight_kg numeric(5,2) not null check (weight_kg > 0),
 maintenance_kcal integer not null check (maintenance_kcal > 0),
 workdays_per_week integer not null check (workdays_per_week between 0 and 7),
 workday_steps integer not null check (workday_steps > 0)
);
insert into public.urara_profiles values ('2026-12-26','female',26,153,45.6,1800,4,10000);
create table public.urara_meals (
 muse_event_id text primary key check (length(trim(muse_event_id)) > 0),
 eaten_at timestamptz not null,
 meal_type text not null check (meal_type in ('breakfast','lunch','snack','dinner','other')),
 kcal integer not null check (kcal >= 0)
);
create index urara_meals_time on public.urara_meals(eaten_at);
create table public.urara_activity_daily (
 date date primary key,
 steps integer not null check (steps >= 0),
 is_workday boolean,
 updated_at timestamptz not null default now()
);
create table public.urara_sleep_logs (
 muse_event_id text primary key check (length(trim(muse_event_id)) > 0),
 start_at timestamptz not null,
 end_at timestamptz not null check (end_at > start_at)
);
create index urara_wake_time on public.urara_sleep_logs(end_at);
-- Same invitation-only readers as 06. Muse upserts by PK with server credentials.
do $$
declare t text;
begin
 foreach t in array array['urara_profiles','urara_meals','urara_activity_daily','urara_sleep_logs'] loop
  execute format('alter table public.%I enable row level security', t);
  execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  execute format('grant select on public.%I to authenticated', t);
  execute format('create policy read_records on public.%I for select to authenticated using (true)', t);
  execute format('grant select, insert, update on public.%I to service_role', t);
 end loop;
end $$;
commit;
