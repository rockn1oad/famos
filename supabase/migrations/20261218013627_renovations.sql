-- Step 6 (part 3): renovation projects, their steps, issues, spending and
-- what has to happen first. Parents only, as in the old app.

create table public.renovation_projects (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id() references public.families (id) on delete cascade,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  icon text not null default '🛠',
  area text check (char_length(area) <= 60),
  location text check (char_length(location) <= 120),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  phase smallint check (phase between 1 and 6),
  tags text[] not null default '{}',
  description text check (char_length(description) <= 10000),
  budget numeric(12, 2) check (budget > 0),
  -- False = archived.
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  unique (family_id, id)
);

create trigger renovation_projects_set_updated_at before update on public.renovation_projects
for each row execute function private.set_updated_at();

-- The rows below carry family_id too, so the foreign key itself guarantees
-- they belong to the same family as their project.
create table public.renovation_steps (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id(),
  project_id uuid not null,
  legacy_id integer,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  done boolean not null default false,
  sort_order integer not null default 0,
  stage text not null default 'Build' check (stage in ('Plan', 'Prep', 'Build', 'Finish')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  system text check (char_length(system) <= 60),
  diy_hire text check (diy_hire in ('DIY', 'Hire', 'Either')),
  phase smallint check (phase between 1 and 6),
  -- Both null = needs a quote.
  cost_low numeric(12, 2) check (cost_low >= 0),
  cost_high numeric(12, 2) check (cost_high >= 0),
  cost_note text check (char_length(cost_note) <= 200),
  notes text check (char_length(notes) <= 10000),
  suggested boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cost_low <= cost_high),
  unique (family_id, legacy_id),
  foreign key (family_id, project_id)
    references public.renovation_projects (family_id, id) on delete cascade
);

create index renovation_steps_project on public.renovation_steps (project_id, sort_order);
create trigger renovation_steps_set_updated_at before update on public.renovation_steps
for each row execute function private.set_updated_at();

create table public.renovation_issues (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id(),
  project_id uuid not null,
  legacy_id integer,
  kind text not null default 'issue' check (kind in ('blocker', 'issue', 'buy', 'idea')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  foreign key (family_id, project_id)
    references public.renovation_projects (family_id, id) on delete cascade
);

create index renovation_issues_project on public.renovation_issues (project_id);

create table public.renovation_expenses (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default private.my_family_id(),
  project_id uuid not null,
  legacy_id integer,
  amount numeric(12, 2) not null check (amount > 0),
  note text check (char_length(note) <= 500),
  spent_on date not null default ((now() at time zone 'America/Moncton')::date),
  created_at timestamptz not null default now(),
  unique (family_id, legacy_id),
  foreign key (family_id, project_id)
    references public.renovation_projects (family_id, id) on delete cascade
);

create index renovation_expenses_project on public.renovation_expenses (project_id);

create table public.renovation_dependencies (
  family_id uuid not null default private.my_family_id(),
  project_id uuid not null,
  depends_on_id uuid not null,
  primary key (project_id, depends_on_id),
  check (project_id <> depends_on_id),
  foreign key (family_id, project_id)
    references public.renovation_projects (family_id, id) on delete cascade,
  foreign key (family_id, depends_on_id)
    references public.renovation_projects (family_id, id) on delete cascade
);

do $access$
declare
  t text;
begin
  foreach t in array array['renovation_projects', 'renovation_steps', 'renovation_issues',
    'renovation_expenses', 'renovation_dependencies']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Parents only" on public.%I for all to authenticated
       using (family_id = (select private.my_family_id()) and (select private.is_parent()))
       with check (family_id = (select private.my_family_id()) and (select private.is_parent()))', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I
       for each statement execute function private.note_app_change(''renovations'')',
      t || '_note_change', t);
  end loop;
end
$access$;

-- Projects are archived, not deleted.
revoke delete on public.renovation_projects from authenticated;
