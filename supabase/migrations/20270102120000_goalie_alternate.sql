-- A practice block can name a different drill for the goalies to do in the
-- same time slot (e.g. everyone warms up, then the goalies work on their own
-- while the team skates). Empty means goalies do the same as everyone.
--
-- No new policy needed: goalie_session_drills is already parents-only (RLS in
-- 20261217212342_goalie_focus.sql) and the grant covers every column.

alter table public.goalie_session_drills
  add column goalie_drill_id uuid;

-- Same family, like drill_id. Drills are archived, never deleted, so this only
-- matters if a family is removed; "set null" keeps the block either way.
alter table public.goalie_session_drills
  add constraint goalie_session_drills_goalie_drill_fkey
  foreign key (goalie_drill_id, family_id)
  references public.goalie_drills (id, family_id)
  on delete set null (goalie_drill_id);
