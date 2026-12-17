-- Step 3 (part 7): which Costco receipts have been imported (date and total).
-- Used to warn about importing one twice, and by the finance step to match
-- bank charges. The receipt file itself is never stored. Parents only.

create table public.costco_receipts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  receipt_date date not null,
  -- 'warehouse' or what the old app recorded (e.g. gas).
  kind text not null default 'warehouse',
  total numeric(10, 2) not null,
  created_at timestamptz not null default now(),
  unique (family_id, receipt_date, kind, total)
);

revoke all on public.costco_receipts from anon, authenticated;
grant select, insert, update, delete on public.costco_receipts to authenticated;
alter table public.costco_receipts enable row level security;

create policy "Parents only" on public.costco_receipts for all to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (family_id = (select private.my_family_id()) and (select private.is_parent()));
