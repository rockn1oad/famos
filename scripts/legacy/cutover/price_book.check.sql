-- Compare the imported price book with legacy.*. Read-only, one result row per
-- check: npm run legacy -- check price_book
with e as (select * from public.price_entries where legacy_id is not null)
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'prices' as "check", (select count(*) from legacy.price_book_entries)::numeric as expected,
    (select count(*) from e)::numeric as actual
  union all select 'total of all prices', (select round(sum(price::numeric), 2) from legacy.price_book_entries),
    (select round(sum(price), 2) from e)
  union all select 'prices with another name, store or amount', 0,
    (select count(*) from legacy.price_book_entries o left join e on e.legacy_id = o.id
      where e.item_name is distinct from btrim(o.item_name) or e.store is distinct from btrim(o.store)
         or e.price is distinct from round(o.price::numeric, 2))
  union all select 'sale prices', (select count(*) from legacy.price_book_entries where on_sale <> 0), (select count(*) from e where on_sale)
  union all select 'seen-only prices', (select count(*) from legacy.price_book_entries where price_only <> 0), (select count(*) from e where price_only)
  union all select 'name links', (select count(*) from legacy.price_links), (select count(*) from public.price_links)
  union all select 'pack sizes', (select count(*) from legacy.price_pack_sizes), (select count(*) from public.price_pack_sizes)
  union all select 'receipt nicknames', (select count(*) from legacy.price_name_aliases), (select count(*) from public.price_name_aliases)
  union all select 'watch items', (select count(*) from legacy.price_watch_items), (select count(*) from public.price_watch_items)
  union all select 'watch links', (select count(*) from legacy.price_watch_links), (select count(*) from public.price_watch_links)
) c
