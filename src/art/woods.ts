import type { WoodId } from '../core/materials';
import { blob, canvas, random, rect, type Ctx } from './pixel';

/** The woods, seen from the side: standing and lying trees, stumps, young ones and boulders. */

export const LEAVES: Record<WoodId, readonly string[]> = {
  birch: ['#c2e870', '#92cc4e', '#64a438', '#3c7428'], pine: ['#5f9a5a', '#3f7a48', '#2c5f3a', '#1c452c'], oak: ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'],
};
export const BARK: Record<WoodId, { light: string; mid: string; dark: string; mark: string; face: string }> = {
  birch: { light: '#fffdf4', mid: '#e8e3d4', dark: '#b5ae9c', mark: '#3a3a36', face: '#f2d8a8' }, pine: { light: '#b0714a', mid: '#8f5636', dark: '#643a24', mark: '#4a2a1a', face: '#eec48a' },
  oak: { light: '#8a5a35', mid: '#6b4226', dark: '#4a2c1a', mark: '#3a2314', face: '#dba970' },
};
/** Half of the trunk, the height of the tree, where its lowest leaves hang, half of its crown, and how long the trunk is on the ground. */
export const BUILD: Record<WoodId, { r: number; h: number; low: number; crown: number; trunk: number }> = {
  birch: { r: 2.5, h: 84, low: 40, crown: 17, trunk: 66 }, pine: { r: 3, h: 94, low: 30, crown: 18, trunk: 74 }, oak: { r: 6, h: 92, low: 44, crown: 30, trunk: 64 },
};
/** How thick a trunk is where it lies. */
export const thick = (w: WoodId): number => Math.round(BUILD[w].r * 2 + 1);
const SHADOW = 'rgba(20,40,10,.3)';

function trunk(c: Ctx, x: number, top: number, bottom: number, w: WoodId, r: () => number): void {
  const b = BARK[w], half = BUILD[w].r;
  for (let y = top; y < bottom; y++) {
    const k = half * (0.55 + 0.45 * ((y - top) / Math.max(1, bottom - top))) + (y > bottom - 5 ? (y - bottom + 5) * 0.45 : 0);
    rect(c, x - k, y, k * 2, 1, b.mid);
    rect(c, x - k, y, Math.max(1, k * 0.7), 1, b.light);
    rect(c, x + k - Math.max(1, k * 0.5), y, Math.max(1, k * 0.5), 1, b.dark);
  }
  for (let y = top + 4; y < bottom - 3; y += 4 + Math.floor(r() * 5)) rect(c, x - half + r() * half, y, 2 + r() * half * 0.8, 1, b.mark);
}

/** A conifer, wider from one layer of boughs to the next. */
function layers(c: Ctx, x: number, top: number, n: number, step: number, first: number, more: number, col: readonly string[], r: () => number): void {
  for (let k = 0; k < n; k++) {
    const half = first + k * more, deep = Math.round(step * 1.5);
    for (let j = 0; j < deep; j++) {
      const s = (half * (j + 2)) / deep + (j % 3 === 2 ? 1 : 0);
      for (let i = -Math.round(s); i <= s; i++) rect(c, x + i, top + k * step + j, 1, 1, j > deep - 3 || Math.abs(i) > s - 1 ? col[3] : i + (r() - 0.5) * 5 < -s * 0.25 ? col[0] : r() < 0.7 - j * 0.02 ? col[1] : col[2]);
    }
  }
}

/** The middle of its foot is at (x, y) of the picture. */
export interface Tree { el: HTMLCanvasElement; x: number; y: number }

export function drawTree(w: WoodId, seed: number): Tree {
  const { h, low, crown } = BUILD[w], { el, ctx: c } = canvas(crown * 2 + 14, h + 6), x = crown + 7, y = h + 5, r = random(seed * 131 + 7), col = LEAVES[w];
  if (w === 'pine') {
    trunk(c, x, y - h + 10, y, w, r);
    layers(c, x, y - h, 6, 10, 5, 2.4, col, r);
    return { el, x, y };
  }
  trunk(c, x, y - h + 16, y, w, r);
  for (const [s, at] of [[-1, 0.52], [1, 0.6], [-1, 0.7]] as const) for (let i = 0; i < 9; i++) rect(c, x + s * i, y - h * at - i * 0.7, 2, 1, BARK[w].dark);
  const puffs: [number, number, number][] = w === 'birch'
    ? [[-9, low + 8, 9], [9, low + 4, 8], [-6, low + 22, 11], [8, low + 20, 10], [0, low + 13, 11], [1, low + 33, 10]]
    : [[-20, low + 6, 13], [20, low + 8, 13], [-13, low + 24, 15], [14, low + 26, 14], [0, low + 14, 17], [0, low + 33, 14]];
  puffs.forEach(([a, b, s], i) => blob(c, x + a, y - b, s, Math.round(s * 0.88), col, seed * 17 + i));
  return { el, x, y };
}

