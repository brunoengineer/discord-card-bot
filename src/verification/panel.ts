import { randomBytes } from 'node:crypto';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  type BaseMessageOptions,
} from 'discord.js';
import { onComponent } from '../bot/commands.js';
import { isVerified } from '../bot/permissions.js';
import { identity, resolveRole } from '../bot/resolve.js';
import { ensureMember } from '../cards/service.js';
import { env, turnstileEnabled } from '../config/env.js';
import { game } from '../config/game.js';
import { db } from '../db/prisma.js';

const TOKEN_MINUTES = 15;

/** Creates a one-time verification link valid for 15 minutes (older links of the member are removed). */
export async function createVerificationLink(memberId: string): Promise<string> {
  await db().verificationToken.deleteMany({ where: { memberId } });
  const token = randomBytes(24).toString('base64url');
  await db().verificationToken.create({
    data: { token, memberId, expiresAt: new Date(Date.now() + TOKEN_MINUTES * 60_000) },
  });
  return `${env().PUBLIC_URL}/verify/${token}`;
}

/** The message posted in #verify by /setup-server. Content depends on VERIFICATION_PROVIDER. */
export function verifyPanel(): BaseMessageOptions {
  const provider = env().VERIFICATION_PROVIDER;
  const lines = ['To keep bots out, please prove you are human. All channels unlock right after.', ''];
  if (provider !== 'turnstile') {
    lines.push('🤖 **Captcha.bot**: follow the Captcha.bot message in this channel (or its DM) and solve the captcha.');
  }
  if (provider !== 'captchabot') {
    lines.push('🔐 **Verify button**: click below, open your private link and complete the quick check.');
  }
  const embed = new EmbedBuilder().setColor(0xf2c14e).setTitle('🛡️ Human verification').setDescription(lines.join('\n'));
  if (!turnstileEnabled(env())) return { embeds: [embed] };
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('verify:start').setLabel("Verify I'm human").setEmoji('🛡️').setStyle(ButtonStyle.Primary),
  );
  return { embeds: [embed], components: [row] };
}

export function registerVerifyHandlers(): void {
  onComponent('verify', async (interaction, [action]) => {
    if (action !== 'start' || !interaction.isButton()) return;
    const role = resolveRole(interaction.guild, game().roles.verified);
    if (role && interaction.member.roles.cache.has(role.id)) {
      await interaction.reply({ content: '✅ You are already verified.', flags: MessageFlags.Ephemeral });
      return;
    }
    if (!turnstileEnabled(env())) {
      await interaction.reply({ content: 'Please use Captcha.bot to verify.', flags: MessageFlags.Ephemeral });
      return;
    }
    if (!role && isVerified(interaction.member)) {
      await interaction.reply({ content: 'Verification is not set up yet (no Verified role).', flags: MessageFlags.Ephemeral });
      return;
    }
    await ensureMember(identity(interaction.member));
    const url = await createVerificationLink(interaction.member.id);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel('Open my verification page'),
    );
    await interaction.reply({
      content: `Your private link is valid for ${TOKEN_MINUTES} minutes. Do not share it.`,
      components: [row],
      flags: MessageFlags.Ephemeral,
    });
  });
}
