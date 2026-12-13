-- The legacy schema holds real family data (finance included): only the
-- postgres role may touch it. Run: npx supabase test db
begin;
select plan(10);

select ok(not has_schema_privilege('anon', 'legacy', 'USAGE'), 'anon has no access to legacy');
select ok(not has_schema_privilege('authenticated', 'legacy', 'USAGE'), 'signed-in users have no access to legacy');
select ok(not has_schema_privilege('service_role', 'legacy', 'USAGE'), 'the secret key has no access to legacy');

-- Tables the loader creates later must not pick up grants either.
create table legacy.__grant_probe (id int);
select ok(not has_table_privilege('authenticated', 'legacy.__grant_probe', 'SELECT'), 'new legacy tables get no grants for signed-in users');
select ok(not has_table_privilege('service_role', 'legacy.__grant_probe', 'SELECT'), 'new legacy tables get no grants for the secret key');

-- legacy.utc(): old SQLite text is UTC with no zone marker.
set local timezone = 'America/Moncton';
select is(legacy.utc('2026-07-12 15:21:11'), '2026-07-12 15:21:11+00'::timestamptz, 'zone-less text is read as UTC, not server time');
select is((legacy.utc('2026-07-12 23:30:00') at time zone 'America/Moncton')::date, '2026-07-12'::date, 'summer: 23:30 UTC is still the 12th in Moncton (ADT)');
select is((legacy.utc('2026-01-13 02:30:00') at time zone 'America/Moncton')::date, '2026-01-12'::date, 'winter: 02:30 UTC on the 13th is the 12th in Moncton (AST)');
select is(legacy.utc('2026-07-12T15:21:11.000Z'), '2026-07-12 15:21:11+00'::timestamptz, 'ISO text with Z is read as written');
select ok(legacy.utc('') is null and legacy.utc(null) is null, 'empty and null give null');

select * from finish();
rollback;
