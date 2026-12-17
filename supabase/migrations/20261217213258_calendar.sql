-- Step 6 (part 1): the family calendar and the places it drives to.
--
-- Who can do what:
--   places   everyone in the family reads; parents write
--   events   parents read and write everything; a kid reads what they're in,
--            and whole-family events (nobody picked)

create table public.calendar_places (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  address text check (char_length(address) <= 300),
  notes text check (char_length(notes) <= 2000),
  -- Usual drive from home.
  drive_minutes integer check (drive_minutes between 1 and 1440),
  unique (family_id, legacy_id),
  unique (id, family_id)
);
create unique index calendar_places_name on public.calendar_places (family_id, lower(btrim(name)));

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  kind text not null check (kind in ('vacation', 'sports', 'clinic', 'playdate', 'away')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  start_date date not null,
  end_date date not null,
  start_time time,
  place_id uuid,
  -- Who's going. Empty = the whole family.
  who uuid[] not null default '{}',
  driver_id uuid references public.profiles (id) on delete set null,
  -- "Be there this long before" and "the drive takes", as ranges in minutes.
  arrive_early_min integer check (arrive_early_min between 0 and 1440),
  arrive_early_max integer check (arrive_early_max between 0 and 1440),
  travel_min integer check (travel_min between 0 and 1440),
  travel_max integer check (travel_max between 0 and 1440),
  detail text check (char_length(detail) <= 500),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  unique (family_id, legacy_id),
  foreign key (place_id, family_id) references public.calendar_places (id, family_id)
    on delete set null (place_id)
);
create index calendar_events_dates on public.calendar_events (family_id, start_date);

create trigger calendar_events_set_updated_at before update on public.calendar_events
for each row execute function private.set_updated_at();

do $access$
declare
  t text;
begin
  foreach t in array array['calendar_places', 'calendar_events']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I
       for each statement execute function private.note_app_change(''calendar'')',
      t || '_note_change', t);
  end loop;
end
$access$;

create policy "Family reads" on public.calendar_places for select to authenticated
using (family_id = (select private.my_family_id()));
create policy "Parents write" on public.calendar_places for all to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (family_id = (select private.my_family_id()) and (select private.is_parent()));

create policy "Parents, or a kid who is in it" on public.calendar_events for select to authenticated
using (
  family_id = (select private.my_family_id())
  and ((select private.is_parent()) or cardinality(who) = 0 or (select auth.uid()) = any (who)));
create policy "Parents add" on public.calendar_events for insert to authenticated
with check (
  family_id = (select private.my_family_id()) and (select private.is_parent())
  and (driver_id is null or private.is_self_or_parent_of(driver_id))
  and not exists (select 1 from unnest(who) u where not coalesce(private.is_self_or_parent_of(u), false)));
create policy "Parents change" on public.calendar_events for update to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (
  family_id = (select private.my_family_id()) and (select private.is_parent())
  and (driver_id is null or private.is_self_or_parent_of(driver_id))
  and not exists (select 1 from unnest(who) u where not coalesce(private.is_self_or_parent_of(u), false)));
create policy "Parents remove" on public.calendar_events for delete to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()));
