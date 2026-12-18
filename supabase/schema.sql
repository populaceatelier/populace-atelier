-- Run this once in Supabase: SQL Editor → New query → paste → Run.
create table if not exists businesses (
  slug         text primary key,          -- used in the link: /p/<slug>
  name         text not null,
  trade        text,
  city         text,
  address      text,
  phone        text,
  hours        text,
  rating       numeric,
  review_count integer,
  tagline      text,
  services     jsonb default '[]'::jsonb,  -- [{"name":"Haircut","price":"$30"}]
  photos       jsonb default '[]'::jsonb,  -- ["https://..."]
  reviews      jsonb default '[]'::jsonb,  -- [{"author":"","text":"","stars":5}]
  maps_url     text,
  email        text,                       -- where the proposal is sent
  status       text default 'new',         -- new, sent, opened, bought, unsubscribed
  created_at   timestamptz default now()
);
-- Only the server (service role key) reads this table; keep row level security on.
alter table businesses enable row level security;

create table if not exists unsubscribes (
  email      text primary key,
  created_at timestamptz default now()
);
alter table unsubscribes enable row level security;

-- Customer setup answers from the welcome page (safe to re-run this whole file).
create table if not exists onboarding (
  session_id    text primary key,   -- Stripe checkout session
  slug          text,
  design        text,
  alert_method  text,               -- email or text
  alert_contact text,
  domain_choice text,               -- have, buy, free
  domain_name   text,
  steps_done    jsonb default '[]'::jsonb,
  updated_at    timestamptz default now()
);
alter table onboarding enable row level security;

-- Help requests that the AI couldn't solve.
create table if not exists help_tickets (
  id         bigint generated always as identity primary key,
  contact    text,
  message    text,
  page       text,
  chat       jsonb,
  status     text default 'open',
  created_at timestamptz default now()
);
alter table help_tickets enable row level security;

-- Fixes a customer makes to their own info (prices, hours, phone, address).
create table if not exists site_edits (
  slug       text primary key,
  services   jsonb,
  hours      text,
  phone      text,
  address    text,
  updated_at timestamptz default now()
);
alter table site_edits enable row level security;

-- Let the server's secret key read and write these tables (newer Supabase projects don't grant this by default).
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

-- AI receptionist setups (one per purchase) and their call log.
create table if not exists receptionists (
  session_id      text primary key,     -- Stripe checkout session
  slug            text,
  tier            text,
  billing         text,
  minutes_included integer,
  config          jsonb,
  status          text default 'submitted', -- submitted, live, paused
  retell_llm_id   text,
  retell_agent_id text,
  phone_number    text,
  cal_api_key     text,                 -- set by you on /admin when their calendar is ready
  cal_event_type_id integer,
  warned_80_at    timestamptz,
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);
alter table receptionists enable row level security;

create table if not exists calls (
  call_id     text primary key,
  agent_id    text,
  session_id  text,
  started_at  timestamptz,
  seconds     integer,
  cost_cents  numeric,
  summary     text,
  created_at  timestamptz default now()
);
alter table calls enable row level security;
grant all on all tables in schema public to service_role;
