-- Staples: things we always keep. Marking one out puts it on the shopping list
-- by itself. Everything else only goes on the list when someone adds it
-- (this week's recipes, say). RLS on pantry_items already covers the column.
alter table public.pantry_items
  add column staple boolean not null default false;

-- The price book entry this item is tied to ("Costco butter"), so its last
-- price can be shown beside it. As written in the price book; no hard link,
-- because the price book is parents-only and names there are free text.
alter table public.pantry_items
  add column price_name text check (char_length(price_name) <= 160);
