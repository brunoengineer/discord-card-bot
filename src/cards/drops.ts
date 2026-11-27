/**
 * Card drops: a card appears in a channel and the first verified member to react with the
 * claim emoji gets it. The claim is a single atomic UPDATE ... WHERE status = 'OPEN', so two
 * people reacting at the same moment can never both win.
 */
import {
  AttachmentBuilder,
  EmbedBuilder,
  type Client,
  type GuildTextBasedChannel,
  type Message,
  type MessageReaction,
  type PartialMessageReaction,
  type PartialUser,
  type User,
} from 'discord.js';
import { isVerified } from '../bot/permissions.js';
import { channelInList, identity } from '../bot/resolve.js';
import { game } from '../config/game.js';
import { db } from '../db/prisma.js';
import type { DropSpawner } from '../db/types.js';
import { renderSingleCard } from '../render/singleCard.js';
import { emojiMatches } from '../util/emoji.js';
import { logger } from '../util/logger.js';
import { chance, pick } from '../util/random.js';
import { discordTime } from '../util/time.js';
import { cardColor, grantLines } from './announce.js';
import { ALL_CARD_IDS, card } from './deck.js';
import { currentSeason, grantCard, recordInteraction } from './service.js';

interface ChannelState {
  messagesSince: number;
  lastDropAt: number;
  recent: number[];
}
const channelState = new Map<string, ChannelState>();
const expiryTimers = new Map<number, NodeJS.Timeout>();

/** Pure decision used by onMessageForDrops (exported for tests). */
export function shouldAutoDrop(
  s: ChannelState,
  now: number,
  roll: number,
  cfg: { minMessagesBetweenDrops: number; cooldownMinutes: number; maxDropsPerHour: number; chancePerMessage: number },
): boolean {
  s.recent = s.recent.filter((t) => now - t < 3_600_000);
  if (s.messagesSince < cfg.minMessagesBetweenDrops) return false;
  if (now - s.lastDropAt < cfg.cooldownMinutes * 60_000) return false;
  if (s.recent.length >= cfg.maxDropsPerHour) return false;
  return roll < cfg.chancePerMessage;
}

export async function onMessageForDrops(message: Message<true>): Promise<void> {
  const cfg = game().drops;
  if (!cfg.enabled || !channelInList(message.guild, message.channelId, cfg.channels)) return;
  const s = channelState.get(message.channelId) ?? { messagesSince: 0, lastDropAt: 0, recent: [] };
  channelState.set(message.channelId, s);
  s.messagesSince++;
  const now = Date.now();
  if (!shouldAutoDrop(s, now, chance(), cfg)) return;
  s.messagesSince = 0;
  s.lastDropAt = now;
  s.recent.push(now);
  await spawnDrop(message.channel, { spawnedBy: 'AUTO' });
}

function dropEmbed(cardId: number, status: 'open' | 'claimed' | 'expired', extra: string): EmbedBuilder {
  const c = card(cardId);
  const e = new EmbedBuilder().setImage('attachment://drop.png');
  if (status === 'open') {
    return e
      .setColor(0xf2c14e)
      .setTitle('🃏 A card dropped!')
      .setDescription(`First to react with ${game().drops.claimEmoji} takes the **${c.name}** (${c.label})!\n${extra}`);
  }
  if (status === 'claimed') {
    return e.setColor(cardColor(c.suit)).setTitle(`🎉 ${c.label} claimed!`).setDescription(extra);
  }
  return e.setColor(0x4f545c).setTitle('⌛ Drop expired').setDescription(`Nobody grabbed the **${c.name}** this time.`);
}

export async function spawnDrop(
  channel: GuildTextBasedChannel,
  opts: { spawnedBy: DropSpawner; byId?: string; cardId?: number },
): Promise<number> {
  const cfg = game().drops;
  const cardId = opts.cardId ?? pick(ALL_CARD_IDS);
  const season = await currentSeason();
  const expiresAt = new Date(Date.now() + cfg.expireMinutes * 60_000);
  const file = new AttachmentBuilder(renderSingleCard(cardId), { name: 'drop.png' });
  const msg = await channel.send({
    embeds: [dropEmbed(cardId, 'open', `Expires ${discordTime(expiresAt, 'R')}`)],
    files: [file],
  });
  const drop = await db().drop.create({
    data: {
      seasonId: season.id,
      channelId: channel.id,
      messageId: msg.id,
      cardId,
      spawnedBy: opts.spawnedBy,
      spawnedById: opts.byId ?? null,
      expiresAt,
    },
  });
  await msg.react(cfg.claimEmoji).catch((err) => logger.warn({ err }, 'Could not add claim reaction'));
  scheduleExpiry(channel.client, drop.id, expiresAt);
  logger.info({ dropId: drop.id, card: card(cardId).label, channel: channel.id }, 'Card dropped');
  return drop.id;
}

