import { EmbedBuilder, type GuildMember, type PartialGuildMember } from 'discord.js';
import { modLog } from '../bot/modlog.js';
import { identity, resolveRole, resolveTextChannel } from '../bot/resolve.js';
import { ensureMember } from '../cards/service.js';
import { game } from '../config/game.js';
import { db } from '../db/prisma.js';
import { logger } from '../util/logger.js';

function hasVerifiedRole(member: GuildMember | PartialGuildMember): boolean | undefined {
  const role = resolveRole(member.guild, game().roles.verified);
  if (!role) return undefined;
  if (member.partial) return undefined;
  return member.roles.cache.has(role.id);
}

/**
 * Single path for every verification provider: Captcha.bot or our Turnstile page both end
 * with the Verified role being added, and Discord then sends a guildMemberUpdate event.
 */
export async function onMemberUpdate(oldMember: GuildMember | PartialGuildMember, newMember: GuildMember): Promise<void> {
  if (newMember.user.bot) return;
  if (!hasVerifiedRole(newMember)) return;
  if (hasVerifiedRole(oldMember) === true) return;
  await handleMemberVerified(newMember);
}

export async function handleMemberVerified(member: GuildMember): Promise<void> {
  const row = await ensureMember(identity(member));
  if (row.verifiedAt) return; // already welcomed
  await db().member.update({ where: { id: member.id }, data: { verifiedAt: new Date() } });

  const ch = game().channels;
  const rules = resolveTextChannel(member.guild, ch.initialRules);
  const cards = resolveTextChannel(member.guild, ch.cards);
  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle(`✅ Welcome to ${member.guild.name}!`)
    .setDescription(
      [
        'You are verified and every channel is now unlocked. 🎰',
        '',
        `1. ${rules ? `${rules}` : '#initial-rules'}: read the rules and (optionally) register your email to become a **Player**.`,
        `2. Card drops appear in chat: be the first to react with ${game().drops.claimEmoji} to grab them.`,
        `3. ${cards ? `${cards}` : '#cards'}: type \`${game().prefix}cards\` to see your collection and \`${game().prefix}cards-rules\` to learn how to earn cards.`,
      ].join('\n'),
    );
  await member.send({ embeds: [embed] }).catch(() => logger.debug(`Could not DM ${member.user.tag} (DMs closed)`));
  await modLog(member.guild, `✅ ${member} passed human verification.`, 0x57f287);
}

/** A new member arrived: create their row so they show up in the database. */
export async function onMemberJoin(member: GuildMember): Promise<void> {
  if (member.user.bot) return;
  await ensureMember(identity(member));
}
