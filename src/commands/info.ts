import { EmbedBuilder } from 'discord.js';
import { usageOf, type Command } from '../bot/commands.js';
import { isAdmin, isModerator } from '../bot/permissions.js';
import { chunkText, getRulesText } from '../economy/rulesText.js';

export const cardsRulesCommand: Command = {
  name: 'cards-rules',
  aliases: ['rules-cards', 'how'],
  description: 'How to earn new cards',
  category: 'info',
  async run(ctx) {
    const text = await getRulesText();
    const embeds = chunkText(text).map((chunk) => new EmbedBuilder().setColor(0xf2c14e).setDescription(chunk));
    await ctx.reply({ embeds });
  },
};

const CATEGORY_TITLE: Record<Command['category'], string> = {
  cards: '🃏 Cards',
  leaderboards: '🏆 Leaderboards',
  player: '📝 Player',
  casino: '🎰 Casino (♠ spades)',
  info: 'ℹ️ Info',
  moderation: '🛡️ Moderators',
};

/** Built lazily to avoid an import cycle with the command index. */
export function makeHelpCommand(all: () => Command[]): Command {
  return {
    name: 'help',
    aliases: ['commands'],
    description: 'List the bot commands',
    category: 'info',
    async run(ctx) {
      const mod = isModerator(ctx.member);
      const admin = isAdmin(ctx.member);
      const visible = all().filter((c) => c.access === undefined || c.access === 'everyone' || (c.access === 'moderator' ? mod : admin));
      const embed = new EmbedBuilder()
        .setColor(0xf2c14e)
        .setTitle('🎰 Card Casino commands')
        .setDescription('Every command works with `!` and as a `/slash` command.');
      for (const cat of Object.keys(CATEGORY_TITLE) as Command['category'][]) {
        const cmds = visible.filter((c) => c.category === cat);
        if (!cmds.length) continue;
        embed.addFields({
          name: CATEGORY_TITLE[cat],
          value: cmds.map((c) => `\`${usageOf(c)}\` ${c.description}`).join('\n').slice(0, 1024),
        });
      }
      await ctx.reply({ embeds: [embed] }, { ephemeral: true });
    },
  };
}
