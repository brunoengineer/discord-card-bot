/**
 * ♦ Diamonds (memes) and ♣ Clubs (suggestions): a moderator reacts with the configured emoji
 * on a member's message. Each message pays only once, however many moderators react.
 */
import type { Message, MessageReaction, PartialMessageReaction, PartialUser, User } from 'discord.js';
import { isModerator } from '../bot/permissions.js';
import { channelMatches, identity } from '../bot/resolve.js';
import { announceGrants } from '../cards/announce.js';
import { recordInteraction } from '../cards/service.js';
import { game } from '../config/game.js';
import { db } from '../db/prisma.js';
import type { RewardKind } from '../db/types.js';
import { emojiMatches } from '../util/emoji.js';
import { logger } from '../util/logger.js';
import { awardPoints } from './ledger.js';

/** Distinct non-bot members (other than the author) who reacted to the message. */
async function distinctReactors(message: Message<true>): Promise<number> {
  const ids = new Set<string>();
  for (const r of message.reactions.cache.values()) {
    const users = await r.users.fetch({ limit: 100 }).catch(() => undefined);
    users?.forEach((u) => {
      if (!u.bot && u.id !== message.author.id) ids.add(u.id);
    });
  }
  return ids.size;
}

/** Claims the reward slot for a message. False if it was already rewarded. */
async function claimRewardSlot(messageId: string, kind: RewardKind, memberId: string): Promise<boolean> {
  try {
    await db().rewardedMessage.create({ data: { messageId, kind, memberId } });
    return true;
  } catch {
    return false;
  }
}

/** Returns true if the reaction was a moderator approval (handled). */
export async function onReactionForApprovals(
  reaction: MessageReaction | PartialMessageReaction,
  user: User | PartialUser,
): Promise<boolean> {
  const cfg = game();
  const message = reaction.message.partial ? await reaction.message.fetch().catch(() => null) : reaction.message;
  if (!message?.inGuild() || !message.author || message.author.bot) return false;

  const isMeme =
    cfg.diamonds.enabled &&
    channelMatches(message.guild, message.channelId, cfg.channels.memes) &&
    emojiMatches(reaction.emoji, cfg.diamonds.approveEmoji);
  const isSuggestion =
    cfg.clubs.enabled &&
    channelMatches(message.guild, message.channelId, cfg.channels.suggestions) &&
    emojiMatches(reaction.emoji, cfg.clubs.approveEmoji);
  if (!isMeme && !isSuggestion) return false;

  const mod = await message.guild.members.fetch(user.id).catch(() => undefined);
  if (!mod || !isModerator(mod)) return false;
  if (mod.id === message.author.id) return true; // no self-approval
  const author = await message.guild.members.fetch(message.author.id).catch(() => undefined);
  if (!author) return true;
  const who = identity(author);

  if (isMeme) {
    if (!(await claimRewardSlot(message.id, 'MEME', author.id))) return true;
    const reactors = await distinctReactors(message);
    const points = reactors >= cfg.diamonds.viralReactions ? cfg.diamonds.viralPoints : cfg.diamonds.pointsPerApproval;
    await db().rewardedMessage.update({ where: { messageId_kind: { messageId: message.id, kind: 'MEME' } }, data: { points } });
    await recordInteraction(who, 'memesApproved');
    const res = await awardPoints(who, 'diamonds', points, {
      pointsPerCard: cfg.diamonds.pointsPerCard,
      maxCardsPerDay: cfg.diamonds.maxCardsPerDay,
    });
    logger.info({ author: author.id, mod: mod.id, points, reactors }, 'Meme approved');
    if (res.granted.length) await announceGrants(message.channel, author, res.granted, 'a moderator loved your meme ♦');
    else await message.react(res.capped ? '⏳' : '✅').catch(() => undefined);
    return true;
  }

  if (!(await claimRewardSlot(message.id, 'SUGGESTION', author.id))) return true;
  await recordInteraction(who, 'suggestionsApproved');
  const res = await awardPoints(who, 'clubs', 1, { pointsPerCard: 1, maxCardsPerWeek: cfg.clubs.maxCardsPerWeek });
  logger.info({ author: author.id, mod: mod.id }, 'Suggestion approved');
  if (res.granted.length) await announceGrants(message.channel, author, res.granted, 'a moderator approved your suggestion ♣');
  else await message.react('⏳').catch(() => undefined); // weekly limit reached, paid next week
  return true;
}
