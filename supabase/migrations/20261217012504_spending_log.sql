-- Step 5 (part 2): the spending log. Adding, editing, deleting and settling
-- entries, and keeping account balances right while doing it. Parents only:
-- every function runs as the caller, so the finance_log and finance_funds
-- policies apply.

-- The account an entry's money was taken from, when FamOS took it. Only those
-- give it back on edit or delete. Imported history never moved a balance here.
alter table public.finance_log add column debited_fund_id uuid;
alter table public.finance_log add foreign key (debited_fund_id, family_id)
  references public.finance_funds (id, family_id) on delete set null (debited_fund_id);

-- Which account a category comes out of (the old app's rule).
create function private.account_key_for(category text)
returns text language sql immutable set search_path = ''
as $$
  select case
    when category in ('utilities', 'business', 'interest', 'living') then 'checking'
    when category = 'spending' then 'denis_spending'
    else category
  end
$$;
grant execute on function private.account_key_for(text) to authenticated;

-- Take an entry's amount from its category's account. A missing account never
-- blocks logging: nothing moves and null comes back.
create function private.debit_category(category text, amount numeric)
returns uuid language sql security invoker set search_path = ''
as $$
  update public.finance_funds f
  set saved = f.saved - amount
  where f.family_id = (select private.my_family_id())
    and f.key = private.account_key_for(category)
  returning f.id
$$;
grant execute on function private.debit_category(text, numeric) to authenticated;

-- on_card: it sits on the credit card until settled. Otherwise the money has
-- already left the account.
create function public.add_log_entry(
  name text, category text, amount numeric, log_date date, on_card boolean,
  note text default null, icon text default '💵')
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  entry uuid;
  value numeric(12, 2) := round(amount, 2);
begin
  if value is null or value <= 0 then
    raise exception 'amount must be above zero' using errcode = '23514';
  end if;
  insert into public.finance_log (name, category, amount, log_date, note, icon, settled)
  values (btrim(name), category, value, log_date, nullif(btrim(note), ''), icon, not on_card)
  returning id into entry;
  if not on_card then
    update public.finance_log l
    set debited_fund_id = private.debit_category(add_log_entry.category, value)
    where l.id = entry;
  end if;
  return entry;
end
$$;

create function public.update_log_entry(
  entry uuid, name text, category text, amount numeric, log_date date, note text default null)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  old public.finance_log;
  value numeric(12, 2) := round(amount, 2);
  fund uuid;
begin
  if value is null or value <= 0 then
    raise exception 'amount must be above zero' using errcode = '23514';
  end if;
  select * into old from public.finance_log l where l.id = entry for update;
  if not found then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;

  fund := old.debited_fund_id;
  if fund is not null and (old.amount <> value or old.category <> update_log_entry.category) then
    update public.finance_funds f set saved = f.saved + old.amount where f.id = fund;
    fund := private.debit_category(update_log_entry.category, value);
  end if;

  update public.finance_log l
  set name = btrim(update_log_entry.name),
      category = update_log_entry.category,
      amount = value,
      log_date = update_log_entry.log_date,
      note = nullif(btrim(update_log_entry.note), ''),
      debited_fund_id = fund
  where l.id = entry;
end
$$;

create function public.delete_log_entry(entry uuid)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  old public.finance_log;
begin
  delete from public.finance_log l where l.id = entry returning * into old;
  if not found then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;
  if old.debited_fund_id is not null then
    update public.finance_funds f set saved = f.saved + old.amount where f.id = old.debited_fund_id;
  end if;
end
$$;

-- The card bill was paid: take each waiting entry from its account, once.
-- With no entry, settles everything waiting. Returns how many were settled.
create function public.settle_log_entries(entry uuid default null)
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
    set settled = true, debited_fund_id = private.debit_category(e.category, e.amount)
    where l.id = e.id;
    settled_count := settled_count + 1;
  end loop;
  return settled_count;
end
$$;

revoke execute on function
  public.add_log_entry(text, text, numeric, date, boolean, text, text),
  public.update_log_entry(uuid, text, text, numeric, date, text),
  public.delete_log_entry(uuid),
  public.settle_log_entries(uuid)
from public, anon;
grant execute on function
  public.add_log_entry(text, text, numeric, date, boolean, text, text),
  public.update_log_entry(uuid, text, text, numeric, date, text),
  public.delete_log_entry(uuid),
  public.settle_log_entries(uuid)
to authenticated;
