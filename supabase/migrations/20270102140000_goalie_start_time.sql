-- What time the ice starts, on top of the date (session_date). Optional, so
-- practices planned before this keep working. Family local time, no zone, like
-- the date.

alter table public.goalie_sessions
  add column start_time time;
