-- Import the shopping list (added items and meal-plan ticks) from legacy.*
-- into public.*. Run: npm run legacy -- import grocery
--
-- Needs: pantry imported first (ticks remember what they restocked), legacy.*
-- loaded (load --area meals) and every old family member in legacy.member_map.
-- One statement, so it's all or nothing.
--
-- One-time cutover: re-running replaces everything imported, so it REFUSES
-- once the list has been used in FamOS. No pantry restocking happens here:
-- that only runs for signed-in users.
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

  if not exists (select 1 from public.pantry_items where family_id = fam and legacy_id is not null) then
    raise exception 'import the pantry first';
  end if;

  if exists (select 1 from public.grocery_items where family_id = fam
             and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.grocery_meal_checks where family_id = fam
             and (not imported or updated_at <> created_at)) then
    raise exception 'the shopping list has been used in FamOS; re-importing would undo that';
  end if;

  delete from public.grocery_items where family_id = fam;
  delete from public.grocery_meal_checks where family_id = fam;

  insert into public.grocery_items (
    family_id, legacy_id, name, quantity, checked, source, recipe_id,
    pantry_item_id, pantry_was, created_at, updated_at)
  select fam, o.id, btrim(o.name), nullif(btrim(o.quantity), ''), o.checked <> 0, o.source, r.id,
    -- Pantry-sourced lines restock the item with the same name when ticked.
    coalesce(p.id, (select x.id from public.pantry_items x
      where x.family_id = fam and lower(btrim(x.name)) = lower(btrim(o.name)) limit 1)),
    case when o.checked <> 0 and p.id is not null then o.pantry_was end,
    legacy.utc(o.created_at), legacy.utc(o.created_at)
  from legacy.grocery_items o
  left join public.recipes r on r.family_id = fam and r.legacy_id = o.recipe_id
  left join public.pantry_items p on p.family_id = fam and p.legacy_id = o.pantry_id;

  -- The new app makes "tomato" where the old made "tomatoe" (lib/grocery/list.ts).
  insert into public.grocery_meal_checks (
    family_id, item_key, status, covered_dates, cleared, pantry_item_id, pantry_was,
    imported, created_at, updated_at)
  select distinct on (key)
    fam, key, o.status,
    array(select d::date from jsonb_array_elements_text(o.covered_dates::jsonb) d),
    o.cleared <> 0, p.id, case when p.id is not null then o.pantry_was end,
    true, legacy.utc(o.updated_at), legacy.utc(o.updated_at)
  from (select c.*, regexp_replace(c.item_key, '([a-z0-9%]{2,}o)e(?= |$)', '\1', 'g') as key
        from legacy.grocery_meal_checks c) o
  left join public.pantry_items p on p.family_id = fam and p.legacy_id = o.pantry_id
  order by key, o.updated_at desc;
end
$import$;
