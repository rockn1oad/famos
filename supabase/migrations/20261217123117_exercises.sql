-- Step 4 (part 1): the exercise library, what each kid has to do, logging, and
-- the screen minutes it earns.
--
-- Who can do what:
--   library and assignments  everyone in the family reads; parents write
--   a person's rates, targets, logs, minutes and redemptions
--                            that person and parents read, never a sibling
--   logging and undoing      the person or a parent, only through the
--                            functions below

create table public.exercise_categories (
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9_]{1,40}$'),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  icon text not null default '🏷️',
  sort_order integer not null default 0,
  primary key (family_id, key)
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  icon text not null default '💪',
  -- Screen minutes earned each time, before the difficulty multiplier.
  default_minutes numeric(8, 2) not null default 5 check (default_minutes >= 0),
  unit_label text not null default 'each time',
  active boolean not null default true,
  difficulty text not null default 'easy' check (difficulty in ('easy', 'medium', 'hard')),
  track_type text not null default 'reps' check (track_type in ('reps', 'seconds', 'minutes', 'distance')),
  base_target numeric(8, 2) not null default 10 check (base_target > 0),
  categories text[] not null default '{}',
  description text not null default '',
  video_url text check (video_url ~* '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, name),
  unique (family_id, legacy_id),
  unique (id, family_id)
);

-- An exercise with no rows here is for everyone.
create table public.exercise_assignments (
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  exercise_id uuid not null,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  primary key (exercise_id, profile_id),
  foreign key (exercise_id, family_id) references public.exercises (id, family_id) on delete cascade
);

-- One person's own rate and next target for an exercise. Null = the default.
create table public.exercise_settings (
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id uuid not null,
  minutes numeric(8, 2) check (minutes >= 0),
  target numeric(8, 2) check (target > 0),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (profile_id, exercise_id),
  foreign key (exercise_id, family_id) references public.exercises (id, family_id) on delete cascade
);

create table public.exercise_logs (
  -- Made by the device, so a log sent twice is stored once.
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id uuid not null,
  amount numeric(8, 2) check (amount > 0),
  minutes_earned numeric(8, 2) not null check (minutes_earned >= 0),
  log_date date not null,
  logged_at timestamptz not null default now(),
  -- Set when this log raised the target, so undo can put it back.
  target_before numeric(8, 2),
  target_after numeric(8, 2),
  unique (family_id, legacy_id),
  foreign key (exercise_id, family_id) references public.exercises (id, family_id) on delete cascade
);
create index exercise_logs_person_idx on public.exercise_logs (profile_id, log_date desc);

