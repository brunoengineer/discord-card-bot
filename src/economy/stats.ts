import { game } from '../config/game.js';
import { db } from '../db/prisma.js';
import { dayKey } from '../util/time.js';

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (idx - lo);
}

/**
 * Daily heart points of active members over the last `days` days.
 * The rule of thumb is pointsPerCard ≈ median, so a typical active member earns ~1 heart/day.
 */
export async function heartsDailyStats(days = 14) {
  const since = dayKey(new Date(Date.now() - days * 86_400_000), game().timezone);
  const rows = await db().dailyActivity.findMany({ where: { dayKey: { gte: since }, heartPoints: { gt: 0 } } });
  const values = rows.map((r) => r.heartPoints).sort((a, b) => a - b);
  const members = new Set(rows.map((r) => r.memberId)).size;
  const median = percentile(values, 0.5);
  const p90 = percentile(values, 0.9);
  const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const ppc = game().hearts.pointsPerCard;
  return {
    days,
    samples: values.length,
    members,
    median,
    p90,
    mean,
    pointsPerCard: ppc,
    suggestedPointsPerCard: Math.max(5, Math.round(median)),
    /** Days for a median member to finish the hearts suit (13 cards, missing cards first). */
    daysToFullSuitMedian: median > 0 ? Math.ceil((13 * ppc) / median) : null,
  };
}
