/**
 * Poker hand evaluation for card collections.
 *
 * - evaluate5(ids)      scores exactly five cards.
 * - bestHands(ids, n)   finds the n best *distinct* 5-card hands in a collection of any size
 *                       (hands that differ only by kickers count once). It generates the best
 *                       hand for every possible "hand key" per category instead of brute-forcing
 *                       C(n,5) combinations, so it is instant even with all 52 cards.
 *                       tests/evaluator.test.ts checks it against brute force.
 */
import { card, type Card } from '../cards/deck.js';

export const CATEGORY = {
  HIGH_CARD: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  THREE_OF_A_KIND: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  FOUR_OF_A_KIND: 7,
  STRAIGHT_FLUSH: 8,
} as const;
export type Category = (typeof CATEGORY)[keyof typeof CATEGORY];

export const CATEGORY_NAME: Record<Category, string> = {
  0: 'High Card',
  1: 'Pair',
  2: 'Two Pair',
  3: 'Three of a Kind',
  4: 'Straight',
  5: 'Flush',
  6: 'Full House',
  7: 'Four of a Kind',
  8: 'Straight Flush',
};

export interface HandResult {
  /** The five card ids, ordered for display (main cards first). */
  cards: number[];
  category: Category;
  /** Values that decide ties within the category, most significant first. */
  tiebreak: number[];
  /** Single comparable number: higher is better. */
  score: number;
  /** Category + main ranks (no kickers). Two hands with the same key are "the same hand". */
  key: string;
  /** Human label, e.g. "Full House, Kings over Sevens". */
  label: string;
}

const VALUE_NAME: Record<number, string> = {
  2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight',
  9: 'Nine', 10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace',
};
const VALUE_PLURAL: Record<number, string> = {
  2: 'Twos', 3: 'Threes', 4: 'Fours', 5: 'Fives', 6: 'Sixes', 7: 'Sevens', 8: 'Eights',
  9: 'Nines', 10: 'Tens', 11: 'Jacks', 12: 'Queens', 13: 'Kings', 14: 'Aces',
};

const BASE = 15;

function computeScore(category: Category, tiebreak: number[]): number {
  let score = category;
  for (let i = 0; i < 5; i++) score = score * BASE + (tiebreak[i] ?? 0);
  return score;
}

/** High card of a straight made of these 5 distinct values, or 0 if not a straight. */
export function straightHigh(values: number[]): number {
  const v = [...new Set(values)].sort((a, b) => b - a);
  if (v.length !== 5) return 0;
  if (v[0]! - v[4]! === 4) return v[0]!;
  if (v[0] === 14 && v[1] === 5 && v[2] === 4 && v[3] === 3 && v[4] === 2) return 5; // wheel
  return 0;
}

function label(category: Category, t: number[]): string {
  const n = (v: number | undefined) => VALUE_NAME[v ?? 0] ?? '?';
  const p = (v: number | undefined) => VALUE_PLURAL[v ?? 0] ?? '?';
  switch (category) {
    case CATEGORY.STRAIGHT_FLUSH:
      return t[0] === 14 ? 'Royal Flush' : `Straight Flush, ${n(t[0])} high`;
    case CATEGORY.FOUR_OF_A_KIND:
      return `Four of a Kind, ${p(t[0])}`;
    case CATEGORY.FULL_HOUSE:
      return `Full House, ${p(t[0])} over ${p(t[1])}`;
    case CATEGORY.FLUSH:
      return `Flush, ${n(t[0])} high`;
    case CATEGORY.STRAIGHT:
      return `Straight, ${n(t[0])} high`;
    case CATEGORY.THREE_OF_A_KIND:
      return `Three of a Kind, ${p(t[0])}`;
    case CATEGORY.TWO_PAIR:
      return `Two Pair, ${p(t[0])} and ${p(t[1])}`;
    case CATEGORY.PAIR:
      return `Pair of ${p(t[0])}`;
    default:
      return `High Card, ${n(t[0])}`;
  }
}

/** Number of leading tiebreak values that form the "main" hand (the rest are kickers). */
const MAIN_PARTS: Record<Category, number> = {
  0: 1, // high card: top card
  1: 1, // pair rank
  2: 2, // both pair ranks
  3: 1, // trips rank
  4: 1, // straight high
  5: 1, // flush top card
  6: 2, // trips + pair ranks
  7: 1, // quads rank
  8: 1, // straight-flush high
};

