import { db } from '../db/prisma.js';

/**
 * One CSV cell. Values starting with = + - @ (or tab/CR) are prefixed with ' so spreadsheet
 * apps do not run them as formulas (CSV injection). Cells with separators/quotes/newlines are quoted.
 */
export function csvCell(value: unknown, separator = ','): string {
  let s = value === null || value === undefined ? '' : value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (s.includes(separator) || /["\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export const UTF8_BOM = String.fromCharCode(0xfeff);

/** Builds CSV text with a UTF-8 BOM so Excel shows accents correctly. */
export function toCsv(headers: string[], rows: unknown[][], separator = ','): string {
  const lines = [headers, ...rows].map((r) => r.map((v) => csvCell(v, separator)).join(separator));
  return `${UTF8_BOM}${lines.join('\r\n')}\r\n`;
}

export const PLAYER_CSV_HEADERS = [
  'discord_id',
  'username',
  'display_name',
  'email',
  'registered_at',
  'season_unique_cards',
  'season_best_hand',
  'all_time_cards',
];

/** Registered players (members with an email) as CSV. */
export async function buildPlayersCsv(separator = ','): Promise<{ csv: string; count: number }> {
  const members = await db().member.findMany({
    where: { email: { not: null } },
    include: { stats: true, allTime: true },
    orderBy: { registeredAt: 'asc' },
  });
  const rows = members.map((m) => [
    m.id,
    m.username,
    m.displayName,
    m.email,
    m.registeredAt,
    m.stats?.uniqueCount ?? 0,
    m.stats?.bestHandLabel ?? '',
    m.allTime?.totalCardsReceived ?? 0,
  ]);
  return { csv: toCsv(PLAYER_CSV_HEADERS, rows, separator), count: rows.length };
}
