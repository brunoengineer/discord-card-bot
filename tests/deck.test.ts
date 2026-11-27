import { describe, expect, it } from 'vitest';
import { DECK, card, cardIdsOfSuit, parseCardRef } from '../src/cards/deck.js';

describe('deck', () => {
  it('has 52 unique cards with ids 1..52', () => {
    expect(DECK).toHaveLength(52);
    expect(new Set(DECK.map((c) => c.label)).size).toBe(52);
    DECK.forEach((c, i) => expect(c.id).toBe(i + 1));
  });

  it('follows the documented numbering', () => {
    expect(card(1).label).toBe('A♠');
    expect(card(13).label).toBe('K♠');
    expect(card(14).label).toBe('A♥');
    expect(card(34).label).toBe('8♦');
    expect(card(40).label).toBe('A♣');
    expect(card(52).name).toBe('King of Clubs');
    expect(card(1).value).toBe(14);
    expect(card(2).value).toBe(2);
  });

  it('lists suit cards', () => {
    expect(cardIdsOfSuit('hearts')).toEqual(Array.from({ length: 13 }, (_, i) => 14 + i));
  });

  it('parses card references', () => {
    expect(parseCardRef('34')).toBe(34);
    expect(parseCardRef('0')).toBeNull();
    expect(parseCardRef('53')).toBeNull();
    expect(parseCardRef('Q♥')).toBe(25);
    expect(parseCardRef('qh')).toBe(25);
    expect(parseCardRef('10d')).toBe(36);
    expect(parseCardRef('10 diamonds')).toBe(36);
    expect(parseCardRef('ace of spades')).toBe(1);
    expect(parseCardRef('K♣️')).toBe(52);
    expect(parseCardRef('zz')).toBeNull();
  });

  it('throws on invalid ids', () => {
    expect(() => card(0)).toThrow();
    expect(() => card(53)).toThrow();
  });
});
