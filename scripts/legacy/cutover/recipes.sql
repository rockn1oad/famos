-- Import recipes from legacy.* into public.*. Run: npm run legacy -- import recipes
--
-- Needs: legacy.* loaded (load --area meals) and every old family member in
-- legacy.member_map. One statement, so it's all or nothing.
--
-- Re-runnable: foods and recipes are matched on legacy_id and keep their new
-- ids. Ingredients, add-ons, favourites and substitutions of imported recipes
-- are replaced, so DON'T re-run after people start using them in FamOS. It
-- refuses if an imported recipe was edited there (favourites aren't detected).
-- Photos (image_path) are handled separately and left alone.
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

  if exists (select 1 from public.recipes where family_id = fam and legacy_id is not null and edited_at is not null) then
    raise exception 'imported recipes have been edited in FamOS; re-importing would undo those changes';
  end if;

  -- Imported rows that no longer exist in the old app.
  delete from public.recipes r
  where r.family_id = fam and r.legacy_id is not null
    and not exists (select 1 from legacy.recipes o where o.id = r.legacy_id);
  delete from public.foods f
  where f.family_id = fam and f.legacy_id is not null
    and not exists (select 1 from legacy.food_items o where o.id = f.legacy_id);

  insert into public.foods as f (
    family_id, legacy_id, name, brand, basis_amount, basis_unit,
    calories, protein_g, carbs_g, fat_g, sugar_g, added_sugar_g, fibre_g,
    sodium_mg, calcium_mg, iron_mg, vit_a_mcg, vit_c_mg, vit_d_mcg, veg_servings,
    g_per_tsp, g_per_tbsp, g_per_cup, g_per_each, source, notes, created_at)
  select
    fam, o.id, btrim(o.name), nullif(btrim(o.brand), ''), o.basis_amount, o.basis_unit,
    o.cal, o.protein_g, o.carbs_g, o.fat_g, o.sugar_g, o.added_sugar_g, o.fibre_g,
    o.sodium_mg, o.calcium_mg, o.iron_mg, o.vit_a_mcg, o.vit_c_mg, o.vit_d_mcg, o.veg_servings,
    o.g_per_tsp, o.g_per_tbsp, o.g_per_cup, o.g_per_each, o.source, o.notes,
    legacy.utc(o.created_at)
  from legacy.food_items o
  on conflict (family_id, legacy_id) do update set
    name = excluded.name, brand = excluded.brand,
    basis_amount = excluded.basis_amount, basis_unit = excluded.basis_unit,
    calories = excluded.calories, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g,
    fat_g = excluded.fat_g, sugar_g = excluded.sugar_g, added_sugar_g = excluded.added_sugar_g,
    fibre_g = excluded.fibre_g, sodium_mg = excluded.sodium_mg, calcium_mg = excluded.calcium_mg,
    iron_mg = excluded.iron_mg, vit_a_mcg = excluded.vit_a_mcg, vit_c_mg = excluded.vit_c_mg,
    vit_d_mcg = excluded.vit_d_mcg, veg_servings = excluded.veg_servings,
    g_per_tsp = excluded.g_per_tsp, g_per_tbsp = excluded.g_per_tbsp,
    g_per_cup = excluded.g_per_cup, g_per_each = excluded.g_per_each,
    source = excluded.source, notes = excluded.notes;

  insert into public.recipes as r (
    family_id, legacy_id, name, icon, servings, instructions, source_url,
    meal_types, tags, prep_time_minutes, family_rating, protein_type,
    has_protein, has_veggie, homemade, price_per_serving,
    calories_per_serving, protein_g, carbs_g, fat_g, sugar_g, added_sugar_g, fibre_g,
    sodium_mg, calcium_mg, iron_mg, vit_a_mcg, vit_c_mg, vit_d_mcg, veg_servings,
    archived_at, created_by, created_at)
  select
    fam, o.id, btrim(o.name), o.icon, o.servings, o.instructions, nullif(btrim(o.source_url), ''),
    case when coalesce(btrim(o.meal_type), '') = '' then '{}'::text[] else
      array(select distinct lower(btrim(x)) from jsonb_array_elements_text(o.meal_type::jsonb) x order by 1) end,
    -- tags: usually a JSON list, but some rows are plain "Healthy, Omega-3s".
    case
      when coalesce(btrim(o.tags), '') = '' then '{}'::text[]
      when btrim(o.tags) like '[%' then
        array(select distinct lower(btrim(x)) from jsonb_array_elements_text(o.tags::jsonb) x
              where btrim(x) <> '' order by 1)
      else
        array(select distinct lower(btrim(x)) from unnest(string_to_array(o.tags, ',')) x
              where btrim(x) <> '' order by 1)
    end,
    o.prep_time_minutes, o.family_rating, nullif(btrim(o.protein_type), ''),
    o.has_protein <> 0, o.has_veggie <> 0, o.homemade <> 0, o.total_price,
    o.total_calories, o.protein_g, o.carbs_g, o.fat_g, o.sugar_g, o.added_sugar_g, o.fibre_g,
    o.sodium_mg, o.calcium_mg, o.iron_mg, o.vit_a_mcg, o.vit_c_mg, o.vit_d_mcg, o.veg_servings,
    legacy.utc(o.archived_at), m.profile_id, legacy.utc(o.created_at)
  from legacy.recipes o
  left join legacy.member_map m on m.legacy_kid_id = o.created_by_kid_id
  on conflict (family_id, legacy_id) do update set
    name = excluded.name, icon = excluded.icon, servings = excluded.servings,
    instructions = excluded.instructions, source_url = excluded.source_url,
    meal_types = excluded.meal_types, tags = excluded.tags,
    prep_time_minutes = excluded.prep_time_minutes, family_rating = excluded.family_rating,
    protein_type = excluded.protein_type, has_protein = excluded.has_protein,
    has_veggie = excluded.has_veggie, homemade = excluded.homemade,
    price_per_serving = excluded.price_per_serving,
    calories_per_serving = excluded.calories_per_serving, protein_g = excluded.protein_g,
    carbs_g = excluded.carbs_g, fat_g = excluded.fat_g, sugar_g = excluded.sugar_g,
    added_sugar_g = excluded.added_sugar_g, fibre_g = excluded.fibre_g,
    sodium_mg = excluded.sodium_mg, calcium_mg = excluded.calcium_mg, iron_mg = excluded.iron_mg,
    vit_a_mcg = excluded.vit_a_mcg, vit_c_mg = excluded.vit_c_mg, vit_d_mcg = excluded.vit_d_mcg,
    veg_servings = excluded.veg_servings, archived_at = excluded.archived_at,
    created_by = excluded.created_by, created_at = excluded.created_at;

  delete from public.recipe_ingredients x using public.recipes r
  where x.recipe_id = r.id and r.family_id = fam and r.legacy_id is not null;
  delete from public.recipe_addons x using public.recipes r
  where x.recipe_id = r.id and r.family_id = fam and r.legacy_id is not null;
  delete from public.recipe_favorites x using public.recipes r
  where x.recipe_id = r.id and r.family_id = fam and r.legacy_id is not null;
  delete from public.recipe_substitutions x using public.recipes r
  where x.recipe_id = r.id and r.family_id = fam and r.legacy_id is not null;

  insert into public.recipe_ingredients (
    family_id, recipe_id, food_id, name, quantity, amount, unit, section, skip_nutrition, sort_order)
  select fam, r.id, f.id, o.name, o.quantity, o.amount, o.unit, nullif(btrim(o.section), ''),
    o.skip_nutrition <> 0, o.sort_order
  from legacy.recipe_ingredients o
  join public.recipes r on r.family_id = fam and r.legacy_id = o.recipe_id
  left join public.foods f on f.family_id = fam and f.legacy_id = o.food_id;

  insert into public.recipe_addons (
    family_id, recipe_id, name, choice_group, components,
    calories_per_serving, protein_g, carbs_g, fat_g, sugar_g, added_sugar_g, fibre_g,
    sodium_mg, calcium_mg, iron_mg, vit_a_mcg, vit_c_mg, vit_d_mcg, veg_servings, sort_order)
  select fam, r.id, o.name, nullif(btrim(o.choice_group), ''),
    -- Components point at old food ids; swap in the new ones.
    case when coalesce(btrim(o.components), '') = '' then null else (
      select jsonb_agg(
        case when c.item ? 'food_id'
          then jsonb_set(c.item, '{food_id}', coalesce(to_jsonb(f.id), 'null'::jsonb))
          else c.item end
        order by c.n)
      from jsonb_array_elements(o.components::jsonb) with ordinality as c (item, n)
      left join public.foods f on f.family_id = fam and f.legacy_id = (c.item ->> 'food_id')::int
    ) end,
    o.cal, o.protein_g, o.carbs_g, o.fat_g, o.sugar_g, o.added_sugar_g, o.fibre_g,
    o.sodium_mg, o.calcium_mg, o.iron_mg, o.vit_a_mcg, o.vit_c_mg, o.vit_d_mcg, o.veg_servings,
    o.sort_order
  from legacy.recipe_addons o
  join public.recipes r on r.family_id = fam and r.legacy_id = o.recipe_id;

  insert into public.recipe_favorites (family_id, recipe_id, profile_id, created_at)
  select fam, r.id, m.profile_id, legacy.utc(o.created_at)
  from legacy.kid_meal_favorites o
  join public.recipes r on r.family_id = fam and r.legacy_id = o.recipe_id
  join legacy.member_map m on m.legacy_kid_id = o.kid_id;

  insert into public.recipe_substitutions (family_id, recipe_id, profile_id, substitute_recipe_id, note)
  select fam, r.id, m.profile_id, s.id, o.note
  from legacy.recipe_kid_substitutions o
  join public.recipes r on r.family_id = fam and r.legacy_id = o.recipe_id
  join legacy.member_map m on m.legacy_kid_id = o.kid_id
  left join public.recipes s on s.family_id = fam and s.legacy_id = o.substitute_recipe_id;
end
$import$;
