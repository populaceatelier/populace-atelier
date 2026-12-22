-- Phone orders, text-to-pay and the owner app. Safe to run more than once.

-- Takeout and catering orders the receptionist takes by phone.
create table if not exists phone_orders (
  id            uuid primary key default gen_random_uuid(),
  session_id    text not null,
  kind          text default 'takeout',        -- takeout, catering
  customer_name text,
  phone         text,
  items         jsonb default '[]'::jsonb,      -- [{ name, qty, notes, price }]
  total_cents   integer,                        -- null when some prices aren't known
  pickup        text,                           -- "ASAP", "6:30 pm", or the catering date and time
  details       text,                           -- catering: headcount, delivery address, notes
  pay_method    text,                           -- online, in_person, person
  pay_status    text default 'unpaid',          -- unpaid, link_sent, paid
  status        text default 'new',             -- new, accepted, ready, done, cancelled
  created_at    timestamptz default now()
);
create index if not exists phone_orders_session on phone_orders (session_id, created_at desc);
alter table phone_orders enable row level security;

-- Secure payment links texted to callers (pay an order, a deposit, buy a gift card, or save a card on file).
create table if not exists pay_links (
  id             uuid primary key default gen_random_uuid(),
  session_id     text not null,
  purpose        text,                          -- order, deposit, gift_card, card_on_file, balance
  amount_cents   integer,
  order_id       uuid,
  customer_name  text,
  phone          text,
  stripe_session text,
  url            text,
  status         text default 'sent',           -- sent, paid, saved, expired
  created_at     timestamptz default now()
);
create index if not exists pay_links_session on pay_links (session_id, created_at desc);
alter table pay_links enable row level security;

-- Each business's own Stripe account (Stripe Connect, Standard), so payments go straight to them.
alter table receptionists add column if not exists stripe_account text;
alter table receptionists add column if not exists stripe_ready boolean default false;

-- Owner app: who called, how the call ended, caller mood, and the recording.
alter table calls add column if not exists from_number text;
alter table calls add column if not exists ended_reason text;
alter table calls add column if not exists sentiment text;
alter table calls add column if not exists recording_url text;
create index if not exists calls_session_started on calls (session_id, started_at desc);

-- Quality checks: results of the researcher + checker for each site, email and receptionist.
create table if not exists qa_checks (
  kind       text not null,        -- site, email, receptionist
  ref        text not null,        -- slug, draft id, or session id
  label      text,
  ok         boolean,
  issues     jsonb default '[]'::jsonb,
  facts      jsonb,
  checked_at timestamptz default now(),
  primary key (kind, ref)
);
alter table qa_checks enable row level security;
alter table email_drafts add column if not exists qa text;       -- ok, warn, fail
alter table email_drafts add column if not exists qa_note text;

-- Other contact emails found on a business's site (multi-location businesses often have one per location).
alter table prospects add column if not exists alt_emails text;

-- "Set aside": businesses that are closed or won't work, with the reason (kept out of the send list, restorable).
alter table prospects add column if not exists set_aside_reason text;

-- A plan cancelled early keeps its receptionist answering until the paid period ends (the daily check ends it then).
alter table receptionists add column if not exists end_at timestamptz;

grant all on all tables in schema public to service_role;
