-- Run in Supabase SQL Editor. NULL uses the calculated defaults.
alter table public.life_settings
  add column if not exists fat_goal integer check (fat_goal > 0),
  add column if not exists carbs_goal integer check (carbs_goal > 0);
