-- Step 4 (part 3): workouts, the weekly plan, and training together.
--
-- Who can do what:
--   workouts and the plan  everyone in the family reads; parents write
--   logging                as before. A "together" workout also logs the step
--                          for everyone else scheduled that day, and undoing
--                          takes it back for all of them.

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  icon text not null default '💪',
  notes text check (char_length(notes) <= 2000),
  -- What the "specialty" block is called, e.g. Shooting.
  specialty_label text check (char_length(specialty_label) <= 40),
  -- Done side by side: one tick counts for everyone scheduled that day.
  shared boolean not null default false,
  active boolean not null default true,
  -- Set by anyone using the app (not the import), so a re-import won't undo it.
  edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  unique (id, family_id)
);

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  workout_id uuid not null,
  exercise_id uuid not null,
  -- Null = the person's own goal for the exercise.
  target numeric(8, 2) check (target > 0),
  block text check (block in ('warmup', 'weights', 'stretch', 'strength', 'specialty')),
  detail text check (char_length(detail) <= 500),
  sort_order integer not null default 0,
  foreign key (workout_id, family_id) references public.workouts (id, family_id) on delete cascade,
  foreign key (exercise_id, family_id) references public.exercises (id, family_id) on delete cascade
);
create index workout_exercises_workout_idx on public.workout_exercises (workout_id, sort_order);

create table public.workout_plan (
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  workout_id uuid not null,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  day text not null check (day in ('sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat')),
  primary key (workout_id, profile_id, day),
  foreign key (workout_id, family_id) references public.workouts (id, family_id) on delete cascade
);

create trigger workouts_set_updated_at before update on public.workouts
for each row execute function private.set_updated_at();

create function private.mark_workout_edited()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    new.edited := true;
  end if;
  return new;
end
$$;
create trigger workouts_mark_edited before insert or update on public.workouts
for each row execute function private.mark_workout_edited();

-- A change to what's in a workout, or who does it, counts as editing it.
create function private.touch_workout()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    update public.workouts set edited = true
    where id = case when tg_op = 'DELETE' then old.workout_id else new.workout_id end;
  end if;
  return null;
end
$$;
create trigger workout_exercises_touch after insert or update or delete on public.workout_exercises
for each row execute function private.touch_workout();
create trigger workout_plan_touch after insert or update or delete on public.workout_plan
for each row execute function private.touch_workout();

do $access$
declare
  t text;
