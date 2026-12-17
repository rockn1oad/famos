-- Import the exercise library, rates, targets, logs and screen minutes from
-- legacy.* into public.*. Run: npm run legacy -- import exercise
--
-- Needs: legacy.* loaded (load --area fitness) and every old family member in
-- legacy.member_map. One statement, so it's all or nothing.
--
-- Re-running replaces everything, so it REFUSES once something has been logged
-- or changed in FamOS. Replacing exercises empties the imported workouts, so
-- run `import workouts` again afterwards.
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

  if exists (select 1 from public.exercise_logs where family_id = fam and legacy_id is null)
     or exists (select 1 from public.screen_time_redemptions where family_id = fam and legacy_id is null)
     or exists (select 1 from public.exercises where family_id = fam and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.exercise_settings where family_id = fam and updated_at <> created_at)
     or exists (select 1 from public.screen_time where family_id = fam and updated_at <> created_at)
     -- Replacing the exercises would empty any workout built on them.
     or exists (select 1 from public.workouts where family_id = fam and (edited or legacy_id is null)) then
    raise exception 'exercises have been used in FamOS; re-importing would undo that';
  end if;

  delete from public.screen_time_redemptions where family_id = fam;
  delete from public.screen_time where family_id = fam;
  delete from public.exercises where family_id = fam; -- logs, settings, assignments follow
  delete from public.exercise_categories where family_id = fam;

  insert into public.exercise_categories (family_id, key, label, icon, sort_order)
  select fam, o.key, o.label, o.icon, o.sort_order from legacy.exercise_categories o;

  insert into public.exercises (
    family_id, legacy_id, name, icon, default_minutes, unit_label, active,
    difficulty, track_type, base_target, categories, description, video_url)
  select fam, o.id, o.name, o.icon, o.default_minutes, o.unit_label, o.active <> 0,
    o.difficulty, o.track_type, o.base_target,
    case when coalesce(btrim(o.categories), '') in ('', '[]') then array[o.category]
      else array(select jsonb_array_elements_text(o.categories::jsonb)) end,
    coalesce(o.description, ''), nullif(btrim(o.video_url), '')
  from legacy.exercises o;

  insert into public.exercise_assignments (family_id, exercise_id, profile_id)
  select fam, e.id, m.profile_id
  from legacy.exercise_assignments o
  join public.exercises e on e.family_id = fam and e.legacy_id = o.exercise_id
  join legacy.member_map m on m.legacy_kid_id = o.kid_id;

  -- A rate equal to the default isn't a custom rate.
  insert into public.exercise_settings (family_id, profile_id, exercise_id, minutes, target)
  select fam, m.profile_id, e.id,
    nullif(r.minutes_value::numeric(8, 2), e.default_minutes), g.target_value
  from legacy.member_map m
  cross join public.exercises e
  left join legacy.kid_exercise_rates r on r.kid_id = m.legacy_kid_id and r.exercise_id = e.legacy_id
  left join legacy.kid_exercise_goals g on g.kid_id = m.legacy_kid_id and g.exercise_id = e.legacy_id
  where e.family_id = fam
    and (nullif(r.minutes_value::numeric(8, 2), e.default_minutes) is not null
         or g.target_value is not null);

  insert into public.exercise_logs (
    family_id, legacy_id, profile_id, exercise_id, amount, minutes_earned, log_date, logged_at)
  select fam, o.id, m.profile_id, e.id, o.amount, o.minutes_earned, o.log_date::date,
    legacy.utc(o.logged_at)
  from legacy.logs o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id
  join public.exercises e on e.family_id = fam and e.legacy_id = o.exercise_id;

  insert into public.screen_time (profile_id, family_id, minutes, best_streak)
  select m.profile_id, fam, greatest(k.screentime_balance_minutes, 0), k.longest_streak
  from legacy.kids k
  join legacy.member_map m on m.legacy_kid_id = k.id;

  insert into public.screen_time_redemptions (
    family_id, legacy_id, profile_id, minutes, note, redeemed_at)
  select fam, o.id, m.profile_id, o.minutes_used, o.note, legacy.utc(o.redeemed_at)
  from legacy.redemptions o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id;
end
$import$;
