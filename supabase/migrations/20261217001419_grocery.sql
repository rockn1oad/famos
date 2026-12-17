-- Step 3 (part 5): the shopping list.
--
-- Two kinds of line:
--   grocery_items        things someone added (by hand or from the pantry)
--   grocery_meal_checks  ticks against the list that is computed from the meal
--                        plan (never stored): "got it" or "don't need it",
--                        for the meal dates it covered
--
-- Who can do what: the family reads, parents write.
--
-- Built for offline use: phones make their own item ids and may send the same
-- change twice or late. So the pantry side effects live here, in triggers,
-- and only fire when a line actually changes state:
--   ticked "got"  -> a low/out pantry item goes back to in stock
--   unticked      -> it goes back to what it was, unless changed since

create table public.grocery_items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  quantity text check (char_length(quantity) <= 60),
  checked boolean not null default false,
  source text not null default 'manual' check (source in ('manual', 'pantry', 'meal_plan')),
  recipe_id uuid,
  -- The pantry item that ticking this restocks, and its status before that.
  pantry_item_id uuid,
  pantry_was text check (pantry_was in ('low', 'out')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  foreign key (recipe_id, family_id) references public.recipes (id, family_id)
    on delete set null (recipe_id)
);

alter table public.pantry_items add constraint pantry_items_id_family_key unique (id, family_id);
alter table public.grocery_items add foreign key (pantry_item_id, family_id)
  references public.pantry_items (id, family_id) on delete set null (pantry_item_id);

create index grocery_items_family_idx on public.grocery_items (family_id);

create table public.grocery_meal_checks (
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  -- The ingredient name, normalised by the app (lib/grocery/list.ts).
  item_key text not null check (char_length(item_key) between 1 and 200),
  status text not null check (status in ('got', 'skip')),
  -- The planned dates this tick covers. A meal planned later brings the item back.
  covered_dates date[] not null,
  -- "Clear bought" hides a got line without unticking it.
  cleared boolean not null default false,
  pantry_item_id uuid,
  pantry_was text check (pantry_was in ('low', 'out')),
  imported boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (family_id, item_key),
  foreign key (pantry_item_id, family_id) references public.pantry_items (id, family_id)
    on delete set null (pantry_item_id)
);

create trigger grocery_items_set_updated_at before update on public.grocery_items
for each row execute function private.set_updated_at();
create trigger grocery_meal_checks_set_updated_at before update on public.grocery_meal_checks
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Pantry restock / undo. AFTER triggers, so an upsert that turns into an
-- update isn't counted twice. Runs as the caller (RLS applies). Skipped when
-- there's no signed-in user, so imports keep the old app's history as it is.
-- ---------------------------------------------------------------------------

create function private.grocery_restock()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  was_got boolean := false;
  is_got boolean := false;
  previous text;
begin
  if (select auth.uid()) is null then
    return null;
  end if;

  if tg_table_name = 'grocery_items' then
    -- Deleting a ticked item is "clearing it away", not "not bought".
    if tg_op = 'DELETE' then return null; end if;
    if tg_op = 'UPDATE' then was_got := old.checked; end if;
    is_got := new.checked;
  else
    if tg_op <> 'INSERT' then was_got := old.status = 'got'; end if;
    if tg_op <> 'DELETE' then is_got := new.status = 'got'; end if;
  end if;

  if was_got and not is_got and old.pantry_was is not null then
    update public.pantry_items set status = old.pantry_was
    where id = old.pantry_item_id and status = 'ok';
  end if;

  if was_got = is_got or tg_op = 'DELETE' then
    return null;
  end if;

  previous := null;
  if is_got then
    select p.status into previous from public.pantry_items p
    where p.id = new.pantry_item_id and p.status <> 'ok'
    for update;
    if previous is not null then
      update public.pantry_items set status = 'ok' where id = new.pantry_item_id;
    end if;
  end if;

  -- Remember (or forget) what to restore. Doesn't re-enter the branches above:
  -- the got state doesn't change in this update.
  if new.pantry_was is distinct from previous then
    if tg_table_name = 'grocery_items' then
      update public.grocery_items set pantry_was = previous where id = new.id;
    else
      update public.grocery_meal_checks set pantry_was = previous
      where family_id = new.family_id and item_key = new.item_key;
    end if;
  end if;

  -- Restocked: an unbought "from the pantry" copy has nothing left to buy.
  if previous is not null then
    delete from public.grocery_items g
    using public.pantry_items p
    where p.id = new.pantry_item_id and g.family_id = p.family_id
      and g.source = 'pantry' and not g.checked
      and lower(btrim(g.name)) = lower(btrim(p.name));
  end if;
  return null;
end
$$;

revoke all on function private.grocery_restock() from public;
grant execute on function private.grocery_restock() to authenticated;

create trigger grocery_items_restock after insert or update on public.grocery_items
for each row execute function private.grocery_restock();
create trigger grocery_meal_checks_restock after insert or update or delete on public.grocery_meal_checks
for each row execute function private.grocery_restock();

-- ---------------------------------------------------------------------------
-- Privileges and Row Level Security
-- ---------------------------------------------------------------------------

revoke all on public.grocery_items, public.grocery_meal_checks from anon, authenticated;
grant select, insert, update, delete on public.grocery_items, public.grocery_meal_checks to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['grocery_items', 'grocery_meal_checks'] loop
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
