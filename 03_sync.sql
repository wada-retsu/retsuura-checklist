begin;
create table public.health_daily (
 date date primary key, run_km numeric check(run_km>=0), walk_km numeric check(walk_km>=0),
 steps integer check(steps>=0), avg_bpm numeric check(avg_bpm>0), location_label text,
 asleep_at timestamptz, woke_at timestamptz, sleep_min integer check(sleep_min between 0 and 1440),
 synced_at timestamptz not null,
 check(woke_at>=asleep_at)
);
create table public.creation_daily (
 date date primary key, title text not null, deadline date, schedule text,
 pages_done numeric check(pages_done>=0), pages_goal numeric check(pages_goal>0),
 planned_pages numeric check(planned_pages>=0), worked_min integer check(worked_min>=0),
 remaining_min integer check(remaining_min>=0), today_slots text, week_slots text,
 workdays_left integer check(workdays_left>=0), synced_at timestamptz not null
);
alter table public.health_daily enable row level security;
alter table public.creation_daily enable row level security;
revoke all on public.health_daily,public.creation_daily from anon,authenticated;
grant select on public.health_daily,public.creation_daily to authenticated;
grant select,insert,update on public.health_daily,public.creation_daily to service_role;
create policy shared_health on public.health_daily for select to authenticated using(true);
create policy shared_creation on public.creation_daily for select to authenticated using(true);
commit;
