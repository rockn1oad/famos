-- Import the price book from legacy.* into public.*.
-- Run: npm run legacy -- import price_book
--
-- Needs: legacy.* loaded (load --area meals) and every old family member in
-- legacy.member_map. One statement, so it's all or nothing.
--
-- One-time cutover: re-running replaces everything, so it REFUSES once a price
-- or watch item has been added or changed in FamOS.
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

  if exists (select 1 from public.price_entries where family_id = fam
             and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.price_watch_items where family_id = fam
             and (legacy_id is null or updated_at <> created_at)) then
    raise exception 'the price book has been used in FamOS; re-importing would undo that';
  end if;

  delete from public.price_entries where family_id = fam;
  delete from public.price_links where family_id = fam;
  delete from public.price_pack_sizes where family_id = fam;
  delete from public.price_name_aliases where family_id = fam;
  delete from public.price_watch_items where family_id = fam;

  -- created_at keeps the old order for prices noted the same day.
  insert into public.price_entries (
    family_id, legacy_id, item_name, store, price, unit, size, on_sale, price_only,
    category_key, receipt_name, noted_on, created_at, updated_at)
  select fam, o.id, btrim(o.item_name), btrim(o.store), o.price::numeric,
    nullif(btrim(o.unit), ''), nullif(btrim(o.size), ''), o.on_sale <> 0, o.price_only <> 0,
    o.category_key, o.receipt_name,
    case when length(o.noted_at) > 10
      then (legacy.utc(o.noted_at) at time zone 'America/Moncton')::date
      else o.noted_at::date end,
    t.at, t.at
  from legacy.price_book_entries o
  join (select id, now() - interval '1 day'
          + row_number() over (order by noted_at, id) * interval '1 microsecond' as at
        from legacy.price_book_entries) t on t.id = o.id;

  insert into public.price_links (family_id, name, price_name)
  select fam, btrim(name), btrim(price_name) from legacy.price_links;

  insert into public.price_pack_sizes (family_id, price_name, grams, count, note)
  select fam, price_name, grams::numeric, count::numeric, note from legacy.price_pack_sizes;

  insert into public.price_name_aliases (family_id, receipt_name, nickname)
  select fam, receipt_name, nickname from legacy.price_name_aliases;

  insert into public.price_watch_items (family_id, legacy_id, item_name, usual_quantity, notes)
  select fam, id, btrim(item_name), usual_quantity, nullif(btrim(notes), '')
  from legacy.price_watch_items;

  insert into public.price_watch_links (family_id, watch_item_id, label, url, sort_order)
  select fam, w.id, nullif(btrim(o.label), ''), btrim(o.url), o.sort_order
  from legacy.price_watch_links o
  join public.price_watch_items w on w.family_id = fam and w.legacy_id = o.watch_item_id;
end
$import$;
