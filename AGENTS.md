<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

## How we work on this repo

FamOS is being rebuilt here from the old app at `~/Sites/kids-fitness-app`
(Vite + Express + SQLite). The old app keeps running until each area has
been replaced.

**Who writes what**

- AI assistants write the backend: SQL, Row Level Security, migrations,
  data imports, queries, server actions and offline sync.
- Denis designs and writes the UI. AI-written screens are plain working
  starters, marked `TODO (UX)`.

**Supabase**

- Schema lives in `supabase/migrations/`, one file per feature (related
  tables together).
- Every table gets RLS and explicit policies in the same migration.
- Test on the local stack first (`npx supabase start`,
  `npx supabase db reset`) with fake data from `supabase/seed.sql`.
  Never put real family data in `seed.sql`.
- Denis pushes to the hosted project himself.
- Never edit a migration that has been pushed: add a new one.
- Regenerate `src/lib/supabase/database.types.ts` after schema changes.
- Kids' food, money and screen-time rows are readable only by that kid and
  by parents, never by a sibling.
- "Today" is always computed in `America/Moncton`, never the server clock
  (Vercel runs in UTC).

**Git and dependencies**

- Never run `git push`. Don't commit unless Denis asks; stage the work
  and hand over the command.
- Show Denis before deleting or overwriting anything.
- Before patching or working around a dependency, search its issue
  tracker and changelog and report what you found.
