import { createCanvas } from '@napi-rs/canvas';
import { drawCard, drawFelt, loadFonts } from './cardArt.js';

/** A single card on felt, used for drops and reward announcements. */
export function renderSingleCard(cardId: number, size: 'large' | 'small' = 'large'): Buffer {
  loadFonts();
  const [w, h, cw] = size === 'large' ? [360, 470, 250] : [200, 260, 140];
  const ch = cw * 1.4;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  drawFelt(ctx, w, h);
  drawCard(ctx, cardId, (w - cw) / 2, (h - ch) / 2, cw, ch, { owned: true, highlight: true });
  return canvas.toBuffer('image/png');
}
