-- A practice can be planned for a team (U11 Thompson, U13 Maltais) instead of
-- one kid. Exactly one of profile_id / team is set. The teams themselves live
-- in the app (src/lib/coach/teams.ts); this only stores which one.

alter table public.goalie_sessions
  alter column profile_id drop not null;

alter table public.goalie_sessions
  add column team text check (team ~ '^[a-z0-9-]{1,40}$');

alter table public.goalie_sessions
  add constraint goalie_sessions_for_kid_or_team
  check ((profile_id is null) <> (team is null));

-- The old policy required a kid (is_self_or_parent_of(null) is never true),
-- which would lock team practices out. Same rules, kid optional.
drop policy "Parents only" on public.goalie_sessions;

create policy "Parents only" on public.goalie_sessions
  for all to authenticated
  using (
    family_id = (select private.my_family_id())
    and (select private.is_parent())
  )
  with check (
    family_id = (select private.my_family_id())
    and (select private.is_parent())
    and (profile_id is null or private.is_self_or_parent_of(profile_id))
  );
