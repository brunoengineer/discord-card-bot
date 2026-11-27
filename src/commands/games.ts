import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  type GuildMember,
  type GuildTextBasedChannel,
  type Message,
} from 'discord.js';
import { onComponent, UserError, type Command } from '../bot/commands.js';
import { card } from '../cards/deck.js';
import { game } from '../config/game.js';
import { balances } from '../economy/ledger.js';
import {
  COIN,
  RPS,
  RPS_EMOJI,
  blackjackHit,
  blackjackReward,
  blackjackStand,
  handTotal,
  newBlackjack,
  parseRouletteBet,
  playCoinflip,
  playHighCard,
  playRoulette,
  playRps,
  playSlots,
  type BlackjackState,
  type CoinSide,
  type RpsChoice,
} from '../games/logic.js';
import { assertCasinoChannel, consumePlay, playsLeft, refundPlay, rewardLine, rewardSpades } from '../games/service.js';
import { logger } from '../util/logger.js';

const GREEN = 0x57f287;
const RED = 0xed4245;
const GREY = 0x4f545c;

export const rouletteCommand: Command = {
  name: 'roulette',
  description: 'Bet on red/black/odd/even/low/high (1 pt) or a number 0–36 (jackpot)',
  usage: '!roulette <red|black|odd|even|low|high|0-36>',
  category: 'casino',
  options: [{ name: 'bet', description: 'red, black, odd, even, low (1-18), high (19-36) or a number 0–36', type: 'string', required: true }],
  async run(ctx) {
    assertCasinoChannel(ctx.channel);
    const bet = parseRouletteBet(ctx.str('bet') ?? '');
    if (bet === null) throw new UserError('Bet on `red`, `black`, `odd`, `even`, `low`, `high` or a number `0`–`36`.');
    const left = await consumePlay(ctx.member);
    const r = playRoulette(bet);
    const dot = { green: '🟢', red: '🔴', black: '⚫' }[r.color];
    const res = r.win ? await rewardSpades(ctx.member, r.reward, ctx.channel) : null;
    await ctx.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(r.win ? GREEN : RED)
          .setTitle(`🎡 Roulette: ${dot} ${r.n}`)
          .setDescription(
            `${ctx.member} bet on **${bet}**: ${r.win ? '**you win!** 🎉' : 'no luck this time.'}\n${rewardLine(r.reward, res, left)}`,
          )
          .setFooter({ text: `Win chance: ${r.odds}` }),
      ],
    });
  },
};

export const rpsCommand: Command = {
  name: 'rps',
  description: 'Rock, paper, scissors against the bot (ties are free)',
  category: 'casino',
  options: [{ name: 'choice', description: 'rock, paper or scissors', type: 'string', required: true, choices: RPS }],
  async run(ctx) {
    assertCasinoChannel(ctx.channel);
    const choice = ctx.str('choice') as RpsChoice;
    const left = await consumePlay(ctx.member);
    const r = playRps(choice);
    if (r.outcome === 'tie') await refundPlay(ctx.member.id);
    const res = r.outcome === 'win' ? await rewardSpades(ctx.member, r.reward, ctx.channel) : null;
    const text = { win: '**You win!** 🎉', lose: 'The bot wins.', tie: "**Tie!** This play doesn't count, go again." }[r.outcome];
    await ctx.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(r.outcome === 'win' ? GREEN : r.outcome === 'tie' ? GREY : RED)
          .setTitle(`${RPS_EMOJI[choice]} vs ${RPS_EMOJI[r.bot]}`)
          .setDescription(`${ctx.member}: ${text}\n${rewardLine(r.reward, res, r.outcome === 'tie' ? left + 1 : left)}`)
          .setFooter({ text: 'Win chance: 1/3 (ties are replayed)' }),
      ],
    });
  },
};

export const coinflipCommand: Command = {
  name: 'coinflip',
  aliases: ['flip'],
  description: 'Call heads or tails',
  category: 'casino',
  options: [{ name: 'side', description: 'heads or tails', type: 'string', required: true, choices: COIN }],
  async run(ctx) {
    assertCasinoChannel(ctx.channel);
    const call = ctx.str('side') as CoinSide;
    const left = await consumePlay(ctx.member);
    const r = playCoinflip(call);
    const res = r.win ? await rewardSpades(ctx.member, r.reward, ctx.channel) : null;
    await ctx.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(r.win ? GREEN : RED)
          .setTitle(`🪙 ${r.side.toUpperCase()}`)
          .setDescription(`${ctx.member} called **${call}**: ${r.win ? '**you win!** 🎉' : 'not this time.'}\n${rewardLine(r.reward, res, left)}`)
          .setFooter({ text: 'Win chance: 50%' }),
      ],
    });
  },
};

