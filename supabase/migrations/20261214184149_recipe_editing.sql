-- Adding and editing recipes in FamOS.

-- Set when a recipe is changed in FamOS. The old-app import refuses to run
-- over imported recipes that have it, so it can't undo those changes.
alter table public.recipes add column edited_at timestamptz;

-- Create (p_id null) or update a recipe with its ingredients and extras, all
-- or nothing. SECURITY INVOKER: the caller's RLS applies to every statement.
--
-- Ingredients and extras that carry an id are updated in place, keeping what
-- the form doesn't show (food link, amounts, extra nutrition). Ones left out
-- are deleted. A changed name drops the food link and a changed quantity drops
-- the parsed amount, since both would now be wrong.
create function public.save_recipe(
  p_recipe jsonb,
  p_ingredients jsonb,
  p_addons jsonb,
  p_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  if not coalesce(private.is_parent(), false) then
    raise exception 'Only parents can edit recipes' using errcode = '42501';
  end if;

  if v_id is null then
    insert into public.recipes (name) values (p_recipe ->> 'name')
    returning id into v_id;
  end if;

  update public.recipes set
    name = p_recipe ->> 'name',
    icon = p_recipe ->> 'icon',
    servings = (p_recipe ->> 'servings')::integer,
    instructions = coalesce(p_recipe ->> 'instructions', ''),
    source_url = p_recipe ->> 'source_url',
    meal_types = array(select jsonb_array_elements_text(p_recipe -> 'meal_types')),
    tags = array(select jsonb_array_elements_text(p_recipe -> 'tags')),
    prep_time_minutes = (p_recipe ->> 'prep_time_minutes')::integer,
    calories_per_serving = (p_recipe ->> 'calories_per_serving')::numeric,
    protein_g = (p_recipe ->> 'protein_g')::numeric,
    carbs_g = (p_recipe ->> 'carbs_g')::numeric,
    fat_g = (p_recipe ->> 'fat_g')::numeric,
    edited_at = now()
  where id = v_id;
  if not found then
    raise exception 'Recipe not found' using errcode = 'P0002';
  end if;

  -- Ingredients, in the order given.
  delete from public.recipe_ingredients i
  where i.recipe_id = v_id
    and not exists (
      select 1 from jsonb_array_elements(p_ingredients) e where e ->> 'id' = i.id::text);

  update public.recipe_ingredients i set
    food_id = case when btrim(i.name) = e.name then i.food_id end,
    amount = case when coalesce(btrim(i.quantity), '') = coalesce(e.quantity, '') then i.amount end,
    unit = case when coalesce(btrim(i.quantity), '') = coalesce(e.quantity, '') then i.unit end,
    name = e.name,
    quantity = e.quantity,
    section = e.section,
    sort_order = e.position
  from (
    select x ->> 'id' as id, x ->> 'name' as name, x ->> 'quantity' as quantity,
      x ->> 'section' as section, (n - 1)::integer as position
    from jsonb_array_elements(p_ingredients) with ordinality as t (x, n)
  ) e
  where i.recipe_id = v_id and i.id::text = e.id;

  insert into public.recipe_ingredients (recipe_id, name, quantity, section, sort_order)
  select v_id, x ->> 'name', x ->> 'quantity', x ->> 'section', (n - 1)::integer
  from jsonb_array_elements(p_ingredients) with ordinality as t (x, n)
  where x ->> 'id' is null;

  -- Extras, the same way.
  delete from public.recipe_addons a
  where a.recipe_id = v_id
    and not exists (
      select 1 from jsonb_array_elements(p_addons) e where e ->> 'id' = a.id::text);

  update public.recipe_addons a set
    name = e.name,
    choice_group = e.choice_group,
    calories_per_serving = e.calories,
    sort_order = e.position
  from (
    select x ->> 'id' as id, x ->> 'name' as name, x ->> 'choice_group' as choice_group,
      (x ->> 'calories_per_serving')::numeric as calories, (n - 1)::integer as position
    from jsonb_array_elements(p_addons) with ordinality as t (x, n)
  ) e
  where a.recipe_id = v_id and a.id::text = e.id;

  insert into public.recipe_addons (recipe_id, name, choice_group, calories_per_serving, sort_order)
  select v_id, x ->> 'name', x ->> 'choice_group', (x ->> 'calories_per_serving')::numeric,
    (n - 1)::integer
  from jsonb_array_elements(p_addons) with ordinality as t (x, n)
  where x ->> 'id' is null;

  return v_id;
end
$$;

revoke execute on function public.save_recipe(jsonb, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.save_recipe(jsonb, jsonb, jsonb, uuid) to authenticated;