const signs: Partial<Record<WoodId, string>> = {};
/** Two small trees, the sign for a clearing. The birches also stand for all of the woods. */
export function woodsImage(id: WoodId = 'birch'): string {
  if (signs[id]) return signs[id];
  const { el, ctx: c } = canvas(24, 24), { light, dark, mark } = BARK[id];
  if (id === 'oak') {
    rect(c, 10, 13, 5, 10, light);
    rect(c, 13, 13, 2, 10, dark);
    rect(c, 9, 22, 7, 1, dark);
    for (const [x, y, s] of [[5, 11, 5], [18, 11, 5], [12, 12, 6], [8, 6, 5], [15, 6, 5]]) blob(c, x, y, s, s, LEAVES.oak, x * 3);
  } else for (const [x, y] of [[16, 21], [8, 23]]) {
    rect(c, x - 1, y - 12, 3, 12, light);
    rect(c, x + 1, y - 12, 1, 12, dark);
    if (id === 'pine') { layers(c, x, y - 21, 3, 5, 3, 1.4, LEAVES.pine, random(x)); continue; }
    rect(c, x - 1, y - 4, 2, 1, mark);
    rect(c, x, y - 8, 2, 1, mark);
    blob(c, x, y - 15, 6, 6, LEAVES.birch, x * 3);
  }
  return (signs[id] = el.toDataURL());
}

/** On its way back, from a sprout to a slim tree. `stage` goes from 0 to 3. */
export function drawYoung(w: WoodId, stage: number): Tree {
  const h = [9, 20, 36, 56][stage], { el, ctx: c } = canvas(33, h + 4), x = 16, y = h + 3, b = BARK[w], col = LEAVES[w];
  if (stage) rect(c, x - 1, y - h + 4, 2, h - 4, b.mid);
  else rect(c, x, y - 6, 1, 6, '#5f9c37');
  if (stage) rect(c, x, y - h + 4, 1, h - 4, b.dark);
  if (w === 'pine' && stage) layers(c, x, y - h, [0, 2, 3, 4][stage], [0, 6, 8, 10][stage], [0, 3, 4, 5][stage], [0, 1.6, 2, 2.4][stage], col, random(stage + 3));
  else {
    const puffs: [number, number, number][][] = [[[-2, 6, 2], [3, 7, 2]], [[-3, 11, 4], [3, 14, 4], [0, 17, 3]], [[-5, 18, 6], [5, 22, 6], [0, 29, 6]], [[-7, 28, 8], [7, 33, 8], [0, 40, 9], [1, 48, 7]]];
    puffs[stage].forEach(([p, q, s], i) => blob(c, x + p, y - q, s, Math.max(2, Math.round(s * 0.88)), col, stage * 17 + i));
  }
  return { el, x, y };
}

/** A trunk on the ground, pointing to the right, without its boughs. The foot is at x = 0. */
export function drawLying(w: WoodId): HTMLCanvasElement {
  const b = BARK[w], len = BUILD[w].trunk, t = thick(w), { el, ctx: c } = canvas(len, t + 1), r = random(len * 3 + t);
  for (let i = 0; i < len; i++) {
    const k = Math.round(t * (1 - (0.4 * i) / len)), y = Math.round((t - k) * 0.7);
    rect(c, i, y, 1, k, b.mid);
    rect(c, i, y, 1, Math.max(1, k * 0.35), b.light);
    rect(c, i, y + k - 1, 1, 1, b.dark);
  }
  for (let i = 6; i < len - 3; i += 4 + Math.floor(r() * 5)) rect(c, i, 1 + r() * (t - 3), 1, 2, b.mark);
  rect(c, 0, 0, 3, t, b.dark);
  rect(c, 0, 1, 2, t - 2, b.face);
  return el;
}

/** A bough with its leaves, growing up from the middle of the picture's lower edge. */
export function drawBough(w: WoodId, seed: number): HTMLCanvasElement {
  const big = w === 'oak' ? 3 : 0, { el, ctx: c } = canvas(19 + big * 2, 17 + big), x = 9 + big, y = 16 + big;
  for (let i = 0; i < 8 + big; i++) rect(c, x + (i > 4 ? 1 : 0), y - i, 1 + +(big > 0), 1, BARK[w].dark);
  if (w === 'pine') layers(c, x, 0, 2, 6, 5, 3, LEAVES[w], random(seed + 5));
  else blob(c, x, 6 + big * 0.6, 8 + big, 6 + big * 0.6, LEAVES[w], seed * 7 + 2);
  return el;
}