begin
  foreach t in array array['workouts', 'workout_exercises', 'workout_plan']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Family reads" on public.%I for select to authenticated
       using (family_id = (select private.my_family_id()))', t);
  end loop;

  foreach t in array array['workouts', 'workout_exercises']
  loop
    execute format(
      'create policy "Parents write" on public.%I for all to authenticated
       using (family_id = (select private.my_family_id()) and (select private.is_parent()))
       with check (family_id = (select private.my_family_id()) and (select private.is_parent()))', t);
  end loop;
end
$access$;

create policy "Parents write" on public.workout_plan for all to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (
  family_id = (select private.my_family_id()) and (select private.is_parent())
  and private.is_self_or_parent_of(profile_id));

-- Replace a workout's weekly schedule in one go. Runs as the caller, so the
-- policies above decide who may.
create function public.set_workout_plan(workout uuid, slots jsonb)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if not coalesce(private.is_parent(), false) then
    raise exception 'parents only' using errcode = '42501';
  end if;
  delete from public.workout_plan p where p.workout_id = workout;
  insert into public.workout_plan (workout_id, profile_id, day)
  select workout, s.person, s.day
  from jsonb_to_recordset(slots) as s (person uuid, day text);
end
$$;
revoke execute on function public.set_workout_plan(uuid, jsonb) from public, anon;
grant execute on function public.set_workout_plan(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Logging

-- Logs made by one tick of a together workout share this.
alter table public.exercise_logs add column together uuid;
create index exercise_logs_together_idx on public.exercise_logs (together) where together is not null;

-- One log for one person: minutes, and a higher target if they beat it. The
-- caller has checked everything and locked the person's screen_time row.
create function private.add_exercise_log(
  log_id uuid, person uuid, e public.exercises, value numeric, day date, shared_tick uuid)
returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  s public.exercise_settings;
  earned numeric(8, 2);
  old_target numeric(8, 2);
  new_target numeric(8, 2);
begin
  select * into s from public.exercise_settings x
  where x.profile_id = person and x.exercise_id = e.id;
  earned := coalesce(s.minutes, e.default_minutes)
    * case e.difficulty when 'hard' then 3 when 'medium' then 2 else 1 end;
  old_target := coalesce(s.target, e.base_target);
  if value >= old_target then
    new_target := greatest(old_target + 1, round(value * 1.5));
    insert into public.exercise_settings (family_id, profile_id, exercise_id, target)
    values (e.family_id, person, e.id, new_target)
    on conflict (profile_id, exercise_id) do update set target = excluded.target;
  end if;
  insert into public.exercise_logs (
    id, family_id, profile_id, exercise_id, amount, minutes_earned, log_date,
    target_before, target_after, together)
  values (
    log_id, e.family_id, person, e.id, value, earned, day,
    case when new_target is not null then old_target end, new_target, shared_tick);
  update public.screen_time t set minutes = t.minutes + earned where t.profile_id = person;
  return earned;
end
$$;
revoke execute on function private.add_exercise_log(uuid, uuid, public.exercises, numeric, date, uuid)
from public, anon, authenticated;

drop function public.log_exercise(uuid, uuid, uuid, numeric, date);

-- Returns the minutes earned. Sending the same id again changes nothing.
create function public.log_exercise(
  id uuid, person uuid, exercise uuid, amount numeric, log_date date, workout uuid default null)
returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Moncton')::date;
  fam uuid := private.my_family_id();
  weekday text;
  e public.exercises;
  value numeric(8, 2) := round(amount, 2);
  earned numeric(8, 2);
  existing numeric;
  partners uuid[] := '{}';
  someone uuid;
  shared_tick uuid;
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
  weekday := (array['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'])[extract(dow from log_date)::int + 1];

  select * into e from public.exercises x
  where x.id = exercise and x.family_id = fam and x.active;
  -- Theirs if it's for everyone, for them, or in a workout they have that day.
  if not found or (
    exists (select 1 from public.exercise_assignments a where a.exercise_id = exercise)
    and not exists (select 1 from public.exercise_assignments a
                    where a.exercise_id = exercise and a.profile_id = person)
    and not exists (
      select 1 from public.workout_plan p
      join public.workouts w on w.id = p.workout_id and w.active
      join public.workout_exercises we on we.workout_id = w.id
      where p.profile_id = person and p.day = weekday and we.exercise_id = exercise)
  ) then
    raise exception 'exercise not found' using errcode = 'P0002';
  end if;

  if workout is not null and exists (
    select 1 from public.workouts w
    join public.workout_exercises we on we.workout_id = w.id and we.exercise_id = exercise
    join public.workout_plan p on p.workout_id = w.id and p.profile_id = person and p.day = weekday
    where w.id = workout and w.family_id = fam and w.shared and w.active
  ) then
    select coalesce(array_agg(p.profile_id), '{}') into partners
    from public.workout_plan p
    where p.workout_id = workout and p.day = weekday and p.profile_id <> person;
  end if;

  -- One at a time per person, so two devices can't both bump a target. Always
  -- in the same order, so two training partners can't block each other.
  for someone in select u from unnest(partners || person) u order by u loop
    insert into public.screen_time (profile_id, family_id) values (someone, fam)
    on conflict (profile_id) do nothing;
    perform 1 from public.screen_time t where t.profile_id = someone for update;
  end loop;

  -- Again, now that we hold the lock.
  select l.minutes_earned into existing from public.exercise_logs l
  where l.id = log_exercise.id and l.profile_id = person;
  if found then
    return existing;
  end if;

  if cardinality(partners) > 0 then
    shared_tick := gen_random_uuid();
  end if;
  earned := private.add_exercise_log(log_exercise.id, person, e, value, log_date, shared_tick);

  foreach someone in array partners loop
    if not exists (
      select 1 from public.exercise_logs l
      where l.profile_id = someone and l.exercise_id = exercise and l.log_date = log_exercise.log_date
    ) then
      perform private.add_exercise_log(gen_random_uuid(), someone, e, value, log_date, shared_tick);
    end if;
  end loop;
  return earned;
end
$$;
revoke execute on function public.log_exercise(uuid, uuid, uuid, numeric, date, uuid) from public, anon;
grant execute on function public.log_exercise(uuid, uuid, uuid, numeric, date, uuid) to authenticated;

-- Take a log back, and the matching ones from a together workout.
create or replace function public.undo_exercise_log(id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  asked public.exercise_logs;
  old public.exercise_logs;
begin
  select * into asked from public.exercise_logs l
  where l.id = undo_exercise_log.id and l.family_id = private.my_family_id();
  if not found then
    return;
  end if;
  if not private.is_self_or_parent_of(asked.profile_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform 1 from public.screen_time t
  where t.profile_id in (
    select l.profile_id from public.exercise_logs l
    where l.id = asked.id or l.together = asked.together)
  order by t.profile_id for update;

  for old in
    delete from public.exercise_logs l
    where l.id = asked.id or l.together = asked.together
    returning *
  loop
    update public.screen_time t
    set minutes = greatest(0, t.minutes - old.minutes_earned)
    where t.profile_id = old.profile_id;
    -- Only if nothing has moved the target since.
    update public.exercise_settings s set target = old.target_before
    where s.profile_id = old.profile_id and s.exercise_id = old.exercise_id
      and s.target = old.target_after;
  end loop;
end
$$;
