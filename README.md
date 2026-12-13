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
