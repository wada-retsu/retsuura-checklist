begin;
create table public.urara_water_logs (
 id uuid primary key default gen_random_uuid(),
 date date not null,
 ml int not null check (ml > 0),
 created_at timestamptz not null default now()
);
create index urara_water_by_date on public.urara_water_logs(date, created_at desc);
alter table public.urara_water_logs enable row level security;
revoke all on public.urara_water_logs from public, anon, authenticated;
grant select on public.urara_water_logs to authenticated;
create policy read_urara_water on public.urara_water_logs
 for select to authenticated using (true);
grant select, insert on public.urara_water_logs to service_role;
commit;
