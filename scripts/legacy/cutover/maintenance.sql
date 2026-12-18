-- Import home maintenance jobs from legacy.* into public.*.
-- Run: npm run legacy -- import maintenance
--
-- Needs: legacy.* loaded (load --area home) and every old family member in
-- legacy.member_map. One statement, so it's all or nothing. Re-running replaces
-- everything, so it REFUSES once a job has been changed in FamOS.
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

  -- The old "owner" text was never used; FamOS keeps only the assigned person.
  if exists (select 1 from legacy.maintenance_tasks where nullif(btrim(owner), '') is not null) then
    raise exception 'a job has an owner name, which would be lost';
  end if;

  if exists (select 1 from private.app_changes where family_id = fam and area = 'maintenance') then
    raise exception 'maintenance has been changed in FamOS; re-importing would undo that';
  end if;

  delete from public.maintenance_jobs where family_id = fam;

  insert into public.maintenance_jobs (
    family_id, legacy_id, name, icon, category, frequency_days, last_done, next_due, notes,
    assigned_to, active, created_at, updated_at)
  select fam, o.id, o.name, o.icon, nullif(btrim(o.category), ''), nullif(o.frequency_days::int, 0),
    nullif(o.last_done_at, '')::date, nullif(o.next_due_at, '')::date, nullif(btrim(o.notes), ''),
    m.profile_id, o.active <> 0, legacy.utc(o.created_at), legacy.utc(o.created_at)
  from legacy.maintenance_tasks o
  left join legacy.member_map m on m.legacy_kid_id = o.assigned_kid_id;
end
$import$;
