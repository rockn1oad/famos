# FamOS

The family hub: meals, fitness, money and home. A rebuild of the old
Vite/Express/SQLite app (`~/Sites/kids-fitness-app`) on Next.js and
Supabase.

**Stack:** Next.js (App Router, TypeScript), Tailwind 4 + shadcn/ui,
Supabase (Postgres, Auth, Storage, Row Level Security), Serwist PWA shell.
Hosted on Vercel + hosted Supabase.

See `AGENTS.md` for how work is split and the Supabase workflow.

## Local development

```bash
npm install
cp .env.example .env.local   # then fill in the values from `npx supabase status`
npx supabase start           # local Supabase in Docker
npx supabase db reset        # apply migrations + fake seed data
npm run dev
```

The local Supabase stack uses ports 55321–55329, so it can run alongside
Bearmynt's (54321–54329).

Sign in locally with a fake account from `supabase/seed.sql`
(e.g. `parent.one@famos.test`); the 6-digit code arrives in Mailpit at
http://127.0.0.1:55324. RLS tests: `npx supabase test db`.

## Sign-in (hosted setup)

Accounts are invite-only: a parent adds people on `/family`, and everyone
signs in with a 6-digit code emailed to them. The hosted project needs, once:

1. **Authentication → Sign In / Providers:** turn off "Allow new users to
   sign up". Email provider stays on.
2. **Authentication → Emails → SMTP:** set up custom SMTP (e.g. Resend or a
   Gmail app password). Required: on the free plan the email templates can't
   be edited without it, and the default template sends a link, not a code.
3. **Authentication → Emails → Magic link or OTP:** subject
   `Your FamOS sign-in code`, body from `supabase/templates/magic_link.html`
   (it must contain `{{ .Token }}`).
4. **Authentication → Providers → Email:** email OTP expiration 600 seconds,
   length 6.
5. **The first parent** (nobody can add them from the app yet). After
   `npx supabase db push --remote` (plain `db push` only targets the local
   stack in CLI v3): **Authentication → Users → Add user** with your
   email and "Auto confirm" on, then in the SQL editor:

   ```sql
   with f as (insert into public.families (name) values ('Our Family') returning id)
   insert into public.profiles (id, family_id, role, display_name)
   select u.id, f.id, 'parent', 'Denis' from auth.users u, f
   where u.email = 'you@example.com';
   ```

With custom SMTP in place, raise the email limit under Authentication →
Rate Limits (the default is low).

## Old app import (step 2)

Tooling to copy the old app's SQLite data into a locked `legacy` schema,
then check it arrived exactly. Each area's cutover (steps 3–6) transforms
`legacy.*` into the real tables. Needs Node 22 (`.nvmrc`).

```bash
npm run legacy -- snapshot                       # safe copy of the live data.sqlite
npm run legacy -- snapshots                      # list snapshots
npm run legacy -- load   --area meals            # local stack
npm run legacy -- verify --area meals            # every row and column vs the snapshot
npm run legacy -- load   --area meals --remote   # hosted (asks to confirm)
npm run legacy -- verify --area meals --remote
```

Areas: `core`, `meals`, `fitness`, `finance`, `home`, `all`; the table list is
in `scripts/legacy/areas.mts`. Loading an area replaces its `legacy.*`
tables, so re-running with a newer snapshot is safe. The old database is
only ever read; its path defaults to
`~/Sites/kids-fitness-app/server/data.sqlite` (override with
`LEGACY_SQLITE_PATH`).

Snapshots and generated SQL hold real family data. They stay in `legacy/`,
which is gitignored. Load the hosted project one area at a time, just before
that area's cutover. Drop the `legacy` schema once step 6 is done.

**Member map.** The old `kids` table holds everyone, parents included. Once
everyone has been added on `/family`, map them (SQL editor, or
`npx supabase db query` for local):

```sql
insert into legacy.member_map (legacy_kid_id, profile_id)
select k.id, p.id
from legacy.kids k
join public.profiles p on p.display_name = k.display_name
on conflict (legacy_kid_id) do update set profile_id = excluded.profile_id;
```

`npm run legacy -- verify` reports how many are mapped. Fix any name that
didn't match by inserting that row by hand.

**Dates.** Old timestamps are UTC text with no zone; convert with
`legacy.utc(col)`, never a bare cast. Some old date columns hold the UTC
date (written with `toISOString().slice(0, 10)`), so evening entries can be
a day late: check per area at cutover.

## Meals: recipes cutover (step 3, part 1)

After the migration is on the hosted project and the member map is filled:

