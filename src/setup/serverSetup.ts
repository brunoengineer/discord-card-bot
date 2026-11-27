/**
 * /setup-server: creates the roles and channels the bot needs, applies permissions so that
 * unverified members only see #verify, and posts the verification + registration panels.
 * Safe to run again: existing roles/channels are reused, panels are not duplicated.
 */
import {
  ChannelType,
  PermissionFlagsBits,
  PermissionsBitField,
  type BaseMessageOptions,
  type Guild,
  type GuildTextBasedChannel,
  type Role,
  type TextChannel,
} from 'discord.js';
import { resolveChannel, resolveRole } from '../bot/resolve.js';
import { game } from '../config/game.js';
import { registrationPanel } from '../members/registration.js';
import { verifyPanel } from '../verification/panel.js';

const P = PermissionFlagsBits;
const snowflake = /^\d{17,20}$/;

async function ensureRole(guild: Guild, ref: string, color: number, report: string[]): Promise<Role | undefined> {
  const existing = resolveRole(guild, ref);
  if (existing) return existing;
  if (snowflake.test(ref)) {
    report.push(`⚠️ Role id ${ref} from game.yml does not exist.`);
    return undefined;
  }
  const role = await guild.roles.create({ name: ref, colors: { primaryColor: color }, reason: 'Card bot setup' });
  report.push(`➕ Created role **${role.name}**`);
  return role;
}

async function ensureTextChannel(guild: Guild, ref: string, parentId: string | undefined, report: string[]) {
  const existing = resolveChannel(guild, ref);
  if (existing) return existing.type === ChannelType.GuildText ? (existing as TextChannel) : undefined;
  if (snowflake.test(ref)) {
    report.push(`⚠️ Channel id ${ref} from game.yml does not exist.`);
    return undefined;
  }
  const ch = await guild.channels.create({ name: ref, type: ChannelType.GuildText, parent: parentId, reason: 'Card bot setup' });
  report.push(`➕ Created channel ${ch}`);
  return ch;
}

/** Posts a panel unless the bot already posted one with the same title in the last 50 messages. */
async function ensurePanel(channel: GuildTextBasedChannel, panel: BaseMessageOptions, pin: boolean, report: string[]) {
  const title = (panel.embeds?.[0] as { data?: { title?: string } } | undefined)?.data?.title;
  const recent = await channel.messages.fetch({ limit: 50 }).catch(() => undefined);
  const already = recent?.find((m) => m.author.id === channel.client.user.id && m.embeds[0]?.title === title);
  if (already) {
    await already.edit(panel).catch(() => undefined);
    report.push(`♻️ Updated the panel in ${channel}`);
    return;
  }
  const msg = await channel.send(panel);
  if (pin) await msg.pin().catch(() => undefined);
  report.push(`📌 Posted the panel in ${channel}`);
}

export async function setupServer(guild: Guild, opts: { lock: boolean }): Promise<string[]> {
  const report: string[] = [];
  const cfg = game();
  const me = await guild.members.fetchMe();
  const everyone = guild.roles.everyone;

  // 1. Roles
  const verified = await ensureRole(guild, cfg.roles.verified, 0x57f287, report);
  const player = await ensureRole(guild, cfg.roles.player, 0xf2c14e, report);
  const moderator = await ensureRole(guild, cfg.roles.moderator, 0x5865f2, report);
  for (const r of [verified, player]) {
    if (r && r.position >= me.roles.highest.position) {
      report.push(`⚠️ Move the bot's role **above** **${r.name}** in Server Settings > Roles, or it cannot give that role.`);
    }
  }

  // 2. Channels (missing ones go into a "Card Casino" category)
  const ch = cfg.channels;
  const needed = [ch.verify, ch.initialRules, ch.cards, ch.memes, ch.suggestions, ch.casino, ch.modLog, ch.hallOfFame];
  let parentId: string | undefined;
  if (needed.some((n) => !resolveChannel(guild, n))) {
    const cat =
      guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name === '🃏 Card Casino') ??
      (await guild.channels.create({ name: '🃏 Card Casino', type: ChannelType.GuildCategory, reason: 'Card bot setup' }));
    parentId = cat.id;
  }
  const channels: Record<string, TextChannel | undefined> = {};
  for (const [key, ref] of Object.entries(ch)) channels[key] = await ensureTextChannel(guild, ref, parentId, report);

  const botAllow = { ViewChannel: true, SendMessages: true, EmbedLinks: true, AttachFiles: true, AddReactions: true, ReadMessageHistory: true, ManageMessages: true };

  // 3. Channel permissions
  if (channels.verify) {
    await channels.verify.permissionOverwrites.edit(everyone, { ViewChannel: true, ReadMessageHistory: true, SendMessages: false });
    if (verified) await channels.verify.permissionOverwrites.edit(verified, { ViewChannel: false });
    await channels.verify.permissionOverwrites.edit(me, botAllow);
  }
  for (const key of ['initialRules', 'hallOfFame'] as const) {
    const c = channels[key];
    if (!c) continue;
    await c.permissionOverwrites.edit(everyone, { SendMessages: false, AddReactions: false });
    await c.permissionOverwrites.edit(me, botAllow);
  }
  if (channels.modLog) {
    await channels.modLog.permissionOverwrites.edit(everyone, { ViewChannel: false });
    if (verified) await channels.modLog.permissionOverwrites.edit(verified, { ViewChannel: false });
    if (moderator) await channels.modLog.permissionOverwrites.edit(moderator, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true });
    await channels.modLog.permissionOverwrites.edit(me, botAllow);
  }
  report.push('🔐 Channel permissions applied (#verify public, #initial-rules / #hall-of-fame read-only, #mod-log private).');

  // 4. Lock the server: @everyone can't see channels, Verified (and Moderator) can.
  if (opts.lock && verified) {
    const view = new PermissionsBitField(P.ViewChannel);
    if (everyone.permissions.has(P.ViewChannel)) {
      await everyone.setPermissions(everyone.permissions.remove(view), 'Card bot setup: hide channels until verified');
      report.push('🔒 Removed **View Channels** from @everyone (new members only see #verify).');
    }
    for (const r of [verified, moderator]) {
      if (r && !r.permissions.has(P.ViewChannel)) {
        await r.setPermissions(r.permissions.add(view, P.ReadMessageHistory, P.SendMessages, P.AddReactions, P.UseApplicationCommands));
        report.push(`🔓 **${r.name}** can now see the channels.`);
      }
    }
    const leaks = guild.channels.cache.filter(
      (c) =>
        c.id !== channels.verify?.id &&
        'permissionOverwrites' in c &&
        c.permissionOverwrites.cache.get(everyone.id)?.allow.has(P.ViewChannel),
    );
    if (leaks.size) {
      report.push(`⚠️ These channels explicitly allow @everyone to view them (still visible before verification): ${leaks.map((c) => `${c}`).join(', ')}`);
    }
  } else if (!opts.lock) {
    report.push('ℹ️ Lock skipped: @everyone permissions were not changed.');
  }

  // 5. Panels
  if (channels.verify) await ensurePanel(channels.verify, verifyPanel(), false, report);
  if (channels.initialRules) await ensurePanel(channels.initialRules, registrationPanel(), true, report);

  if (!me.permissions.has(P.ManageMessages)) report.push('ℹ️ Give the bot **Manage Messages** so it can delete `!register` messages and remove bad reactions.');
  return report;
}
