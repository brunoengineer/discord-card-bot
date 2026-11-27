import { db, type Tx } from '../db/prisma.js';
import type { CardSource, InteractionKind } from '../db/types.js';
import { bestHand } from '../poker/evaluator.js';
import { cryptoRng, pick, type Rng } from '../util/random.js';
import { ALL_CARD_IDS, card, cardIdsOfSuit, type Card, type Suit } from './deck.js';

export interface MemberIdentity {
  id: string;
  username: string;
  displayName: string;
}

export interface GrantResult {
  card: Card;
  memberId: string;
  source: CardSource;
  /** First copy of this card in the current season. */
  isNew: boolean;
  /** Copies owned now (duplicates included). */
  count: number;
  uniqueCount: number;
  bestHandLabel: string | null;
  /** The best poker hand got better with this card. */
  handImproved: boolean;
}

/** The open season, creating Season 1 on first use. */
export async function currentSeason(tx: Tx = db()) {
  const open = await tx.season.findFirst({ where: { endedAt: null }, orderBy: { number: 'desc' } });
  if (open) return open;
  const last = await tx.season.findFirst({ orderBy: { number: 'desc' } });
  return tx.season.create({ data: { number: (last?.number ?? 0) + 1 } });
}

/** Creates or refreshes the member row (names change over time). */
export async function ensureMember(m: MemberIdentity, tx: Tx = db()) {
  return tx.member.upsert({
    where: { id: m.id },
    create: { id: m.id, username: m.username, displayName: m.displayName },
    update: { username: m.username, displayName: m.displayName },
  });
}

export async function ownedCards(memberId: string, tx: Tx = db()) {
  return tx.cardOwnership.findMany({ where: { memberId }, orderBy: { cardId: 'asc' } });
}

/**
 * Picks a card for a reward. With preferMissing, a card the member does not own yet
 * (in the current season) is chosen when one exists in the pool.
 */
export async function pickRewardCard(
  memberId: string,
  opts: { suit?: Suit; preferMissing?: boolean } = {},
  rng: Rng = cryptoRng,
): Promise<number> {
  const pool = opts.suit ? cardIdsOfSuit(opts.suit) : [...ALL_CARD_IDS];
  if (opts.preferMissing) {
    const owned = new Set((await ownedCards(memberId)).map((o) => o.cardId));
    const missing = pool.filter((id) => !owned.has(id));
    if (missing.length > 0) return pick(missing, rng);
  }
  return pick(pool, rng);
}

/**
 * Gives a card to a member: updates the season collection, the audit log, the cached
 * season stats (best hand, unique count) and the all-time stats, in one transaction.
 */
export async function grantCard(params: {
  member: MemberIdentity;
  cardId: number;
  source: CardSource;
  byModId?: string;
}): Promise<GrantResult> {
  const { member, cardId, source, byModId } = params;
  card(cardId); // validates the id

  const run = () =>
    db().$transaction(async (tx) => {
      const now = new Date();
      await ensureMember(member, tx);
      const season = await currentSeason(tx);
      const key = { memberId_cardId: { memberId: member.id, cardId } };

      const existing = await tx.cardOwnership.findUnique({ where: key });
      const owned = existing
        ? await tx.cardOwnership.update({
            where: key,
            data: { count: { increment: 1 }, lastAcquiredAt: now },
          })
        : await tx.cardOwnership.create({ data: { memberId: member.id, cardId } });

      await tx.cardEvent.create({
        data: { seasonId: season.id, memberId: member.id, cardId, source, byModId: byModId ?? null },
      });

      // All-time stats (never reset).
      const seenBefore = await tx.allTimeCardSeen.findUnique({ where: key });
      if (!seenBefore) await tx.allTimeCardSeen.create({ data: { memberId: member.id, cardId } });
      await tx.allTimeStats.upsert({
        where: { memberId: member.id },
        create: {
          memberId: member.id,
          totalCardsReceived: 1,
          totalCardsAt: now,
          distinctCardsEver: seenBefore ? 0 : 1,
          distinctCardsAt: seenBefore ? null : now,
        },
        update: {
          totalCardsReceived: { increment: 1 },
          totalCardsAt: now,
          ...(seenBefore ? {} : { distinctCardsEver: { increment: 1 }, distinctCardsAt: now }),
        },
      });

      // Season stats: only a new unique card can change the best hand.
      const prev = await tx.memberStats.findUnique({ where: { memberId: member.id } });
      let uniqueCount = prev?.uniqueCount ?? 0;
      let bestHandLabel = prev?.bestHandLabel ?? null;
      let handImproved = false;

      if (!existing) {
        const ids = (await tx.cardOwnership.findMany({ where: { memberId: member.id }, select: { cardId: true } })).map(
          (o) => o.cardId,
        );
        uniqueCount = ids.length;
        const hand = bestHand(ids);
        handImproved = !!hand && hand.score > (prev?.bestHandScore ?? 0);
        if (handImproved && hand) bestHandLabel = hand.label;
        const handData =
          handImproved && hand
            ? { bestHandScore: hand.score, bestHandLabel: hand.label, bestHandCards: hand.cards.join(','), bestHandAt: now }
            : {};
        await tx.memberStats.upsert({
          where: { memberId: member.id },
          create: { memberId: member.id, uniqueCount, totalCount: 1, uniqueCountAt: now, ...handData },
          update: { uniqueCount, totalCount: { increment: 1 }, uniqueCountAt: now, ...handData },
        });
      } else {
        await tx.memberStats.upsert({
          where: { memberId: member.id },
          create: { memberId: member.id, uniqueCount: 1, totalCount: 1, uniqueCountAt: now },
          update: { totalCount: { increment: 1 } },
        });
      }

      return {
        card: card(cardId),
        memberId: member.id,
        source,
        isNew: !existing,
        count: owned.count,
        uniqueCount,
        bestHandLabel,
        handImproved,
      } satisfies GrantResult;
    });

  try {
    return await run();
  } catch (err) {
    // Two grants racing on PostgreSQL can hit a unique constraint once; retrying resolves it.
    if ((err as { code?: string }).code === 'P2002') return run();
    throw err;
  }
}

/** Counts a community interaction for the all-time "interactions" board. */
export async function recordInteraction(member: MemberIdentity, kind: InteractionKind, tx: Tx = db()): Promise<void> {
  const now = new Date();
  const memberId = member.id;
  await ensureMember(member, tx);
  await tx.allTimeStats.upsert({
    where: { memberId },
    create: { memberId, [kind]: 1, interactions: 1, interactionsAt: now },
    update: { [kind]: { increment: 1 }, interactions: { increment: 1 }, interactionsAt: now },
  });
}
