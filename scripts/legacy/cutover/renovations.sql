-- Import renovation projects, steps, issues, spending and dependencies from
-- legacy.* into public.*. Run: npm run legacy -- import renovations
--
-- Needs: legacy.* loaded (load --area home) and every old family member in
-- legacy.member_map. One statement, so it's all or nothing. Re-running replaces
-- everything, so it REFUSES once renovations have been changed in FamOS.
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

  -- The old app kept the phase twice; FamOS keeps the number.
  if exists (select 1 from legacy.reno_projects
    where nullif(btrim(phase), '') is not null and phase is distinct from 'Phase ' || primary_phase) then
    raise exception 'a project''s two phase values disagree';
  end if;

  if exists (select 1 from private.app_changes where family_id = fam and area = 'renovations') then
    raise exception 'renovations have been changed in FamOS; re-importing would undo that';
  end if;

  -- Takes steps, issues, expenses and dependencies with it.
  delete from public.renovation_projects where family_id = fam;

  insert into public.renovation_projects (
    family_id, legacy_id, name, icon, area, location, priority, phase, tags, description,
    budget, active, created_at, updated_at)
  select fam, o.id, o.name, o.icon, nullif(btrim(o.area), ''), nullif(btrim(o.location), ''),
    o.priority, o.primary_phase,
    array(select t from jsonb_array_elements_text(coalesce(nullif(o.tags, ''), '[]')::jsonb)
      with ordinality x (t, n) order by n),
    nullif(btrim(o.description), ''), nullif(o.budget::numeric(12, 2), 0), o.active <> 0,
    legacy.utc(o.created_at), legacy.utc(o.created_at)
  from legacy.reno_projects o;

  insert into public.renovation_steps (
    family_id, project_id, legacy_id, name, done, sort_order, stage, priority, system,
    diy_hire, phase, cost_low, cost_high, cost_note, notes, suggested)
  select fam, p.id, o.id, o.name, o.done <> 0, o.sort_order, coalesce(nullif(o.stage, ''), 'Build'),
    o.priority, nullif(btrim(o.system), ''), nullif(o.diy_hire, ''), o.phase,
    o.cost_low::numeric(12, 2), o.cost_high::numeric(12, 2), nullif(btrim(o.cost_note), ''),
    nullif(btrim(o.notes), ''), o.suggested <> 0
  from legacy.reno_steps o
  join public.renovation_projects p on p.family_id = fam and p.legacy_id = o.project_id;

  insert into public.renovation_issues (family_id, project_id, legacy_id, kind, body, resolved, created_at)
  select fam, p.id, o.id, o.kind, o.text, o.resolved <> 0, legacy.utc(o.created_at)
  from legacy.reno_issues o
  join public.renovation_projects p on p.family_id = fam and p.legacy_id = o.project_id;

  insert into public.renovation_expenses (
    family_id, project_id, legacy_id, amount, note, spent_on, created_at)
  select fam, p.id, o.id, o.amount::numeric(12, 2), nullif(btrim(o.note), ''),
    (legacy.utc(o.spent_at) at time zone 'America/Moncton')::date, legacy.utc(o.spent_at)
  from legacy.reno_expenses o
  join public.renovation_projects p on p.family_id = fam and p.legacy_id = o.project_id;

  insert into public.renovation_dependencies (family_id, project_id, depends_on_id)
  select fam, p.id, d.id
  from legacy.reno_dependencies o
  join public.renovation_projects p on p.family_id = fam and p.legacy_id = o.project_id
  join public.renovation_projects d on d.family_id = fam and d.legacy_id = o.depends_on_id;
end
$import$;
