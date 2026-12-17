-- Step 5 (parts 0-1): the family's money. All the tables, so the old data can
-- come across in one go; screens arrive part by part.
--
-- Who can do what: PARENTS ONLY, read and write, every table.
--
-- Money is numeric(12,2). Account balances may go below zero.

-- ---------------------------------------------------------------------------
-- Grocery budget: one setting per family, and the category targets.

create table public.budget_settings (
  family_id uuid primary key default private.my_family_id() references public.families (id) on delete cascade,
  amount numeric(12, 2) not null default 500 check (amount > 0),
  cycle text not null default '2 weeks' check (cycle in ('1 week', '2 weeks', 'Monthly')),
  -- What we hope to have left over each cycle.
  goal numeric(12, 2) not null default 100 check (goal >= 0),
  -- A day a cycle starts on; cycles repeat from here in both directions.
  anchor_date date not null default ((now() at time zone 'America/Moncton')::date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.budget_categories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  -- Matches price_entries.category_key.
  key text not null,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  icon text not null default '🛒',
  color text not null default '#3b5bff',
  target_pct numeric(5, 2) not null default 0 check (target_pct between 0 and 100),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, key)
);

-- ---------------------------------------------------------------------------
-- Income, accounts and bills.

create table public.finance_incomes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  initial text not null default '',
  -- Take-home every two weeks.
  biweekly numeric(12, 2) not null default 0 check (biweekly >= 0),
  color text not null default '#3b5bff',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  unique (id, family_id)
);

-- Sinking funds and real bank accounts (account_only, e.g. chequing).
create table public.finance_funds (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  key text not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  sub text,
  icon text not null default '💰',
  color text not null default '#3b5bff',
  tint text not null default '#eef0ff',
  monthly numeric(12, 2) not null default 0,
  saved numeric(12, 2) not null default 0,
  goal numeric(12, 2) check (goal > 0),
  note text,
  account_only boolean not null default false,
  ws_account_id text,
  ws_account_number text,
  -- A per-pay transfer confirmed as set up at the bank.
  payday_confirmed numeric(12, 2),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, key),
  unique (family_id, legacy_id),
  unique (id, family_id)
);

create table public.finance_bills (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  icon text not null default '💳',
  name text not null check (char_length(btrim(name)) between 1 and 120),
  note text,
  type text not null default 'bill' check (type in ('bill', 'loan', 'savings', 'emergency', 'variable')),
  monthly numeric(12, 2) not null default 0 check (monthly >= 0),
  -- 0 = no due day (tracked only, never marked paid).
  due_day integer not null default 0 check (due_day between 0 and 31),
  -- The day it was marked paid. It counts as paid for that calendar month.
  paid_on date,
  -- The account it comes out of: marking it paid takes the money from there.
  fund_id uuid,
  -- Pattern that names this bill in bank statements.
  match_text text,
  check_snooze_until date,
  check_note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  unique (id, family_id),
  foreign key (fund_id, family_id) references public.finance_funds (id, family_id) on delete set null (fund_id)
);

-- Every price or pay change, so old amounts aren't lost.
create table public.finance_amount_history (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  bill_id uuid,
  income_id uuid,
  amount numeric(12, 2) not null,
  -- Null for the amount that was there when tracking started.
  effective_date date,
  note text,
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  check (num_nonnulls(bill_id, income_id) = 1),
  foreign key (bill_id, family_id) references public.finance_bills (id, family_id) on delete cascade,
  foreign key (income_id, family_id) references public.finance_incomes (id, family_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- What funds are for (screens in part 3).

create table public.finance_fund_items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  fund_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  when_label text,
  amount numeric(12, 2) not null default 0,
  due_date date,
  paid_on date,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  unique (id, family_id),
  foreign key (fund_id, family_id) references public.finance_funds (id, family_id) on delete cascade
);

create table public.finance_fund_item_payments (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  -- Kept if the item is deleted: it's the record of money paid.
  item_id uuid,
  fund_id uuid not null,
  name text not null,
  amount numeric(12, 2) not null,
  paid_on date not null,
  season_due date,
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  foreign key (item_id, family_id) references public.finance_fund_items (id, family_id) on delete set null (item_id),
  foreign key (fund_id, family_id) references public.finance_funds (id, family_id) on delete cascade
);

create table public.finance_fund_inflows (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  fund_id uuid not null,
  source_name text not null,
  amount numeric(12, 2) not null,
  frequency text not null check (frequency in ('monthly', 'biweekly', 'once')),
  anchor_date date not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  foreign key (fund_id, family_id) references public.finance_funds (id, family_id) on delete cascade
);

create table public.finance_decisions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  estimated_cost numeric(12, 2),
  -- A fund key or 'bills_checking'; null = undecided.
  funding_source text,
  note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);

-- ---------------------------------------------------------------------------
-- The spending log (screens in part 2).

create table public.finance_log (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  log_date date not null default ((now() at time zone 'America/Moncton')::date),
  icon text not null default '💵',
  name text not null check (char_length(btrim(name)) between 1 and 300),
  category text not null check (category in (
    'property_tax', 'car', 'home', 'vacation', 'dog', 'family', 'grocery', 'gas',
    'utilities', 'spending', 'studio', 'business', 'interest', 'living')),
  note text,
  amount numeric(12, 2) not null,
  -- False while it's on the credit card and not yet taken from its account.
  settled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);
