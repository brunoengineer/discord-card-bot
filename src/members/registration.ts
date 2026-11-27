import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type BaseMessageOptions,
  type GuildMember,
} from 'discord.js';
import { onComponent, UserError } from '../bot/commands.js';
import { modLog } from '../bot/modlog.js';
import { identity, resolveRole } from '../bot/resolve.js';
import { ensureMember } from '../cards/service.js';
import { game } from '../config/game.js';
import { db } from '../db/prisma.js';
import { logger } from '../util/logger.js';

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[a-z]{2,}$/i;

/** Lower-cases and validates an email. Returns null if it is not a plausible address. */
export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return null;
  return email;
}

/** "bruno@example.com" -> "b****@example.com" (for confirmations shown on screen). */
export function maskEmail(email: string): string {
  const [user = '', domain = ''] = email.split('@');
  return `${user.slice(0, 1)}${'*'.repeat(Math.max(3, user.length - 1))}@${domain}`;
}

export const CONSENT_TEXT =
  'By registering, you agree that the server moderators can see your email and use it to contact you about the card game (for example, prizes). ' +
  'You can delete it at any time with /unregister.';

export async function registerEmail(member: GuildMember, raw: string): Promise<string> {
  const email = normalizeEmail(raw);
  if (!email) throw new UserError('That does not look like a valid email address.');
  const owner = await db().member.findUnique({ where: { email } });
  if (owner && owner.id !== member.id) throw new UserError('This email is already registered by another member.');

  const existing = await ensureMember(identity(member));
  const now = new Date();
  await db().member.update({
    where: { id: member.id },
    data: { email, emailConsentAt: now, registeredAt: existing.registeredAt ?? now },
  });

  const role = resolveRole(member.guild, game().roles.player);
  if (role && !member.roles.cache.has(role.id)) {
    await member.roles.add(role, 'Registered as Player').catch((err) => logger.warn({ err }, 'Could not add Player role'));
  }
  await modLog(member.guild, `📝 ${member} ${existing.email ? 'updated their email' : 'registered as **Player**'}.`, 0x57f287);
  return email;
}

export async function unregister(member: GuildMember): Promise<boolean> {
  const row = await db().member.findUnique({ where: { id: member.id } });
  if (!row?.email) return false;
  await db().member.update({
    where: { id: member.id },
    data: { email: null, emailConsentAt: null, registeredAt: null },
  });
  const role = resolveRole(member.guild, game().roles.player);
  if (role && member.roles.cache.has(role.id)) {
    await member.roles.remove(role, 'Unregistered').catch((err) => logger.warn({ err }, 'Could not remove Player role'));
  }
  await modLog(member.guild, `🗑️ ${member} unregistered and their email was deleted.`, 0xed4245);
  return true;
}

/** The pinned panel in #initial-rules. */
export function registrationPanel(): BaseMessageOptions {
  const embed = new EmbedBuilder()
    .setColor(0xf2c14e)
    .setTitle('🎰 Become a Player')
    .setDescription(
      [
        'Register your email to get the **Player** role.',
        'It is optional: you can explore the server and collect cards without it.',
        '',
        `🔒 ${CONSENT_TEXT}`,
      ].join('\n'),
    );
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('register:open').setLabel('Register as Player').setEmoji('📝').setStyle(ButtonStyle.Success),
  );
  return { embeds: [embed], components: [row] };
}

export function emailModal(): ModalBuilder {
  return new ModalBuilder()
    .setCustomId('register:submit')
    .setTitle('Register as Player')
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder()
          .setCustomId('email')
          .setLabel('Your email')
          .setPlaceholder('you@example.com')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(254),
      ),
    );
}

export function registerComponentHandlers(): void {
  onComponent('register', async (interaction, [action]) => {
    if (action === 'open' && interaction.isButton()) {
      await interaction.showModal(emailModal());
      return;
    }
    if (action === 'submit' && interaction.isModalSubmit()) {
      const email = await registerEmail(interaction.member, interaction.fields.getTextInputValue('email'));
      await interaction.reply({
        content: `✅ You are registered as a **Player** with \`${maskEmail(email)}\`. Use \`/unregister\` to delete it at any time.`,
        flags: MessageFlags.Ephemeral,
      });
    }
  });
}
