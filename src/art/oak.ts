import type { Season } from '../core/seasons';
import { blob, canvas, random, rect, type Ctx } from './pixel';
import { dress } from './seasons';

/** The old oak from close by, at dusk. */
const LEAF = ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'];
const SKY = ['#2a2f63', '#3b3a72', '#57467f', '#7d5688', '#a86a86', '#d4867c', '#efa676', '#f8c884'];

/** Where the lanterns go, measured from the foot of the trunk. The first ones hang low. */
export const HOOKS: readonly { x: number; y: number }[] = [{ x: -70, y: 42 }, { x: 69, y: 47 }, { x: -46, y: 58 }, { x: 45, y: 64 }, { x: -21, y: 74 }];
/** Height of the boughs over the hooks, where the ropes run. */
export const BOUGH = 17;

/** Hills, meadow and tree in the evening light, with a sky full of stars behind them. */
export function drawOak(w: number, h: number, ground: number, level: number, season: Season | undefined): HTMLCanvasElement {
  const { el: land, ctx: c } = canvas(w, h), r = random(21), mid = Math.round(w / 2), line = ground - 9;
  for (let x = 0; x < w; x++) {
    const a = line - 22 - Math.sin(x / 38 + 1) * 8 - Math.sin(x / 15) * 2, b = line - 9 - Math.sin(x / 27 + 3) * 5;
    rect(c, x, a, 1, line - a, '#9fd07c');
    rect(c, x, b, 1, line - b, '#86c25a');
  }
  rect(c, 0, line, w, h - line, '#74b544');
  for (let x = 0; x < w; x += 16) for (let y = line; y < h; y += 16) if (((x + y - line) / 16) % 2) rect(c, x, y, 16, 16, '#7bbd49');
  for (let i = 0; i < w * 0.9; i++) rect(c, r() * w, line + r() * (h - line), 1, 1 + r() * 2, r() < 0.5 ? '#64a43b' : '#8fce5a');
  // the trunk with its roots, and a bough for every pair of hooks
  const wide = 11 + Math.round(level * 0.6);
  for (let y = 0; y < 96; y++) {
    const k = wide - Math.min(5, y / 9) + Math.max(0, 7 - y) * 1.1;
    rect(c, mid - k, ground - y, k * 2, 1, '#6b4226');
    rect(c, mid - k, ground - y, k * 0.8, 1, '#8a5a35');
    rect(c, mid - k, ground - y, 1, 1, '#a8713f');
  }
  for (const { x, y } of HOOKS) {
    const s = Math.sign(x), far = Math.abs(x) + 9, top = y + BOUGH;
    for (let i = 4; i < far; i++) {
      const t = i / far, thick = Math.round(9 - t * 6), at = ground - top - 2 + (1 - t) ** 2 * 26;
      rect(c, mid + s * i, at, 1, thick, '#6b4226');
      rect(c, mid + s * i, at, 1, 1, '#a8713f');
    }
  }
  for (let i = 0; i < 26; i++) rect(c, mid - 8 + r() * 15, ground - 4 - r() * 78, 1, 3 + r() * 6, i % 3 ? '#5a3420' : '#7a4a28');
  // the crown
  const q = 62 + level * 2, up = ground - 116;
  for (const [x, y, a, b, seed] of [[-0.86, 14, 0.52, 27, 3], [0.88, 11, 0.52, 27, 5], [-0.5, -3, 0.56, 32, 7], [0.5, -5, 0.56, 32, 11], [0, -16, 0.66, 36, 13], [0, 6, 0.6, 24, 17]] as const) blob(c, mid + x * q, up + y, Math.round(a * q), b, LEAF, seed + level);
  // the stone with the gifts
  rect(c, mid - 27, ground + 6, 54, 9, '#9a9f98');
  rect(c, mid - 30, ground + 2, 60, 5, '#c3c8c0');
  rect(c, mid - 27, ground + 14, 54, 1, '#72776f');
  ['#f0801f', '#7cc444', '#e23b2a', '#e9b93c', '#a987e0'].slice(0, 2 + Math.ceil(level / 3)).forEach((col, i, all) => { const x = mid - all.length * 5 + i * 10; rect(c, x, ground - 4, 8, 6, col); rect(c, x + 2, ground - 6, 4, 2, col); rect(c, x, ground, 8, 2, 'rgba(0,0,0,.2)'); });

  const { el, ctx } = canvas(w, h), low = line - 18, evening = dress(land, season);
  for (let y = 0; y < h; y++) rect(ctx, 0, y, w, 1, SKY[Math.max(0, Math.min(SKY.length - 1, Math.floor(((y - low) / (low + 40)) * SKY.length + SKY.length)))]);
  for (let i = 0; i < w / 3; i++) { const y = r() ** 1.6 * low * 0.8; rect(ctx, r() * w, y, 1, 1, i % 4 ? '#c9b8d8' : '#fff4e0'); }
  const over = evening.getContext('2d')!;
  over.globalCompositeOperation = 'source-atop';
  over.fillStyle = 'rgba(36,30,92,.5)';
  over.fillRect(0, 0, w, h);
  ctx.drawImage(evening, 0, 0);
  return el;
}

