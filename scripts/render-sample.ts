/**
 * Writes sample images to ./tmp so the art can be checked without Discord:
 *   npm run render:sample
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { bestHands } from '../src/poker/evaluator.js';
import { renderCollection } from '../src/render/collectionImage.js';
import { renderSingleCard } from '../src/render/singleCard.js';

mkdirSync('tmp', { recursive: true });

const owned = new Map<number, number>();
// A typical mid-season collection (17 cards, a few duplicates).
for (const id of [1, 5, 8, 11, 13, 14, 16, 18, 22, 25, 26, 31, 34, 39, 40, 49, 20]) owned.set(id, 1);
owned.set(13, 2);
owned.set(25, 3);

const top = bestHands(owned.keys(), 3);
writeFileSync(
  'tmp/collection-sample.png',
  await renderCollection({ displayName: 'HighRoller_99', seasonNumber: 1, owned, topHands: top }),
);
writeFileSync(
  'tmp/collection-empty.png',
  await renderCollection({ displayName: 'NewPlayer', seasonNumber: 1, owned: new Map(), topHands: [] }),
);
const full = new Map(Array.from({ length: 52 }, (_, i) => [i + 1, 1] as [number, number]));
writeFileSync(
  'tmp/collection-full.png',
  await renderCollection({ displayName: 'The 52/52 Master', seasonNumber: 3, owned: full, topHands: bestHands(full.keys(), 3) }),
);
writeFileSync('tmp/drop-sample.png', renderSingleCard(25));
writeFileSync('tmp/drop-ace.png', renderSingleCard(1));

console.log('Top hands:', top.map((h) => h.label).join(' | '));
console.log('Wrote tmp/collection-sample.png, tmp/collection-empty.png, tmp/collection-full.png, tmp/drop-sample.png, tmp/drop-ace.png');
