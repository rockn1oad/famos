-- Step 6 (part 2): recurring home maintenance. Parents only, as in the old app.

create table public.maintenance_jobs (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  icon text not null default '🔧',
  category text check (char_length(category) <= 60),
  -- Null = a one-off.
  frequency_days integer check (frequency_days between 1 and 3650),
  last_done date,
  next_due date,
  notes text check (char_length(notes) <= 10000),
  assigned_to uuid references public.profiles (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id)
);

create trigger maintenance_jobs_set_updated_at before update on public.maintenance_jobs
for each row execute function private.set_updated_at();
create trigger maintenance_jobs_note_change after insert or update or delete on public.maintenance_jobs
for each statement execute function private.note_app_change('maintenance');

-- Jobs are archived, not deleted.
revoke all on public.maintenance_jobs from anon, authenticated;
grant select, insert, update on public.maintenance_jobs to authenticated;
alter table public.maintenance_jobs enable row level security;

create policy "Parents only" on public.maintenance_jobs for all to authenticated
using (family_id = (select private.my_family_id()) and (select private.is_parent()))
with check (
  family_id = (select private.my_family_id()) and (select private.is_parent())
  and (assigned_to is null or private.is_self_or_parent_of(assigned_to)));
