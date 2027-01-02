-- Some drills are for the whole team, some only for the goalies. Drills made
-- before this were all goalie drills, so they start as goalie-only; new ones
-- default to team drills (the form can flip it).

alter table public.goalie_drills
  add column goalie_only boolean not null default true;

alter table public.goalie_drills
  alter column goalie_only set default false;
