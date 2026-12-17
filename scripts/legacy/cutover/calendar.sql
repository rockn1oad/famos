-- Import saved places and calendar events from legacy.* into public.*.
-- Run: npm run legacy -- import calendar
--
-- Needs: legacy.* loaded (load --area home) and every old family member in
-- legacy.member_map. One statement, so it's all or nothing. Re-running replaces
-- everything, so it REFUSES once the calendar has been changed in FamOS.
do $import$
declare
  fam uuid;
  families int;
  unmapped int;
begin
  select count(*) into unmapped
  from legacy.kids k
  left join legacy.member_map m on m.legacy_kid_id = k.id
  where m.legacy_kid_id is null;
  if unmapped > 0 then
    raise exception '% old family member(s) are not in legacy.member_map', unmapped;
  end if;

  select count(distinct p.family_id), (array_agg(p.family_id))[1] into families, fam
  from legacy.member_map m
  join public.profiles p on p.id = m.profile_id;
  if families <> 1 then
    raise exception 'member_map must point at exactly one family, found %', families;
  end if;

  if exists (select 1 from private.app_changes where family_id = fam and area = 'calendar') then
    raise exception 'the calendar has been changed in FamOS; re-importing would undo that';
  end if;

  delete from public.calendar_events where family_id = fam;
  delete from public.calendar_places where family_id = fam;

  insert into public.calendar_places (family_id, legacy_id, name, address, notes, drive_minutes)
  select fam, o.id, o.name, nullif(btrim(o.address), ''), nullif(btrim(o.notes), ''),
    nullif(o.drive_minutes::int, 0)
  from legacy.locations o;

  -- A place typed on an event without being saved becomes a saved place.
  insert into public.calendar_places (family_id, name)
  select distinct on (lower(btrim(o.location))) fam, btrim(o.location)
  from legacy.calendar_events o
  where o.location_id is null and nullif(btrim(o.location), '') is not null
    and not exists (
      select 1 from public.calendar_places p
      where p.family_id = fam and lower(btrim(p.name)) = lower(btrim(o.location)));

  insert into public.calendar_events (
    family_id, legacy_id, kind, title, start_date, end_date, start_time, place_id, who, driver_id,
    arrive_early_min, arrive_early_max, travel_min, travel_max, detail, note, created_at, updated_at)
  select fam, o.id, o.type, o.title, o.start_date::date, greatest(o.end_date, o.start_date)::date,
    nullif(o.start_time, '')::time,
    (select p.id from public.calendar_places p
     where p.family_id = fam
       and case when o.location_id is not null then p.legacy_id = o.location_id
                else lower(btrim(p.name)) = lower(btrim(o.location)) end),
    array(
      select m.profile_id
      from jsonb_array_elements_text(coalesce(nullif(o.who, ''), '[]')::jsonb) w
      join legacy.member_map m on m.legacy_kid_id::text = w),
    (select m.profile_id from legacy.member_map m where m.legacy_kid_id::text = o.driver),
    o.arrive_early_min::int, o.arrive_early_max::int, o.travel_min::int, o.travel_max::int,
    nullif(btrim(o.detail), ''), nullif(btrim(o.note), ''),
    legacy.utc(o.created_at), legacy.utc(o.created_at)
  from legacy.calendar_events o;
end
$import$;