export const slotsCommand: Command = {
  name: 'slots',
  description: 'Spin the slot machine: pair 1 pt, triple 2 pts, ♠️♠️♠️ jackpot',
  category: 'casino',
  async run(ctx) {
    assertCasinoChannel(ctx.channel);
    const left = await consumePlay(ctx.member);
    const r = playSlots();
    const res = r.reward.points > 0 || r.reward.instant ? await rewardSpades(ctx.member, r.reward, ctx.channel) : null;
    const text = { jackpot: '💥 **JACKPOT!**', triple: '🎉 **Three of a kind!**', pair: '👍 **A pair!**', none: 'No match.' }[r.outcome];
    await ctx.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(r.outcome === 'none' ? RED : GREEN)
          .setTitle(`🎰 [ ${r.reels.join(' | ')} ]`)
          .setDescription(`${ctx.member}: ${text}\n${rewardLine(r.reward, res, left)}`)
          .setFooter({ text: 'Pair 41.7% · Triple 2.3% · ♠️♠️♠️ 0.46%' }),
      ],
    });
  },
};

// ---------------------------------------------------------------- High card (vs bot or duel)

export const highcardCommand: Command = {
  name: 'highcard',
  description: 'Draw a card against the bot, or challenge a member to a duel',
  category: 'casino',
  options: [{ name: 'opponent', description: 'Challenge a member (both use a play)', type: 'user' }],
  async run(ctx) {
    assertCasinoChannel(ctx.channel);
    const opponent = ctx.user('opponent');
    if (opponent && opponent.id !== ctx.member.id) {
      if (opponent.user.bot) throw new UserError('Challenge a human! 🤖');
      if ((await playsLeft(ctx.member.id)) < 1) throw new UserError('You have no casino plays left today.');
      const expires = Date.now() + 60_000;
      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId(`hc:accept:${ctx.member.id}:${opponent.id}:${expires}`).setLabel('Accept duel').setEmoji('⚔️').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`hc:decline:${ctx.member.id}:${opponent.id}:${expires}`).setLabel('Decline').setStyle(ButtonStyle.Secondary),
      );
      await ctx.reply({
        content: `${opponent}`,
        allowedMentions: { users: [opponent.id] },
        embeds: [
          new EmbedBuilder()
            .setColor(0xf2c14e)
            .setTitle('⚔️ High card duel!')
            .setDescription(`${ctx.member} challenges ${opponent}. Highest card wins 1 ♠ point. Each player uses one play.\nExpires in 60 seconds.`),
        ],
        components: [row],
      });
      return;
    }
    const left = await consumePlay(ctx.member);
    const r = playHighCard();
    const win = r.winner === 'a';
    const res = win ? await rewardSpades(ctx.member, { points: 1, instant: false }, ctx.channel) : null;
    await ctx.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(win ? GREEN : RED)
          .setTitle(`🃏 You ${card(r.a).label} vs Bot ${card(r.b).label}`)
          .setDescription(`${ctx.member}: ${win ? '**you win!** 🎉' : 'the bot wins.'}\n${rewardLine({ points: win ? 1 : 0, instant: false }, res, left)}`)
          .setFooter({ text: 'Win chance: 50% (equal ranks are redrawn)' }),
      ],
    });
  },
};

// ---------------------------------------------------------------- Blackjack (buttons)

interface BjSession {
  state: BlackjackState;
  member: GuildMember;
  channel: GuildTextBasedChannel;
  left: number;
  message: Message | null;
  timer: NodeJS.Timeout;
}
const bjSessions = new Map<string, BjSession>();
const BJ_TIMEOUT = 120_000;

