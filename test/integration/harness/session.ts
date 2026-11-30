import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The session `getServerSession` returns in integration tests. The per-file
 * setup mocks `next-auth`'s `getServerSession` (the module boundary) to read
 * it, so `requireUser` / `requireAdmin` run their real code.
 *
 * `signIn(user)` sets the default for the test; `asUser(user, fn)` scopes a
 * different user to one async call chain, so parallel requests from several
 * users can run at once.
 */

export interface SessionUser {
  id: string;
  name?: string | null;
  role?: string;
  suspended?: boolean;
}

export interface TestSession {
  user: { id: string; name: string | null; role: string; suspended: boolean };
  expires: string;
}

const scoped = new AsyncLocalStorage<TestSession | null>();
let current: TestSession | null = null;

function toSession(user: SessionUser): TestSession {
  return {
    user: {
      id: user.id,
      name: user.name ?? null,
      role: user.role ?? "player",
      suspended: user.suspended ?? false,
    },
    expires: new Date(Date.now() + 60 * 60_000).toISOString(),
  };
}

export function signIn(user: SessionUser): void {
  current = toSession(user);
}

export function signOut(): void {
  current = null;
}

export function asUser<T>(user: SessionUser | null, fn: () => Promise<T>): Promise<T> {
  return scoped.run(user ? toSession(user) : null, fn);
}

/** What the mocked getServerSession resolves to. */
export function currentSession(): TestSession | null {
  const store = scoped.getStore();
  return store === undefined ? current : store;
}
