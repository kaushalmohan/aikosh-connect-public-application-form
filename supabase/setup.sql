-- Run this once in the Supabase SQL editor (Project > SQL Editor > New query).
-- Create the Supabase project in the Mumbai region (ap-south-1) first.

create table if not exists public.startups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_name text,
  email text,
  token text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists startups_email_idx on public.startups (lower(email));
create index if not exists startups_name_idx on public.startups (lower(name));

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null unique references public.startups(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft', 'submitted')),
  answers jsonb not null default '{"answers":{},"deployments":[]}'::jsonb,
  reference text unique,
  submitted_at timestamptz,
  sheet_synced_at timestamptz,
  sheet_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Counts calls to the public endpoints (starting an application, requesting an upload), for rate limits.
create table if not exists public.rate_events (
  id bigint generated always as identity primary key,
  kind text not null,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_lookup on public.rate_events (kind, key, created_at desc);

-- Lock all tables. There are deliberately NO policies: the public (anon) key can read and
-- write nothing. Only the server, using the service-role key, touches these tables.
alter table public.startups enable row level security;
alter table public.applications enable row level security;
alter table public.rate_events enable row level security;

-- Only the server (service role) may touch these tables. The browser roles get nothing,
-- whatever the project's "grant API access to new tables" setting says.
revoke all on public.startups, public.applications, public.rate_events from anon, authenticated;
grant all on public.startups, public.applications, public.rate_events to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Private bucket for uploaded documents. 30 MB per file; pdf, jpg and png only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'applications',
  'applications',
  false,
  31457280,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 31457280,
      allowed_mime_types = excluded.allowed_mime_types;
