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