function scheduleExpiry(client: Client, dropId: number, at: Date): void {
  clearTimeout(expiryTimers.get(dropId));
  const ms = Math.max(0, at.getTime() - Date.now());
  expiryTimers.set(
    dropId,
    setTimeout(() => {
      expiryTimers.delete(dropId);
      expireDrop(client, dropId).catch((err) => logger.warn({ err }, 'Drop expiry failed'));
    }, ms),
  );
}

async function editDropMessage(client: Client, channelId: string, messageId: string | null, embed: EmbedBuilder) {
  if (!messageId) return;
  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel?.isTextBased()) return;
    const msg = await channel.messages.fetch(messageId);
    await msg.edit({ embeds: [embed], allowedMentions: { parse: [] } });
  } catch (err) {
    logger.debug({ err }, 'Could not edit drop message');
  }
}

export async function expireDrop(client: Client, dropId: number): Promise<void> {
  const res = await db().drop.updateMany({ where: { id: dropId, status: 'OPEN' }, data: { status: 'EXPIRED' } });
  if (res.count !== 1) return;
  const drop = await db().drop.findUnique({ where: { id: dropId } });
  if (drop) await editDropMessage(client, drop.channelId, drop.messageId, dropEmbed(drop.cardId, 'expired', ''));
}

/** On startup: expire drops that timed out while the bot was offline, re-arm the others. */
export async function resumeDrops(client: Client): Promise<void> {
  const open = await db().drop.findMany({ where: { status: 'OPEN' } });
  for (const d of open) {
    if (d.expiresAt.getTime() <= Date.now()) await expireDrop(client, d.id);
    else scheduleExpiry(client, d.id, d.expiresAt);
  }
  if (open.length) logger.info(`Resumed ${open.length} open drop(s)`);
}

/** Atomic claim. Returns the winner's id, or null if someone else was faster / the drop is closed. */
export async function claimDropAtomic(dropId: number, userId: string): Promise<boolean> {
  const now = new Date();
  const res = await db().drop.updateMany({
    where: { id: dropId, status: 'OPEN', expiresAt: { gt: now } },
    data: { status: 'CLAIMED', claimedById: userId, claimedAt: now },
  });
  return res.count === 1;
}

/** Reaction handler. Returns true if the reaction was on a drop (handled), false otherwise. */
export async function onReactionForDrops(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
): Promise<boolean> {
  const cfg = game().drops;
  if (!emojiMatches(reaction.emoji, cfg.claimEmoji)) return false;
  const message = reaction.message;
  if (!message.inGuild()) return false;

  let drop = await db().drop.findUnique({ where: { messageId: message.id } });
  if (!drop && message.author?.id === message.client.user.id) {
    // Someone reacted in the few ms between sending the drop and saving it: look again.
    await new Promise((r) => setTimeout(r, 1500));
    drop = await db().drop.findUnique({ where: { messageId: message.id } });
  }
  if (!drop || drop.status !== 'OPEN') return !!drop;

  if (drop.expiresAt.getTime() <= Date.now()) {
    await expireDrop(message.client, drop.id);
    return true;
  }

  const member = await message.guild.members.fetch(user.id).catch(() => undefined);
  if (!member || member.user.bot) return true;
  if (!isVerified(member)) {
    await reaction.users.remove(user.id).catch(() => undefined);
    return true;
  }

  if (!(await claimDropAtomic(drop.id, member.id))) return true;
  clearTimeout(expiryTimers.get(drop.id));
  expiryTimers.delete(drop.id);

  const who = identity(member);
  const grant = await grantCard({ member: who, cardId: drop.cardId, source: 'DROP', byModId: drop.spawnedById ?? undefined });
  await recordInteraction(who, 'dropsClaimed');
  await editDropMessage(
    message.client,
    drop.channelId,
    drop.messageId,
    dropEmbed(drop.cardId, 'claimed', [`${member} grabbed the **${grant.card.name}**!`, ...grantLines(grant)].join('\n')),
  );
  logger.info({ dropId: drop.id, winner: member.id }, 'Drop claimed');
  return true;
}
