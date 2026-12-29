import { blob, canvas, random, rect, type Ctx } from './pixel';

/** The birch wood, seen from the side: standing and lying trees, stumps, young ones and boulders. */

export const LEAVES = ['#c2e870', '#92cc4e', '#64a438', '#3c7428'];
export const BARK = { light: '#fffdf4', mid: '#e8e3d4', dark: '#b5ae9c', mark: '#3a3a36', face: '#f2d8a8' };
/** Height of a birch, and how long its trunk is on the ground. */
export const BIRCH = 84, TRUNK = 66;
const R = 2.5, LOW = 40, CROWN = 17;
const SHADOW = 'rgba(20,40,10,.3)';

function trunk(c: Ctx, x: number, top: number, bottom: number, r: () => number): void {
  for (let y = top; y < bottom; y++) {
    const k = R * (0.55 + 0.45 * ((y - top) / Math.max(1, bottom - top))) + (y > bottom - 5 ? (y - bottom + 5) * 0.45 : 0);
    rect(c, x - k, y, k * 2, 1, BARK.mid);
    rect(c, x - k, y, Math.max(1, k * 0.7), 1, BARK.light);
    rect(c, x + k - Math.max(1, k * 0.5), y, Math.max(1, k * 0.5), 1, BARK.dark);
  }
  for (let y = top + 4; y < bottom - 3; y += 4 + Math.floor(r() * 5)) rect(c, x - R + r() * R, y, 2 + r() * R * 0.8, 1, BARK.mark);
}

/** The middle of its foot is at (x, y) of the picture. */
export interface Birch { el: HTMLCanvasElement; x: number; y: number }

export function drawBirch(seed: number): Birch {
  const { el, ctx: c } = canvas(CROWN * 2 + 14, BIRCH + 6), x = CROWN + 7, y = BIRCH + 5, r = random(seed * 131 + 7);
  trunk(c, x, y - BIRCH + 16, y, r);
  for (const [s, at] of [[-1, 0.52], [1, 0.6], [-1, 0.7]] as const) for (let i = 0; i < 9; i++) rect(c, x + s * i, y - BIRCH * at - i * 0.7, 2, 1, BARK.dark);
  const puffs: [number, number, number][] = [[-9, LOW + 8, 9], [9, LOW + 4, 8], [-6, LOW + 22, 11], [8, LOW + 20, 10], [0, LOW + 13, 11], [1, LOW + 33, 10]];
  puffs.forEach(([a, b, s], i) => blob(c, x + a, y - b, s, Math.round(s * 0.88), LEAVES, seed * 17 + i));
  return { el, x, y };
}

let sign: string | undefined;
/** Two small birches, the sign for the woods. */
export function woodsImage(): string {
  if (sign) return sign;
  const { el, ctx: c } = canvas(24, 24);
  for (const [x, y] of [[16, 21], [8, 23]]) {
    rect(c, x - 1, y - 12, 3, 12, BARK.light);
    rect(c, x + 1, y - 12, 1, 12, BARK.dark);
    rect(c, x - 1, y - 4, 2, 1, BARK.mark);
    rect(c, x, y - 8, 2, 1, BARK.mark);
    blob(c, x, y - 15, 6, 6, LEAVES, x * 3);
  }
  return (sign = el.toDataURL());
}

/** On its way back, from a sprout to a slim tree. `stage` goes from 0 to 3. */
export function drawYoung(stage: number): Birch {
  const h = [9, 20, 36, 56][stage], { el, ctx: c } = canvas(33, h + 4), x = 16, y = h + 3;
  if (stage) rect(c, x - 1, y - h + 4, 2, h - 4, BARK.mid);
  else rect(c, x, y - 6, 1, 6, '#5f9c37');
  if (stage) rect(c, x, y - h + 4, 1, h - 4, BARK.dark);
  const puffs: [number, number, number][][] = [[[-2, 6, 2], [3, 7, 2]], [[-3, 11, 4], [3, 14, 4], [0, 17, 3]], [[-5, 18, 6], [5, 22, 6], [0, 29, 6]], [[-7, 28, 8], [7, 33, 8], [0, 40, 9], [1, 48, 7]]];
  puffs[stage].forEach(([a, b, s], i) => blob(c, x + a, y - b, s, Math.max(2, Math.round(s * 0.88)), LEAVES, stage * 17 + i));
  return { el, x, y };
}

