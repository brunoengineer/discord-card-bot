import { EmbedBuilder, type Guild } from 'discord.js';
import { game } from '../config/game.js';
import { logger } from '../util/logger.js';
import { resolveTextChannel } from './resolve.js';

/** Posts an entry to #mod-log (if it exists) and to the bot log. */
export async function modLog(guild: Guild, text: string, color = 0x5865f2): Promise<void> {
  logger.info({ guild: guild.id }, `[mod-log] ${text}`);
  const channel = resolveTextChannel(guild, game().channels.modLog);
  if (!channel) return;
  try {
    await channel.send({
      embeds: [new EmbedBuilder().setDescription(text).setColor(color).setTimestamp(new Date())],
      allowedMentions: { parse: [] },
    });
  } catch (err) {
    logger.warn({ err }, 'Could not write to mod-log channel');
  }
}
