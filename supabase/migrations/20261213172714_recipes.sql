-- Step 3 (part 1): recipes, ingredients, add-ons, foods (nutrition facts),
-- favourites and per-person substitutions, plus the private photo bucket.
--
-- Who can do what:
--   foods, recipes, ingredients, add-ons: the family reads, parents write.
--   favourites: a kid's own (and parents); nobody sees a sibling's.
--   substitutions ("this kid gets X instead"): that kid and parents read,
--   parents write.
--
-- Every row carries family_id, and child tables reference (id, family_id), so
-- a row can never point at another family's recipe, food or person.
-- legacy_id is the old SQLite id, used by the import; null for new rows.
-- Nutrition numbers on recipes and add-ons are PER SERVING.

-- Lets child tables require "this person is in this family".
alter table public.profiles add constraint profiles_id_family_key unique (id, family_id);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  brand text,
  -- Nutrition below is for basis_amount basis_unit (e.g. 100 g).
  basis_amount numeric not null default 100 check (basis_amount > 0),
  basis_unit text not null default 'g',
  calories numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  sugar_g numeric,
  added_sugar_g numeric,
  fibre_g numeric,
  sodium_mg numeric,
  calcium_mg numeric,
  iron_mg numeric,
  vit_a_mcg numeric,
  vit_c_mg numeric,
  vit_d_mcg numeric,
  veg_servings numeric,
  g_per_tsp numeric,
  g_per_tbsp numeric,
  g_per_cup numeric,
  g_per_each numeric,
  source text not null default 'estimate',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, family_id),
  unique (family_id, legacy_id)
);

create unique index foods_family_name_key on public.foods (family_id, lower(name));

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  icon text not null default '🍽️',
  servings integer not null default 4 check (servings > 0),
  instructions text not null default '',
  source_url text,
  meal_types text[] not null default '{}'
    check (meal_types <@ array['breakfast', 'lunch', 'dinner', 'snack']),
  tags text[] not null default '{}',
  prep_time_minutes integer check (prep_time_minutes >= 0),
  family_rating numeric check (family_rating between 0 and 5),
  protein_type text,
  has_protein boolean not null default false,
  has_veggie boolean not null default false,
  homemade boolean not null default false,
  -- Cached; recalculated by the price book later.
  price_per_serving numeric check (price_per_serving >= 0),
  calories_per_serving numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  sugar_g numeric,
  added_sugar_g numeric,
  fibre_g numeric,
  sodium_mg numeric,
  calcium_mg numeric,
  iron_mg numeric,
  vit_a_mcg numeric,
  vit_c_mg numeric,
  vit_d_mcg numeric,
  veg_servings numeric,
  -- Object path in the private recipe-images bucket.
  image_path text,
  archived_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, family_id),
  unique (family_id, legacy_id)
);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id(),
  recipe_id uuid not null,
  food_id uuid,
  name text not null check (char_length(btrim(name)) >= 1),
  -- As written ("1½ cups", "2 cloves"). amount/unit are optional extras.
  quantity text,
  amount numeric,
  unit text,
  section text,
  skip_nutrition boolean not null default false,
  sort_order integer not null default 0,
  foreign key (recipe_id, family_id) references public.recipes (id, family_id) on delete cascade,
  foreign key (food_id, family_id) references public.foods (id, family_id) on delete set null (food_id)
);

create index recipe_ingredients_recipe_idx on public.recipe_ingredients (recipe_id, sort_order);
create index recipe_ingredients_food_idx on public.recipe_ingredients (food_id);

create table public.recipe_addons (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id(),
  recipe_id uuid not null,
  name text not null check (char_length(btrim(name)) >= 1),
  -- 'base' or 'topping' in the old app: pick one per group.
  choice_group text,
  -- [{"food_id": uuid, "amount": 2, "unit": "each"}]
  components jsonb check (components is null or jsonb_typeof(components) = 'array'),
  calories_per_serving numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  sugar_g numeric,
  added_sugar_g numeric,
  fibre_g numeric,
  sodium_mg numeric,
  calcium_mg numeric,
  iron_mg numeric,
  vit_a_mcg numeric,
  vit_c_mg numeric,
  vit_d_mcg numeric,
  veg_servings numeric,
  sort_order integer not null default 0,
  foreign key (recipe_id, family_id) references public.recipes (id, family_id) on delete cascade
);

