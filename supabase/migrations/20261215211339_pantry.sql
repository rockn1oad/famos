-- Step 3 (part 4): the pantry. Where things are stored (fridge, freezer,
-- shelves...) and what's in each place, with a stock status.
--
-- Who can do what: the family reads, parents write.
--
-- A location can't be deleted while items are stored in it (the old app's
-- rule too): move or remove the items first.
--
-- updated_at doubles as "last confirmed": the use-it-up list measures
-- freshness as days since an item was last touched. It is only bumped by an
-- update, so imported rows keep the old app's time.
--
-- Not here yet: links from items to the price book and the grocery list. They
-- come with those steps. (The old app's `locations` table is places like the
-- arena, not storage: it belongs to the calendar step.)

create table public.pantry_locations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  -- The old app's text key ("walkin"), used by the import.
  legacy_key text,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  icon text not null default '📦',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, family_id),
  unique (family_id, legacy_key)
);

create unique index pantry_locations_family_label_key
on public.pantry_locations (family_id, lower(label));

create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  location_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  -- As written ("2 bags", "half a jar"); the old app never made it a number.
  quantity text check (char_length(quantity) <= 60),
  status text not null default 'ok' check (status in ('ok', 'low', 'out')),
  notes text check (char_length(notes) <= 500),
  -- Goes off quickly: shows up on the use-it-up list.
  perishable boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  foreign key (location_id, family_id) references public.pantry_locations (id, family_id)
    on delete restrict
);

create index pantry_items_location_idx on public.pantry_items (location_id);
create index pantry_items_restock_idx on public.pantry_items (family_id) where status <> 'ok';

create trigger pantry_locations_set_updated_at before update on public.pantry_locations
for each row execute function private.set_updated_at();

create trigger pantry_items_set_updated_at before update on public.pantry_items
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges and Row Level Security
-- ---------------------------------------------------------------------------

revoke all on public.pantry_locations, public.pantry_items from anon, authenticated;
grant select, insert, update, delete on public.pantry_locations, public.pantry_items to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['pantry_locations', 'pantry_items'] loop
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
