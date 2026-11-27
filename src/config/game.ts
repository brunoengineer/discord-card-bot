import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { z } from 'zod';

const ref = z.string().min(1);
const refList = z.array(ref).default([]);

export const GameConfigSchema = z.object({
  prefix: z.string().min(1).default('!'),
  timezone: z.string().default('UTC'),
  channels: z.object({
    verify: ref.default('verify'),
    initialRules: ref.default('initial-rules'),
    cards: ref.default('cards'),
    memes: ref.default('memes'),
    suggestions: ref.default('suggestions'),
    casino: ref.default('casino'),
    modLog: ref.default('mod-log'),
    hallOfFame: ref.default('hall-of-fame'),
  }),
  roles: z.object({
    verified: ref.default('Verified'),
    player: ref.default('Player'),
    moderator: ref.default('Moderator'),
  }),
  announceRewardsIn: z.enum(['same', 'cards']).default('same'),
  drops: z.object({
    enabled: z.boolean().default(true),
    channels: refList,
    minMessagesBetweenDrops: z.number().int().min(0).default(25),
    cooldownMinutes: z.number().min(0).default(20),
    chancePerMessage: z.number().min(0).max(1).default(0.15),
    maxDropsPerHour: z.number().int().min(1).default(2),
    expireMinutes: z.number().min(1).default(10),
    claimEmoji: z.string().default('🃏'),
  }),
  leaderboard: z.object({
    size: z.number().int().min(1).max(25).default(20),
    minUniqueCards: z.number().int().min(0).default(5),
    minAllTimeCards: z.number().int().min(0).default(5),
  }),
  hearts: z.object({
    enabled: z.boolean().default(true),
    channels: refList,
    excludedChannels: refList,
    minChars: z.number().int().min(0).default(20),
    minWords: z.number().int().min(0).default(4),
    cooldownSeconds: z.number().min(0).default(45),
    duplicateWindow: z.number().int().min(0).default(20),
    pointsPerMessage: z.number().min(0).default(1),
    pointsPerReactionReceived: z.number().min(0).default(0.5),
    maxReactionsCountedPerMessage: z.number().int().min(0).default(3),
    pointsPerCard: z.number().positive().default(30),
    maxCardsPerDay: z.number().int().min(0).default(2),
  }),
  diamonds: z.object({
    enabled: z.boolean().default(true),
    approveEmoji: z.string().default('♦️'),
    pointsPerApproval: z.number().min(0).default(1),
    viralReactions: z.number().int().min(1).default(10),
    viralPoints: z.number().min(0).default(2),
    pointsPerCard: z.number().positive().default(3),
    maxCardsPerDay: z.number().int().min(0).default(1),
  }),
  clubs: z.object({
    enabled: z.boolean().default(true),
    approveEmoji: z.string().default('♣️'),
    maxCardsPerWeek: z.number().int().min(0).default(3),
  }),
  spades: z.object({
    enabled: z.boolean().default(true),
    playsPerDay: z.number().int().min(1).default(5),
    pointsPerCard: z.number().positive().default(4),
    maxCardsPerDay: z.number().int().min(0).default(1),
  }),
  reset: z.object({
    adminOnly: z.boolean().default(false),
  }),
});

export type GameConfig = z.infer<typeof GameConfigSchema>;

let current: GameConfig | undefined;

export function parseGameConfig(yamlText: string): GameConfig {
  const data: unknown = parse(yamlText) ?? {};
  const parsed = GameConfigSchema.safeParse(data);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid game config:\n${lines.join('\n')}`);
  }
  return parsed.data;
}

export function loadGameConfig(path: string): GameConfig {
  current = parseGameConfig(readFileSync(path, 'utf8'));
  return current;
}

/** The loaded game config. Tests can inject one with setGameConfig(). */
export function game(): GameConfig {
  if (!current) throw new Error('Game config not loaded: call loadGameConfig() first');
  return current;
}

export function setGameConfig(cfg: GameConfig): void {
  current = cfg;
}
