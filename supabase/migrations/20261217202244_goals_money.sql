-- Step 4 (part 2): daily goals, pocket money, savings with interest and bonus
-- jobs.
--
-- Who can do what:
--   goals and ticks          that person and parents read; parents write goals;
--                            ticking goes through set_goal
--   money (spending money    that person and parents read, never a sibling;
--   and savings)             changed only through the functions below
--   bonus jobs               parents write; a kid sees open jobs meant for them
--                            and the ones they claimed
--
-- Balances are never stored: they're the sum of the entries.

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- The same goal given to several people shares one group_id.
  group_id uuid,
  kind text not null default 'chore' check (kind in ('chore', 'routine', 'creative', 'errand')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  icon text not null default '✅',
  -- 'sun'..'sat'. Null = every day.
  days text[] check (days <@ array['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] and cardinality(days) > 0),
  time_of_day text check (time_of_day in ('morning', 'afternoon', 'evening')),
  time_label text check (char_length(time_label) <= 40),
  -- Practice goals are done once this many minutes are in.
  target_minutes integer check (target_minutes between 1 and 1440),
  pay numeric(8, 2) check (pay > 0),
  outdoor boolean not null default false,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  unique (id, family_id)
);
create index goals_person_idx on public.goals (profile_id, sort_order);

create table public.goal_completions (
  family_id uuid not null references public.families (id) on delete cascade,
  goal_id uuid not null,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  done_on date not null,
  -- Only for minute goals.
  minutes integer check (minutes > 0),
  imported boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (goal_id, done_on),
  foreign key (goal_id, family_id) references public.goals (id, family_id) on delete cascade
);
create index goal_completions_person_idx on public.goal_completions (profile_id, done_on);

-- Spending money ("allowance").
create table public.allowance_entries (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  legacy_id integer,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(10, 2) not null check (amount <> 0),
  source text not null check (source in ('task', 'job', 'manual', 'transfer')),
  goal_id uuid references public.goals (id) on delete set null,
  for_date date,
  reason text,
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);
create index allowance_entries_person_idx on public.allowance_entries (profile_id, created_at desc);
-- A goal pays once per day.
create unique index allowance_entries_one_pay on public.allowance_entries (goal_id, for_date)
  where source = 'task';

-- One per person with savings. Its row is also the lock for that person's money.
create table public.savings_accounts (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  -- Percent a year, posted monthly.
  annual_rate numeric(5, 2) not null default 5 check (annual_rate between 0 and 100),
  -- Month n of interest is due n months after this day.
  interest_from date not null default ((now() at time zone 'America/Moncton')::date),
  months_posted integer not null default 0 check (months_posted >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.savings_entries (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  legacy_id integer,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(10, 2) not null check (amount <> 0),
  source text not null check (source in ('deposit', 'transfer', 'interest', 'adjustment')),
  reason text,
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);
create index savings_entries_person_idx on public.savings_entries (profile_id, created_at desc);

create table public.bonus_jobs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  icon text not null default '💰',
  pay numeric(8, 2) not null check (pay > 0),
  time_estimate text check (char_length(time_estimate) <= 60),
  repeatable boolean not null default false,
  -- Null = any kid.
  visible_to uuid references public.profiles (id) on delete cascade,
  claimed_by uuid references public.profiles (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'claimed', 'waiting', 'paid')),
  parent_note text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);

create trigger goals_set_updated_at before update on public.goals
for each row execute function private.set_updated_at();
create trigger savings_accounts_set_updated_at before update on public.savings_accounts
for each row execute function private.set_updated_at();
create trigger bonus_jobs_set_updated_at before update on public.bonus_jobs
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access

do $access$
declare
  t text;
begin
  foreach t in array array[
    'goals', 'goal_completions', 'allowance_entries', 'savings_accounts',
    'savings_entries', 'bonus_jobs']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;

  foreach t in array array[
    'goals', 'goal_completions', 'allowance_entries', 'savings_accounts', 'savings_entries']
  loop
    execute format(
      'create policy "Own or parent reads" on public.%I for select to authenticated
       using (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id))', t);
  end loop;
end
$access$;

-- Goals are archived, never deleted, so their history stays.
grant insert, update on public.goals to authenticated;
create policy "Parents add" on public.goals for insert to authenticated
with check (
  family_id = (select private.my_family_id()) and (select private.is_parent())
  and private.is_self_or_parent_of(profile_id));
create policy "Parents change" on public.goals for update to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (
  family_id = (select private.my_family_id()) and (select private.is_parent())
  and private.is_self_or_parent_of(profile_id));

create policy "Parents or the kid it's for" on public.bonus_jobs for select to authenticated
using (
  family_id = (select private.my_family_id())
  and (
    (select private.is_parent())
    or (active and (
      claimed_by = (select auth.uid())
      or (status = 'open' and coalesce(visible_to = (select auth.uid()), true))
    ))
  ));
grant insert, update on public.bonus_jobs to authenticated;
create policy "Parents add" on public.bonus_jobs for insert to authenticated
with check (
  family_id = (select private.my_family_id()) and (select private.is_parent())
  and (visible_to is null or private.is_self_or_parent_of(visible_to))
  and status = 'open' and claimed_by is null);
create policy "Parents change" on public.bonus_jobs for update to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (
  family_id = (select private.my_family_id()) and (select private.is_parent())
  and (visible_to is null or private.is_self_or_parent_of(visible_to))
  and (claimed_by is null or private.is_self_or_parent_of(claimed_by)));

-- ---------------------------------------------------------------------------
-- The functions run as the owner (security definer), so each one checks who is
-- asking before touching anything.

-- Check the caller may act for this person, then hold their money until the
-- transaction ends, so two devices can't spend the same dollar.
create function private.lock_money(person uuid, parents_only boolean default false)
returns public.savings_accounts
language plpgsql security definer set search_path = ''
as $$
declare
  account public.savings_accounts;
begin
  if not coalesce(private.is_self_or_parent_of(person), false)
     or (parents_only and not coalesce(private.is_parent(), false)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into public.savings_accounts (profile_id, family_id)
  values (person, private.my_family_id())
  on conflict (profile_id) do nothing;
  select * into account from public.savings_accounts a where a.profile_id = person for update;
  return account;
end
$$;

-- Post every whole month of interest that is due, compounding.
create function private.post_interest(person uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Moncton')::date;
  account public.savings_accounts;
  balance numeric;
  interest numeric(10, 2);
  due date;
  months integer;
begin
  select * into account from public.savings_accounts a where a.profile_id = person for update;
  if not found then
    return;
  end if;
  months := account.months_posted;
  select coalesce(sum(e.amount), 0) into balance
  from public.savings_entries e where e.profile_id = person;
  loop
    -- Counted from the first day each time, so the day of the month never drifts.
    due := (account.interest_from + make_interval(months => months + 1))::date;
    exit when due > today;
    months := months + 1;
    interest := round(greatest(balance, 0) * account.annual_rate / 1200, 2);
    if interest > 0 then
      balance := balance + interest;
      insert into public.savings_entries (family_id, profile_id, amount, source, reason)
      values (account.family_id, person, interest, 'interest',
        format('Monthly interest (%s%% a year)', trim_scale(account.annual_rate)));
    end if;
  end loop;
  if months <> account.months_posted then
    update public.savings_accounts a set months_posted = months where a.profile_id = person;
  end if;
end
$$;

create function public.apply_savings_interest(person uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not coalesce(private.is_self_or_parent_of(person), false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform private.post_interest(person);
end
$$;

-- Tick or untick a goal for one day, paying or taking back its pay. Says what
-- should be true, so sending it twice changes nothing.
create function public.set_goal(goal uuid, day date, done boolean, minutes integer default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Moncton')::date;
  g public.goals;
  amount integer;
  complete boolean := coalesce(done, false);
begin
  select * into g from public.goals x
  where x.id = goal and x.family_id = private.my_family_id() and x.active;
  if not found then
    raise exception 'goal not found' using errcode = 'P0002';
  end if;
  perform private.lock_money(g.profile_id);
  -- A forgotten day can be ticked for up to a week.
  if day is null or day > today or day < today - 6 then
    raise exception 'that day can no longer be changed' using errcode = '23514';
  end if;
  if g.days is not null
     and not (array['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'])[extract(dow from day)::int + 1] = any (g.days) then
    raise exception 'not scheduled that day' using errcode = '23514';
  end if;

  if g.target_minutes is not null then
    amount := coalesce(set_goal.minutes, case when complete then g.target_minutes else 0 end);
    amount := least(greatest(amount, 0), 1440);
    complete := amount >= g.target_minutes;
  end if;

  if complete or coalesce(amount, 0) > 0 then
    insert into public.goal_completions (family_id, goal_id, profile_id, done_on, minutes)
    values (g.family_id, g.id, g.profile_id, day, amount)
    on conflict (goal_id, done_on) do update set minutes = excluded.minutes;
  else
    delete from public.goal_completions c where c.goal_id = g.id and c.done_on = day;
  end if;

  if complete and g.pay is not null then
    insert into public.allowance_entries (family_id, profile_id, amount, source, goal_id, for_date, reason)
    values (g.family_id, g.profile_id, g.pay, 'task', g.id, day, g.title)
    on conflict (goal_id, for_date) where source = 'task' do nothing;
  elsif not complete then
    delete from public.allowance_entries e
    where e.goal_id = g.id and e.for_date = day and e.source = 'task';
  end if;
end
$$;

-- Move money between spending and savings.
create function public.transfer_money(person uuid, to_savings boolean, amount numeric, note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account public.savings_accounts := private.lock_money(person);
  value numeric(10, 2) := round(amount, 2);
  available numeric;
begin
  if value is null or value <= 0 or to_savings is null then
    raise exception 'amount must be above zero' using errcode = '23514';
  end if;
  perform private.post_interest(person);
  if to_savings then
    select coalesce(sum(e.amount), 0) into available from public.allowance_entries e where e.profile_id = person;
  else
    select coalesce(sum(e.amount), 0) into available from public.savings_entries e where e.profile_id = person;
  end if;
  if value > available then
    raise exception 'not enough money' using errcode = '23514';
  end if;
  insert into public.allowance_entries (family_id, profile_id, amount, source, reason)
  values (account.family_id, person, case when to_savings then -value else value end, 'transfer',
    coalesce(nullif(btrim(note), ''), case when to_savings then 'Moved to savings' else 'Moved from savings' end));
  insert into public.savings_entries (family_id, profile_id, amount, source, reason)
  values (account.family_id, person, case when to_savings then value else -value end, 'transfer',
    coalesce(nullif(btrim(note), ''), case when to_savings then 'Moved from spending' else 'Moved to spending' end));
end
$$;

-- A parent adds to or takes from spending money.
create function public.adjust_allowance(person uuid, amount numeric, reason text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account public.savings_accounts := private.lock_money(person, true);
  value numeric(10, 2) := round(amount, 2);
begin
  if value is null or value = 0 then
    raise exception 'amount cannot be zero' using errcode = '23514';
  end if;
  insert into public.allowance_entries (family_id, profile_id, amount, source, reason)
  values (account.family_id, person, value, 'manual', nullif(btrim(reason), ''));
end
$$;

-- A parent hands over the cash: spending money goes back to zero.
create function public.pay_out_allowance(person uuid)
returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  account public.savings_accounts := private.lock_money(person, true);
  owed numeric(10, 2);
begin
  select coalesce(sum(e.amount), 0) into owed from public.allowance_entries e where e.profile_id = person;
  if owed <= 0 then
    return 0;
  end if;
  insert into public.allowance_entries (family_id, profile_id, amount, source, reason)
  values (account.family_id, person, -owed, 'manual', 'Paid out');
  return owed;
end
$$;

-- Money a parent puts straight into savings.
create function public.deposit_savings(person uuid, amount numeric, note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account public.savings_accounts := private.lock_money(person, true);
  value numeric(10, 2) := round(amount, 2);
begin
  if value is null or value <= 0 then
    raise exception 'amount must be above zero' using errcode = '23514';
  end if;
  perform private.post_interest(person);
  insert into public.savings_entries (family_id, profile_id, amount, source, reason)
  values (account.family_id, person, value, 'deposit', coalesce(nullif(btrim(note), ''), 'Deposit'));
end
$$;

-- Make savings match the real bank account.
create function public.set_savings_balance(person uuid, balance numeric, note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account public.savings_accounts := private.lock_money(person, true);
  difference numeric(10, 2);
begin
  if balance is null or balance < 0 then
    raise exception 'balance cannot be negative' using errcode = '23514';
  end if;
  perform private.post_interest(person);
  select round(balance, 2) - coalesce(sum(e.amount), 0) into difference
  from public.savings_entries e where e.profile_id = person;
  if difference <> 0 then
    insert into public.savings_entries (family_id, profile_id, amount, source, reason)
    values (account.family_id, person, difference, 'adjustment',
      coalesce(nullif(btrim(note), ''), 'Balance set by a parent'));
  end if;
end
$$;

create function public.set_savings_rate(person uuid, rate numeric)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.lock_money(person, true);
  if rate is null or rate < 0 or rate > 100 then
    raise exception 'check the rate' using errcode = '23514';
  end if;
  -- Months already due are paid at the old rate.
  perform private.post_interest(person);
  update public.savings_accounts a set annual_rate = round(rate, 2) where a.profile_id = person;
end
$$;

-- Bonus jobs: open -> claimed -> waiting -> paid.
create function private.job_for_update(job uuid)
returns public.bonus_jobs
language plpgsql security definer set search_path = ''
as $$
declare
  found_job public.bonus_jobs;
begin
  select * into found_job from public.bonus_jobs j
  where j.id = job and j.family_id = private.my_family_id() and j.active
  for update;
  if not found then
    raise exception 'job not found' using errcode = 'P0002';
  end if;
  return found_job;
end
$$;

create function public.claim_job(job uuid, person uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  j public.bonus_jobs := private.job_for_update(job);
begin
  if not coalesce(private.is_self_or_parent_of(person), false)
     or coalesce(j.visible_to <> person, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if j.status <> 'open' then
    raise exception 'already claimed' using errcode = '23514';
  end if;
  update public.bonus_jobs b set status = 'claimed', claimed_by = person, parent_note = null where b.id = j.id;
end
$$;

-- "I've done it": waits for a parent.
create function public.finish_job(job uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  j public.bonus_jobs := private.job_for_update(job);
begin
  if not coalesce(private.is_self_or_parent_of(j.claimed_by), false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if j.status <> 'claimed' then
    raise exception 'not claimed' using errcode = '23514';
  end if;
  update public.bonus_jobs b set status = 'waiting' where b.id = j.id;
end
$$;

-- A parent's answer: pay it, send it back with a note, or put it up again.
create function public.review_job(job uuid, decision text, note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  j public.bonus_jobs;
begin
  if not coalesce(private.is_parent(), false) then
    raise exception 'parents only' using errcode = '42501';
  end if;
  j := private.job_for_update(job);
  if decision = 'pay' then
    if j.status <> 'waiting' or j.claimed_by is null then
      raise exception 'not waiting for approval' using errcode = '23514';
    end if;
    perform private.lock_money(j.claimed_by);
    insert into public.allowance_entries (family_id, profile_id, amount, source, for_date, reason)
    values (j.family_id, j.claimed_by, j.pay, 'job', (now() at time zone 'America/Moncton')::date, j.name);
    update public.bonus_jobs b set status = 'paid', parent_note = null where b.id = j.id;
  elsif decision = 'return' then
    if j.status <> 'waiting' then
      raise exception 'not waiting for approval' using errcode = '23514';
    end if;
    update public.bonus_jobs b set status = 'claimed', parent_note = nullif(btrim(note), '') where b.id = j.id;
  elsif decision = 'reopen' then
    update public.bonus_jobs b set status = 'open', claimed_by = null, parent_note = null where b.id = j.id;
  else
    raise exception 'unknown decision' using errcode = '23514';
  end if;
end
$$;

revoke execute on function
  private.lock_money(uuid, boolean),
  private.post_interest(uuid),
  private.job_for_update(uuid)
from public, anon, authenticated;

revoke execute on function
  public.apply_savings_interest(uuid),
  public.set_goal(uuid, date, boolean, integer),
  public.transfer_money(uuid, boolean, numeric, text),
  public.adjust_allowance(uuid, numeric, text),
  public.pay_out_allowance(uuid),
  public.deposit_savings(uuid, numeric, text),
  public.set_savings_balance(uuid, numeric, text),
  public.set_savings_rate(uuid, numeric),
  public.claim_job(uuid, uuid),
  public.finish_job(uuid),
  public.review_job(uuid, text, text)
from public, anon;
grant execute on function
  public.apply_savings_interest(uuid),
  public.set_goal(uuid, date, boolean, integer),
  public.transfer_money(uuid, boolean, numeric, text),
  public.adjust_allowance(uuid, numeric, text),
  public.pay_out_allowance(uuid),
  public.deposit_savings(uuid, numeric, text),
  public.set_savings_balance(uuid, numeric, text),
  public.set_savings_rate(uuid, numeric),
  public.claim_job(uuid, uuid),
  public.finish_job(uuid),
  public.review_job(uuid, text, text)
to authenticated;
