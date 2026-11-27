import type { Suit } from '../cards/deck.js';
import { grantCard, pickRewardCard, type GrantResult, type MemberIdentity } from '../cards/service.js';
import { game } from '../config/game.js';
import { db } from '../db/prisma.js';
import type { CardSource } from '../db/types.js';
import { dayKey, weekKey } from '../util/time.js';

export interface LedgerState {
  points: number;
  dayKey: string;
  dailyCards: number;
  weekKey: string;
  weeklyCards: number;
}

export interface Caps {
  pointsPerCard: number;
  maxCardsPerDay?: number;
  maxCardsPerWeek?: number;
}

export interface ApplyResult {
  state: LedgerState;
  cards: number;
  /** A card was earned but a daily/weekly cap blocked it. */
  capped: boolean;
}

/**
 * Pure point maths: adds points, converts every `pointsPerCard` into one card while the
 * daily/weekly caps allow it. While capped the balance is held at one card's worth, so it
 * is paid on the next day instead of bursting several cards at once.
 */
export function applyPoints(prev: LedgerState, add: number, caps: Caps, today: string, thisWeek: string): ApplyResult {
  const state: LedgerState = {
    points: prev.points + add,
    dayKey: today,
    dailyCards: prev.dayKey === today ? prev.dailyCards : 0,
    weekKey: thisWeek,
    weeklyCards: prev.weekKey === thisWeek ? prev.weeklyCards : 0,
  };
  const dayLimit = caps.maxCardsPerDay ?? Infinity;
  const weekLimit = caps.maxCardsPerWeek ?? Infinity;
  let cards = 0;
  const eps = 1e-9;
  while (state.points + eps >= caps.pointsPerCard && state.dailyCards < dayLimit && state.weeklyCards < weekLimit) {
    state.points -= caps.pointsPerCard;
    state.dailyCards++;
    state.weeklyCards++;
    cards++;
  }
  const capped = state.points + eps >= caps.pointsPerCard;
  if (capped) state.points = caps.pointsPerCard;
  state.points = Math.round(state.points * 1000) / 1000;
  return { state, cards, capped };
}

const SOURCE_FOR_SUIT: Record<Suit, CardSource> = {
  hearts: 'HEARTS',
  diamonds: 'DIAMONDS',
  clubs: 'CLUBS',
  spades: 'SPADES',
};

export interface AwardResult {
  granted: GrantResult[];
  balance: number;
  pointsPerCard: number;
  capped: boolean;
}

/** Adds suit points to a member and grants the cards they unlock (missing cards first). */
export async function awardPoints(member: MemberIdentity, suit: Suit, points: number, caps: Caps): Promise<AwardResult> {
  const now = new Date();
  const tz = game().timezone;
  const result = await db().$transaction(async (tx) => {
    const key = { memberId_suit: { memberId: member.id, suit } };
    const row = await tx.pointLedger.findUnique({ where: key });
    const prev: LedgerState = row ?? { points: 0, dayKey: '', dailyCards: 0, weekKey: '', weeklyCards: 0 };
    const applied = applyPoints(prev, points, caps, dayKey(now, tz), weekKey(now, tz));
    const data = { ...applied.state, lastPointAt: now };
    await tx.pointLedger.upsert({ where: key, create: { memberId: member.id, suit, ...data }, update: data });
    return applied;
  });

  const granted: GrantResult[] = [];
  for (let i = 0; i < result.cards; i++) {
    const cardId = await pickRewardCard(member.id, { suit, preferMissing: true });
    granted.push(await grantCard({ member, cardId, source: SOURCE_FOR_SUIT[suit] }));
  }
  return { granted, balance: result.state.points, pointsPerCard: caps.pointsPerCard, capped: result.capped };
}

export async function balances(memberId: string) {
  const rows = await db().pointLedger.findMany({ where: { memberId } });
  return Object.fromEntries(rows.map((r) => [r.suit, r.points])) as Partial<Record<Suit, number>>;
}
