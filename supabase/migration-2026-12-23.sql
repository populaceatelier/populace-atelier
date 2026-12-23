-- Locked tabs in the owner app + automatic outreach sending. Run once in Supabase → SQL Editor. Safe to run again.

-- Extras a shop asked for ('requested') or has ('active').
create table if not exists addons (
  session_id text not null,
  addon      text not null,
  status     text not null default 'requested',
  created_at timestamptz default now(),
  primary key (session_id, addon)
);
alter table addons enable row level security;
grant all on addons to service_role;

-- Email agent. auto_send stays off until you switch it on in Admin → Prospects.
alter table prospect_settings add column if not exists auto_send boolean default false;
alter table prospect_settings add column if not exists send_per_inbox int default 20;
alter table email_drafts add column if not exists approved_hash text;  -- fingerprint of the exact text you approved
alter table email_drafts add column if not exists sent_from text;      -- which inbox the agent sent it from
alter table email_drafts add column if not exists send_error text;
