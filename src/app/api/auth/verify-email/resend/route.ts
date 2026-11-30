import { NextResponse } from "next/server";
import { EMAIL_VERIFY_RESEND_MAX_PER_HOUR, EMAIL_VERIFY_RESEND_WINDOW_MS } from "@/lib/email-verification";
import { issueEmailVerification } from "@/lib/email-verification-server";
import { durableRateLimit, tooManyRequests } from "@/lib/rate-limit";
import { requireUser } from "@/lib/require-user";

/** POST -> email a fresh verification link to the signed-in user's address. */
export async function POST() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const limit = await durableRateLimit(
    `verify-email:resend:${auth.userId}`,
    EMAIL_VERIFY_RESEND_MAX_PER_HOUR,
    EMAIL_VERIFY_RESEND_WINDOW_MS
  );
  if (limit.limited) {
    return tooManyRequests("You already asked for a few links. Check your inbox or try again later.", limit.retryAfterMs);
  }

  try {
    const result = await issueEmailVerification(auth.userId);
    if (result === "already_verified") return NextResponse.json({ ok: true, alreadyVerified: true });
    if (result === "no_email") {
      return NextResponse.json({ error: "This account has no email address." }, { status: 400 });
    }
    // "too_many_active" also answers ok: working links are already in the inbox.
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[verify-email] resend failed", { userId: auth.userId, error });
    return NextResponse.json({ error: "Could not send the link. Try again later." }, { status: 500 });
  }
}