create index finance_log_date_idx on public.finance_log (family_id, log_date desc);

-- ---------------------------------------------------------------------------
-- Bank imports (part 4). The move keys stop a statement counting twice.

create table public.finance_card_moves (
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  move_key text not null,
  move_date date not null,
  amount numeric(12, 2) not null,
  description text,
  applied_at timestamptz not null default now(),
  primary key (family_id, move_key)
);

create table public.finance_ws_moves (
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  move_key text not null,
  fund_key text not null,
  account_id text not null,
  move_date date not null,
  amount numeric(12, 2) not null,
  description text,
  applied_at timestamptz not null default now(),
  primary key (family_id, move_key)
);

-- Bank lines waiting for review.
create table public.finance_pending (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  log_date date not null,
  description text not null,
  amount numeric(12, 2) not null,
  category text,
  source text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  unique (family_id, log_date, amount, description)
);

create table public.finance_sync_state (
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  key text not null,
  value text,
  primary key (family_id, key)
);

-- ---------------------------------------------------------------------------
-- Access: parents only, the same rule on every table.

do $access$
declare
  t text;
begin
  foreach t in array array[
    'budget_settings', 'budget_categories', 'finance_incomes', 'finance_funds',
    'finance_bills', 'finance_amount_history', 'finance_fund_items',
    'finance_fund_item_payments', 'finance_fund_inflows', 'finance_decisions',
    'finance_log', 'finance_card_moves', 'finance_ws_moves', 'finance_pending',
    'finance_sync_state']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Parents only" on public.%I for all to authenticated
       using (family_id = (select private.my_family_id()) and (select private.is_parent()))
       with check (family_id = (select private.my_family_id()) and (select private.is_parent()))', t);
  end loop;

  foreach t in array array[
    'budget_settings', 'budget_categories', 'finance_incomes', 'finance_funds',
    'finance_bills', 'finance_fund_items', 'finance_decisions', 'finance_log']
  loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.set_updated_at()',
      t || '_set_updated_at', t);
  end loop;
end
$access$;

-- ---------------------------------------------------------------------------
-- Changes that touch more than one row, so they happen all at once. They run
-- as the caller (security invoker), so the policies above still apply.

-- Mark a bill paid (or not) for this month, moving the money in its account.
create function public.set_bill_paid(bill uuid, paid boolean)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  b public.finance_bills;
  today date := (now() at time zone 'America/Moncton')::date;
  is_paid boolean;
begin
  select * into b from public.finance_bills f where f.id = bill for update;
  if not found then
    raise exception 'bill not found' using errcode = 'P0002';
  end if;
  is_paid := coalesce(b.paid_on >= date_trunc('month', today)::date, false);
  if is_paid = paid then
    return;
  end if;

  update public.finance_bills f
  set paid_on = case when paid then today end
  where f.id = bill;
  if b.fund_id is not null then
    update public.finance_funds f
    set saved = f.saved - case when paid then b.monthly else -b.monthly end
    where f.id = b.fund_id;
  end if;
end
$$;

-- Change a bill's monthly amount or a person's take-home, keeping history.
create function public.set_finance_amount(
  kind text, target uuid, new_amount numeric, effective date default null, note text default null)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Moncton')::date;
  value numeric(12, 2) := round(new_amount, 2);
  old numeric(12, 2);
  b public.finance_bills;
  bill uuid;
  income uuid;
begin
  if value is null or value < 0 then
    raise exception 'amount must be zero or more' using errcode = '23514';
  end if;

  if kind = 'bill' then
    select * into b from public.finance_bills f where f.id = target for update;
    old := b.monthly;
    bill := b.id;
  elsif kind = 'income' then
    select f.id, f.biweekly into income, old from public.finance_incomes f where f.id = target for update;
  end if;
  if old is null then
    raise exception 'nothing to change' using errcode = 'P0002';
  end if;
  if old = value then
    return;
  end if;

  if not exists (select 1 from public.finance_amount_history h
                 where h.bill_id = bill or h.income_id = income) then
    insert into public.finance_amount_history (bill_id, income_id, amount, note)
    values (bill, income, old, 'Amount when price tracking started');
  end if;
  insert into public.finance_amount_history (bill_id, income_id, amount, effective_date, note)
  values (bill, income, value, coalesce(effective, today), nullif(btrim(note), ''));

  if kind = 'income' then
    update public.finance_incomes f set biweekly = value where f.id = target;
    return;
  end if;

  update public.finance_bills f set monthly = value where f.id = target;
  -- Already paid this month: the account lost the old amount, so move the
  -- difference too.
  if b.fund_id is not null and b.paid_on >= date_trunc('month', today)::date then
    update public.finance_funds f set saved = f.saved - (value - old) where f.id = b.fund_id;
  end if;
end
$$;

revoke execute on function public.set_bill_paid(uuid, boolean) from public, anon;
revoke execute on function public.set_finance_amount(text, uuid, numeric, date, text) from public, anon;
grant execute on function public.set_bill_paid(uuid, boolean) to authenticated;
grant execute on function public.set_finance_amount(text, uuid, numeric, date, text) to authenticated;
