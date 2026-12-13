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
