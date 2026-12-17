-- Import daily goals, ticks, pocket money, savings and bonus jobs from
-- legacy.* into public.*. Run: npm run legacy -- import goals_money
--
-- Needs: legacy.* loaded (load --area fitness) and every old family member in
-- legacy.member_map. One statement, so it's all or nothing.
--
-- Re-running replaces everything, so it REFUSES once something has been ticked
-- or changed in FamOS.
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

  if exists (select 1 from legacy.kid_goals where exercise_id is not null) then
    raise exception 'there are exercise goals, which FamOS does not have';
  end if;

  if exists (select 1 from public.goals where family_id = fam and (legacy_id is null or updated_at <> created_at))
     or exists (select 1 from public.goal_completions where family_id = fam and not imported)
     or exists (select 1 from public.allowance_entries where family_id = fam and legacy_id is null)
     or exists (select 1 from public.savings_entries where family_id = fam and legacy_id is null)
     or exists (select 1 from public.savings_accounts where family_id = fam and updated_at <> created_at)
     or exists (select 1 from public.bonus_jobs where family_id = fam and (legacy_id is null or updated_at <> created_at)) then
    raise exception 'goals or money have been used in FamOS; re-importing would undo that';
  end if;

  delete from public.bonus_jobs where family_id = fam;
  delete from public.allowance_entries where family_id = fam;
  delete from public.savings_entries where family_id = fam;
  delete from public.savings_accounts where family_id = fam;
  delete from public.goals where family_id = fam; -- ticks follow

  insert into public.goals (
    family_id, legacy_id, profile_id, group_id, kind, title, icon, days,
    time_of_day, time_label, target_minutes, pay, outdoor, sort_order, active)
  select fam, o.id, m.profile_id, nullif(o.group_key, '')::uuid, o.type, o.label, o.icon,
    case when coalesce(btrim(o.days_of_week), '') in ('', '[]') then null
      else array(select jsonb_array_elements_text(o.days_of_week::jsonb)) end,
    nullif(o.time_of_day, ''), nullif(btrim(o.time_label), ''), o.target_minutes::int,
    nullif(o.pay_amount::numeric(8, 2), 0), o.is_outdoor <> 0, o.sort_order, o.active <> 0
  from legacy.kid_goals o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id;

  insert into public.goal_completions (family_id, goal_id, profile_id, done_on, minutes, imported)
  select fam, g.id, g.profile_id, o.completion_date::date, nullif(o.minutes::int, 0), true
  from legacy.kid_goal_completions o
  join public.goals g on g.family_id = fam and g.legacy_id = o.goal_id
  join legacy.member_map m on m.legacy_kid_id = o.kid_id and m.profile_id = g.profile_id;

  insert into public.allowance_entries (
    family_id, legacy_id, profile_id, amount, source, goal_id, for_date, reason, created_at)
  select fam, o.id, m.profile_id, o.amount,
    case o.source when 'task' then 'task' when 'bonus_job' then 'job' else 'manual' end,
    g.id, o.for_date::date, o.reason, legacy.utc(o.created_at)
  from legacy.allowance_ledger o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id
  left join public.goals g on g.family_id = fam and g.legacy_id = o.goal_id
  where o.amount::numeric(10, 2) <> 0;

  insert into public.savings_entries (
    family_id, legacy_id, profile_id, amount, source, reason, created_at)
  select fam, o.id, m.profile_id, o.amount,
    case o.source when 'interest' then 'interest' when 'adjustment' then 'adjustment'
      when 'transfer_in' then 'transfer' when 'transfer_out' then 'transfer' else 'deposit' end,
    o.reason, legacy.utc(o.created_at)
  from legacy.savings_ledger o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id
  where o.amount::numeric(10, 2) <> 0;

  -- Interest carries on from the last month the old app posted.
  insert into public.savings_accounts (profile_id, family_id, annual_rate, interest_from)
  select m.profile_id, fam, coalesce(k.savings_interest_rate, 0),
    coalesce(k.last_interest_applied_at::date, (now() at time zone 'America/Moncton')::date)
  from legacy.kids k
  join legacy.member_map m on m.legacy_kid_id = k.id;

  insert into public.bonus_jobs (
    family_id, legacy_id, name, icon, pay, time_estimate, repeatable,
    visible_to, claimed_by, status, parent_note, active, created_at, updated_at)
  select fam, o.id, o.name, o.icon, o.pay_amount, nullif(btrim(o.time_estimate), ''),
    o.repeatable <> 0, v.profile_id, c.profile_id, o.status, o.parent_note, o.active <> 0,
    legacy.utc(o.created_at), legacy.utc(o.created_at)
  from legacy.bonus_jobs o
  left join legacy.member_map v on v.legacy_kid_id = o.visible_to_kid_id
  left join legacy.member_map c on c.legacy_kid_id = o.claimed_by_kid_id;
end
$import$;
