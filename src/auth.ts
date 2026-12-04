import { type NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { isAccessBlocked, passwordFingerprint } from "@/lib/access";
import { claimAvailableCallsign } from "@/lib/callsign";
import { economyTx } from "@/lib/economy";
import { isEmailVerified } from "@/lib/email-verification";
import { markEmailVerified } from "@/lib/email-verification-server";
import { prisma } from "@/lib/prisma";
import { clientIp } from "@/lib/client-ip";
import { isRateLimited, recordRateLimitHit } from "@/lib/rate-limit";
import { defaultStarterCharacter } from "@/lib/starter-characters";
import {
  getCachedStanding,
  needsStandingRead,
  setCachedStanding,
  type StandingSnapshot,
} from "@/lib/standing";
import { starterGearItems } from "@/lib/starter-gear";
import { generateWalletAddress } from "@/lib/wallet";

/** Failed credential sign-ins allowed per window before the key is locked. */
const LOGIN_WINDOW_MS = 15 * 60_000;
const LOGIN_MAX_FAILURES_PER_IP_EMAIL = 8;
const LOGIN_MAX_FAILURES_PER_IP = 40;
const LOGIN_RATE_LIMIT_ERROR = "TooManyAttempts";

/**
 * A cost-12 bcrypt hash (same cost as real accounts) of a throwaway string.
 * Unknown emails are compared against it so a failed sign-in takes as long
 * whether or not the account exists, closing the email-enumeration timing
 * side channel. Not a credential: nothing can sign in with it.
 */
const TIMING_DUMMY_HASH = "$2b$12$G22ZmnPuiIp3faRWKq1lFOdDveNwE1wKzCaUYMJAajcM.DKdOoL.O";

/**
 * With no trustworthy IP only the per-email key applies (an attacker can then
 * lock one account for the window, but never every unidentified caller at once).
 */
function loginLimitKeys(ip: string | null, email: string) {
  if (!ip) return [{ key: `login:no-ip-email:${email}`, max: LOGIN_MAX_FAILURES_PER_IP_EMAIL }];
  return [
    { key: `login:ip-email:${ip}:${email}`, max: LOGIN_MAX_FAILURES_PER_IP_EMAIL },
    { key: `login:ip:${ip}`, max: LOGIN_MAX_FAILURES_PER_IP },
  ];
}

async function isLoginLocked(ip: string | null, email: string): Promise<boolean> {
  try {
    const states = await Promise.all(
      loginLimitKeys(ip, email).map(({ key, max }) => isRateLimited(key, max, LOGIN_WINDOW_MS))
    );
    return states.some((state) => state.limited);
  } catch (error) {
    // Limiter storage down: do not take sign-in down with it.
    console.error("[auth] login rate-limit check failed", error);
    return false;
  }
}

async function recordLoginFailure(ip: string | null, email: string): Promise<void> {
  try {
    await Promise.all(loginLimitKeys(ip, email).map(({ key }) => recordRateLimitHit(key, LOGIN_WINDOW_MS)));
  } catch (error) {
    console.error("[auth] could not record failed login", error);
  }
}

/**
 * First OAuth sign-in: give the new user a pilot with a unique, legal
 * callsign straight away. Without this the pilot is created lazily from the
 * raw Google display name, which can collide with an existing callsign.
 */
async function provisionPilot(userId: string, displayName: string | null | undefined): Promise<void> {
  await economyTx(async (tx) => {
    const existing = await tx.pilotState.findUnique({ where: { userId }, select: { id: true } });
    if (existing) return;

    const callsign = await claimAvailableCallsign(tx, displayName, userId);
    await tx.user.update({ where: { id: userId }, data: { name: callsign } });
    await tx.pilotState.create({
      data: {
        userId,
        callsign,
        characterSlug: defaultStarterCharacter,
        appearanceNeedsSetup: true,
        inventory: { create: starterGearItems() },
      },
    });
  });
}

/** Read a user's standing from the database and cache it. Null if the user is gone. */
async function readStanding(userId: string, now: number): Promise<StandingSnapshot | null> {
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      role: true,
      suspended: true,
      hashedPassword: true,
      emailVerified: true,
      createdAt: true,
    },
  });
  if (!dbUser) return null;

  const snapshot: StandingSnapshot = {
    name: dbUser.name,
    role: dbUser.role,
    blocked: isAccessBlocked(dbUser),
    fingerprint: passwordFingerprint(dbUser.hashedPassword),
    emailVerified: isEmailVerified(dbUser),
    checkedAt: now,
  };
  setCachedStanding(userId, snapshot);
  return snapshot;
}

