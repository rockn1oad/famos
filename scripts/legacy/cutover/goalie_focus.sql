-- Import goalie drills, saved links, ice practices and focus notes from
-- legacy.* into public.*. Run: npm run legacy -- import goalie_focus
--
-- Needs: legacy.* loaded (load --area fitness) and every old family member in
-- legacy.member_map. One statement, so it's all or nothing. Re-running replaces
-- everything, so it REFUSES once any of it has been changed in FamOS.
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

  -- Nothing in the old app used these, and FamOS has nowhere to put them.
  if exists (select 1 from legacy.goalie_drills where nullif(media_path, '') is not null) then
    raise exception 'a drill has an uploaded photo or video, which would be lost';
  end if;

  if exists (select 1 from private.app_changes where family_id = fam and area = 'goalie_focus') then
    raise exception 'drills or notes have been changed in FamOS; re-importing would undo that';
  end if;

  delete from public.focus_notes where family_id = fam;
  delete from public.goalie_sessions where family_id = fam; -- their drills follow
  delete from public.goalie_drills where family_id = fam;
  delete from public.goalie_resources where family_id = fam;

  insert into public.goalie_drills (
    family_id, legacy_id, name, focus, minutes, description, video_url)
  select fam, o.id, o.name, nullif(btrim(o.focus), ''), o.minutes, nullif(btrim(o.description), ''),
    nullif(btrim(o.video_url), '')
  from legacy.goalie_drills o;

  insert into public.goalie_resources (family_id, legacy_id, title, url, notes, created_at)
  select fam, o.id, o.title, o.url, nullif(btrim(o.notes), ''), legacy.utc(o.created_at)
  from legacy.goalie_resources o;

  insert into public.goalie_sessions (
    family_id, legacy_id, profile_id, session_date, title, notes, done, created_at)
  select fam, o.id, m.profile_id, o.session_date::date, nullif(btrim(o.title), ''),
    nullif(btrim(o.notes), ''), o.done <> 0, legacy.utc(o.created_at)
  from legacy.goalie_sessions o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id;

  insert into public.goalie_session_drills (family_id, session_id, drill_id, minutes, sort_order)
  select fam, s.id, d.id, o.minutes, o.sort_order
  from legacy.goalie_session_drills o
  join public.goalie_sessions s on s.family_id = fam and s.legacy_id = o.session_id
  join public.goalie_drills d on d.family_id = fam and d.legacy_id = o.drill_id;

  insert into public.focus_notes (
    family_id, legacy_id, profile_id, note_date, body, kind, area, priority, status, created_at)
  select fam, o.id, m.profile_id, o.note_date::date, o.text, o.kind, nullif(btrim(o.area), ''),
    nullif(o.priority, ''), o.status, legacy.utc(o.created_at)
  from legacy.kid_focus_notes o
  join legacy.member_map m on m.legacy_kid_id = o.kid_id;
end
$import$;
