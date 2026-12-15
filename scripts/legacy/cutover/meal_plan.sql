-- Import the meal plan, theme nights, meal logs and nutrition goals from
-- legacy.* into public.*. Run: npm run legacy -- import meal_plan
--
-- Needs: recipes imported first (import recipes), legacy.* loaded
-- (load --area meals) and every old family member in legacy.member_map.
-- One statement, so it's all or nothing.
--
-- One-time cutover for the plan and the logs: re-running replaces everything
-- imported, so it REFUSES once anything has been added or changed in FamOS.
-- Theme nights and goals are only added when missing; never overwritten.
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

  if not exists (select 1 from public.recipes where family_id = fam and legacy_id is not null) then
    raise exception 'import recipes first: the plan and logs point at recipes';
  end if;

  if exists (select 1 from public.meal_plan where family_id = fam
             and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.meal_logs where family_id = fam and legacy_id is null) then
    raise exception 'the plan or logs have been used in FamOS; re-importing would undo that';
  end if;

  delete from public.meal_plan where family_id = fam;
  delete from public.meal_logs where family_id = fam;

  insert into public.meal_plan (family_id, legacy_id, plan_date, meal_slot, recipe_id, special, note)
  select fam, o.id, o.plan_date::date, o.meal_slot, r.id,
    nullif(btrim(o.special), ''), nullif(btrim(o.note), '')
  from legacy.meal_plan o
  left join public.recipes r on r.family_id = fam and r.legacy_id = o.recipe_id;

  insert into public.meal_logs (
    family_id, legacy_id, profile_id, log_date, meal_slot, recipe_id,
    custom_label, custom_icon, has_protein, has_veggie, homemade, is_new_invention,
    nutrients, addons, created_at)
  select fam, o.id, m.profile_id, o.log_date::date, o.meal_slot, r.id,
    nullif(btrim(o.custom_label), ''), nullif(btrim(o.custom_icon), ''),
    o.has_protein <> 0, o.has_veggie <> 0, o.homemade <> 0, o.is_new_invention <> 0,
    case when coalesce(btrim(o.nutrients), '') = '' then null else o.nutrients::jsonb end,
    case when coalesce(btrim(o.addons_json), '') = '' then null else o.addons_json::jsonb end,
    legacy.utc(o.created_at)
  from legacy.meal_logs o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id
  left join public.recipes r on r.family_id = fam and r.legacy_id = o.recipe_id;

  insert into public.theme_nights (family_id, day_of_week, icon, label)
  select fam, o.day_of_week, o.icon, o.label from legacy.theme_nights o
  on conflict do nothing;

  insert into public.nutrition_goals (
    profile_id, family_id, preset, calorie_goal, calorie_mode, protein_g, fibre_g, calcium_mg,
    iron_mg, vit_a_mcg, vit_c_mg, vit_d_mcg, sodium_mg_limit, sugar_g_limit, veg_servings, updated_at)
  select m.profile_id, fam, o.preset, o.calorie_goal, o.calorie_mode, o.protein_g, o.fibre_g,
    o.calcium_mg, o.iron_mg, o.vit_a_mcg, o.vit_c_mg, o.vit_d_mcg, o.sodium_mg_limit,
    o.sugar_g_limit, o.veg_servings, legacy.utc(o.updated_at)
  from legacy.nutrition_goals o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id
  on conflict do nothing;
end
$import$;
