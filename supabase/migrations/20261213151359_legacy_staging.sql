-- Step 2: staging area for the old app's data (~/Sites/kids-fitness-app).
--
-- `npm run legacy -- load` copies old SQLite tables here as-is (same table
-- and column names, plus _rowid = the SQLite rowid). Each area's cutover
-- (steps 3-6) is then a SQL transform from legacy.* into the real tables,
-- re-runnable from a fresh snapshot.
--
-- Holds real family data, finance included, so it's locked: not exposed
-- through the Data API, no access for anon/authenticated. Only the postgres
-- role (SQL editor, CLI, migrations) can read it. Drop the schema after
-- step 6, when the old app is retired.
--
-- The raw tables are created by the loader, not by migrations: they mirror
-- whatever the old SQLite schema is at snapshot time.

create schema if not exists legacy;

revoke all on schema legacy from public, anon, authenticated, service_role;
alter default privileges in schema legacy
  revoke all on tables from public, anon, authenticated, service_role;
alter default privileges in schema legacy
  revoke all on sequences from public, anon, authenticated, service_role;
alter default privileges in schema legacy
  revoke all on functions from public, anon, authenticated, service_role;

comment on schema legacy is 'Raw copy of the old SQLite app. Locked; drop after step 6.';

-- Old timestamps are text like '2026-07-12 15:21:11' written by SQLite's
-- datetime('now'): UTC, but with no zone marker. Always convert through this,
-- never a bare ::timestamptz cast (which would read them as server time).
-- Text that already carries a zone (…Z, …+00:00) is read as written.
create function legacy.utc(ts text)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select case
    when ts is null or btrim(ts) = '' then null
    when ts ~ '(Z|[+-]\d{2}(:?\d{2})?)$' then ts::timestamptz
    else (ts::timestamp) at time zone 'UTC'
  end;
$$;

comment on function legacy.utc(text) is 'Old-app timestamp text (UTC, no zone) -> timestamptz.';

-- Note for cutovers: some old *date* columns were written with
-- toISOString().slice(0, 10), i.e. the UTC date, so evening entries can sit
-- one day late. Check each area's date columns against created_at.

-- Old app family member -> new profile. The old `kids` table held everyone
-- (parents too), so all of its rows map here. Filled by hand once everyone
-- has been added on /family (see README, "Old app import").
create table legacy.member_map (
  legacy_kid_id integer primary key,
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

comment on table legacy.member_map is 'Old kids.id -> profiles.id. Every old kids row must be mapped before a cutover.';

-- One row per load, so it's clear which snapshot each table came from.
create table legacy.load_runs (
  id bigint generated always as identity primary key,
  snapshot_id text not null,
  snapshot_sha256 text not null,
  area text not null,
  tables text[] not null,
  row_count integer not null,
  loaded_at timestamptz not null default now()
);

comment on table legacy.load_runs is 'Audit of npm run legacy -- load: which snapshot was loaded, when.';