```bash
npm run legacy -- snapshot
npm run legacy -- load   --area meals --remote
npm run legacy -- verify --area meals --remote
npm run legacy -- import recipes --remote
npm run legacy -- check  recipes --remote       # all checks must pass
npm run legacy -- photos --remote               # recipe photos -> Storage
```

Import scripts live in `scripts/legacy/cutover/`. Re-running replaces the
ingredients, favourites and substitutions of imported recipes, so **stop
re-running it once people edit recipes in FamOS**. `photos` skips recipes that
already have one, so it's safe to repeat.

## Meals: adding and editing recipes (step 3, part 2)

Parents can add, edit and archive recipes at `/recipes`. Apply the migration
to the hosted project **before** deploying the screens:

```sh
npx supabase db push --remote
```

Once you edit recipes here, FamOS is the place to manage them: stop adding
them in the old app. `import recipes` refuses to run after an edit.

Not yet: substitutions can't be edited, and changing ingredients doesn't
recalculate nutrition or price (type calories and macros by hand for now).

## Meals: meal plan (step 3, part 3)

Parents plan lunch and dinner for each day at `/meals` (weeks start on
Sunday); everyone can see the plan. Each person logs what they ate at
`/meals/log`: other people's logs are never visible, even to siblings.

Apply the migration to the hosted project **before** deploying the screens,
then import (recipes must already be imported):

```sh
npx supabase db push --remote
npm run legacy -- import meal_plan --remote
npm run legacy -- check meal_plan --remote
```

If the old app is still in use, take a fresh snapshot and load it first
(`snapshot`, then `load --area meals --remote`) so the plan is current.
The import is a one-time cutover for the plan and logs: it refuses to run
once anything has been planned or logged in FamOS.

Not yet: auto-fill a week, drag-and-drop moves, extras on a planned meal,
editing nutrition goals and theme nights (imported only), breakfast and snack
planning, and a parent's view of a kid's log.

## Meals: pantry (step 3, part 4)

Everyone can see the pantry at `/pantry`; parents change it. Items live in
storage places (fridge, freezer, shelves...), each with a stock dot: tap it to
move in stock, low, out. **Use it up** lists items marked "goes off quickly",
longest-untouched first (there are no expiry dates, so it counts days since
the item was last updated).

Apply the migration to the hosted project **before** deploying, then import:

```sh
npx supabase db push --remote
npm run legacy -- import pantry --remote
npm run legacy -- check pantry --remote
```

If the pantry has changed in the old app since your last snapshot, take a
fresh one and load it first (`snapshot`, then `load --area meals --remote`).
Like the meal plan, the import is a one-time cutover and refuses to run once
anything has been changed in FamOS.

Not yet: the cart button (put an item on the grocery list) and ticking an item
off the list restocking it, both come with the grocery list; last prices come
with the price book. Kids can see the pantry but not change it.

## Meals: grocery list (step 3, part 5)

`/grocery` has two parts: things you add (by hand, or with the cart button in
the pantry) and everything the next 14 days of planned meals need. Parents
tick and edit; kids can look. Ticking something off restocks it in the pantry.

It works with no signal once it has been opened on that device: ticks and new
items are saved on the phone and sent when the connection returns. If two
phones change the same line, the last one to send wins.

Apply the migrations to the hosted project **before** deploying, then import
(the pantry must be imported first):

```sh
npx supabase db push --remote
npm run legacy -- import grocery --remote
npm run legacy -- check grocery --remote
```

Not yet: prices and price-change markers (price book step), store sections.

## Meals: price book (step 3, part 6)

`/prices` is **parents only** (it's also the family's spending record). Each
item keeps its price history, with unit prices and a good-deal marker (10% or
more below usual). Link a list name to a price book item ("Hamburger" is
"Lean Ground Beef") and keep a watch list with store links. The grocery list
shows parents the last price and whether it went up or down.

```sh
npx supabase db push --remote
npm run legacy -- import price_book --remote
npm run legacy -- check price_book --remote
```

Not yet: budget categories (finance step); pack sizes and receipt nicknames
are imported but only used once recipe costs and the Costco import exist.

## Meals: Costco receipt import (step 3, part 7)

`/prices/import` (parents): print a receipt from costco.ca (Orders & Purchases)
to PDF, upload it, review the lines, then save them as prices. Lines already
logged for that day start unticked, tax is saved as its own line, and a name
you change is used automatically next time. The PDF is read in memory and
never stored.

```sh
npx supabase db push --remote
npm run legacy -- import costco_receipts --remote
npm run legacy -- check costco_receipts --remote
```

## Money: data, overview and bills (step 5, parts 0-1)

