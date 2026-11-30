import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { buildCsp, generateNonce } from "@/lib/csp";

const APEX_HOST = "bureau21.io";
const CANONICAL_HOST = "www.bureau21.io";
const SIGN_IN_PATH = "/";
const AUTH_PATHS = ["/lobby", "/admin"];

function needsAuth(pathname: string): boolean {
  return AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

// Next.js 16 renamed the `middleware` file convention to `proxy`. With a
// `src/` layout this file must live at `src/proxy.ts` (next to `app/`); a
// copy at the repo root is silently ignored.
export async function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";

  // Redirect the apex domain to www in production. Only the apex host is
  // redirected, so the canonical host can never bounce back.
  if (host === APEX_HOST) {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.host = CANONICAL_HOST;
    url.port = "";
    return NextResponse.redirect(url, 301);
  }

  // Optimistic gate for /lobby and /admin: a NextAuth JWT must be present.
  // The pages still do their own session and role checks. The sign-in page
  // ("/") is not in AUTH_PATHS, so this redirect cannot loop.
  const { pathname, search } = request.nextUrl;

  if (needsAuth(pathname)) {
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
    // `suspended` / `revoked` are refreshed into the cookie whenever the
    // client reads /api/auth/session. This is only an early redirect: pages
    // and API routes still do the authoritative per-request check.
    if (!token || token.suspended || token.revoked) {
      const signInUrl = new URL(SIGN_IN_PATH, request.url);
      signInUrl.searchParams.set("callbackUrl", pathname + search);
      return NextResponse.redirect(signInUrl);
    }
  }

  return withCsp(request);
}

/**
 * Per-request nonce CSP (see src/lib/csp.ts). Next 16 reads the nonce from
 * the CSP header on the REQUEST and stamps it on its own scripts, so the
 * header goes on both the forwarded request and the response. Every page is
 * already dynamic (the root layout reads cookies), so there is no static
 * HTML that would be served without the nonce.
 */
function withCsp(request: NextRequest): NextResponse {
  const nonce = generateNonce();
  const { enforce, reportOnly } = buildCsp(nonce, process.env.NODE_ENV === "development");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", enforce);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", enforce);
  response.headers.set("Content-Security-Policy-Report-Only", reportOnly);
  return response;
}

export const config = {
  // Skip API routes, Next internals, and static files served from /public.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon\.ico|.*\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|css|js|map|txt|xml|woff|woff2)$).*)",
  ],
};
