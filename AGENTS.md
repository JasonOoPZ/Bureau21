<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Game invariants

Rules every route and lib change must keep. Reviewers should block on any of these.

- **Balances change only through guarded deltas.** Use `guardedPilotUpdate` (one conditional write, guard in the SQL `WHERE`) or `economyTx` for multi-step operations (`src/lib/economy.ts`). Write `{ increment }` / `{ decrement }`, never an absolute balance computed from a row read earlier in the request: concurrent requests would overwrite each other. Claims (yield, rewards, collections) are compare-and-swap on the marker they were computed from, so only one parallel request can win.
- **Int32 caps.** Money and counters are Postgres `Int` columns (max 2,147,483,647). Clamp payouts and multiplied amounts before writing; an overflow is a 500 mid-transaction, not a wrap.
- **Day boundaries are HKT.** Every daily mechanic rolls over at midnight Hong Kong time via `src/lib/hkt.ts` (`hktDayNumber`, `isSameHktDay`, `hktDayStart`). Never use `getUTCDate`, `toDateString` or `Math.floor(ms / 86_400_000)` for a game day. Fixed-term yield (`src/lib/interest.ts`) deliberately counts elapsed 24h periods instead, so it has no calendar boundary at all.
- **RNG is server-authoritative.** Outcomes (battles, casino, drops, mining, fishing) are rolled on the server; the client never sends a result, seed or roll. Treat any client-provided game state as untrusted and sanitize it (see `src/lib/hydroponics/server-sanitize.ts`).
- **Every API route: `requireUser` + zod + `rateLimit`.** Authenticate with `requireUser()` / `requireAdmin()` (`src/lib/require-user.ts`), validate the body with a zod schema, and throttle with `rateLimit` (or `durableRateLimit` for auth and anything abusable across instances). The only intended public routes are auth and `GET /api/health`.
- **Pure logic lives in `src/lib`, with unit tests.** Keep maths and rules out of route handlers so they can be tested without a database (`npm test`, `npm run test:coverage`).
