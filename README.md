# Bureau 21

Bureau 21 is a browser-first sci-fi MMORPG where players are Operators on a lawless space station. Train stats at the gym, battle rivals in PvP combat, pick alien herbs, mine ore, discover secret substance recipes, and compete on monthly leaderboards. Zero download, mobile-first, community-driven.

## Stack

- **Next.js 16** (App Router, `src/` layout) with **React 18** and TypeScript
- **Postgres on Neon** through **Prisma 6** and the `@prisma/adapter-neon` serverless driver
- **NextAuth v4** (JWT sessions) with email/password credentials and optional Google sign-in
- **Resend** for password reset emails
- **Tailwind CSS 3**
- **Vitest** for unit tests
- Deployed to **Vercel** from `main`

## Local setup

Requires Node 20 or newer and a Postgres database (a free Neon project works).

```bash
npm install            # also runs `prisma generate`
cp .env.example .env   # then fill in DATABASE_URL and NEXTAUTH_SECRET
npx prisma db push     # create the tables from prisma/schema.prisma
npm run dev            # http://localhost:3000
```

There is no migrations folder; the schema is applied with `prisma db push`.

## Environment variables

See [.env.example](.env.example) for the full annotated list.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string. URLs containing `neon` use the Neon serverless adapter. |
| `NEXTAUTH_URL` | yes | Public origin; also used to build password reset links. |
| `NEXTAUTH_SECRET` | yes | Signs the session JWT; read by `src/proxy.ts`. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | no | Enables Google sign-in when both are set. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | no | Sends password reset emails. Without them, development logs the link to the console. |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server. |
| `npm run build` | `prisma generate`, then a production build. |
| `npm run start` | Serve the production build. |
| `npm run lint` | ESLint (flat config in `eslint.config.mjs`). |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm test` | Run the Vitest unit tests once. |
| `npm run test:coverage` | Tests plus a v8 coverage report for `src/lib` (report only, no threshold yet). |
| `npm run test:integration` | Route handlers against a real, throwaway Postgres with every migration applied. Needs `TEST_DATABASE_URL` (local server) or `npm i --no-save embedded-postgres@17.12.0-beta.19`; see `test/integration/README.md`. |

CI (`.github/workflows/ci.yml`) runs `prisma validate`, typecheck, lint, tests with coverage, and a production build on every push and pull request, plus a separate `integration` job that runs `npm run test:integration` against a Postgres 17 service container. The build uses placeholder env values and never connects to a database (every route renders on request).

## Project layout

```text
prisma/schema.prisma   Database schema
src/app/               Routes (pages and API route handlers)
src/components/        UI components
src/lib/               Game logic, constants, and data tables
src/lib/__tests__/     Unit tests
test/integration/      Route integration tests (real Postgres)
src/auth.ts            NextAuth configuration
src/proxy.ts           Request proxy: www redirect and the /lobby and /admin sign-in gate
scripts/               Admin scripts: dry-run by default, --confirm to write (see scripts/_guard.ts); applied one-offs live in scripts/archive/
src/instrumentation.ts Structured server error logging (onRequestError)
docs/                  Feature docs (e.g. docs/hydroponics.md)
Artwork/               Source art, about 98 MB. Not used by the app or the build; excluded from Vercel via .vercelignore
```

`src/proxy.ts` is what earlier Next.js versions called middleware. Next.js 16 renamed the file convention, and with a `src/` layout it must sit next to `app/`.

Game rules every change must keep (guarded balance writes, HKT days, server RNG, route checklist) are in [AGENTS.md](AGENTS.md#game-invariants). Hydroponics Bay is documented in [docs/hydroponics.md](docs/hydroponics.md).

## Ops

**Deploy.** Merging to `main` deploys to production on Vercel. Other branches get Vercel preview deployments (Vercel's default for Git-connected projects).

**Rollback.** In the Vercel dashboard, open Deployments, pick the last good production deployment and use Instant Rollback. It swaps traffic immediately without a rebuild. Then revert the bad commit on `main`, otherwise the next merge redeploys it. Schema changes are applied with `prisma db push` and are not rolled back by this.

**Health check.** `GET /api/health` is public, uncached, and returns `{ "ok": true, "db": "ok", "version": "<commit sha>" }`. It runs `SELECT 1` with a 2 s timeout; when the database is down or slow it answers 503 with `db: "error"` or `db: "timeout"`. Point an uptime monitor at `https://www.bureau21.io/api/health`, and use `version` to confirm which commit is live.

**Errors.** Every server error caught by Next.js is logged by `src/instrumentation.ts` as one JSON line (`"event":"request_error"`, route, method, digest, message, commit) in the Vercel runtime logs. The "Fault reference" shown on the error pages is the `digest`, so search the logs for it. No query strings, headers or cookies are logged. To add Sentry later, capture in `onRequestError` next to the log call.

**Making an admin.** There is no sign-up path to admin. Promote the first admin directly in the database (Neon SQL editor):

```sql
UPDATE "User" SET role = 'admin' WHERE email = 'you@example.com';
```

The role is re-read from the database on every session check, so it applies on the next page load without signing out. After that, admins can promote or demote other users from `/admin` (`PATCH /api/admin/users/:userId/role`). Admins cannot remove their own role, and suspension never applies to admins (demote first).