/** Scores exactly five distinct cards. */
export function evaluate5(ids: number[]): HandResult {
  if (ids.length !== 5 || new Set(ids).size !== 5) {
    throw new Error('evaluate5 needs exactly 5 distinct cards');
  }
  const cards = ids.map(card);
  const values = cards.map((c) => c.value);
  const isFlush = cards.every((c) => c.suit === cards[0]!.suit);
  const sHigh = straightHigh(values);

  const counts = new Map<number, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  // Groups ordered by size, then by value: e.g. full house K K K 7 7 -> [[13,3],[7,2]]
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const shape = groups.map((g) => g[1]).join('');
  const groupValues = groups.map((g) => g[0]);
  const desc = [...values].sort((a, b) => b - a);

  let category: Category;
  let tiebreak: number[];
  if (sHigh && isFlush) {
    category = CATEGORY.STRAIGHT_FLUSH;
    tiebreak = [sHigh];
  } else if (shape === '41') {
    category = CATEGORY.FOUR_OF_A_KIND;
    tiebreak = groupValues;
  } else if (shape === '32') {
    category = CATEGORY.FULL_HOUSE;
    tiebreak = groupValues;
  } else if (isFlush) {
    category = CATEGORY.FLUSH;
    tiebreak = desc;
  } else if (sHigh) {
    category = CATEGORY.STRAIGHT;
    tiebreak = [sHigh];
  } else if (shape === '311') {
    category = CATEGORY.THREE_OF_A_KIND;
    tiebreak = groupValues;
  } else if (shape === '221') {
    category = CATEGORY.TWO_PAIR;
    tiebreak = groupValues;
  } else if (shape === '2111') {
    category = CATEGORY.PAIR;
    tiebreak = groupValues;
  } else {
    category = CATEGORY.HIGH_CARD;
    tiebreak = desc;
  }

  // Display order: by group, then value; a wheel shows 5-4-3-2-A.
  const order = (c: Card) => {
    if (sHigh === 5 && c.value === 14) return 1;
    return (counts.get(c.value) ?? 0) * 100 + c.value;
  };
  const sorted = [...cards].sort((a, b) => order(b) - order(a));

  return {
    cards: sorted.map((c) => c.id),
    category,
    tiebreak,
    score: computeScore(category, tiebreak),
    key: `${category}:${tiebreak.slice(0, MAIN_PARTS[category]).join(',')}`,
    label: label(category, tiebreak),
  };
}

/** Lexicographic combinations of k items (keeps input order). */
function* combinations<T>(items: readonly T[], k: number, start = 0, acc: T[] = []): Generator<T[]> {
  if (acc.length === k) {
    yield [...acc];
    return;
  }
  for (let i = start; i <= items.length - (k - acc.length); i++) {
    acc.push(items[i]!);
    yield* combinations(items, k, i + 1, acc);
    acc.pop();
  }
}

/** One card per group, avoiding "all the same suit" when possible. Null if a flush is unavoidable. */
function pickNonFlush(groups: Card[][]): Card[] | null {
  const chosen = groups.map((g) => g[0]!);
  const suit = chosen[0]!.suit;
  if (!chosen.every((c) => c.suit === suit)) return chosen;
  for (let i = 0; i < groups.length; i++) {
    const alt = groups[i]!.find((c) => c.suit !== suit);
    if (alt) {
      chosen[i] = alt;
      return chosen;
    }
  }
  return null;
}

/**
 * The n best distinct hands from a collection (kicker-only variants collapsed).
 * Returns [] when the collection has fewer than 5 cards.
 */
