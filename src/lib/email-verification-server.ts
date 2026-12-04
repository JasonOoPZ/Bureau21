import { randomBytes } from "crypto";
import { Resend } from "resend";
import {
  EMAIL_VERIFY_MAX_ACTIVE_TOKENS,
  EMAIL_VERIFY_TOKEN_TTL_MS,
  buildVerifyEmailUrl,
  hashVerificationToken,
  isEmailVerified,
  userIdFromVerifyIdentifier,
  verifyIdentifier,
} from "@/lib/email-verification";
import { prisma } from "@/lib/prisma";
import { invalidateStanding } from "@/lib/standing";

/**
 * Database + mail side of email verification. Same pattern as password reset:
 * a random 32-byte token, only its sha256 stored, a TTL, and a cap on live
 * links per account instead of cancelling older ones.
 */

export type IssueResult = "sent" | "already_verified" | "too_many_active" | "no_email";

async function sendVerificationEmail(email: string, verifyUrl: string): Promise<void> {
  const resendApiKey = process.env.RESEND_API_KEY;
  const resendFromEmail = process.env.RESEND_FROM_EMAIL;

  if (!resendApiKey || !resendFromEmail) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`\n[Bureau 21] Email verification link for ${email}:\n${verifyUrl}\n`);
    } else {
      console.error("[email-verification] RESEND_API_KEY / RESEND_FROM_EMAIL missing; link not sent");
    }
    return;
  }

  const resend = new Resend(resendApiKey);
  await resend.emails.send({
    from: resendFromEmail,
    to: email,
    subject: "Confirm your Bureau 21 email",
    text: `Confirm this address for your Bureau 21 pilot: ${verifyUrl}\n\nThe link works for 24 hours. If you did not create an account, ignore this email.`,
    html: `<p>Confirm this address for your Bureau 21 pilot.</p><p><a href="${verifyUrl}">Confirm my email</a></p><p>The link works for 24 hours. If you did not create an account, ignore this email.</p>`,
  });
}

/** Create a verification link for the user and mail it. Never throws on mail failure. */
export async function issueEmailVerification(userId: string): Promise<IssueResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, emailVerified: true, createdAt: true },
  });
  if (!user?.email) return "no_email";
  if (isEmailVerified(user)) return "already_verified";

  const identifier = verifyIdentifier(userId);
  const now = new Date();
  await prisma.verificationToken.deleteMany({ where: { identifier, expires: { lt: now } } });
  const active = await prisma.verificationToken.count({ where: { identifier, expires: { gte: now } } });
  if (active >= EMAIL_VERIFY_MAX_ACTIVE_TOKENS) return "too_many_active";

  const rawToken = randomBytes(32).toString("hex");
  await prisma.verificationToken.create({
    data: {
      identifier,
      token: hashVerificationToken(rawToken),
      expires: new Date(now.getTime() + EMAIL_VERIFY_TOKEN_TTL_MS),
    },
  });

  const verifyUrl = buildVerifyEmailUrl(process.env.NEXTAUTH_URL ?? "", rawToken);
  try {
    await sendVerificationEmail(user.email, verifyUrl);
  } catch (error) {
    console.error("[email-verification] failed to send verification email", { userId, error });
  }
  return "sent";
}

/**
 * Consume a link. Deleting the row by hash IS the check, so a link works once
 * even under parallel requests. Returns the verified user's id, or null.
 */
export async function confirmEmailVerification(rawToken: string): Promise<string | null> {
  const token = hashVerificationToken(rawToken);

  const userId = await prisma.$transaction(async (tx) => {
    const row = await tx.verificationToken.findUnique({ where: { token }, select: { identifier: true } });
    const owner = row ? userIdFromVerifyIdentifier(row.identifier) : null;
    if (!row || !owner) return null;

    const used = await tx.verificationToken.deleteMany({
      where: { token, identifier: row.identifier, expires: { gt: new Date() } },
    });
    if (used.count !== 1) return null;

    await tx.user.updateMany({ where: { id: owner, emailVerified: null }, data: { emailVerified: new Date() } });
    await tx.verificationToken.deleteMany({ where: { identifier: row.identifier } });
    return owner;
  });

  if (userId) invalidateStanding(userId);
  return userId;
}

/** Authoritative check for value-moving actions (reads the DB, not the JWT). */
export async function hasVerifiedEmail(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerified: true, createdAt: true },
  });
  return user ? isEmailVerified(user) : false;
}

/** Google and other OAuth providers prove the address; record it once. */
export async function markEmailVerified(userId: string): Promise<void> {
  await prisma.user.updateMany({ where: { id: userId, emailVerified: null }, data: { emailVerified: new Date() } });
  invalidateStanding(userId);
}

export const PVP_UNVERIFIED_MESSAGE =
  "Verify your email before attacking other pilots. Check your inbox or resend the link from the banner.";

export const EMAIL_UNVERIFIED_MESSAGE =
  "Verify your email before sending credits to another pilot. Check your inbox or resend the link from the banner.";