create index recipe_addons_recipe_idx on public.recipe_addons (recipe_id, sort_order);

create table public.recipe_favorites (
  recipe_id uuid not null,
  profile_id uuid not null,
  family_id uuid not null default private.my_family_id(),
  created_at timestamptz not null default now(),
  primary key (recipe_id, profile_id),
  foreign key (recipe_id, family_id) references public.recipes (id, family_id) on delete cascade,
  foreign key (profile_id, family_id) references public.profiles (id, family_id) on delete cascade
);

create index recipe_favorites_profile_idx on public.recipe_favorites (profile_id);

create table public.recipe_substitutions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id(),
  recipe_id uuid not null,
  profile_id uuid not null,
  substitute_recipe_id uuid,
  note text,
  unique (recipe_id, profile_id),
  foreign key (recipe_id, family_id) references public.recipes (id, family_id) on delete cascade,
  foreign key (profile_id, family_id) references public.profiles (id, family_id) on delete cascade,
  foreign key (substitute_recipe_id, family_id) references public.recipes (id, family_id)
    on delete set null (substitute_recipe_id)
);

create index recipe_substitutions_profile_idx on public.recipe_substitutions (profile_id);

create trigger foods_set_updated_at before update on public.foods
for each row execute function private.set_updated_at();

create trigger recipes_set_updated_at before update on public.recipes
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges and Row Level Security
-- ---------------------------------------------------------------------------

revoke all on
  public.foods, public.recipes, public.recipe_ingredients, public.recipe_addons,
  public.recipe_favorites, public.recipe_substitutions
from anon, authenticated;

grant select, insert, update, delete on
  public.foods, public.recipes, public.recipe_ingredients, public.recipe_addons,
  public.recipe_substitutions
to authenticated;

grant select, insert, delete on public.recipe_favorites to authenticated;

-- Shared recipe tables: family reads, parents write.
do $$
declare
  t text;
begin
  foreach t in array array['foods', 'recipes', 'recipe_ingredients', 'recipe_addons'] loop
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

alter table public.recipe_favorites enable row level security;

create policy "Own favourites, or a parent's view of the family"
on public.recipe_favorites for select to authenticated
using (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id));

create policy "Add own favourites, or a parent for the family"
on public.recipe_favorites for insert to authenticated
with check (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id));

create policy "Remove own favourites, or a parent for the family"
on public.recipe_favorites for delete to authenticated
using (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id));

alter table public.recipe_substitutions enable row level security;

create policy "That person and parents can read"
on public.recipe_substitutions for select to authenticated
using (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id));

create policy "Parents can add"
on public.recipe_substitutions for insert to authenticated
with check (family_id = (select private.my_family_id()) and (select private.is_parent()));

create policy "Parents can edit"
on public.recipe_substitutions for update to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (family_id = (select private.my_family_id()) and (select private.is_parent()));

create policy "Parents can delete"
on public.recipe_substitutions for delete to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()));

-- ---------------------------------------------------------------------------
-- Photos: private bucket, objects stored as <family_id>/<file>
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Family can view recipe photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'recipe-images'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
);

create policy "Parents can upload recipe photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'recipe-images'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
  and (select private.is_parent())
);

create policy "Parents can replace recipe photos"
on storage.objects for update to authenticated
using (
  bucket_id = 'recipe-images'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
  and (select private.is_parent())
)
with check (
  bucket_id = 'recipe-images'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
  and (select private.is_parent())
);

create policy "Parents can delete recipe photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'recipe-images'
  and (storage.foldername(name))[1] = (select private.my_family_id())::text
  and (select private.is_parent())
);
