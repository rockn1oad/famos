-- Import workouts and the weekly plan from legacy.* into public.*.
-- Run: npm run legacy -- import workouts
--
-- Needs: legacy.* loaded (load --area fitness), every old family member in
-- legacy.member_map, and exercises imported first. One statement, so it's all
-- or nothing. Re-running replaces everything, so it REFUSES once a workout has
-- been added or changed in FamOS.
do $import$
declare
  fam uuid;
  families int;
  unmapped int;
begin
  select count(*) into unmapped
  from legacy.kids k
  left join legacy.member_map m on m.legacy_kid_id = k.id
  where m.legacy_kid_id is null;
  if unmapped > 0 then
    raise exception '% old family member(s) are not in legacy.member_map', unmapped;
  end if;

  select count(distinct p.family_id), (array_agg(p.family_id))[1] into families, fam
  from legacy.member_map m
  join public.profiles p on p.id = m.profile_id;
  if families <> 1 then
    raise exception 'member_map must point at exactly one family, found %', families;
  end if;

  if exists (
    select 1 from legacy.workout_exercises o
    where not exists (select 1 from public.exercises e where e.family_id = fam and e.legacy_id = o.exercise_id)
  ) then
    raise exception 'import exercise first: a workout uses an exercise that is not in FamOS';
  end if;
  -- Nothing in the old app used these, and FamOS has nowhere to put them.
  if exists (select 1 from legacy.workout_exercises where nullif(how_to, '') is not null or nullif(video_url, '') is not null)
     or exists (select 1 from legacy.workouts where nullif(media_url, '') is not null) then
    raise exception 'a workout has step-by-step instructions or a video or photo, which would be lost';
  end if;

  if exists (select 1 from public.workouts where family_id = fam and (edited or legacy_id is null)) then
    raise exception 'workouts have been changed in FamOS; re-importing would undo that';
  end if;

  delete from public.workouts where family_id = fam; -- exercises and plan follow

  insert into public.workouts (
    family_id, legacy_id, name, icon, notes, specialty_label, shared, active, created_at, updated_at)
  select fam, o.id, o.name, o.icon, nullif(btrim(o.notes), ''), nullif(btrim(o.specialty_label), ''),
    o.shared <> 0, o.active <> 0, legacy.utc(o.created_at), legacy.utc(o.created_at)
  from legacy.workouts o;

  insert into public.workout_exercises (
    family_id, workout_id, exercise_id, target, block, detail, sort_order)
  select fam, w.id, e.id, o.target_value, nullif(o.block_key, ''), nullif(btrim(o.detail_text), ''),
    o.sort_order
  from legacy.workout_exercises o
  join public.workouts w on w.family_id = fam and w.legacy_id = o.workout_id
  join public.exercises e on e.family_id = fam and e.legacy_id = o.exercise_id;

  insert into public.workout_plan (family_id, workout_id, profile_id, day)
  select distinct fam, w.id, m.profile_id, o.day_of_week
  from legacy.workout_plan o
  join public.workouts w on w.family_id = fam and w.legacy_id = o.workout_id
  join legacy.member_map m on m.legacy_kid_id = o.kid_id
  where o.active <> 0;
end
$import$;
