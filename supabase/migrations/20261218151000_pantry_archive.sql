-- Archive: an item we don't want to buy for a while but don't want to delete.
-- Hidden from the pantry grid, the restock and use-it-up lists and the
-- shopping list; "Bring back" in the app clears the flag.
alter table public.pantry_items
  add column archived boolean not null default false;
