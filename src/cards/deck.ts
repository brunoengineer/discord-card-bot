/**
 * The 52-card deck. Card ids are 1..52:
 *   ♠ Spades 1–13, ♥ Hearts 14–26, ♦ Diamonds 27–39, ♣ Clubs 40–52
 * and inside each suit the ranks go A, 2, 3 … 10, J, Q, K.
 * Example: 1 = A♠, 13 = K♠, 14 = A♥, 34 = 8♦, 52 = K♣.
 */

export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export type Suit = (typeof SUITS)[number];

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export type Rank = (typeof RANKS)[number];

export const SUIT_SYMBOL: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export const SUIT_NAME: Record<Suit, string> = {
  spades: 'Spades',
  hearts: 'Hearts',
  diamonds: 'Diamonds',
  clubs: 'Clubs',
};

export const RANK_NAME: Record<Rank, string> = {
  A: 'Ace',
  '2': 'Two',
  '3': 'Three',
  '4': 'Four',
  '5': 'Five',
  '6': 'Six',
  '7': 'Seven',
  '8': 'Eight',
  '9': 'Nine',
  '10': 'Ten',
  J: 'Jack',
  Q: 'Queen',
  K: 'King',
};

export const isRed = (suit: Suit) => suit === 'hearts' || suit === 'diamonds';

export interface Card {
  id: number;
  suit: Suit;
  rank: Rank;
  /** Poker strength 2..14 (Ace = 14). */
  value: number;
  /** "Q♥" */
  label: string;
  /** "Queen of Hearts" */
  name: string;
}

export const DECK: readonly Card[] = SUITS.flatMap((suit, s) =>
  RANKS.map((rank, r) => ({
    id: s * 13 + r + 1,
    suit,
    rank,
    value: r === 0 ? 14 : r + 1,
    label: `${rank}${SUIT_SYMBOL[suit]}`,
    name: `${RANK_NAME[rank]} of ${SUIT_NAME[suit]}`,
  })),
);

export const ALL_CARD_IDS: readonly number[] = DECK.map((c) => c.id);

export function isCardId(id: number): boolean {
  return Number.isInteger(id) && id >= 1 && id <= 52;
}

export function card(id: number): Card {
  const c = DECK[id - 1];
  if (!c) throw new Error(`Invalid card id ${id} (must be 1..52)`);
  return c;
}

export function cardIdsOfSuit(suit: Suit): number[] {
  const s = SUITS.indexOf(suit);
  return Array.from({ length: 13 }, (_, r) => s * 13 + r + 1);
}

const SUIT_ALIASES: Record<string, Suit> = {
  s: 'spades', spade: 'spades', spades: 'spades', '♠': 'spades', '♤': 'spades',
  h: 'hearts', heart: 'hearts', hearts: 'hearts', '♥': 'hearts', '♡': 'hearts',
  d: 'diamonds', diamond: 'diamonds', diamonds: 'diamonds', '♦': 'diamonds', '♢': 'diamonds',
  c: 'clubs', club: 'clubs', clubs: 'clubs', '♣': 'clubs', '♧': 'clubs',
};

/**
 * Parses a card reference typed by a moderator: "34", "Q♥", "qh", "10d", "ace of spades".
 * Returns the card id, or null if it can't be understood.
 */
export function parseCardRef(input: string): number | null {
  const text = input.trim().toLowerCase().replace(/️/g, '');
  if (/^\d+$/.test(text)) {
    const n = Number(text);
    return isCardId(n) ? n : null;
  }
  const words = text.match(/^(\w+)\s+of\s+(\w+)$/);
  if (words) {
    const rankIdx = RANKS.findIndex((r) => RANK_NAME[r].toLowerCase() === words[1]);
    const suit = SUIT_ALIASES[words[2] ?? ''];
    if (rankIdx >= 0 && suit) return SUITS.indexOf(suit) * 13 + rankIdx + 1;
    return null;
  }
  const short = text.match(/^(10|[2-9]|[ajqk])\s*([shdc♠♥♦♣♤♡♢♧]|spades?|hearts?|diamonds?|clubs?)$/);
  if (!short) return null;
  const rankIdx = RANKS.findIndex((r) => r.toLowerCase() === short[1]);
  const suit = SUIT_ALIASES[short[2] ?? ''];
  if (rankIdx < 0 || !suit) return null;
  return SUITS.indexOf(suit) * 13 + rankIdx + 1;
}
