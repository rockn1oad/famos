-- Import the record of past Costco receipts from legacy.*.
-- Run: npm run legacy -- import costco_receipts
-- Safe to re-run: receipts already there are left alone.
do $import$
declare
  fam uuid;
  families int;
begin
  select count(distinct p.family_id), (array_agg(p.family_id))[1] into families, fam
  from legacy.member_map m
  join public.profiles p on p.id = m.profile_id;
  if families <> 1 then
    raise exception 'member_map must point at exactly one family, found %', families;
  end if;

  insert into public.costco_receipts (family_id, receipt_date, kind, total)
  select fam, o.receipt_date::date, o.kind, o.total::numeric from legacy.costco_receipts o
  on conflict do nothing;
end
$import$;
