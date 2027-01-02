-- A diagram for a drill: players, cones, nets and lines placed on a rink, saved
-- as small JSON (see src/lib/coach/diagram.ts for the shape) and drawn by the
-- app. It belongs to the drill, so a reused drill brings its diagram along.
--
-- No new policy: goalie_drills is already parents-only (RLS in
-- 20261217212342_goalie_focus.sql) and the grant covers every column.

alter table public.goalie_drills
  add column diagram jsonb
  check (
    diagram is null
    or (jsonb_typeof(diagram) = 'object' and pg_column_size(diagram) < 20000)
  );
