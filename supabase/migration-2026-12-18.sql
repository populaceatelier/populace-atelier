-- Run once in Supabase → SQL Editor. Safe to run again.

-- Orders (filled by the Stripe webhook): links purchases to emails, plans and test/live mode.
create table if not exists orders (
  session_id      text primary key,
  email           text,
  slug            text,
  plan            text,
  design          text,
  receptionist    boolean default false,
  tier            text,
  billing         text,
  setup_call      boolean default false,
  amount_total    integer,
  livemode        boolean default false,
  customer_id     text,
  subscription_id text,
  status          text default 'active',      -- active, canceling, canceled
  created_at      timestamptz default now()
);
create index if not exists orders_email on orders (lower(email));
create index if not exists orders_customer on orders (customer_id);
alter table orders enable row level security;

-- Things you need to act on (cancellations, failed payments, broken calendars, booking clashes).
create table if not exists alerts (
  id          bigint generated always as identity primary key,
  kind        text not null,
  message     text not null,
  session_id  text,
  created_at  timestamptz default now(),
  resolved_at timestamptz
);
alter table alerts enable row level security;

-- Customer accounts (sign in with an email code or Google).
create table if not exists accounts (
  email      text primary key,
  name       text,
  created_at timestamptz default now(),
  last_login timestamptz
);
alter table accounts enable row level security;

create table if not exists login_codes (
  id         bigint generated always as identity primary key,
  email      text not null,
  code_hash  text not null,
  tries      integer default 0,
  used       boolean default false,
  expires_at timestamptz not null,
  created_at timestamptz default now()
);
create index if not exists login_codes_email on login_codes (email, created_at);
alter table login_codes enable row level security;

create table if not exists saved_proposals (
  email      text not null,
  slug       text not null,
  created_at timestamptz default now(),
  primary key (email, slug)
);
alter table saved_proposals enable row level security;

-- Paused receptionists pass calls straight to the shop through a small "connect only" agent.
alter table receptionists add column if not exists pause_agent_id text;
alter table receptionists add column if not exists pause_llm_id text;

-- Calendar health and booking clashes.
alter table receptionists add column if not exists google_broken_at timestamptz;
alter table bookings add column if not exists source text default 'phone';
alter table bookings add column if not exists notified_at timestamptz;   -- when we told the customer about a clash

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Email + password sign-in (only a scrypt hash is stored) and lockout after wrong tries.
alter table accounts add column if not exists password_hash text;
alter table accounts add column if not exists failed_logins integer default 0;
alter table accounts add column if not exists locked_until timestamptz;
grant all on all tables in schema public to service_role;

-- Extra-minute billing: one row per shop per month, so nobody is ever charged twice.
create table if not exists overage_charges (session_id text not null, month text not null, minutes integer, amount_cents integer, status text, stripe_invoice text, created_at timestamptz default now(), primary key (session_id, month));
alter table overage_charges enable row level security;
alter table receptionists add column if not exists warned_100_at timestamptz;
grant all on all tables in schema public to service_role;
