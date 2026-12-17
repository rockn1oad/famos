-- Step 5 (part 4): bank, card and Wealthsimple files, and the review queue.
-- The tables came with 20261217011245_finance (parents only); this adds the
-- changes that touch several rows at once. They run as the caller (security
-- invoker), so those policies still apply.
--
-- Imported lines are history only: they never take money from a fund. Fund
-- balances move only through Wealthsimple pocket movements, each counted once.

create function private.import_note(source text)
returns text
language sql immutable set search_path = ''
as $$
  select 'Imported · ' || case source
    when 'capital_one' then 'Capital One'
    when 'wealthsimple' then 'Wealthsimple'
    else 'CSV' end
$$;
revoke execute on function private.import_note(text) from public, anon;
grant execute on function private.import_note(text) to authenticated;

-- One import, all or nothing:
--   entries      [{date, name, category, amount, icon}]        into the log
--   review       [{date, description, amount, category}]       into the queue
--   pocket_moves [{key, fund_id, account_id, date, amount, description}]
--   card_moves   [{key, date, amount, description}]
create function public.import_statement(
  source text, entries jsonb, review jsonb, pocket_moves jsonb, card_moves jsonb)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  as_of date;
  imported integer;
  staged integer;
  pockets integer := 0;
  card integer;
  m record;
  fund public.finance_funds;
  added integer;
begin
  if not private.is_parent() then
    raise exception 'parents only' using errcode = '42501';
  end if;

  insert into public.finance_log (log_date, name, category, amount, icon, note, settled)
  select e.date, btrim(e.name), e.category, round(e.amount, 2), e.icon,
    private.import_note(import_statement.source), true
  from jsonb_to_recordset(entries)
    as e(date date, name text, category text, amount numeric, icon text)
  where round(e.amount, 2) > 0;
  get diagnostics imported = row_count;

  -- A line already waiting, approved or dismissed isn't added again.
  insert into public.finance_pending (log_date, description, amount, category, source)
  select r.date, btrim(r.description), round(r.amount, 2), r.category, import_statement.source
  from jsonb_to_recordset(review)
    as r(date date, description text, amount numeric, category text)
  where round(r.amount, 2) > 0
  on conflict (family_id, log_date, amount, description) do nothing;
  get diagnostics staged = row_count;

  select s.value::date into as_of
  from public.finance_sync_state s where s.key = 'ws_balances_as_of';
  for m in
    select * from jsonb_to_recordset(pocket_moves)
      as x(key text, fund_id uuid, account_id text, date date, amount numeric, description text)
  loop
    select * into fund from public.finance_funds f where f.id = m.fund_id for update;
    continue when not found or m.date <= as_of;
    insert into public.finance_ws_moves (move_key, fund_key, account_id, move_date, amount, description)
    values (m.key, fund.key, coalesce(m.account_id, ''), m.date, round(m.amount, 2), m.description)
    on conflict (family_id, move_key) do nothing;
    get diagnostics added = row_count;
    if added > 0 then
      update public.finance_funds f set saved = f.saved + round(m.amount, 2) where f.id = fund.id;
      pockets := pockets + 1;
    end if;
  end loop;

  insert into public.finance_card_moves (move_key, move_date, amount, description)
  select c.key, c.date, round(c.amount, 2), c.description
  from jsonb_to_recordset(card_moves)
    as c(key text, date date, amount numeric, description text)
  on conflict (family_id, move_key) do nothing;
  get diagnostics card = row_count;

  -- Stops the old-data import running again over what was added here.
  insert into public.finance_sync_state (key, value)
  values ('famos_import', now()::text)
  on conflict (family_id, key) do update set value = excluded.value;

  return jsonb_build_object(
    'imported', imported, 'staged', staged, 'pockets_moved', pockets, 'card_moved', card);
end
$$;

-- Add reviewed lines to the log: one, or every one that has a category.
-- icons maps category keys to icons. Returns how many were added.
create function public.approve_pending(icons jsonb, item uuid default null)
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  p public.finance_pending;
  approved integer := 0;
begin
  for p in
    select * from public.finance_pending f
    where f.status = 'pending' and f.category is not null
      and (approve_pending.item is null or f.id = approve_pending.item)
    for update
  loop
    insert into public.finance_log (log_date, name, category, amount, icon, note, settled)
    values (p.log_date, p.description, p.category, p.amount,
      coalesce(icons ->> p.category, '💵'),
      private.import_note(p.source) || ' · reviewed', true);
    update public.finance_pending f set status = 'approved' where f.id = p.id;
    approved := approved + 1;
  end loop;
  return approved;
end
$$;

revoke execute on function
  public.import_statement(text, jsonb, jsonb, jsonb, jsonb),
  public.approve_pending(jsonb, uuid)
from public, anon;
grant execute on function
  public.import_statement(text, jsonb, jsonb, jsonb, jsonb),
  public.approve_pending(jsonb, uuid)
to authenticated;
