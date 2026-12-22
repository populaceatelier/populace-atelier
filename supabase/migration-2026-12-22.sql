-- Their own colors, logo and font, read from their website, for the "made for you" designs.
-- Safe to run more than once.
alter table businesses add column if not exists brand jsonb;
