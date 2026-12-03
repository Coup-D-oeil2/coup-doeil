-- Coup d’œil — map coordinates and severe-crime category
-- Apply this migration in Supabase before deploying the updated frontend.

alter table public.reports
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

alter table public.reports
  drop constraint if exists reports_category_check;

alter table public.reports
  add constraint reports_category_check
  check (category in (
    'Sécurité',
    'Stationnement',
    'Dégradation',
    'Propreté',
    'Voirie',
    'Nuisances sonores',
    'Autre',
    'Crime grave'
  ));

alter table public.reports
  drop constraint if exists reports_coordinates_pair_check;

alter table public.reports
  add constraint reports_coordinates_pair_check
  check (
    (latitude is null and longitude is null)
    or (
      latitude is not null
      and longitude is not null
      and latitude between -90 and 90
      and longitude between -180 and 180
    )
  );

create index if not exists reports_coordinates_idx
  on public.reports (latitude, longitude)
  where latitude is not null and longitude is not null;
