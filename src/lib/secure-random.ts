/**
 * Cryptographically secure randomness for anything players can wager on or
 * farm (casino games, loot, packs). Math.random is a fast PRNG whose state
 * can be recovered from enough outputs, so it must never decide a payout.
 *
 * Uses Web Crypto (`globalThis.crypto.getRandomValues`), which exists in
 * Node 20+ and every browser, so modules shared with client code can import
 * this without pulling in `node:crypto`.
 */

/** A source of uniform floats in [0, 1). Injected by functions that need to be testable. */
export type Rng = () => number;

const UINT32_RANGE = 0x1_0000_0000;
const TWO_POW_26 = 0x400_0000;
const TWO_POW_53 = 2 ** 53;

function randomUint32Pair(): Uint32Array {
  const buf = new Uint32Array(2);
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

/** Uniform float in [0, 1) with the full 53 bits of double precision. */
export function secureRandom(): number {
  const [a, b] = randomUint32Pair();
  // 27 high bits from `a`, 26 from `b`: the same construction V8 uses.
  return ((a >>> 5) * TWO_POW_26 + (b >>> 6)) / TWO_POW_53;
}

/**
 * Uniform integer in [min, max], both ends inclusive. Rejection sampling, so
 * there is no modulo bias.
 */
export function secureInt(min: number, max: number): number {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min) {
    throw new RangeError(`secureInt: invalid range [${min}, ${max}]`);
  }
  const span = max - min + 1;
  if (span > UINT32_RANGE) throw new RangeError("secureInt: range wider than 2^32");
  if (span === 1) return min;

  const limit = UINT32_RANGE - (UINT32_RANGE % span);
  const buf = new Uint32Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) return min + (buf[0] % span);
  }
}

/** Uniformly pick one element. */
export function securePick<T>(items: readonly T[], rng: Rng = secureRandom): T {
  if (items.length === 0) throw new RangeError("securePick: empty list");
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
}
