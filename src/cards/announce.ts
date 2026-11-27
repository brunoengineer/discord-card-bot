import { AttachmentBuilder, EmbedBuilder, type GuildMember, type GuildTextBasedChannel } from 'discord.js';
import { resolveTextChannel } from '../bot/resolve.js';
import { game } from '../config/game.js';
import { renderSingleCard } from '../render/singleCard.js';
import { logger } from '../util/logger.js';
import { isRed } from './deck.js';
import type { GrantResult } from './service.js';

export function grantLines(grant: GrantResult): string[] {
  const lines = [
    grant.isNew ? `✨ New card for this season · **${grant.uniqueCount}/52**` : `Duplicate · you now have **×${grant.count}**`,
  ];
  if (grant.handImproved && grant.bestHandLabel) lines.push(`🏆 New best hand: **${grant.bestHandLabel}**`);
  return lines;
}

export function cardColor(grantCardSuit: GrantResult['card']['suit']): number {
  return isRed(grantCardSuit) ? 0xd7263d : 0x2b2d31;
}

/** Posts a reward message for each granted card ("same" channel or #cards, see game.yml). */
export async function announceGrants(
  origin: GuildTextBasedChannel,
  member: GuildMember,
  grants: GrantResult[],
  reason: string,
): Promise<void> {
  if (grants.length === 0) return;
  const target =
    game().announceRewardsIn === 'cards' ? (resolveTextChannel(origin.guild, game().channels.cards) ?? origin) : origin;
  for (const grant of grants) {
    const file = new AttachmentBuilder(renderSingleCard(grant.card.id, 'small'), { name: `card-${grant.card.id}.png` });
    const embed = new EmbedBuilder()
      .setColor(cardColor(grant.card.suit))
      .setAuthor({ name: member.displayName, iconURL: member.displayAvatarURL({ size: 64 }) })
      .setTitle(`🃏 ${grant.card.label} — ${grant.card.name}`)
      .setDescription([`${member} earned a card: ${reason}`, ...grantLines(grant)].join('\n'))
      .setThumbnail(`attachment://card-${grant.card.id}.png`);
    try {
      await target.send({ embeds: [embed], files: [file], allowedMentions: { parse: [] } });
    } catch (err) {
      logger.warn({ err }, 'Could not announce card reward');
    }
  }
}
