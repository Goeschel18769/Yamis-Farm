import { blob, random, rect, type Ctx } from '../../src/art/pixel';

export const GRASS = ['#74b544', '#7bbd49', '#64a43b', '#8fce5a'] as const;
const LEAF = ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'];

/** A meadow with sky and hills, seen from the side. */
export function drawMeadow(c: Ctx, w: number, h: number, ground: number, seed = 9): void {
  const r = random(seed), sky = ['#8fd3ea', '#a4dcee', '#bde6f0', '#d8f0ec'];
  for (let y = 0; y < ground; y++) rect(c, 0, y, w, 1, sky[Math.min(3, Math.floor(y / (ground / 4)))]);
  for (let k = 0; k < w / 70; k++) { const x = 12 + k * 72 + r() * 20, y = 10 + r() * 22; for (const [a, b, l] of [[0, 0, 22], [4, -3, 13], [-5, 3, 30]]) rect(c, x + a, y + b, l, 3, '#ffffff'); rect(c, x - 5, y + 6, 30, 1, '#cfeaf2'); }
  for (let x = 0; x < w; x++) {
    const a = ground - 24 - Math.sin(x / 38 + 1) * 8 - Math.sin(x / 15) * 2, b = ground - 12 - Math.sin(x / 27 + 3) * 6;
    rect(c, x, a, 1, ground - a, '#9fd07c');
    rect(c, x, a, 1, 2, '#b4dd8e');
    rect(c, x, b, 1, ground - b, '#86c25a');
  }
  for (let x = -4; x < w + 12; x += 17 + r() * 16) blob(c, x, ground - 5, 7 + r() * 5, 6 + r() * 3, LEAF, x + 3);
  rect(c, 0, ground - 2, w, h - ground + 2, GRASS[0]);
  for (let x = 0; x < w; x += 16) for (let y = ground; y < h; y += 16) if (((x + y - ground) / 16) % 2) rect(c, x, y, 16, 16, GRASS[1]);
  for (let i = 0; i < w * 0.7; i++) rect(c, r() * w, ground - 1 + r() * (h - ground), 1, 1 + r() * 2, r() < 0.5 ? GRASS[2] : GRASS[3]);
}

/** Grass from above, as on the farm. */
export function drawGrass(c: Ctx, w: number, h: number, seed = 5): void {
  const r = random(seed);
  rect(c, 0, 0, w, h, GRASS[0]);
  for (let x = 0; x < w; x += 16) for (let y = 0; y < h; y += 16) if (((x + y) / 16) % 2) rect(c, x, y, 16, 16, GRASS[1]);
  for (let i = 0; i < (w * h) / 60; i++) rect(c, r() * w, r() * h, 1, 1 + r() * 2, r() < 0.55 ? GRASS[2] : GRASS[3]);
  for (let i = 0; i < (w * h) / 900; i++) { const x = r() * w, y = r() * h, k = ['#ffffff', '#ffe066', '#f5a3c0'][Math.floor(r() * 3)]; rect(c, x, y, 2, 2, k); rect(c, x + 1, y + 2, 1, 2, '#4c8f33'); }
}

/** A box in the look of the game: cream, with a thick dark edge. */
export function panel(c: Ctx, x: number, y: number, w: number, h: number, fill = '#fff4d6'): void {
  rect(c, x, y, w, h, '#3a2314');
  rect(c, x + 1, y + 1, w - 2, h - 2, '#a8713f');
  rect(c, x + 2, y + 2, w - 4, h - 4, fill);
}
