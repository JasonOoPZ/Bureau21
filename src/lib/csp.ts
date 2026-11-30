/**
 * Content-Security-Policy for page responses, built per request by
 * src/proxy.ts. Pure: no Node or Next imports (Web Crypto only).
 *
 * ENFORCED:
 *  - script-src: nonce + 'strict-dynamic'. Next reads the nonce from the
 *    request's CSP header and stamps it on its bootstrap/inline scripts; the
 *    chunks those load are trusted through 'strict-dynamic'. No
 *    'unsafe-inline' for scripts any more, which is the XSS-relevant part.
 *  - style-src keeps 'unsafe-inline': React `style={{}}` props, the landing's
 *    `motion` animations and next/image all write style attributes, which a
 *    nonce cannot cover.
 *  - img: /public plus Google profile pictures. fonts: next/font self-hosts.
 *  - form-action: Google OAuth. frame-ancestors/base-uri/object-src locked.
 *
 * REPORT-ONLY (logs to the console, blocks nothing): the same policy with
 * nonce-only styles, to measure what moving off 'unsafe-inline' styles breaks.
 */

const GOOGLE_AVATARS = "https://lh3.googleusercontent.com";
const GOOGLE_OAUTH = "https://accounts.google.com";

export interface CspHeaders {
  enforce: string;
  reportOnly: string;
}

export function buildCsp(nonce: string, isDev: boolean): CspHeaders {
  const scriptSrc = `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`;
  const shared = [
    "default-src 'self'",
    scriptSrc,
    `img-src 'self' data: blob: ${GOOGLE_AVATARS}`,
    "font-src 'self' data:",
    `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
    `form-action 'self' ${GOOGLE_OAUTH}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
  ];

  return {
    enforce: [...shared, "style-src 'self' 'unsafe-inline'"].join("; "),
    // Dev HMR injects styles without a nonce; trial the strict style rule in prod only.
    reportOnly: [...shared, isDev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`].join("; "),
  };
}

/** 128 random bits, base64. Fresh per request. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
