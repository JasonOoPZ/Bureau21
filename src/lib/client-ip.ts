import { isIP } from "node:net";

/**
 * Client IP for rate-limit keys. Pure: no database or Next imports.
 *
 * Header trust:
 *  - On Vercel, `x-vercel-forwarded-for`, `x-real-ip` and `x-forwarded-for`
 *    are all written by the platform edge, which overwrites (does not append
 *    to) whatever the client sent. `x-vercel-forwarded-for` is read first
 *    because it is Vercel-specific and survives an extra proxy in front.
 *  - Anywhere else every one of these headers is client-controlled unless a
 *    trusted proxy sets them. Next 16 no longer exposes `request.ip`, so
 *    there is nothing better to read; deploy behind a proxy that overwrites
 *    `x-real-ip` if this ever runs off Vercel.
 *
 * Returns null when no header holds a valid address. Callers must then SKIP
 * their IP-scoped limits (keeping email/account-scoped ones) rather than
 * pooling every such caller into one shared "unknown" bucket, which would let
 * a single attacker exhaust it and lock everyone else out.
 */

const IP_HEADERS = ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"] as const;
/** Longest legal textual IPv6 address (with an embedded IPv4 tail). */
const MAX_IP_LENGTH = 45;
const IPV4_MAPPED_PREFIX = "::ffff:";
const IPV6_GROUPS = 8;
/** Groups kept when bucketing IPv6: a /64 is what one subscriber is handed. */
const IPV6_PREFIX_GROUPS = 4;

type HeaderSource = Headers | Record<string, string | string[] | undefined> | undefined | null;

function readHeader(headers: HeaderSource, name: string): string | undefined {
  if (!headers) return undefined;
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(name) ?? undefined;
  const value = (headers as Record<string, string | string[] | undefined>)[name];
  return Array.isArray(value) ? value[0] : value;
}

/** Expand `::` shorthand into the full eight groups (lower case, no leading zeros). */
function expandIpv6(address: string): string[] {
  const [head, tail] = address.toLowerCase().split("::");
  const headGroups = head ? head.split(":") : [];
  if (tail === undefined) return headGroups.map((g) => parseInt(g, 16).toString(16));
  const tailGroups = tail ? tail.split(":") : [];
  const zeros = Array(IPV6_GROUPS - headGroups.length - tailGroups.length).fill("0");
  return [...headGroups, ...zeros, ...tailGroups].map((g) => parseInt(g, 16).toString(16));
}

/**
 * Validate and canonicalise one address. IPv4-mapped IPv6 becomes plain IPv4.
 * Other IPv6 is reduced to its /64, because a single host usually controls a
 * whole /64 and could otherwise rotate through 2^64 rate-limit keys.
 */
export function normalizeIp(raw: string): string | null {
  const value = raw.trim();
  if (!value || value.length > MAX_IP_LENGTH) return null;

  const lower = value.toLowerCase();
  if (lower.startsWith(IPV4_MAPPED_PREFIX) && isIP(lower.slice(IPV4_MAPPED_PREFIX.length)) === 4) {
    return lower.slice(IPV4_MAPPED_PREFIX.length);
  }

  const version = isIP(value);
  if (version === 4) return value;
  if (version !== 6) return null;
  if (value.includes(".")) return lower; // other embedded-IPv4 forms: rare, keep whole

  return `${expandIpv6(value).slice(0, IPV6_PREFIX_GROUPS).join(":")}::/64`;
}

export function clientIp(headers: HeaderSource): string | null {
  for (const name of IP_HEADERS) {
    const first = readHeader(headers, name)?.split(",")[0];
    if (!first) continue;
    const ip = normalizeIp(first);
    if (ip) return ip;
  }
  return null;
}
