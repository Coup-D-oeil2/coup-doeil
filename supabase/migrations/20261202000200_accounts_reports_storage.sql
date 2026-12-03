-- Coup d’œil: authenticated accounts, report ownership and private photo storage.
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default '' check (char_length(display_name)<=80),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.reports add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.reports add column if not exists photo_path text;
alter table public.reports alter column area set default '';
alter table public.reports drop constraint if exists reports_area_check;
alter table public.reports add constraint reports_area_length_check check (char_length(area)<=180);
alter table public.reports drop constraint if exists reports_category_check;
alter table public.reports add constraint reports_category_check check (category in ('Sécurité','Stationnement','Dégradation','Propreté','Voirie','Nuisances sonores','Autre'));
alter table public.reports alter column status set default 'Signalé';
alter table public.profiles enable row level security;
drop policy if exists "Profiles visible to signed-in members" on public.profiles;
create policy "Profiles visible to signed-in members" on public.profiles for select to authenticated using (true);
drop policy if exists "Users create own profile" on public.profiles;
create policy "Users create own profile" on public.profiles for insert to authenticated with check (auth.uid()=id);
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
grant select,insert,update on public.profiles to authenticated;
drop policy if exists "Anyone can read reports" on public.reports;
create policy "Authenticated members read reports" on public.reports for select to authenticated using (true);
drop policy if exists "Anyone can submit a report" on public.reports;
create policy "Members create own reports" on public.reports for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Owners update own reports" on public.reports;
create policy "Owners update own reports" on public.reports for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Owners delete own reports" on public.reports;
create policy "Owners delete own reports" on public.reports for delete to authenticated using (auth.uid()=user_id);
revoke all on public.reports from anon;
grant select,insert,update,delete on public.reports to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('report-photos','report-photos',false,8388608,array['image/jpeg'])
on conflict(id) do update set public=false,file_size_limit=8388608,allowed_mime_types=array['image/jpeg'];
drop policy if exists "Members upload own report photos" on storage.objects;
create policy "Members upload own report photos" on storage.objects for insert to authenticated with check(bucket_id='report-photos' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Members read report photos" on storage.objects;
create policy "Members read report photos" on storage.objects for select to authenticated using(bucket_id='report-photos');
drop policy if exists "Members delete own report photos" on storage.objects;
create policy "Members delete own report photos" on storage.objects for delete to authenticated using(bucket_id='report-photos' and (storage.foldername(name))[1]=auth.uid()::text);
