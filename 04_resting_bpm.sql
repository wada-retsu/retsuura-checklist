-- Optional. Sync resting heart rate separately from avg_bpm.
alter table public.health_daily add column if not exists resting_bpm numeric check (resting_bpm > 0);