export function drawStump(c: Ctx, x: number, y: number, w: WoodId): void {
  const b = BARK[w], k = Math.round(BUILD[w].r) + 1;
  rect(c, x - k - 1, y - 1, k * 2 + 5, 2, SHADOW);
  rect(c, x - k, y - 6, k * 2 + 1, 6, b.mid);
  rect(c, x - k, y - 6, 1, 6, b.light);
  rect(c, x + k, y - 6, 1, 6, b.dark);
  rect(c, x - k - 1, y - 2, k * 2 + 3, 2, b.dark);
  rect(c, x - k, y - 7, k * 2 + 1, 2, b.face);
  rect(c, x - 1, y - 7, 2, 1, b.dark);
}

/** Shadow below something that stands on the grass. */
export const drawFoot = (c: Ctx, x: number, y: number, w: number): void => rect(c, x - w / 2, y - 1, w, 2, SHADOW);

export const BOULDER = { w: 34, h: 27, x: 16, y: 23 };
/** Where a boulder may give way, seen from the middle of its foot. */
export const SOFT: readonly [number, number][] = [[-7, -12], [5, -14], [9, -7], [-2, -7], [-10, -6]];
const ROCK = ['#dfe3dc', '#b4b9b1', '#8f948d', '#5f645d'];
/** A boulder with cracks for every point it took so far. Below 1, `back` shows one that comes up again. */
export function drawBoulder(points: number, seed: number, back = 1): HTMLCanvasElement {
  const { el, ctx: c } = canvas(BOULDER.w, BOULDER.h), { x, y } = BOULDER, r = random(seed * 41 + 3);
  if (back < 1) {
    // Frost pushes new ones out of the ground, bit by bit.
    const n = back < 0.33 ? 3 : back < 0.66 ? 5 : 7;
    for (let i = 0; i < 3; i++) { const a = x - 9 + i * 9, s = Math.max(2, n - 1 - (i % 2) * 2); rect(c, a - s, y - 1, s * 2 + 2, 2, SHADOW); blob(c, a, y - Math.round(s * 0.7), s, Math.max(2, Math.round(s * 0.75)), ROCK, seed + i); }
    return el;
  }
  rect(c, x - 13, y - 1, 29, 3, SHADOW);
  blob(c, x - 1, y - 9, 13, 10, ROCK, seed + 40);
  blob(c, x + 9, y - 4, 6, 5, ROCK, seed + 50);
  rect(c, x - 9, y - 15, 6, 2, '#eef1ec');
  rect(c, x - 10, y - 13, 2, 3, '#eef1ec');
  const line = (list: [number, number, number, number][]): void => { for (const [a, b, w, h] of list) rect(c, x + a, y + b, w, h, '#3f443e'); };
  if (points > 0) line([[-1, -19, 1, 4], [0, -15, 1, 3], [-2, -12, 2, 1], [-3, -11, 1, 3]]);
  if (points > 1) line([[1, -13, 4, 1], [5, -14, 3, 1], [-4, -8, 1, 4], [-7, -9, 3, 1]]);
  if (points > 2) line([[2, -12, 1, 6], [3, -6, 1, 4], [8, -13, 1, 3], [-8, -8, 1, 3], [-10, -5, 2, 1]]);
  for (let i = 0; i < 4; i++) rect(c, x - 12 + r() * 24, y - 1 + r() * 2, 3, 1, '#6aa83e');
  return el;
}

