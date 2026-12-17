-- Step 3 (part 6): the price book. What things cost where and when, links
-- from list names to price book names, pack sizes, receipt nicknames and a
-- watch list.
--
-- Who can do what: PARENTS ONLY, read and write. These rows are also the
-- family's spending record (the budget reads them in step 5).

create table public.price_entries (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  item_name text not null check (char_length(btrim(item_name)) between 1 and 160),
  store text not null check (char_length(btrim(store)) between 1 and 60),
  price numeric(10, 2) not null check (price > 0),
  unit text,
  -- As written: "796 mL", "2 kg", "12 ct". Used for unit prices.
  size text check (char_length(size) <= 200),
  on_sale boolean not null default false,
  -- A shelf price seen, not something bought.
  price_only boolean not null default false,
  -- The budget category's old key; becomes a real link in step 5.
  category_key text,
  -- The line as printed on a receipt.
  receipt_name text,
  noted_on date not null default ((now() at time zone 'America/Moncton')::date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);

create index price_entries_name_idx on public.price_entries (family_id, lower(item_name), noted_on desc);

-- "Hamburger" on a list means "Lean Ground Beef" in the price book.
create table public.price_links (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  price_name text not null check (char_length(btrim(price_name)) between 1 and 160),
  created_at timestamptz not null default now()
);
create unique index price_links_name_key on public.price_links (family_id, lower(name));

-- How much is in one pack of a price book item (for recipe costs, later).
create table public.price_pack_sizes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  price_name text not null,
  grams numeric,
  count numeric,
  note text,
  created_at timestamptz not null default now()
);
create unique index price_pack_sizes_name_key on public.price_pack_sizes (family_id, lower(price_name));

-- Receipt line -> everyday name (for the Costco import, later).
create table public.price_name_aliases (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  receipt_name text not null,
  nickname text not null,
  created_at timestamptz not null default now()
);
create unique index price_name_aliases_name_key on public.price_name_aliases (family_id, lower(receipt_name));

create table public.price_watch_items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  item_name text not null check (char_length(btrim(item_name)) between 1 and 160),
  usual_quantity integer check (usual_quantity > 0),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, family_id),
  unique (family_id, legacy_id)
);

create table public.price_watch_links (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id(),
  watch_item_id uuid not null,
  label text,
  url text not null check (url ~* '^https?://'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (watch_item_id, family_id) references public.price_watch_items (id, family_id)
    on delete cascade
);
create index price_watch_links_item_idx on public.price_watch_links (watch_item_id);

create trigger price_entries_set_updated_at before update on public.price_entries
for each row execute function private.set_updated_at();
create trigger price_watch_items_set_updated_at before update on public.price_watch_items
for each row execute function private.set_updated_at();

-- Parents only, for everything.
do $$
declare
  t text;
begin
  foreach t in array array['price_entries', 'price_links', 'price_pack_sizes',
                           'price_name_aliases', 'price_watch_items', 'price_watch_links'] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Parents only" on public.%I for all to authenticated
         using (family_id = (select private.my_family_id()) and (select private.is_parent()))
         with check (family_id = (select private.my_family_id()) and (select private.is_parent()))', t);
  end loop;
end $$;
