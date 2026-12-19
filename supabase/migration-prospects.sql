-- Prospecting (Admin → Prospects). Run once in Supabase → SQL Editor.
create table if not exists prospect_settings (
  id int primary key default 1,
  enabled boolean default false,
  find_websites boolean default true,
  find_receptionist boolean default true,
  draft_emails boolean default true,
  city text default '',
  nearby text[] default '{}',
  trades text[] default '{}',
  per_run int default 15,
  per_day int default 60,
  cursor int default 0,
  last_run timestamptz,
  last_report jsonb,
  updated_at timestamptz default now()
);
create table if not exists prospects (
  id uuid primary key default gen_random_uuid(),
  place_id text unique not null,
  name text, trade text, city text, address text, phone text, website text,
  rating numeric, review_count int, maps_url text,
  kind text,            -- 'website' (no site: designs built) or 'receptionist' (has site, takes appointments)
  slug text,            -- their proposal: /p/<slug>
  email text,
  status text default 'new',  -- new, drafted, sent, skipped
  created_at timestamptz default now()
);
create table if not exists email_drafts (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid references prospects(id) on delete cascade,
  channel text default 'email', -- 'email' or 'call' (call script when no email was found)
  to_email text, subject text, body text,
  status text default 'draft',  -- draft, sent, skipped
  created_at timestamptz default now(),
  sent_at timestamptz
);
alter table prospect_settings enable row level security;
alter table prospects enable row level security;
alter table email_drafts enable row level security;
grant all on prospect_settings, prospects, email_drafts to service_role;

-- Manager: each automatic job writes a heartbeat here so the manager can tell it ran.
create table if not exists job_runs (
  job text primary key,
  ran_at timestamptz default now(),
  ok boolean default true,
  detail text
);
alter table job_runs enable row level security;
grant all on job_runs to service_role;
alter table prospect_settings add column if not exists per_day int default 60;