interface Scenery { sky: readonly string[]; rows: readonly [ground: number, light: string, dark: string, thick: number, leaf: readonly string[]][]; bush: readonly string[]; floor: string; blades: readonly string[]; litter: readonly string[] }
const SCENERY: Record<WoodId, Scenery> = {
  birch: {
    sky: ['#e6f6c4', '#d6efb4', '#c4e6a4', '#b2dc96'],
    rows: [[0.62, '#a6d08c', '#94c27e', 2, ['#c0e29e', '#b0d892', '#a0cc84', '#90c078']], [0.8, '#7fb46c', '#6ea25e', 3, ['#9ccc7c', '#88be6e', '#74ac60', '#629a54']]],
    bush: ['#7fbf45', '#5fa63a', '#4b8f34', '#3a7a2c'], floor: '#6aa83e', blades: ['#5b9a35', '#8fce5a', '#4d8a2e', '#7bbd49'], litter: ['#c98a3a', '#a8643a', '#d9b04a'],
  },
  pine: {
    sky: ['#e2f2ea', '#d0e6dc', '#bcdacc', '#a8ccbc'],
    rows: [[0.62, '#9ec0ae', '#90b4a2', 2, ['#b4d4c4', '#a4c8b6', '#94bca8', '#84ae9a']], [0.8, '#6f9684', '#628a78', 3, ['#7fae96', '#6c9c86', '#5a8a76', '#4a7868']]],
    bush: ['#5f9a5a', '#3f7a48', '#2c5f3a', '#1c452c'], floor: '#5b9440', blades: ['#4e8636', '#79b552', '#417730', '#69a546'], litter: ['#a8743a', '#8a5a35', '#c08a4a'],
  },
  oak: {
    sky: ['#e9f6c4', '#e2eeb6', '#d8e2a0', '#c8d68c'],
    rows: [[0.62, '#b9b07e', '#a79e6c', 4, ['#d2de96', '#c2d284', '#b0c472', '#9eb262']], [0.8, '#8f7a50', '#7a6742', 6, ['#a6c462', '#92b252', '#7c9e44', '#688838']]],
    bush: ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], floor: '#639c3a', blades: ['#558c30', '#86c250', '#47792a', '#74b044'], litter: ['#a8643a', '#8a5a35', '#d09a4a'],
  },
};

/** Needles stay on in winter, so the snow lies on the far pines as well. */
const SNOWY: Scenery = {
  ...SCENERY.pine, sky: ['#eef5f8', '#e2edf2', '#d3e2e8', '#c4d6dd'],
  rows: [[0.62, '#a9bfc2', '#9ab0b5', 2, ['#f2f8fb', '#dbe8ee', '#b3cdd0', '#9dbcc0']], [0.8, '#7f9a9a', '#6f8a8c', 3, ['#eaf3f7', '#c6d9e0', '#7ba19c', '#5f8783']]],
};

/** The edge of the woods: pale far away, darker towards the front. The trees stand on the lines in `grounds`. */
export function drawForest(w: number, h: number, grounds: readonly number[], id: WoodId, winter = false): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w, h), r = random(4), ground = grounds[0], s = winter && id === 'pine' ? SNOWY : SCENERY[id];
  for (let y = 0; y < ground; y++) rect(c, 0, y, w, 1, s.sky[Math.min(3, Math.floor(y / (ground / 4)))]);
  s.rows.forEach(([k, light, dark, stem, leaf], n) => {
    for (let x = -6 + r() * 8; x < w + 10; x += (id === 'oak' ? 22 : 13) + r() * 12) {
      const t = stem + r() * 2;
      rect(c, x, 0, t, ground * k + 20, light);
      rect(c, x + t - 1, 0, 1, ground * k + 20, dark);
      if (id === 'pine') layers(c, Math.round(x + t / 2), Math.round(ground * (0.1 + n * 0.14) - r() * 16), 5, 10 + n * 2, 4 + n, 2 + n * 0.5, leaf, r);
    }
    if (id !== 'pine') for (let x = 0; x < w + 20; x += 13) blob(c, x + r() * 6, 4 + n * 3 + r() * 9, 15, 11, leaf, x + n * 77 + 3);
    for (let x = 0; x < w + 20; x += 11) blob(c, x + r() * 6, ground * k + 12 + r() * 6, 12, 8, leaf, x + n * 31 + 9);
    rect(c, 0, ground * k + 14, w, ground, leaf[2]);
  });
  // sun between the trees
  for (let k = 0; k < w / 90; k++) { const x = 20 + k * 90 + r() * 40; c.fillStyle = 'rgba(255,250,200,.16)'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 16, 0); c.lineTo(x - 26, ground); c.lineTo(x - 56, ground); c.fill(); }
  // The clearing. Every row of trees has bushes behind it.
  grounds.forEach((g, n) => {
    for (let x = -4; x < w + 12; x += n ? 17 : 9) blob(c, x + r() * 4, g - 6 + r() * 3 + n * 2, n ? 7 : 9, n ? 4 : 7, s.bush, x + 60 + n * 7);
    rect(c, 0, g - 3, w, h - g + 3, s.floor);
    for (let i = 0; i < ((h - g) * w) / 22; i++) rect(c, r() * w, g - 4 + r() * (h - g), 1, 1 + r() * 3, s.blades[Math.floor(r() * 4)]);
    for (let i = 0; i < ((h - g) * w) / (id === 'birch' ? 260 : 130); i++) rect(c, r() * w, g + 1 + r() * (h - g - 3), 2, 1, s.litter[Math.floor(r() * 3)]);
  });
  return el;
}