Parents only: `/budget`, `/budget/bills`, `/budget/groceries`. All the money
tables are created and filled now; the spending log, funds and bank import get
screens in parts 2-4. **The old app stays the source of truth for money until
all four parts are done**: `import finance` replaces everything, and refuses to
run once something has been changed in FamOS.

A bill marked paid takes the money from its account and counts as paid for
that calendar month. Next month it shows unpaid again, without giving the
money back.

The service worker stores no signed-in pages or database responses on the
device (part 0); only the app's files, `/grocery` and the offline page.

```sh
npx supabase db push --remote
npm run legacy -- snapshot
npm run legacy -- load   --area finance --remote
npm run legacy -- verify --area finance --remote
npm run legacy -- import finance --remote
npm run legacy -- check  finance --remote        # all checks must pass
```

## Money: spending log (step 5, part 2)

Parents only. `/budget/spending`: add, edit, delete and settle entries.
`/budget/groceries` shows each cycle's spending from the price book, and
`/budget/bills` compares bills with recent bank charges.

An account balance moves only when FamOS takes the money: an expense paid
directly, or a card expense you settle. Editing or deleting such an entry
corrects the balance. Imported history never moves a balance.

Apply the migration **before** deploying the screens:

```sh
npx supabase db push --remote
```

## Money: funds and decisions (step 5, part 3)

Parents only. `/budget/funds`: balances, savings goals, planned items and
payments, and whether deposits keep up with what's due. `/budget/decisions`:
purchases still being decided.