create table public.screen_time (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  minutes numeric(10, 2) not null default 0 check (minutes >= 0),
  -- The best streak before FamOS; newer ones are worked out from the logs.
  best_streak integer not null default 0 check (best_streak >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.screen_time_redemptions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  minutes numeric(10, 2) not null check (minutes > 0),
  note text,
  redeemed_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);

create trigger exercises_set_updated_at before update on public.exercises
for each row execute function private.set_updated_at();
create trigger exercise_settings_set_updated_at before update on public.exercise_settings
for each row execute function private.set_updated_at();
create trigger screen_time_set_updated_at before update on public.screen_time
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access

do $access$
declare
  t text;
begin
  foreach t in array array[
    'exercise_categories', 'exercises', 'exercise_assignments', 'exercise_settings',
    'exercise_logs', 'screen_time', 'screen_time_redemptions']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;

  foreach t in array array['exercise_categories', 'exercises', 'exercise_assignments']
  loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "Family reads" on public.%I for select to authenticated
       using (family_id = (select private.my_family_id()))', t);
    execute format(
      'create policy "Parents write" on public.%I for all to authenticated
       using (family_id = (select private.my_family_id()) and (select private.is_parent()))
       with check (family_id = (select private.my_family_id()) and (select private.is_parent()))', t);
  end loop;

  foreach t in array array['exercise_settings', 'exercise_logs', 'screen_time', 'screen_time_redemptions']
  loop
    execute format(
      'create policy "Own or parent reads" on public.%I for select to authenticated
       using (family_id = (select private.my_family_id()) and private.is_self_or_parent_of(profile_id))', t);
  end loop;
end
$access$;

-- Parents set rates and targets; kids' targets only move by logging.
grant insert, update, delete on public.exercise_settings to authenticated;
create policy "Parents write" on public.exercise_settings for all to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (
  family_id = (select private.my_family_id()) and (select private.is_parent())
  and private.is_self_or_parent_of(profile_id));

-- ---------------------------------------------------------------------------
-- Logging. These run as the owner (security definer), so each one checks who
-- is asking before touching anything.

-- Returns the minutes earned. Sending the same id again changes nothing.
create function public.log_exercise(
  id uuid, person uuid, exercise uuid, amount numeric, log_date date)
returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Moncton')::date;
  fam uuid := private.my_family_id();
  e public.exercises;
  s public.exercise_settings;
  value numeric(8, 2) := round(amount, 2);
  earned numeric(8, 2);
  old_target numeric(8, 2);
  new_target numeric(8, 2);
  existing numeric;
begin
  if not coalesce(private.is_self_or_parent_of(person), false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select l.minutes_earned into existing from public.exercise_logs l
  where l.id = log_exercise.id and l.profile_id = person;
  if found then
    return existing;
  end if;
  if value is null or value <= 0 or value > 100000 then
    raise exception 'amount must be above zero' using errcode = '23514';
  end if;
  -- A log made offline can arrive a few days late.
  if log_date is null or log_date > today or log_date < today - 14 then
    raise exception 'that day can no longer be logged' using errcode = '23514';
  end if;
  select * into e from public.exercises x
  where x.id = exercise and x.family_id = fam and x.active;
  if not found or (
    exists (select 1 from public.exercise_assignments a where a.exercise_id = exercise)
    and not exists (select 1 from public.exercise_assignments a
                    where a.exercise_id = exercise and a.profile_id = person)
  ) then
    raise exception 'exercise not found' using errcode = 'P0002';
  end if;

  -- One at a time per person, so two devices can't both bump a target.
  insert into public.screen_time (profile_id, family_id) values (person, fam)
  on conflict (profile_id) do nothing;
  perform 1 from public.screen_time t where t.profile_id = person for update;

  select * into s from public.exercise_settings x
  where x.profile_id = person and x.exercise_id = exercise;
  earned := coalesce(s.minutes, e.default_minutes)
    * case e.difficulty when 'hard' then 3 when 'medium' then 2 else 1 end;
  old_target := coalesce(s.target, e.base_target);
  if value >= old_target then
    new_target := greatest(old_target + 1, round(value * 1.5));
    insert into public.exercise_settings (family_id, profile_id, exercise_id, target)
    values (fam, person, exercise, new_target)
    on conflict (profile_id, exercise_id) do update set target = excluded.target;
  end if;

  insert into public.exercise_logs (
    id, family_id, profile_id, exercise_id, amount, minutes_earned, log_date,
    target_before, target_after)
  values (
    log_exercise.id, fam, person, exercise, value, earned, log_exercise.log_date,
    case when new_target is not null then old_target end, new_target);
  update public.screen_time t set minutes = t.minutes + earned where t.profile_id = person;
  return earned;
end
$$;

-- Take a log back. Gone already is fine (it may be sent twice).
create function public.undo_exercise_log(id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  old public.exercise_logs;
begin
  select * into old from public.exercise_logs l
  where l.id = undo_exercise_log.id and l.family_id = private.my_family_id()
  for update;
  if not found then
    return;
  end if;
  if not private.is_self_or_parent_of(old.profile_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.exercise_logs l where l.id = old.id;
  update public.screen_time t
  set minutes = greatest(0, t.minutes - old.minutes_earned)
  where t.profile_id = old.profile_id;
  -- Only if nothing has moved the target since.
  update public.exercise_settings s set target = old.target_before
  where s.profile_id = old.profile_id and s.exercise_id = old.exercise_id
    and s.target = old.target_after;
end
$$;

-- A parent hands out screen time from someone's balance.
create function public.redeem_screen_time(person uuid, amount numeric, note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  value numeric(10, 2) := round(amount, 2);
begin
  if not coalesce(private.is_parent() and private.is_self_or_parent_of(person), false) then
    raise exception 'parents only' using errcode = '42501';
  end if;
  if value is null or value <= 0 then
    raise exception 'minutes must be above zero' using errcode = '23514';
  end if;
  update public.screen_time t set minutes = t.minutes - value
  where t.profile_id = person and t.minutes >= value;
  if not found then
    raise exception 'not enough minutes' using errcode = '23514';
  end if;
  insert into public.screen_time_redemptions (family_id, profile_id, minutes, note)
  values (private.my_family_id(), person, value, nullif(btrim(note), ''));
end
$$;

revoke execute on function
  public.log_exercise(uuid, uuid, uuid, numeric, date),
  public.undo_exercise_log(uuid),
  public.redeem_screen_time(uuid, numeric, text)
from public, anon;
grant execute on function
  public.log_exercise(uuid, uuid, uuid, numeric, date),
  public.undo_exercise_log(uuid),
  public.redeem_screen_time(uuid, numeric, text)
to authenticated;
