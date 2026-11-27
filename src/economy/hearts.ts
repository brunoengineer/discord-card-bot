/**
 * ♥ Hearts: chat activity.
 * - A qualifying message (long enough, not repeated, not too fast) = pointsPerMessage.
 * - A reaction received from another verified member = pointsPerReactionReceived
 *   (max N reactions counted per message). Reactions you GIVE never count (too easy to farm).
 */
import { createHash } from 'node:crypto';
import type { Guild, Message, MessageReaction, PartialMessageReaction, PartialUser, User } from 'discord.js';
import { isVerified } from '../bot/permissions.js';
import { channelInList, identity } from '../bot/resolve.js';
import { announceGrants } from '../cards/announce.js';
import { recordInteraction } from '../cards/service.js';
import { game, type GameConfig } from '../config/game.js';
import { db } from '../db/prisma.js';
import { dayKey } from '../util/time.js';
import { awardPoints } from './ledger.js';

/** Lower-case text without links, mentions, custom emoji and punctuation. */
export function normalizeForHearts(text: string): string {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/<a?:\w+:\d+>/g, ' ')
    .replace(/<[@#][!&]?\d+>/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function qualifies(text: string, cfg: Pick<GameConfig['hearts'], 'minChars' | 'minWords'>) {
  const normalized = normalizeForHearts(text);
  const words = normalized ? normalized.split(' ').length : 0;
  return { ok: normalized.length >= cfg.minChars && words >= cfg.minWords, normalized };
}

export const fingerprint = (normalized: string) => createHash('sha1').update(normalized).digest('hex').slice(0, 20);

export function heartsChannelAllowed(guild: Guild, channelId: string, parentId: string | null): boolean {
  const cfg = game().hearts;
  const ids = [channelId, ...(parentId ? [parentId] : [])];
  if (cfg.channels.length > 0) return ids.some((id) => channelInList(guild, id, cfg.channels));
  return !ids.some((id) => channelInList(guild, id, cfg.excludedChannels));
}

async function addDailyHeartPoints(memberId: string, points: number) {
  const key = dayKey(new Date(), game().timezone);
  await db().dailyActivity.upsert({
    where: { memberId_dayKey: { memberId, dayKey: key } },
    create: { memberId, dayKey: key, heartPoints: points },
    update: { heartPoints: { increment: points } },
  });
}

const caps = () => ({ pointsPerCard: game().hearts.pointsPerCard, maxCardsPerDay: game().hearts.maxCardsPerDay });

export async function onMessageForHearts(message: Message<true>): Promise<void> {
  const cfg = game().hearts;
  if (!cfg.enabled || !message.member) return;
  const parentId = message.channel.isThread() ? message.channel.parentId : null;
  if (!heartsChannelAllowed(message.guild, message.channelId, parentId)) return;
  if (!isVerified(message.member)) return;

  const q = qualifies(message.content, cfg);
  if (!q.ok) return;
  const hash = fingerprint(q.normalized);
  const memberId = message.author.id;

  const recent = await db().activityFingerprint.findMany({
    where: { memberId },
    orderBy: { id: 'desc' },
    take: Math.max(1, cfg.duplicateWindow),
  });
  const last = recent[0];
  if (last && Date.now() - last.at.getTime() < cfg.cooldownSeconds * 1000) return;
  if (cfg.duplicateWindow > 0 && recent.some((r) => r.hash === hash)) return;

  await db().activityFingerprint.create({ data: { memberId, hash } });
  const oldest = recent[cfg.duplicateWindow - 1];
  if (recent.length >= cfg.duplicateWindow && oldest) {
    await db().activityFingerprint.deleteMany({ where: { memberId, id: { lte: oldest.id } } });
  }

  const who = identity(message.member);
  await recordInteraction(who, 'qualifyingMessages');
  await addDailyHeartPoints(memberId, cfg.pointsPerMessage);
  const res = await awardPoints(who, 'hearts', cfg.pointsPerMessage, caps());
  await announceGrants(message.channel, message.member, res.granted, 'being active in the chat ♥');
}

export async function onReactionForHearts(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
): Promise<void> {
  const cfg = game().hearts;
  if (!cfg.enabled || cfg.pointsPerReactionReceived <= 0) return;
  const message = reaction.message.partial ? await reaction.message.fetch().catch(() => null) : reaction.message;
  if (!message?.inGuild() || !message.author || message.author.bot || message.author.id === user.id) return;
  if (Date.now() - message.createdTimestamp > 7 * 86_400_000) return;
  const parentId = message.channel.isThread() ? message.channel.parentId : null;
  if (!heartsChannelAllowed(message.guild, message.channelId, parentId)) return;

  const [reactor, author] = await Promise.all([
    message.guild.members.fetch(user.id).catch(() => undefined),
    message.guild.members.fetch(message.author.id).catch(() => undefined),
  ]);
  if (!reactor || !author || !isVerified(reactor) || !isVerified(author)) return;

  const counted = await db().reactionCredit.count({ where: { messageId: message.id } });
  if (counted >= cfg.maxReactionsCountedPerMessage) return;
  try {
    await db().reactionCredit.create({ data: { messageId: message.id, reactorId: reactor.id, authorId: author.id } });
  } catch {
    return; // this person already reacted to this message
  }

  const who = identity(author);
  await recordInteraction(who, 'reactionsReceived');
  await addDailyHeartPoints(author.id, cfg.pointsPerReactionReceived);
  const res = await awardPoints(who, 'hearts', cfg.pointsPerReactionReceived, caps());
  await announceGrants(message.channel, author, res.granted, 'getting reactions on your messages ♥');
}
