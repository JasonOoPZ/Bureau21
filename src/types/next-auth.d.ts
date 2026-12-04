import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      suspended: boolean;
      /** Banner hint only (refreshed with standing, <=60s stale). Transfers re-check the DB. */
      emailVerified: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: string;
    suspended?: boolean;
    /** Account deleted, or password changed since this token was issued. */
    revoked?: boolean;
    /** Fingerprint of the password hash at sign-in. */
    pwv?: string;
    /** Epoch ms of the last database read of the account's standing. */
    standingCheckedAt?: number;
    /** isEmailVerified() at the last standing read. */
    emailVerified?: boolean;
  }
}
