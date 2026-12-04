/*
 * Content-Security-Policy is NOT set here: it needs a fresh nonce per request,
 * so src/proxy.ts builds it (src/lib/csp.ts) for every page response. API
 * routes and static files are outside the proxy matcher and serve JSON or
 * assets, where a CSP has nothing to protect.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  // Ignored by browsers over plain http, so local dev is unaffected.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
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
