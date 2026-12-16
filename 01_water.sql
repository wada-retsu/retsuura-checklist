begin;
create table public.life_settings (
 kind text primary key check(kind in ('water','food')),
 goal int not null check(goal>0), a int not null check(a>0), b int check(b>0),
 check(kind <> 'water' or b is not null)
);
create table public.water_logs (
 id uuid primary key default gen_random_uuid(), date date not null,
 ml int not null check(ml>0), created_at timestamptz not null default now()
);
create index water_by_date on public.water_logs(date);
alter table public.life_settings enable row level security;
alter table public.water_logs enable row level security;
revoke all on public.life_settings,public.water_logs from anon, authenticated;
grant select,insert,update on public.life_settings to authenticated;
grant select,insert,delete on public.water_logs to authenticated;
create policy shared_settings on public.life_settings for all to authenticated using(true) with check(true);
create policy shared_water on public.water_logs for all to authenticated using(true) with check(true);
commit;
