-- Ensure profile rows exist for every new auth account and make the profile relation embeddable.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id,display_name)
  values(new.id,coalesce(new.raw_user_meta_data->>'display_name',''))
  on conflict(id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

do $$
begin
  if not exists (select 1 from pg_constraint where conname='reports_user_id_profiles_fkey') then
    alter table public.reports add constraint reports_user_id_profiles_fkey
      foreign key(user_id) references public.profiles(id) on delete set null;
  end if;
end $$;
