import { NextResponse } from "next/server";
import { createHash } from "crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clientIp } from "@/lib/client-ip";
import { durableRateLimit, tooManyRequests } from "@/lib/rate-limit";
import { invalidateStanding } from "@/lib/standing";

const RESET_WINDOW_MS = 15 * 60_000;
const RESET_MAX_PER_IP = 10;
const RESET_MAX_PER_IP_EMAIL = 5;

class InvalidResetTokenError extends Error {}

const schema = z.object({
  email: z.string().trim().email().max(254),
  token: z.string().min(1),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  // No trustworthy IP: skip the IP-wide limit (the per-email one below still
  // applies) rather than pool every such caller into one shared bucket.
  const ip = clientIp(request.headers);
  if (ip) {
    const ipLimit = await durableRateLimit(`reset:ip:${ip}`, RESET_MAX_PER_IP, RESET_WINDOW_MS);
    if (ipLimit.limited) {
      return tooManyRequests("Too many attempts. Try again later.", ipLimit.retryAfterMs);
    }
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const { email, token, password } = parsed.data;

    const emailLimit = await durableRateLimit(
      `reset:ip-email:${ip ?? "no-ip"}:${email.toLowerCase()}`,
      RESET_MAX_PER_IP_EMAIL,
      RESET_WINDOW_MS
    );
    if (emailLimit.limited) {
      return tooManyRequests("Too many attempts. Try again later.", emailLimit.retryAfterMs);
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");

    // Hash before opening the transaction: bcrypt is slow and must not hold
    // a database transaction open.
    const hashedPassword = await bcrypt.hash(password, 12);

    // Consuming the token IS the check: deleting it by hash (matching email,
    // unexpired) inside the transaction means only one request can use a
    // link, even when several arrive at once. A loser rolls back untouched.
    const consumed = await prisma.$transaction(async (tx) => {
      const used = await tx.passwordResetToken.deleteMany({
        where: { tokenHash, email, expires: { gt: new Date() } },
      });
      if (used.count !== 1) throw new InvalidResetTokenError();

      // Changing hashedPassword also signs out every existing session: the
      // JWT carries a fingerprint of the old hash (see the jwt callback in
      // auth.ts). All other outstanding links for the account die too.
      // (The jwt callback re-reads it within 60s; invalidateStanding below
      // makes it immediate on this instance.)
      const changed = await tx.user.update({ where: { email }, data: { hashedPassword }, select: { id: true } });
      await tx.passwordResetToken.deleteMany({ where: { email } });
      return changed.id;
    }).catch((error: unknown) => {
      if (error instanceof InvalidResetTokenError) return null;
      throw error;
    });

    if (!consumed) {
      return NextResponse.json(
        { error: "Invalid or expired reset link. Please request a new one." },
        { status: 400 }
      );
    }

    invalidateStanding(consumed);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[reset-password] request failed", error);
    return NextResponse.json({ error: "Failed to reset password." }, { status: 500 });
  }
}