A planned item's date is the **next** time it's due: marking it paid moves it a
year on and keeps a record of what was paid. Ticking an item never moves
money; buying a decision does (at once, or when settled if it's on the card).

Apply the migration **before** deploying the screens:

```sh
npx supabase db push --remote
```

## Migration plan

| #   | Step                                                                                                                  | Who                    |
| --- | --------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| 0   | Foundation (this repo), hosted Supabase + Vercel projects                                                             | Both                   |
| 1   | Sign-in: profiles, parent/kid roles, 6-digit email code                                                               | Backend → UI           |
| 2   | SQLite snapshot + import + verification tooling                                                                       | Backend                |
| 3   | Meals: recipes, ingredients, pantry, grocery (offline check-off), price book, meal plan, Costco import, recipe images | Backend → UI → cutover |
| 4   | Kids & fitness (offline exercise logging)                                                                             | Backend → UI → cutover |
| 5   | Finance (parent-only)                                                                                                 | Backend → UI → cutover |
| 6   | Renovations, calendar, home care, settings; retire the old app                                                        | Both                   |

## Money: bank import (step 5, part 4)

- `/budget/import` reads Capital One, Wealthsimple or other CSV files and shows
  a preview. Nothing is saved until you import. The file itself isn't stored.
- Imported lines are history only. Fund balances move only through Wealthsimple
  pocket movements, and each file line counts once.
- `/budget/review` holds lines left for later.
- `/budget/payday` shows who sends what each pay.
- Run `npx supabase db push --remote` before deploying.

### Switching over from the old app

Once, when this is deployed and before entering any money in FamOS: run a fresh
`load`, `verify`, `import` and `check` for `--area finance` with `--remote`
(see above), then stop using the old app's Budget.

## Kids: exercise logging (step 4, part 1)

- `/exercise` logs exercises and works offline once it has been opened with a
  connection. A kid sees only their own; a parent can log for a kid.
- `/exercise/library` (parents): exercises, who they're for, own rates and
  goals, and using screen minutes.
- Streaks are counted from the logs. A log can be sent up to 14 days late.
- Run `npx supabase db push --remote` before deploying, then load and import:

```sh
npm run legacy -- snapshot
npm run legacy -- load --area fitness --remote
npm run legacy -- verify --area fitness --remote
npm run legacy -- import exercise --remote
npm run legacy -- check exercise --remote
```

## Kids: daily goals and money (step 4, part 2)

- `/goals`: each person's checklist for today and the six days before. Ticking
  a goal that pays adds the money; unticking takes it back.
  `/goals/manage` (parents) adds and edits goals.
- `/money`: spending money, savings and monthly interest. `/money/jobs`: bonus
  jobs (claim, mark done, a parent pays). These need a connection.

Deploy with `npx supabase db push --remote` before pushing the code, then bring
the old data across (it shares the `fitness` load with exercise):

```sh
npm run legacy -- snapshot
npm run legacy -- load --area fitness --remote
npm run legacy -- verify --area fitness --remote
npm run legacy -- import goals_money --remote
npm run legacy -- check goals_money --remote
```

## Kids: workouts (step 4, part 3)

- Today's workout shows on `/exercise` and works offline like the rest of it.
  A "together" workout logs each tick for everyone scheduled that day.
- `/exercise/workouts` (parents): workouts, their exercises and who does them
  on which days.

Deploy with `npx supabase db push --remote` before pushing the code. Import
after `import exercise`, since workouts are built from those exercises:

```sh
npm run legacy -- snapshot
npm run legacy -- load --area fitness --remote
npm run legacy -- verify --area fitness --remote
npm run legacy -- import workouts --remote
npm run legacy -- check workouts --remote
```

## Kids: goalie practice and focus notes (step 4, part 4)

Parents only. `/goalie` has ice practices, the drill library and saved links;
`/focus` has notes on what each kid could work on. Both need a connection.

Deploy with `npx supabase db push --remote` before pushing the code:

```sh
npm run legacy -- snapshot
npm run legacy -- load --area fitness --remote
npm run legacy -- verify --area fitness --remote
npm run legacy -- import goalie_focus --remote
npm run legacy -- check goalie_focus --remote
```

## Home: calendar (step 6, part 1)

- `/calendar`: the next 30 days, or a month at a time. Parents add events and
  saved places; kids see what they're in and whole-family events.
- Drive times aren't looked up automatically: saved places keep the ones the old
  app worked out, and new places take a typed number.

Deploy with `npx supabase db push --remote` before pushing the code, then:

```sh
npm run legacy -- snapshot
npm run legacy -- load --area home --remote
npm run legacy -- verify --area home --remote
npm run legacy -- import calendar --remote
npm run legacy -- check calendar --remote
```

## Home: maintenance (step 6, part 2)

Parents only. `/maintenance` lists jobs soonest first; marking one done sets
when it's next due.

Deploy with `npx supabase db push --remote` before pushing the code, then:

```sh
npm run legacy -- snapshot
npm run legacy -- load --area home --remote
npm run legacy -- verify --area home --remote
npm run legacy -- import maintenance --remote
npm run legacy -- check maintenance --remote
```

## Home: renovations (step 6, part 3)

Parents only. `/renovations` lists projects by area; each has its steps, what's
up next, issues, money spent and what has to happen first. Projects are
archived, not deleted.

Deploy with `npx supabase db push --remote` before pushing the code, then:

```sh
npm run legacy -- snapshot
npm run legacy -- load --area home --remote
npm run legacy -- verify --area home --remote
npm run legacy -- import renovations --remote
npm run legacy -- check renovations --remote
```

## Retiring the old app (step 6, last part)

Every old table with rows has an import and a check. Only these are not carried
over, on purpose: `household_settings` (home address and weather location, which
only fed weather and drive times), and `bulk_item_recipes` (two links to bulk
items that don't exist). The old app only ever reads from this side, so nothing
here needs undoing.

**Before switching it off**

0. The screens are plain working starters (`TODO (UX)`). Design and build the
   real UI first, or FamOS will look nothing like the app it replaces.
1. Everything from steps 3-6 is deployed: `db push --remote`, the pushed code,
   then one fresh `snapshot`, `load --area all --remote`, `verify --area all
--remote`, every `import <name> --remote` and `check <name> --remote`
   (the per-part sections above list them). Do this once, at the end, so the
   data matches the old app as it is now.
2. Use FamOS alone for a week, on phones as well as the desktop. Anything you
   reach for in the old app in that week is a gap to fix first.
3. Gaps already known (no screen in FamOS, no data in the old app):
   screen-time redemption and "log a day from a screenshot", the For Sale tab
   (uncommitted work in the old app), weather, and drive times.
4. Take a last snapshot and keep it: `npm run legacy -- snapshot` copies the
   SQLite file into the gitignored `legacy/snapshots/`. Copy that file somewhere
   backed up too.

**Switching it off**

- Stop the old server and leave `~/Sites/kids-fitness-app` in place, unchanged,
  for a few months in case something turns out to be missing.
- Once FamOS has been enough on its own, archive the folder.

Once the old app is off, the `scripts/legacy/` tooling has nothing left to do and can be removed.

## Working with real data locally

```bash
npm run pull   # replace the LOCAL database with a copy of the hosted one
npm run pull -- --photos  # only copy the photos, keep local data
npm run mail   # open the local inbox, where sign-in codes arrive
```

`pull` only reads the hosted project. It wipes whatever is in the local
database, copies recipe and pantry photos, and deletes its downloads when done. Sign in with
your real email. Before running the database tests, go back to the fake data
with `npx supabase db reset`.
