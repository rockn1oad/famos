-- npm run legacy -- check costco_receipts
select "check", expected::text, actual::text, (expected is not distinct from actual) as ok
from (
  select 'old receipts present' as "check", (select count(*) from legacy.costco_receipts)::numeric as expected,
    (select count(*) from legacy.costco_receipts o join public.costco_receipts c
      on c.receipt_date = o.receipt_date::date and c.kind = o.kind and c.total = round(o.total::numeric, 2))::numeric as actual
  union all select 'old receipt totals', (select round(sum(total::numeric), 2) from legacy.costco_receipts),
    (select round(sum(c.total), 2) from legacy.costco_receipts o join public.costco_receipts c
      on c.receipt_date = o.receipt_date::date and c.kind = o.kind and c.total = round(o.total::numeric, 2))
) c
