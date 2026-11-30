import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { confirmEmailVerification } from "@/lib/email-verification-server";
import { durableRateLimit, tooManyRequests } from "@/lib/rate-limit";

const VERIFY_WINDOW_MS = 15 * 60_000;
const VERIFY_MAX_PER_IP = 20;

const schema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
});

/**
 * POST { token } -> marks the link owner's email as verified.
 * No session needed: the link may be opened in another browser. The token is
 * 256 bits of randomness, so the IP limit is only there to cap load.
 */
export async function POST(request: Request) {
  const ip = clientIp(request.headers);
  if (ip) {
    const limit = await durableRateLimit(`verify-email:ip:${ip}`, VERIFY_MAX_PER_IP, VERIFY_WINDOW_MS);
    if (limit.limited) return tooManyRequests("Too many attempts. Try again later.", limit.retryAfterMs);
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid or expired link." }, { status: 400 });
  }

  try {
    const userId = await confirmEmailVerification(parsed.data.token);
    if (!userId) {
      return NextResponse.json(
        { error: "Invalid or expired link. Sign in and resend it from the banner." },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[verify-email] confirmation failed", error);
    return NextResponse.json({ error: "Could not verify your email. Try again." }, { status: 500 });
  }
}