export function bestHands(ids: Iterable<number>, n = 3): HandResult[] {
  const unique = [...new Set(ids)].map(card);
  if (unique.length < 5) return [];

  const byValue = new Map<number, Card[]>();
  const bySuit = new Map<string, Card[]>();
  for (const c of unique) {
    byValue.set(c.value, [...(byValue.get(c.value) ?? []), c]);
    bySuit.set(c.suit, [...(bySuit.get(c.suit) ?? []), c]);
  }
  for (const list of bySuit.values()) list.sort((a, b) => b.value - a.value);
  const valuesDesc = [...byValue.keys()].sort((a, b) => b - a);
  const countOf = (v: number) => byValue.get(v)?.length ?? 0;

  const best = new Map<string, HandResult>();
  const consider = (cards: Card[]) => {
    const r = evaluate5(cards.map((c) => c.id));
    const prev = best.get(r.key);
    if (!prev || r.score > prev.score) best.set(r.key, r);
  };

  // Straight flushes.
  for (const suited of bySuit.values()) {
    const byVal = new Map(suited.map((c) => [c.value, c]));
    for (let high = 14; high >= 5; high--) {
      const run = [high, high - 1, high - 2, high - 3, high - 4].map((v) => byVal.get(v === 1 ? 14 : v));
      if (run.every(Boolean)) consider(run as Card[]);
    }
  }

  // Four of a kind (+ best kicker).
  for (const v of valuesDesc) {
    if (countOf(v) < 4) continue;
    const kicker = unique.filter((c) => c.value !== v).sort((a, b) => b.value - a.value)[0];
    if (kicker) consider([...byValue.get(v)!.slice(0, 4), kicker]);
  }

  // Full houses: every trips rank over every other pair rank.
  for (const t of valuesDesc) {
    if (countOf(t) < 3) continue;
    for (const p of valuesDesc) {
      if (p !== t && countOf(p) >= 2) consider([...byValue.get(t)!.slice(0, 3), ...byValue.get(p)!.slice(0, 2)]);
    }
  }

  // Flushes: for every possible top card, the best 4 lower cards that do not form a straight.
  for (const suited of bySuit.values()) {
    for (let i = 0; i + 4 < suited.length; i++) {
      const top = suited[i]!;
      for (const rest of combinations(suited.slice(i + 1), 4)) {
        const hand = [top, ...rest];
        if (!straightHigh(hand.map((c) => c.value))) {
          consider(hand);
          break;
        }
      }
    }
  }

  // Straights (non-flush).
  for (let high = 14; high >= 5; high--) {
    const vals = [high, high - 1, high - 2, high - 3, high - 4].map((v) => (v === 1 ? 14 : v));
    if (!vals.every((v) => countOf(v) > 0)) continue;
    const picked = pickNonFlush(vals.map((v) => byValue.get(v)!));
    if (picked) consider(picked);
  }

  // Three of a kind (+ two best kickers of different ranks).
  for (const t of valuesDesc) {
    if (countOf(t) < 3) continue;
    const kickers = valuesDesc.filter((v) => v !== t).slice(0, 2);
    if (kickers.length === 2) consider([...byValue.get(t)!.slice(0, 3), ...kickers.map((v) => byValue.get(v)![0]!)]);
  }

  // Two pair (+ best kicker of a third rank).
  const pairs = valuesDesc.filter((v) => countOf(v) >= 2);
  for (let i = 0; i < pairs.length; i++) {
    for (let j = i + 1; j < pairs.length; j++) {
      const p1 = pairs[i]!;
      const p2 = pairs[j]!;
      const kicker = valuesDesc.find((v) => v !== p1 && v !== p2);
      if (kicker !== undefined) {
        consider([...byValue.get(p1)!.slice(0, 2), ...byValue.get(p2)!.slice(0, 2), byValue.get(kicker)![0]!]);
      }
    }
  }

  // One pair (+ three best kickers).
  for (const p of pairs) {
    const kickers = valuesDesc.filter((v) => v !== p).slice(0, 3);
    if (kickers.length === 3) consider([...byValue.get(p)!.slice(0, 2), ...kickers.map((v) => byValue.get(v)![0]!)]);
  }

  // High card: for every top rank, the best 4 lower ranks that make neither a straight nor a flush.
  for (let i = 0; i < valuesDesc.length; i++) {
    const top = valuesDesc[i]!;
    for (const rest of combinations(valuesDesc.slice(i + 1), 4)) {
      const vals = [top, ...rest];
      if (straightHigh(vals)) continue;
      const picked = pickNonFlush(vals.map((v) => byValue.get(v)!));
      if (picked) {
        consider(picked);
        break;
      }
    }
  }

  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, n);
}

export function bestHand(ids: Iterable<number>): HandResult | null {
  return bestHands(ids, 1)[0] ?? null;
}

/** Reference implementation: tries every 5-card combination. Only for tests / small sets. */
export function bruteForceBestHands(ids: Iterable<number>, n = 3): HandResult[] {
  const unique = [...new Set(ids)];
  const best = new Map<string, HandResult>();
  for (const combo of combinations(unique, 5)) {
    const r = evaluate5(combo);
    const prev = best.get(r.key);
    if (!prev || r.score > prev.score) best.set(r.key, r);
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, n);
}