/** A trunk on the ground, pointing to the right, without its boughs. The foot is at x = 0. */
export function drawLying(): HTMLCanvasElement {
  const t = Math.round(R * 2 + 1), { el, ctx: c } = canvas(TRUNK, t + 1), r = random(TRUNK * 3 + t);
  for (let i = 0; i < TRUNK; i++) {
    const k = Math.round(t * (1 - (0.4 * i) / TRUNK)), y = Math.round((t - k) * 0.7);
    rect(c, i, y, 1, k, BARK.mid);
    rect(c, i, y, 1, Math.max(1, k * 0.35), BARK.light);
    rect(c, i, y + k - 1, 1, 1, BARK.dark);
  }
  for (let i = 6; i < TRUNK - 3; i += 4 + Math.floor(r() * 5)) rect(c, i, 1 + r() * (t - 3), 1, 2, BARK.mark);
  rect(c, 0, 0, 3, t, BARK.dark);
  rect(c, 0, 1, 2, t - 2, BARK.face);
  return el;
}

/** A bough with its leaves, growing up from the middle of the picture's lower edge. */
export function drawBough(seed: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(19, 17);
  for (let i = 0; i < 8; i++) rect(c, 9 + (i > 4 ? 1 : 0), 16 - i, 1, 1, BARK.dark);
  blob(c, 9, 6, 8, 6, LEAVES, seed * 7 + 2);
  return el;
}

export function drawStump(c: Ctx, x: number, y: number): void {
  rect(c, x - 5, y - 1, 13, 2, SHADOW);
  rect(c, x - 4, y - 6, 9, 6, BARK.mid);
  rect(c, x - 4, y - 6, 1, 6, BARK.light);
  rect(c, x + 4, y - 6, 1, 6, BARK.dark);
  rect(c, x - 5, y - 2, 11, 2, BARK.dark);
  rect(c, x - 4, y - 7, 9, 2, BARK.face);
  rect(c, x - 1, y - 7, 2, 1, BARK.dark);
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

/** The edge of the wood: pale far away, darker towards the front. The birches stand on the lines in `grounds`. */
export function drawForest(w: number, h: number, grounds: readonly number[]): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w, h), r = random(4), ground = grounds[0];
  for (let y = 0; y < ground; y++) rect(c, 0, y, w, 1, ['#e6f6c4', '#d6efb4', '#c4e6a4', '#b2dc96'][Math.min(3, Math.floor(y / (ground / 4)))]);
  const rows: [number, string, string, readonly string[]][] = [
    [0.62, '#a6d08c', '#94c27e', ['#c0e29e', '#b0d892', '#a0cc84', '#90c078']],
    [0.8, '#7fb46c', '#6ea25e', ['#9ccc7c', '#88be6e', '#74ac60', '#629a54']],
  ];
  rows.forEach(([k, light, dark, leaf], n) => {
    for (let x = -6 + r() * 8; x < w + 10; x += 13 + r() * 12) {
      const t = 2 + n + r() * 2;
      rect(c, x, 0, t, ground * k + 20, light);
      rect(c, x + t - 1, 0, 1, ground * k + 20, dark);
    }
    for (let x = 0; x < w + 20; x += 13) blob(c, x + r() * 6, 4 + n * 3 + r() * 9, 15, 11, leaf, x + n * 77 + 3);
    for (let x = 0; x < w + 20; x += 11) blob(c, x + r() * 6, ground * k + 12 + r() * 6, 12, 8, leaf, x + n * 31 + 9);
    rect(c, 0, ground * k + 14, w, ground, leaf[2]);
  });
  // sun between the trees
  for (let k = 0; k < w / 90; k++) { const x = 20 + k * 90 + r() * 40; c.fillStyle = 'rgba(255,250,200,.16)'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 16, 0); c.lineTo(x - 26, ground); c.lineTo(x - 56, ground); c.fill(); }
  // The clearing. Every row of trees has bushes behind it.
  grounds.forEach((g, n) => {
    for (let x = -4; x < w + 12; x += n ? 17 : 9) blob(c, x + r() * 4, g - 6 + r() * 3 + n * 2, n ? 7 : 9, n ? 4 : 7, ['#7fbf45', '#5fa63a', '#4b8f34', '#3a7a2c'], x + 60 + n * 7);
    rect(c, 0, g - 3, w, h - g + 3, '#6aa83e');
    for (let i = 0; i < ((h - g) * w) / 22; i++) rect(c, r() * w, g - 4 + r() * (h - g), 1, 1 + r() * 3, ['#5b9a35', '#8fce5a', '#4d8a2e', '#7bbd49'][Math.floor(r() * 4)]);
    for (let i = 0; i < ((h - g) * w) / 260; i++) rect(c, r() * w, g + 1 + r() * (h - g - 3), 2, 1, ['#c98a3a', '#a8643a', '#d9b04a'][Math.floor(r() * 3)]);
  });
  return el;
}
