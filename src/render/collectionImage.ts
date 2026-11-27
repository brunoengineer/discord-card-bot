import { createCanvas, loadImage, type Image, type SKRSContext2D } from '@napi-rs/canvas';
import { SUITS, SUIT_NAME, cardIdsOfSuit } from '../cards/deck.js';
import type { HandResult } from '../poker/evaluator.js';
import { COLORS, FONT, drawCard, drawFelt, drawSuit, fitText, loadFonts, roundRect } from './cardArt.js';

export interface CollectionImageInput {
  displayName: string;
  avatarUrl?: string;
  seasonNumber: number;
  /** cardId -> copies owned */
  owned: Map<number, number>;
  topHands: HandResult[];
}

const W = 1600;
const H = 750;
const CARD_W = 82;
const CARD_H = 115;
const GAP_X = 8;
const GAP_Y = 14;
const GRID_X = 48;
const GRID_Y = 168;
const PANEL_X = GRID_X + 13 * CARD_W + 12 * GAP_X + 32;
const PANEL_W = W - PANEL_X - 48;

async function fetchAvatar(url: string | undefined): Promise<Image | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    return await loadImage(Buffer.from(await res.arrayBuffer()));
  } catch {
    return null;
  }
}

function drawAvatar(ctx: SKRSContext2D, avatar: Image | null, name: string, x: number, y: number, size: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatar) {
    ctx.drawImage(avatar, x, y, size, size);
  } else {
    ctx.fillStyle = COLORS.goldDeep;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = COLORS.black;
    ctx.font = `800 ${size * 0.45}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((name[0] ?? '?').toUpperCase(), x + size / 2, y + size / 2 + 2);
  }
  ctx.restore();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2 + 1.5, 0, Math.PI * 2);
  ctx.stroke();
}

/** Renders the 52-card collection: owned cards in colour, missing ones faded, plus the top 3 hands. */
export async function renderCollection(input: CollectionImageInput): Promise<Buffer> {
  loadFonts();
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  drawFelt(ctx, W, H);

  const unique = input.owned.size;
  const total = [...input.owned.values()].reduce((a, b) => a + b, 0);
  const highlight = new Set(input.topHands[0]?.cards ?? []);

  // Header.
  const avatar = await fetchAvatar(input.avatarUrl);
  drawAvatar(ctx, avatar, input.displayName, 48, 40, 92);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.text;
  ctx.font = `800 42px ${FONT}`;
  ctx.fillText(fitText(ctx, input.displayName, 640), 162, 88);
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = `500 22px ${FONT}`;
  const dupes = total - unique;
  ctx.fillText(
    `Season ${input.seasonNumber}  ·  ${unique}/52 cards${dupes > 0 ? `  ·  ${dupes} duplicate${dupes > 1 ? 's' : ''}` : ''}`,
    162,
    124,
  );

  // Progress bar + per-suit counters (top right).
  const barW = 520;
  const barX = W - 48 - barW;
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('COLLECTION', barX, 66);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round((unique / 52) * 100)}%`, barX + barW, 66);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, barX, 78, barW, 14, 7);
  ctx.fill();
  if (unique > 0) {
    const g = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    g.addColorStop(0, COLORS.goldDeep);
    g.addColorStop(1, COLORS.gold);
    ctx.fillStyle = g;
    roundRect(ctx, barX, 78, Math.max(14, (barW * unique) / 52), 14, 7);
    ctx.fill();
  }
  SUITS.forEach((suit, i) => {
    const n = cardIdsOfSuit(suit).filter((id) => input.owned.has(id)).length;
    const sx = barX + i * (barW / 4);
    const color = suit === 'hearts' || suit === 'diamonds' ? '#ff6b7d' : '#ffffff';
    drawSuit(ctx, suit, sx + 12, 124, 22, color);
    ctx.fillStyle = COLORS.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`${n}/13`, sx + 30, 131);
  });

  // 4 × 13 grid.
  SUITS.forEach((suit, row) => {
    cardIdsOfSuit(suit).forEach((id, col) => {
      const x = GRID_X + col * (CARD_W + GAP_X);
      const y = GRID_Y + row * (CARD_H + GAP_Y);
      const count = input.owned.get(id) ?? 0;
      drawCard(ctx, id, x, y, CARD_W, CARD_H, { owned: count > 0, count, highlight: highlight.has(id) });
    });
  });

  // Top hands panel.
  const panelY = GRID_Y;
  const panelH = 4 * CARD_H + 3 * GAP_Y;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  roundRect(ctx, PANEL_X, panelY, PANEL_W, panelH, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, PANEL_X, panelY, PANEL_W, panelH, 18);
  ctx.stroke();

  ctx.fillStyle = COLORS.gold;
  ctx.font = `800 20px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('TOP POKER HANDS', PANEL_X + 18, panelY + 36);

  if (input.topHands.length === 0) {
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = `500 18px ${FONT}`;
    ctx.fillText('Collect 5 cards to', PANEL_X + 18, panelY + 80);
    ctx.fillText('form your first hand.', PANEL_X + 18, panelY + 106);
  }

  const miniW = 50;
  const miniH = 70;
  const miniGap = (PANEL_W - 36 - 5 * miniW) / 4;
  input.topHands.slice(0, 3).forEach((hand, i) => {
    const top = panelY + 58 + i * 148;
    const [title, detail] = hand.label.includes(', ') ? hand.label.split(', ', 2) : [hand.label, ''];
    ctx.fillStyle = i === 0 ? COLORS.gold : 'rgba(255,255,255,0.55)';
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(`#${i + 1}`, PANEL_X + 18, top + 18);
    ctx.fillStyle = COLORS.text;
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText(fitText(ctx, title ?? '', PANEL_W - 70), PANEL_X + 52, top + 18);
    if (detail) {
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = `500 15px ${FONT}`;
      ctx.fillText(fitText(ctx, detail, PANEL_W - 70), PANEL_X + 52, top + 40);
    }
    hand.cards.forEach((id, j) => {
      drawCard(ctx, id, PANEL_X + 18 + j * (miniW + miniGap), top + 54, miniW, miniH, { owned: true, highlight: i === 0 });
    });
  });

  // Footer.
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = `500 16px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Card Casino  ·  !cards-rules shows how to earn cards  ·  gold glow = best hand', 48, H - 30);
  ctx.textAlign = 'right';
  ctx.fillText(
    SUITS.map((s) => SUIT_NAME[s]).join(' · '),
    W - 48,
    H - 30,
  );

  return canvas.toBuffer('image/png');
}
