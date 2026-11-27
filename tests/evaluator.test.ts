import { describe, expect, it } from 'vitest';
import { parseCardRef } from '../src/cards/deck.js';
import {
  CATEGORY,
  bestHands,
  bruteForceBestHands,
  evaluate5,
} from '../src/poker/evaluator.js';

/** "AS KS QS JS 10S" -> card ids */
const ids = (s: string) =>
  s.split(/\s+/).map((t) => {
    const id = parseCardRef(t);
    if (id === null) throw new Error(`bad card ${t}`);
    return id;
  });

describe('evaluate5', () => {
  const cases: Array<[string, number, string]> = [
    ['AS KS QS JS 10S', CATEGORY.STRAIGHT_FLUSH, 'Royal Flush'],
    ['9H 8H 7H 6H 5H', CATEGORY.STRAIGHT_FLUSH, 'Straight Flush, Nine high'],
    ['AD 2D 3D 4D 5D', CATEGORY.STRAIGHT_FLUSH, 'Straight Flush, Five high'],
    ['QC QD QH QS 2C', CATEGORY.FOUR_OF_A_KIND, 'Four of a Kind, Queens'],
    ['KC KD KH 7S 7C', CATEGORY.FULL_HOUSE, 'Full House, Kings over Sevens'],
    ['AH 9H 7H 4H 2H', CATEGORY.FLUSH, 'Flush, Ace high'],
    ['10C 9D 8H 7S 6C', CATEGORY.STRAIGHT, 'Straight, Ten high'],
    ['AC 2D 3H 4S 5C', CATEGORY.STRAIGHT, 'Straight, Five high'],
    ['JC JD JH 4S 2C', CATEGORY.THREE_OF_A_KIND, 'Three of a Kind, Jacks'],
    ['JC JD 4H 4S 2C', CATEGORY.TWO_PAIR, 'Two Pair, Jacks and Fours'],
    ['9C 9D AH 4S 2C', CATEGORY.PAIR, 'Pair of Nines'],
    ['AC JD 8H 4S 2C', CATEGORY.HIGH_CARD, 'High Card, Ace'],
  ];
  it.each(cases)('%s -> %s', (hand, category, label) => {
    const r = evaluate5(ids(hand));
    expect(r.category).toBe(category);
    expect(r.label).toBe(label);
  });

  it('orders hands correctly', () => {
    const order = cases.map(([h]) => evaluate5(ids(h)).score);
    for (let i = 1; i < order.length; i++) {
      // cases are listed from strongest to weakest, except the two straights
      if (i === 8) continue; // wheel (5-high) < ten-high straight, checked below
      expect(order[i - 1]!).toBeGreaterThan(order[i]!);
    }
    expect(evaluate5(ids('10C 9D 8H 7S 6C')).score).toBeGreaterThan(evaluate5(ids('AC 2D 3H 4S 5C')).score);
  });

  it('uses kickers to break ties', () => {
    expect(evaluate5(ids('9C 9D AH 4S 2C')).score).toBeGreaterThan(evaluate5(ids('9H 9S KH 4D 2D')).score);
    expect(evaluate5(ids('9C 9D AH 4S 2C')).key).toBe(evaluate5(ids('9H 9S KH 4D 2D')).key);
  });

  it('rejects wrong input', () => {
    expect(() => evaluate5([1, 2, 3, 4])).toThrow();
    expect(() => evaluate5([1, 1, 2, 3, 4])).toThrow();
  });
});

describe('bestHands', () => {
  it('returns nothing below 5 cards', () => {
    expect(bestHands([1, 2, 3, 4])).toEqual([]);
  });

  it('full deck gives royal flush, then king-high and queen-high straight flushes', () => {
    const all = Array.from({ length: 52 }, (_, i) => i + 1);
    const top = bestHands(all, 3).map((h) => h.label);
    expect(top).toEqual(['Royal Flush', 'Straight Flush, King high', 'Straight Flush, Queen high']);
  });

  it('collapses kicker-only variants', () => {
    // Four aces + K, Q, J: only one "Four of a Kind, Aces" in the top 3.
    const hands = bestHands(ids('AS AH AD AC KS QH JD'), 3);
    expect(hands[0]!.label).toBe('Four of a Kind, Aces');
    expect(hands.filter((h) => h.key === hands[0]!.key)).toHaveLength(1);
  });

  it('finds a plain flush that is not the straight flush', () => {
    const hands = bestHands(ids('9H 8H 7H 6H 5H 2H'), 3);
    expect(hands[0]!.label).toBe('Straight Flush, Nine high');
    expect(hands.some((h) => h.label === 'Flush, Nine high')).toBe(true);
  });

  // Deterministic pseudo-random generator so failures are reproducible.
  function lcg(seed: number) {
    let s = seed;
    return () => {
      s = (s * 1103515245 + 12345) % 2 ** 31;
      return s / 2 ** 31;
    };
  }

  it('matches brute force on 400 random collections (5–16 cards)', () => {
    const rand = lcg(42);
    for (let t = 0; t < 400; t++) {
      const size = 5 + Math.floor(rand() * 12);
      const deck = Array.from({ length: 52 }, (_, i) => i + 1);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [deck[i], deck[j]] = [deck[j]!, deck[i]!];
      }
      const hand = deck.slice(0, size);
      const fast = bestHands(hand, 3).map((h) => [h.key, h.score]);
      const slow = bruteForceBestHands(hand, 3).map((h) => [h.key, h.score]);
      expect(fast, `collection ${hand.join(',')}`).toEqual(slow);
    }
  });

  it('matches brute force on suit-heavy collections (flush / straight-flush edge cases)', () => {
    const rand = lcg(7);
    for (let t = 0; t < 150; t++) {
      // 8–11 cards of hearts plus a few random others
      const hearts = Array.from({ length: 13 }, (_, i) => 14 + i).filter(() => rand() < 0.7);
      const others = Array.from({ length: 4 }, () => 1 + Math.floor(rand() * 52));
      const hand = [...new Set([...hearts, ...others])];
      if (hand.length < 5) continue;
      const fast = bestHands(hand, 3).map((h) => [h.key, h.score]);
      const slow = bruteForceBestHands(hand, 3).map((h) => [h.key, h.score]);
      expect(fast, `collection ${hand.join(',')}`).toEqual(slow);
    }
  });

  it('is fast with the whole deck', () => {
    const all = Array.from({ length: 52 }, (_, i) => i + 1);
    const start = performance.now();
    for (let i = 0; i < 20; i++) bestHands(all, 3);
    expect((performance.now() - start) / 20).toBeLessThan(50);
  });
});
