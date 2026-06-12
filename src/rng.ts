/**
 * Seedable random number generator (sfc32). vpype uses numpy's RNG seeded via
 * the CLI's -s/--seed option; exact sequence parity with numpy is impossible,
 * but seeded runs of vpype-js are reproducible.
 */

type Rng = () => number;

function sfc32(a: number, b: number, c: number, d: number): Rng {
  return () => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

function seeded(seed: number): Rng {
  // splitmix-style seed expansion into four sfc32 state words
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x9e3779b9) | 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return (z ^ (z >>> 15)) >>> 0;
  };
  const rng = sfc32(next(), next(), next(), next());
  for (let i = 0; i < 12; i++) rng(); // discard warm-up values
  return rng;
}

let _rng: Rng = seeded((Math.random() * 0xffffffff) >>> 0);

/** Seed the global RNG (equivalent of vpype's -s/--seed). */
export function setSeed(seed: number): void {
  _rng = seeded(seed);
}

/** Uniform float in [0, 1). */
export function random(): number {
  return _rng();
}

/** Uniform integer in [0, maxExclusive). */
export function randInt(maxExclusive: number): number {
  return Math.floor(_rng() * maxExclusive);
}

/** Uniform float in [min, max). */
export function uniform(min: number, max: number): number {
  return min + _rng() * (max - min);
}

/** In-place Fisher-Yates shuffle. */
export function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}
