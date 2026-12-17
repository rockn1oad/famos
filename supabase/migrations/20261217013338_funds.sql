-- Step 5 (part 3): funds, planned items and open decisions. Parents only:
-- every function runs as the caller, so the finance policies apply.

-- ---------------------------------------------------------------------------
-- A planned item's due_date is now the NEXT time it's due: paying it moves the
-- date a year on, and the payment record keeps the season that was paid. Items
-- already ticked for their current season are moved on to match.
alter table public.finance_fund_items disable trigger finance_fund_items_set_updated_at;
update public.finance_fund_items
set due_date = (due_date + interval '1 year')::date
where paid_on is not null and due_date is not null
  and paid_on >= (due_date - interval '6 months')::date;
alter table public.finance_fund_items enable trigger finance_fund_items_set_updated_at;

create function public.set_fund_item_paid(item uuid, paid boolean)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  i public.finance_fund_items;
  last public.finance_fund_item_payments;
  today date := (now() at time zone 'America/Moncton')::date;
  is_paid boolean;
begin
  select * into i from public.finance_fund_items f where f.id = item for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;
  -- Paid for this season until six months before it's due again.
  is_paid := i.paid_on is not null
    and (i.due_date is null or today < (i.due_date - interval '6 months')::date);
  if is_paid = paid then
    return;
  end if;

  if paid then
    insert into public.finance_fund_item_payments (item_id, fund_id, name, amount, paid_on, season_due)
    values (i.id, i.fund_id, i.name, i.amount, today, i.due_date);
    update public.finance_fund_items f
    set paid_on = today, due_date = (f.due_date + interval '1 year')::date
    where f.id = item;
    return;
  end if;

  select * into last from public.finance_fund_item_payments p
  where p.item_id = item order by p.paid_on desc, p.created_at desc limit 1;
  delete from public.finance_fund_item_payments p where p.id = last.id;
  update public.finance_fund_items f
  set due_date = coalesce(last.season_due, (f.due_date - interval '1 year')::date),
      paid_on = (select max(p.paid_on) from public.finance_fund_item_payments p where p.item_id = item)
  where f.id = item;
end
$$;

-- Edit an item. Correcting the amount of one already paid fixes its record too.
create function public.update_fund_item(
  item uuid, name text, amount numeric, due_date date default null, when_label text default null)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  old public.finance_fund_items;
  value numeric(12, 2) := round(amount, 2);
  today date := (now() at time zone 'America/Moncton')::date;
begin
  if value is null or value <= 0 then
    raise exception 'amount must be above zero' using errcode = '23514';
  end if;
  select * into old from public.finance_fund_items f where f.id = item for update;
  if not found then
    raise exception 'item not found' using errcode = 'P0002';
  end if;

  update public.finance_fund_items f
  set name = btrim(update_fund_item.name), amount = value,
      due_date = update_fund_item.due_date,
      when_label = nullif(btrim(update_fund_item.when_label), '')
  where f.id = item;

  if value <> old.amount and old.paid_on is not null
     and (old.due_date is null or today < (old.due_date - interval '6 months')::date) then
    update public.finance_fund_item_payments p
    set amount = value, name = btrim(update_fund_item.name)
    where p.id = (select x.id from public.finance_fund_item_payments x
                  where x.item_id = item order by x.paid_on desc, x.created_at desc limit 1);
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- A log entry can come out of a chosen account instead of its category's
-- (buying something from the emergency fund, say).
alter table public.finance_log add column from_fund_id uuid;
alter table public.finance_log add foreign key (from_fund_id, family_id)
  references public.finance_funds (id, family_id) on delete set null (from_fund_id);

create function private.debit_entry(category text, from_fund uuid, amount numeric)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare
  fund uuid;
begin
  if from_fund is null then
    return private.debit_category(category, amount);
  end if;
  update public.finance_funds f set saved = f.saved - amount where f.id = from_fund
  returning f.id into fund;
  return fund;
end
$$;
grant execute on function private.debit_entry(text, uuid, numeric) to authenticated;

create or replace function public.settle_log_entries(entry uuid default null)
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  e public.finance_log;
  settled_count integer := 0;
begin
  for e in
    select * from public.finance_log l
    where not l.settled and (settle_log_entries.entry is null or l.id = settle_log_entries.entry)
    for update
  loop
    update public.finance_log l
    set settled = true,
        debited_fund_id = private.debit_entry(e.category, e.from_fund_id, e.amount)
    where l.id = e.id;
    settled_count := settled_count + 1;
  end loop;
  return settled_count;
end
$$;

-- As before, and a new category also drops a chosen account.
create or replace function public.update_log_entry(
  entry uuid, name text, category text, amount numeric, log_date date, note text default null)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  old public.finance_log;
  value numeric(12, 2) := round(amount, 2);
  fund uuid;
  chosen uuid;
begin
  if value is null or value <= 0 then
    raise exception 'amount must be above zero' using errcode = '23514';
  end if;
  select * into old from public.finance_log l where l.id = entry for update;
  if not found then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;

  chosen := case when old.category = update_log_entry.category then old.from_fund_id end;
  fund := old.debited_fund_id;
  if fund is not null and (old.amount <> value or old.category <> update_log_entry.category) then
    update public.finance_funds f set saved = f.saved + old.amount where f.id = fund;
    fund := private.debit_entry(update_log_entry.category, chosen, value);
  end if;

  update public.finance_log l
  set name = btrim(update_log_entry.name),
      category = update_log_entry.category,
      amount = value,
      log_date = update_log_entry.log_date,
      note = nullif(btrim(update_log_entry.note), ''),
      debited_fund_id = fund,
      from_fund_id = chosen
  where l.id = entry;
end
$$;

-- "Bought it": the decision becomes a log entry and leaves the list.
create function public.buy_decision(decision uuid, cost numeric, on_card boolean)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  d public.finance_decisions;
  value numeric(12, 2) := round(cost, 2);
  fund public.finance_funds;
  kind text := 'living';
  entry uuid;
begin
  if value is null or value <= 0 then
    raise exception 'amount must be above zero' using errcode = '23514';
  end if;
  delete from public.finance_decisions x where x.id = decision returning * into d;
  if not found then
    raise exception 'decision not found' using errcode = 'P0002';
  end if;

  select * into fund from public.finance_funds f
  where f.family_id = d.family_id
    and f.key = case when d.funding_source = 'bills_checking' then 'checking' else d.funding_source end;
  if fund.key in ('property_tax', 'car', 'home', 'vacation', 'dog', 'family', 'grocery', 'gas', 'studio') then
    kind := fund.key;
  elsif fund.key = 'denis_spending' then
    kind := 'spending';
  end if;

  insert into public.finance_log (name, category, amount, note, icon, settled, from_fund_id)
  values (d.name, kind, value,
          nullif(concat_ws(' · ', d.note, 'Paid from: ' || fund.name), ''),
          coalesce(fund.icon, '🧾'), not on_card, fund.id)
  returning id into entry;
  if not on_card then
    update public.finance_log l
    set debited_fund_id = private.debit_entry(kind, fund.id, value)
    where l.id = entry;
  end if;
end
$$;

revoke execute on function
  public.set_fund_item_paid(uuid, boolean),
  public.update_fund_item(uuid, text, numeric, date, text),
  public.buy_decision(uuid, numeric, boolean)
from public, anon;
grant execute on function
  public.set_fund_item_paid(uuid, boolean),
  public.update_fund_item(uuid, text, numeric, date, text),
  public.buy_decision(uuid, numeric, boolean)
to authenticated;
