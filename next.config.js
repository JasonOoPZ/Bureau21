const isDev = process.env.NODE_ENV !== "production";

/*
 * Content-Security-Policy is shipped in REPORT-ONLY mode: it blocks nothing,
 * browsers just log violations to the console. Tighten it and switch the
 * header name to `Content-Security-Policy` once the console stays clean.
 *
 * External hosts were audited from the source:
 *  - Fonts: next/font/google self-hosts Orbitron and Space Grotesk at build
 *    time, so no fonts.googleapis.com / fonts.gstatic.com at runtime.
 *  - Images: everything is served from /public. Google profile pictures
 *    (lh3.googleusercontent.com) are allowed in case User.image is rendered.
 *  - Google OAuth is a top-level form POST + redirect, hence form-action.
 *  - thirdweb: only <ThirdwebProvider> is mounted today; its API hosts are
 *    allowed so wiring up a wallet button does not start with CSP noise.
 *  - 'unsafe-inline' is required by Next's inline bootstrap scripts until
 *    nonces are wired through middleware; 'unsafe-eval' is dev-only (HMR).
 */
const cspReportOnly = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://lh3.googleusercontent.com",
  "font-src 'self' data:",
  `connect-src 'self' https://*.thirdweb.com${isDev ? " ws: wss:" : ""}`,
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  // Ignored by browsers over plain http, so local dev is unaffected.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Content-Security-Policy-Report-Only", value: cspReportOnly },
];

/*
 * Art in /public is served with `max-age=0` by default, so every page view
 * revalidates every portrait and item icon. The file names are NOT versioned
 * (e.g. /characters/Bureau21BaseGreen.png is overwritten in place when the art
 * changes), so `immutable` + a one-year max-age would pin old art in browsers
 * for a year. Instead: fresh for a day, then served from cache for up to a
 * week while the browser revalidates in the background. Switch to
 * `public, max-age=31536000, immutable` only once the file names carry a
 * content hash or version.
 */
const ART_CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800";
const ART_PATHS = ["/characters/:path*", "/equipment/:path*", "/landing/:path*"];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...ART_PATHS.map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: ART_CACHE_CONTROL }],
      })),
    ];
  },
};

module.exports = nextConfig;
