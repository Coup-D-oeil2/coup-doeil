-- Coup d’œil — initial schema for persistent community reports
create extension if not exists pgcrypto;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 140),
  description text not null default '' check (char_length(description) <= 3000),
  category text not null check (category in ('Sécurité','Stationnement','Dégradation','Propreté','Voirie','Autre')),
  area text not null default 'Public' check (area in ('Public','Privé')),
  is_anonymous boolean not null default true,
  status text not null default 'Signalé' check (status in ('Signalé','À surveiller','Confirmé','Traité')),
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

-- Public reports are readable by everyone. Writes are limited to safe, validated fields
-- by the table constraints above; no public update/delete policy is granted.
drop policy if exists "Anyone can read reports" on public.reports;
create policy "Anyone can read reports"
  on public.reports for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can submit a report" on public.reports;
create policy "Anyone can submit a report"
  on public.reports for insert
  to anon, authenticated
  with check (
    char_length(trim(title)) between 3 and 140
    and char_length(description) <= 3000
  );

grant select, insert on public.reports to anon, authenticated;
