-- Step 3 (part 3): the weekly meal plan, theme nights, what each person ate
-- (meal logs) and nutrition goals.
--
-- Who can do what:
--   meal_plan, theme_nights: the family reads, parents write.
--   meal_logs: that person and parents read; that person (or a parent) logs,
--     edits and removes. Never a sibling.
--   nutrition_goals: that person and parents read, parents write.
--
-- Dates are plain `date`s and "today" defaults to America/Moncton, never the
-- server clock (Vercel runs in UTC).
--
-- Not carried over: the old plan's addon_ids (no old row used it) and
-- bulk_item_id (no old row used it; it comes back with the Costco step).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.meal_plan (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  plan_date date not null,
  meal_slot text not null check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  recipe_id uuid,
  -- A slot holds a recipe or a special, not both.
  special text check (special in ('leftovers', 'eatout')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (recipe_id is null or special is null),
  unique (family_id, plan_date, meal_slot),
  unique (family_id, legacy_id),
  foreign key (recipe_id, family_id) references public.recipes (id, family_id)
    on delete set null (recipe_id)
);

create index meal_plan_recipe_idx on public.meal_plan (recipe_id);

create table public.theme_nights (
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  -- 0 = Sunday ... 6 = Saturday, as in the old app.
  day_of_week smallint not null check (day_of_week between 0 and 6),
  icon text not null default '🌮',
  label text not null check (char_length(btrim(label)) between 1 and 60),
  primary key (family_id, day_of_week)
);

create table public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  profile_id uuid not null default auth.uid(),
  log_date date not null default ((now() at time zone 'America/Moncton')::date),
  meal_slot text not null check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  recipe_id uuid,
  -- For something that isn't a recipe ("Tortilla Nutella").
  custom_label text check (char_length(btrim(custom_label)) between 1 and 120),
  custom_icon text,
  has_protein boolean not null default false,
  has_veggie boolean not null default false,
  homemade boolean not null default false,
  is_new_invention boolean not null default false,
  -- Nutrition for a custom entry, kept as the old app stored it:
  -- {"cal": 240, "protein": 7.2, "carbs": ..., "fat": ...}
  nutrients jsonb check (nutrients is null or jsonb_typeof(nutrients) = 'object'),
  -- Extras eaten with a recipe, each with its own numbers (a snapshot):
  -- [{"name": "Yogurt", "per": {"cal": 114, ...}}]
  addons jsonb check (addons is null or jsonb_typeof(addons) = 'array'),
  created_at timestamptz not null default now(),
  -- Either a recipe or a custom entry.
  check (recipe_id is not null or custom_label is not null),
  unique (family_id, legacy_id),
  foreign key (profile_id, family_id) references public.profiles (id, family_id) on delete cascade,
  foreign key (recipe_id, family_id) references public.recipes (id, family_id)
    on delete set null (recipe_id)
);

create index meal_logs_person_day_idx on public.meal_logs (profile_id, log_date);

create table public.nutrition_goals (
  profile_id uuid primary key,
  family_id uuid not null default private.my_family_id(),
  preset text not null default 'child',
  calorie_goal numeric check (calorie_goal >= 0),
  calorie_mode text not null default 'limit',
  protein_g numeric,
  fibre_g numeric,
  calcium_mg numeric,
  iron_mg numeric,
  vit_a_mcg numeric,
  vit_c_mg numeric,
  vit_d_mcg numeric,
  sodium_mg_limit numeric,
  sugar_g_limit numeric,
  veg_servings numeric,
  updated_at timestamptz not null default now(),
  foreign key (profile_id, family_id) references public.profiles (id, family_id) on delete cascade
);

create trigger meal_plan_set_updated_at before update on public.meal_plan
for each row execute function private.set_updated_at();

create trigger nutrition_goals_set_updated_at before update on public.nutrition_goals
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges and Row Level Security
-- ---------------------------------------------------------------------------

revoke all on public.meal_plan, public.theme_nights, public.meal_logs, public.nutrition_goals
from anon, authenticated;

grant select, insert, update, delete on
  public.meal_plan, public.theme_nights, public.meal_logs, public.nutrition_goals
to authenticated;

-- Family reads, parents write.
do $$
declare
  t text;
begin
  foreach t in array array['meal_plan', 'theme_nights'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Family can read" on public.%I for select to authenticated
         using (family_id = (select private.my_family_id()))', t);
    execute format(
      'create policy "Parents can add" on public.%I for insert to authenticated
         with check (family_id = (select private.my_family_id()) and (select private.is_parent()))', t);
    execute format(
      'create policy "Parents can edit" on public.%I for update to authenticated
         using (family_id = (select private.my_family_id()) and (select private.is_parent()))
         with check (family_id = (select private.my_family_id()) and (select private.is_parent()))', t);
    execute format(
      'create policy "Parents can delete" on public.%I for delete to authenticated
         using (family_id = (select private.my_family_id()) and (select private.is_parent()))', t);
  end loop;
end $$;

-- Meal logs: that person, or a parent.
alter table public.meal_logs enable row level security;

create policy "Own logs, or a parent's view of the family"
on public.meal_logs for select to authenticated
using (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id));

create policy "Log own meals, or a parent for the family"
on public.meal_logs for insert to authenticated
with check (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id));

create policy "Edit own logs, or a parent for the family"
on public.meal_logs for update to authenticated
using (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id))
with check (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id));

create policy "Remove own logs, or a parent for the family"
on public.meal_logs for delete to authenticated
using (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id));

-- Goals: that person and parents read, parents write.
alter table public.nutrition_goals enable row level security;

create policy "That person and parents can read"
on public.nutrition_goals for select to authenticated
using (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id));

create policy "Parents can add"
on public.nutrition_goals for insert to authenticated
with check (family_id = (select private.my_family_id()) and (select private.is_parent()));

create policy "Parents can edit"
on public.nutrition_goals for update to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (family_id = (select private.my_family_id()) and (select private.is_parent()));

create policy "Parents can delete"
on public.nutrition_goals for delete to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()));
