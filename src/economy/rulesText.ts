import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { game, type GameConfig } from '../config/game.js';
import { db } from '../db/prisma.js';

export const RULES_SETTING_KEY = 'cardsRules';
const TEMPLATE_PATH = join(process.cwd(), 'config', 'cards-rules.md');

export function defaultRulesTemplate(): string {
  try {
    return readFileSync(TEMPLATE_PATH, 'utf8');
  } catch {
    return '## 🃏 How to collect cards\nReact first to card drops in chat with {drops.claimEmoji}!';
  }
}

/** Replaces {path.to.value} with values from game.yml, e.g. {hearts.pointsPerCard}. Unknown ones stay as-is. */
export function fillPlaceholders(text: string, cfg: GameConfig): string {
  return text.replace(/\{([\w.]+)\}/g, (whole, path: string) => {
    let value: unknown = cfg;
    for (const key of path.split('.')) {
      if (value && typeof value === 'object' && key in value) value = (value as Record<string, unknown>)[key];
      else return whole;
    }
    return Array.isArray(value) ? value.join(', ') : typeof value === 'object' ? whole : String(value);
  });
}

export async function getRulesTemplate(): Promise<{ text: string; custom: boolean }> {
  const row = await db().guildSetting.findUnique({ where: { key: RULES_SETTING_KEY } });
  return row ? { text: row.value, custom: true } : { text: defaultRulesTemplate(), custom: false };
}

export async function getRulesText(): Promise<string> {
  return fillPlaceholders((await getRulesTemplate()).text, game());
}

export async function setRulesText(text: string): Promise<void> {
  await db().guildSetting.upsert({
    where: { key: RULES_SETTING_KEY },
    create: { key: RULES_SETTING_KEY, value: text },
    update: { value: text },
  });
}

export async function resetRulesText(): Promise<void> {
  await db().guildSetting.deleteMany({ where: { key: RULES_SETTING_KEY } });
}

/** Splits long text into chunks that fit in embed descriptions (4096 chars), on line breaks. */
export function chunkText(text: string, max = 4000): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const line of text.split('\n')) {
    if ((current + line).length + 1 > max && current) {
      chunks.push(current);
      current = '';
    }
    current += (current ? '\n' : '') + line;
  }
  if (current) chunks.push(current);
  return chunks.slice(0, 10);
}