/** One lantern, hanging from its ring at (x, y). */
export function drawLantern(c: Ctx, x: number, y: number, lit: boolean, flicker = 1): void {
  rect(c, x - 1, y - 2, 3, 2, '#2b190f');
  rect(c, x - 3, y, 7, 2, lit ? '#8a5a35' : '#5d3a22');
  rect(c, x - 4, y + 2, 9, 9, '#3a2314');
  rect(c, x - 3, y + 2, 7, 8, lit ? '#ffb52e' : '#5a6478');
  if (lit) { rect(c, x - 2, y + 3, 5, 6, '#ffe07a'); rect(c, x, y + 5 - Math.round(flicker), 1, 3 + Math.round(flicker), '#fffbe0'); } else rect(c, x - 2, y + 3, 2, 3, '#8f9bb0');
  rect(c, x, y + 2, 1, 1, '#3a2314');
  rect(c, x - 4, y + 11, 9, 2, lit ? '#8a5a35' : '#5d3a22');
}

/** Warm light around a lantern, in steps so that it stays pixels. */
export function drawGlow(c: Ctx, x: number, y: number, size: number, strength: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const [k, a] of [[1, 0.1], [0.68, 0.13], [0.38, 0.18]]) {
    c.fillStyle = `rgba(255,164,62,${a * strength})`;
    const s = Math.round(size * k);
    for (let j = -s; j <= s; j += 2) { const half = Math.round(Math.sqrt(s * s - j * j) / 2) * 2; c.fillRect(Math.round(x) - half, Math.round(y) + j, half * 2, 2); }
  }
  c.restore();
}

/** Somebody from the village who came to see the lights. */
export function drawGuest(c: Ctx, x: number, y: number, who: number, hop: number): void {
  const [skin, hair, shirt] = [['#f2c9a0', '#b5432a', '#4c9137'], ['#e8b88c', '#e8e4df', '#3f6fa8'], ['#a8714a', '#2b190f', '#f0a81f'], ['#f2c9a0', '#8a5a35', '#c85a7f'], ['#d49b6a', '#3a2314', '#5b3378']][who % 5], b = y - hop;
  rect(c, x - 5, y - 1, 11, 2, 'rgba(10,8,40,.4)');
  rect(c, x - 3, b - 7, 3, 7, '#4a3c50'); rect(c, x + 1, b - 7, 3, 7, '#3c3044');
  rect(c, x - 4, b - 16, 9, 10, shirt);
  rect(c, x - 4, b - 24, 9, 8, skin);
  rect(c, x - 5, b - 27, 11, 5, hair);
  if (who % 2) rect(c, x - 5, b - 24, 2, 7, hair);
  // They look up into the tree.
  rect(c, x - 2, b - 22, 1, 1, '#2b190f'); rect(c, x + 2, b - 22, 1, 1, '#2b190f');
  if (hop > 1) { rect(c, x - 7, b - 20, 3, 5, shirt); rect(c, x + 5, b - 20, 3, 5, shirt); }
}