const providers: Array<ReturnType<typeof Credentials> | ReturnType<typeof Google>> = [
  Credentials({
    name: "Credentials",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials, req) {
      const email = credentials?.email?.trim();
      const password = credentials?.password;

      if (!email || !password) {
        return null;
      }

      const ip = clientIp(req?.headers);
      const limiterEmail = email.toLowerCase();
      if (await isLoginLocked(ip, limiterEmail)) {
        throw new Error(LOGIN_RATE_LIMIT_ERROR);
      }

      const user = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          hashedPassword: true,
          suspended: true,
          role: true,
        },
      });

      // Only failures count against the limit, so a real user is never
      // throttled by their own successful sign-ins.
      if (!user?.hashedPassword) {
        await bcrypt.compare(password, TIMING_DUMMY_HASH);
        await recordLoginFailure(ip, limiterEmail);
        return null;
      }

      const isValid = await bcrypt.compare(password, user.hashedPassword);

      if (!isValid) {
        await recordLoginFailure(ip, limiterEmail);
        return null;
      }

      if (isAccessBlocked(user)) {
        return null;
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
      };
    },
  }),
];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers,
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/",
  },
  callbacks: {
    async signIn({ user, account }) {
      if (!user?.id) {
        return false;
      }

      if (account?.provider === "google" || account?.provider === "credentials") {
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
          select: { suspended: true, role: true, walletAddress: true },
        });

        if (dbUser && isAccessBlocked(dbUser)) {
          return false;
        }

        if (!dbUser?.walletAddress) {
          try {
            const walletAddress = await generateWalletAddress();
            await prisma.user.update({
              where: { id: user.id },
              data: { walletAddress },
            });
          } catch (error) {
            // Wallet generation is non-critical; don't block sign-in.
            console.error("[auth] wallet backfill failed at sign-in", { userId: user.id, error });
          }
        }
      }

      return true;
    },
    /*
     * Runs on EVERY getServerSession() / useSession() call, not only at
     * sign-in (next-auth v4 core/routes/session.js calls callbacks.jwt for each
     * session read with the JWT strategy). This is the central place where an
     * account's standing is checked: a suspension, deletion or password change
     * ends the session.
     *
     * The user row is re-read at most once per STANDING_TTL_MS (60s) per user
     * (see src/lib/standing.ts). A suspension or password change made on
     * another server instance can take up to 60s to bite; one made on this
     * instance applies at once (invalidateStanding). Sign-in always reads.
     */
    async jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
      }

      if (!token.sub) {
        return token;
      }

      const now = Date.now();
      const isSignIn = Boolean(user);
      if (!needsStandingRead(token, isSignIn, now)) {
        return token;
      }

      const cached = isSignIn ? null : getCachedStanding(token.sub, now);
      const standing = cached ?? (await readStanding(token.sub, now));

      if (!standing) {
        token.role = "player";
        token.suspended = false;
        token.revoked = true;
        token.standingCheckedAt = now;
        return token;
      }

      // Stamp at sign-in. Tokens issued before this field existed adopt the
      // current fingerprint the first time they are seen.
      if (isSignIn || token.pwv === undefined) {
        token.pwv = standing.fingerprint;
      }

      // The callsign can change (settings, appearance); never show a stale one.
      token.name = standing.name;
      token.role = standing.role;
      token.suspended = standing.blocked;
      token.revoked = token.pwv !== standing.fingerprint;
      token.emailVerified = standing.emailVerified;
      token.standingCheckedAt = standing.checkedAt;

      return token;
    },
    async session({ session, token }) {
      // An empty session makes getServerSession() return null and useSession()
      // report "unauthenticated", so every existing `session?.user?.id` check
      // in the API routes and pages rejects the caller.
      if (!token.sub || token.suspended || token.revoked) {
        return {} as typeof session;
      }

      if (session.user) {
        session.user.id = token.sub;
        session.user.name = token.name;
        session.user.role = token.role ?? "player";
        session.user.suspended = false;
        // Tokens from before this field existed pick it up at the next
        // standing read (within 60s); until then no banner is shown.
        session.user.emailVerified = token.emailVerified ?? true;
      }

      return session;
    },
  },
  events: {
    // Only the adapter (OAuth sign-up) fires this; credential sign-ups are
    // created by /api/auth/register. Google has already proven the address,
    // and this runs before the first jwt callback, so no banner flashes.
    async createUser({ user }) {
      try {
        await markEmailVerified(user.id);
      } catch (error) {
        console.error("[auth] could not mark OAuth email verified", { userId: user.id, error });
      }
      try {
        await provisionPilot(user.id, user.name);
      } catch (error) {
        // Non-fatal: the pilot is then created lazily on first game request.
        console.error("[auth] could not provision pilot for new user", error);
      }
    },
    // Existing Google users (e.g. created between the cutoff and this deploy).
    async signIn({ user, account }) {
      if (account?.provider !== "google" || !user?.id) return;
      try {
        await markEmailVerified(user.id);
      } catch (error) {
        console.error("[auth] could not mark OAuth email verified", { userId: user.id, error });
      }
    },
  },
  logger: {
    error(code, metadata) {
      console.error("[next-auth][error]", code, JSON.stringify(metadata, null, 2));
    },
  },
};
