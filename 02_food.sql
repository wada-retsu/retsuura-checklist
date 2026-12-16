begin;
create table public.meal_logs (
 id uuid primary key default gen_random_uuid(), date date not null, at_time time not null,
 tag text not null, note text, photo text unique,
 kcal numeric check(kcal>=0), protein numeric check(protein>=0),
 fat numeric check(fat>=0), carbs numeric check(carbs>=0)
);
create index meals_by_date on public.meal_logs(date);
alter table public.meal_logs enable row level security;
revoke all on public.meal_logs from anon,authenticated;
grant select,insert,update(kcal,protein,fat,carbs) on public.meal_logs to authenticated;
create policy shared_meals on public.meal_logs for all to authenticated using(true) with check(true);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('checklist-meals','checklist-meals',false,5242880,array['image/jpeg']);
create policy checklist_photo_read on storage.objects for select to authenticated using(bucket_id='checklist-meals');
create policy checklist_photo_add on storage.objects for insert to authenticated with check(bucket_id='checklist-meals');
commit;