function bjView(s: BjSession, extra = '') {
  const { state } = s;
  const show = (ids: number[]) => ids.map((id) => `\`${card(id).label}\``).join(' ');
  const dealerCards = state.done ? show(state.dealer) : `${show(state.dealer.slice(0, 1))} \`??\``;
  const dealerTotal = state.done ? ` (${handTotal(state.dealer).total})` : '';
  const resultText = {
    blackjack: '🂡 **Blackjack!** You win 2 ♠ points.',
    win: '🎉 **You win!**',
    push: '🤝 **Push.** Nobody wins.',
    lose: '💀 **Dealer wins.**',
  };
  const embed = new EmbedBuilder()
    .setColor(!state.done ? 0xf2c14e : state.result === 'win' || state.result === 'blackjack' ? GREEN : state.result === 'push' ? GREY : RED)
    .setTitle('🂡 Blackjack')
    .setDescription(
      [
        `**${s.member.displayName}**: ${show(state.player)} (${handTotal(state.player).total})`,
        `**Dealer**: ${dealerCards}${dealerTotal}`,
        state.done && state.result ? `\n${resultText[state.result]}` : '',
        extra,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .setFooter({ text: 'Dealer stands on 17 · Win ≈ 43% · Blackjack ≈ 4.8%' });
  const components = state.done
    ? []
    : [
        new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setCustomId(`bj:hit:${s.member.id}`).setLabel('Hit').setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId(`bj:stand:${s.member.id}`).setLabel('Stand').setStyle(ButtonStyle.Secondary),
        ),
      ];
  return { embeds: [embed], components };
}

async function finishBlackjack(s: BjSession): Promise<string> {
  clearTimeout(s.timer);
  bjSessions.delete(s.member.id);
  const reward = blackjackReward(s.state.result);
  const res = reward.points > 0 ? await rewardSpades(s.member, reward, s.channel) : null;
  return rewardLine(reward, res, s.left);
}

export const blackjackCommand: Command = {
  name: 'blackjack',
  aliases: ['bj', '21'],
  description: 'Play blackjack against the dealer (Hit / Stand buttons)',
  category: 'casino',
  async run(ctx) {
    assertCasinoChannel(ctx.channel);
    if (bjSessions.has(ctx.member.id)) throw new UserError('Finish your current blackjack hand first.');
    const left = await consumePlay(ctx.member);
    const session: BjSession = {
      state: newBlackjack(),
      member: ctx.member,
      channel: ctx.channel,
      left,
      message: null,
      timer: setTimeout(() => {
        // Auto-stand when the player walks away.
        blackjackStand(session.state);
        finishBlackjack(session)
          .then((line) => session.message?.edit(bjView(session, `⌛ Time's up: auto-stand.\n${line}`)))
          .catch((err) => logger.warn({ err }, 'Blackjack timeout failed'));
      }, BJ_TIMEOUT),
    };
    if (session.state.done) {
      const line = await finishBlackjack(session);
      await ctx.reply(bjView(session, line));
      return;
    }
    bjSessions.set(ctx.member.id, session);
    session.message = await ctx.reply(bjView(session));
  },
};

export const playsCommand: Command = {
  name: 'plays',
  aliases: ['casino'],
  description: 'Your casino plays left today and ♠ points',
  category: 'casino',
  async run(ctx) {
    const [left, bal] = await Promise.all([playsLeft(ctx.member.id), balances(ctx.member.id)]);
    const s = game().spades;
    await ctx.reply(
      `🎲 **${left}/${s.playsPerDay}** plays left today · ♠ **${bal.spades ?? 0}/${s.pointsPerCard}** points to your next spade (max ${s.maxCardsPerDay}/day).`,
      { ephemeral: true },
    );
  },
};

export function registerGameComponents(): void {
  onComponent('bj', async (interaction, [action, ownerId]) => {
    if (!interaction.isButton()) return;
    if (interaction.user.id !== ownerId) throw new UserError('This is not your hand. Start your own with `/blackjack`.');
    const s = bjSessions.get(ownerId);
    if (!s) {
      await interaction.update({ components: [] });
      return;
    }
    s.message = interaction.message;
    if (action === 'hit') blackjackHit(s.state);
    else blackjackStand(s.state);
    if (!s.state.done) {
      await interaction.update(bjView(s));
      return;
    }
    await interaction.deferUpdate();
    const line = await finishBlackjack(s);
    await interaction.editReply(bjView(s, line));
  });

  onComponent('hc', async (interaction, [action, challengerId, opponentId, expires]) => {
    if (!interaction.isButton()) return;
    if (interaction.user.id !== opponentId) {
      await interaction.reply({ content: 'Only the challenged member can answer.', flags: MessageFlags.Ephemeral });
      return;
    }
    if (action === 'decline' || Date.now() > Number(expires)) {
      await interaction.update({
        content: '',
        embeds: [new EmbedBuilder().setColor(GREY).setTitle(action === 'decline' ? '⚔️ Duel declined' : '⌛ Duel expired')],
        components: [],
      });
      return;
    }
    const guild = interaction.guild;
    const [challenger, opponent] = await Promise.all([guild.members.fetch(challengerId!), guild.members.fetch(opponentId!)]);
    if ((await playsLeft(challenger.id)) < 1) throw new UserError(`${challenger.displayName} has no plays left today.`);
    const oppLeft = await consumePlay(opponent);
    const chalLeft = await consumePlay(challenger).catch(async (err) => {
      await refundPlay(opponent.id);
      throw err;
    });
    const r = playHighCard();
    const winner = r.winner === 'a' ? challenger : opponent;
    const channel = interaction.channel!;
    const res = await rewardSpades(winner, { points: 1, instant: false }, channel);
    await interaction.update({
      content: '',
      embeds: [
        new EmbedBuilder()
          .setColor(GREEN)
          .setTitle(`⚔️ ${card(r.a).label} vs ${card(r.b).label}`)
          .setDescription(
            `${challenger} drew **${card(r.a).name}**, ${opponent} drew **${card(r.b).name}**.\n🏆 ${winner} wins!\n` +
              rewardLine({ points: 1, instant: false }, res, winner.id === challenger.id ? chalLeft : oppLeft),
          ),
      ],
      components: [],
    });
  });
}
