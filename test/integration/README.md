# Route integration tests

Real App Router handlers (`import { POST } from "@/app/api/..."`) against a real
Postgres with every migration in `prisma/migrations` applied. They guard the
money paths: parallel requests, compare-and-swap claims, Int32 caps, partial
unique indexes and CHECK constraints, which only a real database exercises.

```
npm run test:integration   # this suite (vitest.integration.config.mts)
npm test                   # unit suite only; never picks these up
```

## Database

Each run:

1. finds a Postgres server:
   - `TEST_DATABASE_URL`, an admin URL to a **disposable local** server
     (CI uses a `postgres:17` service container), for example
     `docker run --rm -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:17` and
     `TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres`;
   - otherwise the optional `embedded-postgres` package, if installed
     (`npm i --no-save embedded-postgres@17.12.0-beta.19`), which starts a real
     Postgres 17 from a temp directory. No Docker needed; it is not a
     dependency, so `npm ci` and deploys do not download ~60 MB of binaries;
   - otherwise every test is skipped with a message. In CI (`CI` set) a missing
     database fails the run instead.
2. builds `b21_it_template` with `prisma migrate deploy`, so whatever is in
   `prisma/migrations` at run time is what gets tested;
3. gives every test file its own database, `CREATE DATABASE ... TEMPLATE
   b21_it_template` (milliseconds), dropped when the file finishes.

Only `localhost` servers are accepted (`B21_TEST_DB_ALLOW_REMOTE=1` overrides,
for a throwaway server only; Neon hosts are always refused), and only databases
named `b21_it_*` are ever dropped. A developer's `DATABASE_URL` is never read.

### Why not PGlite

PGlite runs all three migrations (checked: partial unique indexes, CHECKs and
the callsign trigger all apply). But it is one Postgres session. Prisma's
engine talks TCP, so it needs `@electric-sql/pglite-socket`, whose multiple
connections are a multiplexer over that single session. Twenty "parallel"
requests would then share or queue on one session, so row locks, `FOR UPDATE`
and concurrent unique-index races would not behave as on Neon. Those races are
exactly what this suite exists to test, so it uses a real server.

## Writing a test

```ts
import { POST } from "@/app/api/game/pawn-shop/route";
import { call, createItem, createPlayer, describeDb, parallel, signIn, statusCounts } from "./harness";

describeDb("pawn shop", () => {
  it("pays once", async () => {
    const { pilot, session } = await createPlayer({ credits: 1_000 });
    signIn(session);
    const item = await createItem(pilot.id, { name: "Stun Rod MK-I" });

    const results = await parallel(20, () => call(POST, { body: { itemId: item.id } }));

    expect(statusCounts(results)[200]).toBe(1);
    // ...assert database state, not just status codes
  });
});
```

- **Auth**: `next-auth`'s `getServerSession` is mocked in `setup/per-file.ts`
  (the module boundary); `requireUser` runs its real code. `signIn(user)` sets
  the session for a test, `asUser(user, fn)` scopes one to a call chain so
  parallel requests can come from different users. No session means 401.
- **Requests**: `call(handler, { method, body, rawBody, headers })` builds a
  `Request`, calls the handler and parses the JSON. `parallel(n, fn)` starts
  `n` calls before awaiting any.
- **Factories**: `createUser`, `createPilot`, `createPlayer` (both, plus a
  session), `createItem`, `reloadPilot`, `daysAgo`. Users are email-verified and
  pilots have no pending regen unless overridden.
- **SQL scripts**: `runSqlFile("docs/sql/x.sql")` runs a hand-written script
  with `prisma db execute`, BEGIN/COMMIT included.
- In-memory rate limits are per test file (modules are isolated per file). A
  test that needs many requests from one user can mock `rateLimit` for its
  file (see `casino.int.test.ts`).
- Files run two at a time; each database pool allows 25 connections so 20
  parallel transactions are not serialised by the pool.
