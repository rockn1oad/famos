-- Import the pantry (storage locations and items) from legacy.* into
-- public.*. Run: npm run legacy -- import pantry
--
-- Needs: legacy.* loaded (load --area meals) and every old family member in
-- legacy.member_map (that's how the family is found). One statement, so it's
-- all or nothing.
--
-- One-time cutover: re-running replaces everything imported, so it REFUSES
-- once anything has been added or changed in FamOS.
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

  if exists (select 1 from public.pantry_items where family_id = fam
             and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.pantry_locations where family_id = fam
             and (legacy_key is null or updated_at <> created_at)) then
    raise exception 'the pantry has been used in FamOS; re-importing would undo that';
  end if;

  delete from public.pantry_items where family_id = fam;
  delete from public.pantry_locations where family_id = fam;

  insert into public.pantry_locations (family_id, legacy_key, label, icon, sort_order)
  select fam, o.key, btrim(o.label), o.icon, o.sort_order from legacy.pantry_locations o;

  insert into public.pantry_items (
    family_id, legacy_id, location_id, name, quantity, status, notes, perishable, created_at, updated_at)
  select fam, o.id, l.id, btrim(o.name), nullif(btrim(o.quantity), ''), o.status,
    nullif(btrim(o.notes), ''), o.perishable <> 0,
    legacy.utc(o.updated_at), legacy.utc(o.updated_at)
  from legacy.pantry_items o
  join public.pantry_locations l on l.family_id = fam and l.legacy_key = o.location_key;
end
$import$;
