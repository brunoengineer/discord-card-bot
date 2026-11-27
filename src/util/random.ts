import { randomInt } from 'node:crypto';

/** Random integer in [min, max] inclusive. Swappable for deterministic tests. */
export type Rng = (min: number, max: number) => number;

export const cryptoRng: Rng = (min, max) => randomInt(min, max + 1);

export function pick<T>(items: readonly T[], rng: Rng = cryptoRng): T {
  if (items.length === 0) throw new Error('pick() from empty list');
  return items[rng(0, items.length - 1)] as T;
}

export function shuffle<T>(items: readonly T[], rng: Rng = cryptoRng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng(0, i);
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

/** Random float in [0, 1) from crypto. */
export function chance(rng: Rng = cryptoRng): number {
  return rng(0, 999_999) / 1_000_000;
}
