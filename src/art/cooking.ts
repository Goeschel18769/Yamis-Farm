import { crop, isCropId } from '../core/crops';
import { good, isRawId } from '../core/goods';
import { FREE, baseOf, isFree, recipe, type Recipe } from '../core/recipes';
import { paintCursor, type CursorId } from './cursors';
import { drawFire, drawGlow, drawSmoke } from './kiln';
import { canvas, random, rect, shade, type Ctx } from './pixel';

/** Everything in the kitchen from close by, for the work that is done by hand. */

const LINE = '#2b190f', SHADOW = 'rgba(30,18,8,.3)';
const WOOD = { base: '#a8713f', light: '#c99560', pale: '#e0b27a', dark: '#8a5a35', deep: '#6b4226' };
const IRON = { base: '#6d766f', light: '#aab4bb', pale: '#dfe6ea', dark: '#4a5058', deep: '#2b3036' };
const STONE = { base: '#b4bab1', light: '#d5dad2', pale: '#eceee8', dark: '#8d948b', deep: '#6a7068' };

export interface Spot { x: number; y: number }

// ---- helpers

/** A filled ellipse, row by row. It is one pixel wider than two radii, so that it has a middle. */
function oval(c: Ctx, x: number, y: number, rx: number, ry: number, color: string): void {
  c.fillStyle = color;
  for (let j = -Math.round(ry); j <= ry; j++) {
    const k = Math.round(Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2)) * rx);
    c.fillRect(Math.round(x) - k, Math.round(y) + j, k * 2 + 1, 1);
  }
}

/** Something round, lit from the top left. */
function ball(c: Ctx, x: number, y: number, rx: number, ry: number, color: string): void {
  oval(c, x, y, rx + 1, ry + 1, LINE);
  oval(c, x, y, rx, ry, shade(color, 0.78));
  oval(c, x - 1, y - 1, rx - 1, ry - 1, color);
  oval(c, x - rx * 0.3, y - ry * 0.36, rx * 0.42, ry * 0.34, shade(color, 1.12));
}

function line(c: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, color: string): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= n; i++) rect(c, x0 + ((x1 - x0) * i) / n - w / 2, y0 + ((y1 - y0) * i) / n - w / 2, w, w, color);
}

const mix = (a: string, b: string, k: number): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

const ANY: Record<keyof typeof FREE, readonly string[]> = { 'any-vegetable': ['#f0801f', '#7cc444', '#e23b2a', '#e9b93c'], 'any-herb': ['#4fa53a'], 'any-fish': ['#f0d8c0'] };
/** Nuts come to the kitchen without their shells. */
const PEELED: Partial<Record<string, string>> = { 'chestnut': '#96592f', 'hazelnut': '#c98f4e', 'pine-nut': '#f0dcae' };
/** The colours of everything that goes into a dish, one for each piece. */
export function piecesOf(r: Recipe): string[] {
  return r.needs.flatMap(({ id, n }) => {
    const all = isFree(id) ? ANY[id] : [isCropId(id) ? crop(id).color : isRawId(id) ? PEELED[id] ?? good(id).color : recipe(baseOf(id)).color];
    return Array.from({ length: n }, (_, i) => all[i % all.length]);
  });
}

// ---- rooms

/** The wall and the counter, whose top begins at `y`. The butcher's has tiles. */
export function drawCounter(w: number, h: number, y: number, tiles: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w, h), mid = Math.round(w / 2), r = random(7);
  if (tiles) {
    rect(c, 0, 0, w, y, '#f3ece0');
    for (let j = y - 12, n = 0; j > -12; j -= 12, n++) { rect(c, 0, j, w, 1, '#d9cfbe'); for (let x = (n % 2 ? 0 : 10) - 20 + (mid % 20); x < w; x += 20) rect(c, x, j, 1, 12, '#d9cfbe'); }
    rect(c, 0, y - 28, w, 4, '#b3261e');
    rect(c, 0, y - 28, w, 1, '#d8553a');
  } else {
    rect(c, 0, 0, w, y, '#f0dcb4');
    for (let x = (mid % 16) - 12; x < w; x += 16) rect(c, x, 0, 7, y, '#ead2a4');
    rect(c, 0, y - 22, w, 22, '#c08b55');
    rect(c, 0, y - 24, w, 3, '#dba970');
    rect(c, 0, y - 21, w, 1, '#8a5a35');
    for (let x = (mid % 24) - 24; x < w; x += 24) { rect(c, x, y - 20, 1, 20, '#8a5a35'); rect(c, x + 1, y - 20, 1, 20, '#d29d66'); }
  }
  // what stands around, where there is room for it
  if (w > 156 && !tiles) for (const side of [-1, 1]) {
    const x = side < 0 ? 4 : w - 34;
    rect(c, x, y - 48, 30, 3, WOOD.dark);
    rect(c, x, y - 48, 30, 1, WOOD.light);
    (side < 0 ? ['#e23b2a', '#e9b93c', '#7cc444'] : ['#7a3f9e', '#f0801f', '#f1e6cf']).forEach((col, i) => {
      rect(c, x + 2 + i * 9, y - 59, 8, 11, LINE); rect(c, x + 3 + i * 9, y - 58, 6, 10, col); rect(c, x + 3 + i * 9, y - 58, 2, 9, shade(col, 1.15)); rect(c, x + 2 + i * 9, y - 61, 8, 3, WOOD.pale);
    });
  }
  // the top, seen a bit from above, and its front
  const deep = Math.min(26, h - y - 6);
  rect(c, 0, y, w, deep, '#d3a068');
  rect(c, 0, y, w, 1, LINE);
  rect(c, 0, y + 1, w, 1, '#f0c898');
  for (let j = 7; j < deep; j += 7) rect(c, 0, y + j, w, 1, '#b98049');
  for (let i = 0; i < w / 5; i++) rect(c, r() * w, y + 3 + r() * (deep - 5), 5 + r() * 9, 1, '#c08b55');
  rect(c, 0, y + deep, w, 2, '#8a5a35');
  rect(c, 0, y + deep + 2, w, h, WOOD.base);
  for (let x = (mid % 30) - 30; x < w; x += 30) rect(c, x, y + deep + 2, 1, h, WOOD.deep);
  return el;
}

/** A table seen from above. */
export function drawTabletop(w: number, h: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w, h), r = random(11);
  for (let y = 0, n = 0; y < h; y += 16, n++) {
    const col = n % 2 ? '#c99560' : '#c08b55';
    rect(c, 0, y, w, 16, col);
    rect(c, 0, y, w, 1, shade(col, 1.08));
    rect(c, 0, y + 15, w, 1, '#8a5a35');
    for (let i = 0; i < w / 14; i++) rect(c, r() * w, y + 3 + r() * 10, 6 + r() * 14, 1, '#ab7a49');
    rect(c, r() * w, y, 1, 16, '#8a5a35');
  }
  return el;
}

/** The top of the stove, with a fire below (x, y). */
export function drawStovetop(w: number, h: number, x: number, y: number, radius: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w, h), r = random(5);
  rect(c, 0, 0, w, h, '#454b52');
  for (let i = 0; i < (w * h) / 60; i++) rect(c, r() * w, r() * h, 2, 1, r() < 0.5 ? '#3c434a' : '#50575f');
  for (let j = 0; j < h; j += 46) { rect(c, 0, j, w, 1, '#2b3036'); rect(c, 0, j + 1, w, 1, '#59616a'); }
  for (const [k, col] of [[12, '#2b3036'], [10, '#5a1f10'], [8, '#a8401c'], [6, '#ea7a1c'], [4, '#2b190f']] as const) oval(c, x, y, radius + k, radius + k, col);
  return el;
}

// ---- mill

/** The upper stone. Its handle goes around on an ellipse, which is flatter than a circle. */
export const MILL = { rx: 38, ry: 24, hand: 0.74, flat: 24 / 38 };

/** Two stones in a tray, with grain in the middle and flour all around. `full` is how much is done. */
export function drawMill(c: Ctx, x: number, y: number, turn: number, grain: readonly string[], flour: string, full: number): void {
  const { rx, ry } = MILL;
  oval(c, x + 2, y + 22, rx + 15, ry + 9, SHADOW);
  // the tray
  oval(c, x, y + 19, rx + 14, ry + 9, LINE);
  oval(c, x, y + 18, rx + 13, ry + 8, WOOD.dark);
  oval(c, x, y + 14, rx + 13, ry + 8, WOOD.light);
  oval(c, x, y + 14, rx + 11, ry + 6, WOOD.deep);
  const heap = Math.round(full * 7);
  if (heap) { oval(c, x, y + 15, rx + 3 + heap, ry - 1 + heap, shade(flour, 0.86)); oval(c, x, y + 14, rx + 2 + heap, ry - 2 + heap, flour); }
  // the lower stone, then the one that turns
  for (const [up, r, col] of [[12, 1, STONE.deep], [11, 1, STONE.dark], [6, 1, STONE.dark]] as const) oval(c, x, y + up, rx + r, ry + r, col);
  oval(c, x, y + 9, rx + 2, ry + 2, LINE);
  oval(c, x, y + 8, rx + 1, ry + 1, STONE.dark);
  oval(c, x, y + 7, rx, ry, LINE);
  for (let j = 6; j > 0; j--) oval(c, x, y + j, rx, ry, j > 4 ? STONE.deep : STONE.dark);
  oval(c, x, y, rx, ry, STONE.light);
  oval(c, x, y, rx - 2, ry - 1.5, STONE.base);
  for (let k = 0; k < 10; k++) {
    const a = turn + (k * Math.PI) / 5;
    for (let d = 0.36; d < 0.93; d += 0.035) rect(c, x + Math.cos(a + d * 0.35) * rx * d, y + Math.sin(a + d * 0.35) * ry * d, 2, 1, k % 2 ? STONE.dark : STONE.pale);
  }
  // the hole that swallows the grain
  oval(c, x, y, 11, 7, LINE);
  oval(c, x, y, 10, 6, '#4a3a2a');
  const r = random(9), left = Math.round(26 * (1 - full * 0.8));
  for (let i = 0; i < left; i++) { const a = r() * 7 + turn * 0.4, d = Math.sqrt(r()) * 8; rect(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, 2, 1, shade(grain[i % grain.length], i % 3 ? 1 : 0.8)); }
  const { x: hx, y: hy } = millHand(x, y, turn);
  rect(c, hx - 3, hy - 1, 7, 3, STONE.deep);
  rect(c, hx - 3, hy - 17, 7, 18, LINE);
  rect(c, hx - 2, hy - 16, 5, 16, WOOD.base);
  rect(c, hx - 2, hy - 16, 2, 16, WOOD.light);
  rect(c, hx + 2, hy - 16, 1, 16, WOOD.deep);
  ball(c, hx, hy - 18, 4, 3, '#c2482f');
}
/** Where the handle stands on the stone. */
export const millHand = (x: number, y: number, turn: number): Spot => ({ x: Math.round(x + Math.cos(turn) * MILL.rx * MILL.hand), y: Math.round(y + Math.sin(turn) * MILL.ry * MILL.hand) });

/** A sack with something in it, `full` from 0 to 1. The middle of its foot stands at (x, y). */
export function drawSack(c: Ctx, x: number, y: number, inside: string, full: number): void {
  const high = 17 + Math.round(full * 5);
  rect(c, x - 13, y - 1, 28, 3, SHADOW);
  for (let j = 0; j < high; j++) {
    const k = Math.round(12 - (j / high) ** 3 * 3 - (j < 2 ? 2 - j : 0));
    rect(c, x - k - 1, y - 1 - j, k * 2 + 2, 1, LINE);
    rect(c, x - k, y - 1 - j, k * 2, 1, '#c9a874');
    rect(c, x - k, y - 1 - j, 3, 1, '#e0c698');
    rect(c, x + k - 4, y - 1 - j, 4, 1, '#a3824f');
  }
  rect(c, x - 10, y - high - 3, 20, 4, LINE);
  rect(c, x - 9, y - high - 2, 18, 2, '#e0c698');
  if (full > 0.05) { oval(c, x, y - high - 2, 8, 2 + full * 2, shade(inside, 0.9)); oval(c, x - 1, y - high - 3, 6, 1 + full * 2, inside); }
}

// ---- bone mill

/** Where the crank of the bone mill turns, seen from the middle of its foot, and how far its grip is from there. */
export const GRINDER = { x: 20, y: -36, r: 22 };

export function drawGrinder(c: Ctx, x: number, y: number, turn: number, full: number): void {
  const ax = x + GRINDER.x, ay = y + GRINDER.y;
  rect(c, x - 46, y - 1, 92, 3, SHADOW);
  // the bowl for the meal
  const heap = Math.round(full * 9);
  for (let j = 0; j < heap; j++) rect(c, x - 40 - (heap - j) * 1.2, y - 12 - j, (heap - j) * 2.4 + 2, 1, j > heap - 3 ? '#fffaf0' : '#e6dcc4');
  for (let j = 0; j < 12; j++) { const k = 15 - Math.round((j / 12) ** 2 * 6); rect(c, x - 39 - k, y - 12 + j, k * 2, 1, LINE); rect(c, x - 38 - k, y - 12 + j, k * 2 - 2, 1, j < 2 ? '#f0a86a' : '#c9713a'); }
  // foot and body
  rect(c, x - 16, y - 7, 34, 7, LINE); rect(c, x - 15, y - 6, 32, 5, WOOD.base); rect(c, x - 15, y - 6, 32, 1, WOOD.pale);
  rect(c, x - 5, y - 26, 12, 20, LINE); rect(c, x - 4, y - 26, 10, 19, IRON.dark); rect(c, x - 4, y - 26, 3, 19, IRON.base);
  for (let j = -11; j <= 11; j++) {
    const k = Math.round(Math.sqrt(1 - (j / 12) ** 2) * 2), col = j < -7 ? IRON.light : j < -2 ? IRON.pale : j < 3 ? IRON.light : j < 8 ? IRON.base : IRON.dark;
    rect(c, x - 27 - k, ay + j, 49 + k, 1, Math.abs(j) === 11 ? LINE : col);
  }
  oval(c, x - 27, ay, 5, 12, LINE);
  oval(c, x - 27, ay, 4, 11, IRON.base);
  for (const [a, b] of [[-28, -6], [-26, -2], [-29, 1], [-26, 5], [-28, 8]]) rect(c, x + a, ay + b, 2, 2, LINE);
  // funnel with bones in it
  const sink = Math.round(full * 13);
  for (const [a, b, lean] of [[-20, -45, -1], [6, -46, 1], [-8, -49, 0.3]]) {
    const px = x + a, py = ay + b + sink, foot = px - lean * 7;
    line(c, foot, py + 21, px, py, 6, LINE); line(c, foot, py + 21, px, py, 4, '#e8dfca'); line(c, foot - 1, py + 21, px - 1, py, 1, '#fffaf0');
    for (const s of [-3, 3]) oval(c, px + s, py - 1, 4, 3, LINE);
    for (const s of [-3, 3]) oval(c, px + s, py - 1, 3, 2, '#fffaf0');
    rect(c, px - 2, py, 4, 3, '#e8dfca');
  }
  for (let j = 0; j < 17; j++) { const k = 21 - Math.round(j * 0.72); rect(c, x - 8 - k - 1, ay - 27 + j, k * 2 + 2, 1, LINE); rect(c, x - 8 - k, ay - 27 + j, k * 2, 1, IRON.light); rect(c, x - 8 - k, ay - 27 + j, 5, 1, IRON.pale); rect(c, x - 8 + k - 7, ay - 27 + j, 7, 1, IRON.base); }
  rect(c, x - 31, ay - 29, 46, 3, LINE); rect(c, x - 30, ay - 29, 44, 2, IRON.pale);
  // the crank
  const gx = ax + Math.cos(turn) * GRINDER.r, gy = ay + Math.sin(turn) * GRINDER.r;
  line(c, ax, ay, gx, gy, 6, LINE);
  line(c, ax, ay, gx, gy, 4, IRON.base);
  line(c, ax - 1, ay - 1, gx - 1, gy - 1, 1, IRON.pale);
  ball(c, ax, ay, 5, 5, '#8d969f');
  ball(c, gx, gy, 5, 5, '#c2482f');
}

// ---- bait bench

/** The way of the spool around the hook. */
export const WIND = { rx: 34, ry: 17 };
const BAIT = ['#c2482f', '#e9b93c', '#3f8fd8', '#fff4e0', '#c2482f'];

/** A big hook in a vice. Thread and feathers grow on it with every turn of the spool. */
export function drawHook(c: Ctx, x: number, y: number, turn: number, full: number): void {
  const sx = x + Math.cos(turn) * WIND.rx, sy = y + Math.sin(turn) * WIND.ry, at = y + 12 - full * 26, front = Math.sin(turn) > 0;
  const spool = (): void => {
    line(c, x + (sx > x ? 2 : -2), at, sx, sy, 1, '#e2674a');
    rect(c, sx - 6, sy - 7, 13, 15, LINE); rect(c, sx - 5, sy - 6, 11, 3, WOOD.pale); rect(c, sx - 5, sy + 4, 11, 3, WOOD.light);
    rect(c, sx - 4, sy - 3, 9, 7, '#c2482f'); rect(c, sx - 4, sy - 3, 3, 7, '#e2674a'); for (const j of [-1, 1, 3]) rect(c, sx - 4, sy + j, 9, 1, '#9c2f1e');
  };
  // the vice
  oval(c, x, y + 46, 30, 4, SHADOW);
  rect(c, x - 27, y + 38, 54, 8, LINE); rect(c, x - 26, y + 39, 52, 6, WOOD.base); rect(c, x - 26, y + 39, 52, 1, WOOD.pale);
  rect(c, x + 1, y + 28, 16, 11, LINE); rect(c, x + 2, y + 29, 14, 10, IRON.base); rect(c, x + 2, y + 29, 4, 10, IRON.light);
  rect(c, x - 13, y + 32, 14, 4, LINE); rect(c, x - 12, y + 33, 14, 2, IRON.light); rect(c, x - 17, y + 29, 5, 10, LINE); rect(c, x - 16, y + 30, 3, 8, IRON.pale);
  if (!front) spool();
  // feathers on the far side, once they are tied on
  const feather = (lean: number, long: number, color: string, foot: number): void => {
    for (let k = 0; k < long; k++) { const a = x + lean * (k * 0.7 + (k / long) ** 2 * 4), w = Math.round(Math.sin((k / long) * 2.7 + 0.25) * 5) + 1; rect(c, a - w / 2 - 1, foot - k, w + 2, 1, LINE); rect(c, a - w / 2, foot - k, w, 1, k % 4 === 3 ? shade(color, 0.8) : color); }
  };
  if (full >= 0.38) feather(-1, 30, BAIT[2], y + 4);
  if (full >= 0.58) feather(1, 28, '#7fb8ec', y + 2);
  // the hook: eye, shank, bend and barb
  oval(c, x, y - 37, 5, 5, LINE); oval(c, x, y - 37, 3, 3, IRON.pale); oval(c, x, y - 37, 1, 1, LINE);
  const bend = (w: number, d: number, color: string): void => {
    rect(c, x - (w >> 1) + d, y - 32, w, 50, color);
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * 3.14; rect(c, x + 9 - Math.cos(a) * 9 - (w >> 1) + d, y + 17 + Math.sin(a) * 11 - (w >> 1) + d, w, w, color); }
    rect(c, x + 18 - (w >> 1) + d, y + 5, w, 13, color);
  };
  bend(7, 0, LINE);
  for (let j = 0; j < 8; j++) rect(c, x + 17 - Math.round(j * 0.7), y + 3 + j, 4 + Math.round(j * 0.7), 1, LINE);
  bend(5, 0, IRON.light); bend(2, -1, IRON.pale);
  for (let j = 1; j < 6; j++) rect(c, x + 18 - Math.round(j * 0.6), y + 4 + j, 1 + Math.round(j * 0.6), 1, IRON.pale);
  for (let j = 0; j < Math.round(full * 26); j++) {
    const k = 3 + Math.round(Math.sin((j / 26) * Math.PI) * 3), col = BAIT[Math.min(4, Math.floor((j / 26) * 5))];
    rect(c, x - k - 1, y + 12 - j, k * 2 + 3, 1, LINE); rect(c, x - k, y + 12 - j, k * 2 + 1, 1, j % 2 ? col : shade(col, 0.82)); rect(c, x - k, y + 12 - j, 2, 1, shade(col, 1.12));
  }
  if (full >= 0.78) feather(0.5, 22, BAIT[3], y - 2);
  if (front) spool();
}

// ---- dough, trays and hides: strokes along an arrow

/** Fills a shape without dents, row by row. */
function round(c: Ctx, x: number, y: number, rim: readonly Spot[], color: string): void {
  const rows = new Map<number, [number, number]>();
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % rim.length], [a, b] = p.y < q.y ? [p, q] : [q, p];
    for (let j = Math.ceil(a.y); j <= b.y; j++) {
      const at = a.y === b.y ? a.x : a.x + ((b.x - a.x) * (j - a.y)) / (b.y - a.y), row = rows.get(j);
      rows.set(j, row ? [Math.min(row[0], at), Math.max(row[1], at)] : [at, at]);
    }
  });
  c.fillStyle = color;
  for (const [j, [from, to]] of rows) { const i = Math.round(x + from); c.fillRect(i, Math.round(y) + j, Math.round(x + to) - i + 1, 1); }
}

/** Dough on flour. It follows the hand that pulls at it, `pull` is how far that is from the middle. */
export function drawDough(c: Ctx, x: number, y: number, pull: Spot, color: string, smooth: number): void {
  const pale = mix('#f6e6c4', color, 0.28), far = Math.hypot(pull.x, pull.y), a = Math.atan2(pull.y, pull.x), long = 25 + Math.min(26, far * 0.62), wide = 25 - Math.min(8, far * 0.2), off = Math.min(24, far * 0.42);
  const r = random(3);
  for (let i = 0; i < 150; i++) { const b = r() * 7, d = 20 + r() * 26; rect(c, x + Math.cos(b) * d * 1.15, y + Math.sin(b) * d * 0.86, 2, 1, i % 3 ? '#fff4e0' : '#f3e2bf'); }
  /** The rim, seen from the middle of the dough. */
  const rim = (less: number): Spot[] => Array.from({ length: 72 }, (_, i) => {
    const b = (i / 72) * Math.PI * 2, lump = (1 - smooth) * 2.4 * Math.sin(b * 5 + 1) - less, d = 1 / Math.hypot(Math.cos(b) / (long + lump), Math.sin(b) / (wide + lump));
    return { x: Math.cos(a) * off + Math.cos(a + b) * d, y: Math.sin(a) * off + Math.sin(a + b) * d };
  });
  for (const [less, dx, dy, col] of [[-1, 1, 3, SHADOW], [-1, 0, 0, LINE], [0, 0, 0, shade(pale, 0.82)], [2.5, -1.5, -2, pale], [13, -5, -6, shade(pale, 1.03)]] as const) round(c, x + dx, y + dy, rim(less), col);
  // folds go away the longer it is worked on
  const n = Math.round((1 - smooth) * 5);
  for (let i = 0; i < n; i++) { const b = i * 1.35 + 0.4; line(c, x + Math.cos(a) * off + Math.cos(b) * 11, y + Math.sin(a) * off + Math.sin(b) * 9, x + Math.cos(a) * off + Math.cos(b + 0.6) * 16, y + Math.sin(a) * off + Math.sin(b + 0.6) * 12, 1, shade(pale, 0.7)); }
}

/** A baking tray full of good things. The more they are brushed, the more they shine. */
export function drawTray(c: Ctx, x: number, y: number, pieces: readonly string[], shine: number): void {
  rect(c, x - 45, y - 27, 94, 60, SHADOW);
  rect(c, x - 47, y - 30, 94, 60, LINE);
  rect(c, x - 46, y - 29, 92, 58, IRON.base);
  rect(c, x - 46, y - 29, 92, 2, IRON.light); rect(c, x - 46, y - 29, 2, 58, IRON.light);
  rect(c, x - 42, y - 25, 84, 50, IRON.deep);
  rect(c, x - 41, y - 24, 82, 48, '#3c434a');
  for (let i = 0; i < 12; i++) {
    const px = x - 31 + (i % 4) * 21 + (Math.floor(i / 4) % 2 ? 2 : -2), py = y - 15 + Math.floor(i / 4) * 15, col = pieces[(i * 3 + Math.floor(i / 4)) % pieces.length];
    ball(c, px, py, 8, 6, shine > 0 ? shade(col, 1 + shine * 0.06) : col);
    if (shine * 12 > i) { rect(c, px - 4, py - 3, 3, 1, '#ffffff'); rect(c, px - 5, py - 2, 1, 2, '#ffffff'); }
  }
}

/** A hide in its frame. Where it was scraped it is leather already. */
export const HIDE = { w: 33, h: 26 };
export function drawFrame(c: Ctx, x: number, y: number, hide: string, leather: string, bands: readonly { a: Spot; b: Spot }[]): void {
  const { w, h } = HIDE;
  for (const s of [-1, 1]) { rect(c, x + s * 47 - 4, y - 42, 8, 86, LINE); rect(c, x + s * 47 - 3, y - 41, 6, 84, WOOD.base); rect(c, x + s * 47 - 3, y - 41, 2, 84, WOOD.light); }
  for (const s of [-1, 1]) { rect(c, x - 54, y + s * 36 - 4, 108, 8, LINE); rect(c, x - 53, y + s * 36 - 3, 106, 6, WOOD.light); rect(c, x - 53, y + s * 36 - 3, 106, 1, WOOD.pale); rect(c, x - 53, y + s * 36 + 2, 106, 1, WOOD.dark); }
  for (const [a, b, d, e] of [[-w, -h, -45, -34], [w, -h, 45, -34], [-w, h, -45, 34], [w, h, 45, 34], [-w, 0, -45, 0], [w, 0, 45, 0], [-11, -h, -13, -34], [11, -h, 13, -34], [-11, h, -13, 34], [11, h, 13, 34]]) line(c, x + a, y + b, x + d, y + e, 1, '#fff4e0');
  const edge = (j: number): number => Math.round(w + 3 - Math.sin(((j + h) / (h * 2)) * Math.PI) * 7 + Math.sin(j * 0.7) * 0.8);
  const rows = (col: string, less: number): void => { for (let j = -h + less; j <= h - less; j++) rect(c, x - edge(j) + less, y + j, (edge(j) - less) * 2 + 1, 1, col); };
  rows(LINE, -1);
  rows(shade(hide, 0.86), 0);
  rows(hide, 2);
  const r = random(21);
  for (let i = 0; i < 90; i++) rect(c, x + (r() * 2 - 1) * (w - 6), y + (r() * 2 - 1) * (h - 4), 1, 3, shade(hide, r() < 0.5 ? 0.88 : 1.05));
  for (const { a, b } of bands) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y))), flat = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
    for (let i = 0; i <= n; i++) {
      const px = Math.round(x + a.x + ((b.x - a.x) * i) / n), py = Math.round(y + a.y + ((b.y - a.y) * i) / n);
      for (let k = -8; k <= 8; k++) { const i2 = flat ? px : px + k, j2 = flat ? py + k : py; if (Math.abs(j2 - y) <= h - 1 && Math.abs(i2 - x) < edge(j2 - y)) rect(c, i2, j2, 1, 1, (i2 + j2 * 3) % 11 === 0 ? shade(leather, 0.86) : (i2 * 5 + j2) % 17 === 0 ? shade(leather, 1.1) : leather); }
    }
  }
}

/** A blade with two grips. It lies across the way that it goes. */
export function drawScraper(c: Ctx, x: number, y: number, flat: boolean): void {
  const R = (a: number, b: number, w: number, h: number, col: string): void => (flat ? rect(c, x + b, y + a, h, w, col) : rect(c, x + a, y + b, w, h, col));
  for (const s of [-15, 9]) { R(s, -3, 7, 6, LINE); R(s + 1, -2, 5, 4, WOOD.light); }
  R(-9, -4, 18, 7, LINE); R(-8, -3, 16, 5, IRON.light); R(-8, 1, 16, 1, '#ffffff');
}

/** A brush full of oil. */
export function drawBrush(c: Ctx, x: number, y: number): void {
  line(c, x + 5, y - 5, x + 24, y - 24, 6, LINE); line(c, x + 5, y - 5, x + 24, y - 24, 4, WOOD.light); line(c, x + 5, y - 6, x + 23, y - 24, 1, WOOD.pale);
  line(c, x + 3, y - 3, x + 7, y - 7, 9, LINE); line(c, x + 3, y - 3, x + 7, y - 7, 7, IRON.light);
  line(c, x - 2, y + 2, x + 2, y - 2, 9, LINE); line(c, x - 2, y + 2, x + 2, y - 2, 7, '#f3dfae'); line(c, x - 2, y + 2, x - 1, y + 1, 5, '#f0c62e');
}

/** Shows where a stroke goes, and where it ends. */
export function drawWay(c: Ctx, a: Spot, b: Spot, t: number, here: boolean): void {
  const n = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / n, uy = (b.y - a.y) / n;
  for (let d = 5 + (Math.floor(t * 9) % 6); d < n - 9; d += 6) { rect(c, a.x + ux * d - 2, a.y + uy * d - 2, 4, 4, LINE); rect(c, a.x + ux * d - 1, a.y + uy * d - 1, 2, 2, '#ffd84a'); }
  const col = here ? '#a8f05a' : '#ffd84a';
  for (const [r, paint] of [[9, LINE], [8, col], [6, LINE]] as const) for (let k = 0; k < 60; k++) { const q = (k / 60) * 6.2832; rect(c, b.x + Math.cos(q) * r, b.y + Math.sin(q) * r, 1, 1, paint); if (r === 8) rect(c, b.x + Math.cos(q) * 7, b.y + Math.sin(q) * 7, 1, 1, paint); }
}

/** Shows which way something goes round, starting at an angle: dots, and the head of an arrow at the end. */
export function drawRound(c: Ctx, x: number, y: number, rx: number, ry: number, from: number): void {
  const at = (k: number): Spot => ({ x: x + Math.cos(from + k) * rx, y: y + Math.sin(from + k) * ry });
  for (let k = 0.5; k < 4.4; k += 0.36) { const p = at(k); rect(c, p.x - 2, p.y - 2, 4, 4, LINE); rect(c, p.x - 1, p.y - 1, 2, 2, '#ffd84a'); }
  const p = at(4.9), q = at(4.7), a = Math.atan2(p.y - q.y, p.x - q.x);
  for (const [less, col] of [[0, LINE], [1.6, '#ffd84a']] as const) for (let u = -5; u <= 6; u += 0.5) for (let v = -6; v <= 6; v += 0.5) if (Math.abs(v) <= (6 - u) * 0.55 - less && u >= -4.5 + less) rect(c, p.x + Math.cos(a) * u - Math.sin(a) * v, p.y + Math.sin(a) * u + Math.cos(a) * v, 1, 1, col);
}

// ---- oven

/** The mouth of the oven: where things bake, seen from the middle of its foot. */
export const OVEN = { y: -17, half: 30 };

/** The front of the oven with its fire. */
export function drawOvenFront(c: Ctx, x: number, y: number, t: number): void {
  const half = 52, high = 78;
  rect(c, x - half - 2, y - 1, half * 2 + 6, 3, SHADOW);
  for (let j = 0; j < high; j++) {
    const k = j < 40 ? half : Math.round(Math.sqrt(1 - ((j - 40) / 39) ** 2) * half), b = y - 1 - j, seam = j % 7 === 6;
    rect(c, x - k - 1, b, k * 2 + 2, 1, LINE);
    rect(c, x - k, b, k * 2, 1, seam ? '#7a4632' : '#b06a50');
    if (!seam) for (let i = -k + ((Math.floor(j / 7) * 8) % 16); i < k; i += 16) rect(c, x + i, b, 1, 1, '#7a4632');
    rect(c, x - k, b, Math.max(2, k * 0.2), 1, 'rgba(255,220,180,.2)');
    rect(c, x + k - Math.max(2, k * 0.24), b, Math.max(2, k * 0.24), 1, 'rgba(50,20,10,.24)');
  }
  const m = OVEN.half + 3;
  for (let j = 0; j < 46; j++) {
    const k = j < 18 ? m : Math.round(Math.sqrt(Math.max(0, 1 - ((j - 18) / 28) ** 2)) * m);
    if (k < 2) continue;
    rect(c, x - k - 5, y - 9 - j, k * 2 + 10, 1, j % 6 === 5 ? '#a87a60' : '#d8a684');
    rect(c, x - k - 1, y - 9 - j, k * 2 + 2, 1, LINE);
    rect(c, x - k, y - 9 - j, k * 2, 1, j < 5 ? '#4a2416' : '#2a120a');
  }
  drawFire(c, x, y - 24, m * 2 - 12, 0.85, t);
  drawGlow(c, x, y - 28, 44, 0.8);
  rect(c, x - m - 1, y - 14, m * 2 + 2, 6, '#5a463c');
  rect(c, x - m - 7, y - 9, m * 2 + 14, 6, LINE); rect(c, x - m - 6, y - 8, m * 2 + 12, 4, STONE.base); rect(c, x - m - 6, y - 8, m * 2 + 12, 1, STONE.pale);
}

/** From raw over golden to dark, `done` goes from 0 to 1. */
const browned = (color: string, done: number): string => {
  const steps = [mix('#f6e6c4', color, 0.25), mix('#f3d79a', color, 0.5), mix('#e2a548', color, 0.45), mix('#b8742c', color, 0.3), mix('#6b3d1c', color, 0.15)], k = Math.max(0, Math.min(0.999, done)) * (steps.length - 1), i = Math.floor(k);
  return mix(steps[i], steps[i + 1], k - i);
};

/** What is in the oven, on its wooden shovel. The middle of its foot stands at (x, y). */
export function drawBake(c: Ctx, x: number, y: number, r: Recipe, done: number, pieces: readonly string[]): void {
  const col = browned(r.color, done);
  rect(c, x - 24, y - 2, 49, 5, LINE); rect(c, x - 23, y - 1, 47, 2, WOOD.pale); rect(c, x - 23, y + 1, 47, 1, WOOD.dark);
  if (r.shape === 'loaf') {
    for (let j = 0; j < 17; j++) { const k = Math.round(Math.sqrt(1 - (j / 17.5) ** 2) * 20); rect(c, x - k - 1, y - 3 - j, k * 2 + 3, 1, LINE); rect(c, x - k, y - 3 - j, k * 2 + 1, 1, j < 4 ? shade(col, 0.78) : col); rect(c, x - k + 1, y - 3 - j, k * 0.6, 1, shade(col, 1.08)); }
    rect(c, x - 9, y - 20, 19, 1, LINE);
    for (const i of [-9, 0, 9]) line(c, x + i - 2, y - 9, x + i + 3, y - 16, 2, mix(col, '#fff4e0', 0.5));
  } else if (r.shape === 'pie') {
    const crust = browned('#e6b05c', done);
    for (let j = 0; j < 9; j++) { const k = 21 - Math.round((9 - j) * 0.5); rect(c, x - k - 1, y - 3 - j, k * 2 + 3, 1, LINE); rect(c, x - k, y - 3 - j, k * 2 + 1, 1, j % 9 < 3 ? shade(crust, 0.8) : crust); }
    oval(c, x, y - 12, 22, 5, LINE); oval(c, x, y - 12, 21, 4, crust); oval(c, x, y - 12, 17, 3, col);
    for (const i of [-10, 0, 10]) line(c, x + i - 3, y - 14, x + i + 3, y - 10, 1, crust);
  } else {
    rect(c, x - 22, y - 8, 45, 6, LINE); rect(c, x - 21, y - 7, 43, 4, '#dfe6ea'); rect(c, x - 21, y - 7, 43, 1, '#ffffff');
    for (let i = 0; i < 5; i++) ball(c, x - 15 + i * 7.5, y - 11 - (i % 2) * 2, 5, 4, browned(pieces[i % pieces.length], done));
  }
}

// ---- pot

/** The pot from above. */
export const POT = { r: 38 };

/** Soup in a pot. What swims in it goes around with the spoon. */
export function drawPot(c: Ctx, x: number, y: number, soup: string, pieces: readonly string[], spin: number): void {
  const { r } = POT, rim = r + 5;
  for (const s of [-1, 1]) { rect(c, x + s * (rim + 4) - 6, y - 9, 12, 18, LINE); rect(c, x + s * (rim + 4) - 5, y - 8, 10, 16, IRON.dark); rect(c, x + s * (rim + 4) - 5, y - 8, 10, 3, IRON.base); }
  oval(c, x, y, rim + 1, rim + 1, LINE);
  oval(c, x, y, rim, rim, IRON.base);
  oval(c, x - 1, y - 1, rim - 1, rim - 1, IRON.light);
  oval(c, x + 1, y + 1, rim - 2, rim - 2, IRON.base);
  oval(c, x, y, r + 1, r + 1, LINE);
  oval(c, x, y, r, r, shade(soup, 0.8));
  oval(c, x + 1, y + 2, r - 2, r - 2, soup);
  // lines that show how it goes around
  for (let k = 0; k < 3; k++) for (let i = 0; i < 20; i++) { const a = spin + k * 2.09 + i * 0.07, d = 12 + k * 9; rect(c, x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 1, shade(soup, 1.08)); }
  const q = random(17);
  for (let i = 0; i < 13; i++) {
    const a = q() * 6.28 + spin * (0.7 + q() * 0.3), d = 6 + q() * (r - 12), px = Math.round(x + Math.cos(a) * d), py = Math.round(y + Math.sin(a) * d), col = pieces[i % pieces.length];
    rect(c, px - 3, py - 2, 7, 5, shade(soup, 0.66)); rect(c, px - 2, py - 2, 5, 4, col); rect(c, px - 2, py - 2, 3, 1, shade(col, 1.14)); rect(c, px + 1, py + 1, 2, 1, shade(col, 0.75));
  }
}

/** Something wants to boil over. `k` is how far it is, from 0 to 1. */
export function drawBubble(c: Ctx, x: number, y: number, k: number, soup: string): void {
  const r = 3 + k * 6;
  oval(c, x, y, r + 1, r + 1, shade(soup, 0.6));
  oval(c, x, y, r, r, shade(soup, 1.1));
  oval(c, x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.3, '#fffbea');
  // the time that is left
  for (let i = 0; i < 26; i++) if (i / 26 < 1 - k) { const a = (i / 26) * 6.2832 - 1.5708; rect(c, x + Math.cos(a) * 11 - 1, y + Math.sin(a) * 11 - 1, 2, 2, k < 0.6 ? '#fff4d6' : '#ffb52e'); }
}

export function drawSpoon(c: Ctx, x: number, y: number): void {
  line(c, x + 4, y - 4, x + 52, y - 62, 7, LINE); line(c, x + 4, y - 4, x + 52, y - 62, 5, WOOD.light); line(c, x + 3, y - 6, x + 51, y - 64, 1, WOOD.pale);
  ball(c, x, y, 9, 8, WOOD.light);
  oval(c, x + 1, y + 1, 5, 4, WOOD.dark);
}

// ---- skillet

export const PAN = { r: 41, piece: 10 };
/** Where the pieces lie, seen from the middle of the pan. */
export const PAN_AT: readonly Spot[] = Array.from({ length: 5 }, (_, i) => ({ x: Math.round(Math.cos(i * 1.2566 - 1.57) * 23), y: Math.round(Math.sin(i * 1.2566 - 1.57) * 23) }));

export function drawPan(c: Ctx, x: number, y: number): void {
  const { r } = PAN;
  // the handle leaves to the bottom right
  line(c, x + 28, y + 28, x + 74, y + 74, 14, LINE); line(c, x + 28, y + 28, x + 74, y + 74, 12, WOOD.deep); line(c, x + 27, y + 25, x + 72, y + 70, 3, WOOD.base);
  oval(c, x, y, r + 4, r + 4, LINE);
  oval(c, x, y, r + 3, r + 3, IRON.dark);
  oval(c, x - 1, y - 1, r + 2, r + 2, IRON.base);
  oval(c, x + 1, y + 1, r + 1, r + 1, '#363c42');
  oval(c, x, y, r - 1, r - 1, '#2a2f34');
  oval(c, x - 11, y - 13, 20, 16, '#333a40');
}

/** One piece in the pan. `done` turns its edge brown, 1 is just right. `flip` is how far it is through the air. */
export function drawPiece(c: Ctx, x: number, y: number, color: string, done: number, turned: boolean, flip: number): void {
  const R = PAN.piece, up = Math.sin(flip * Math.PI), thin = Math.max(0.18, Math.abs(Math.cos(flip * Math.PI))), top = y - up * 13, raw = mix('#f8ecd0', color, 0.42);
  oval(c, x + 1 + up * 3, y + 2 + up * 5, R, R * (flip ? thin : 1), 'rgba(10,8,6,.45)');
  const face = turned ? mix('#d98f3a', color, 0.35) : raw, rim = turned ? '#a8631f' : done < 0.55 ? mix(raw, '#f0c878', done / 0.55) : done < 1 ? mix('#f0c878', '#c67a26', (done - 0.55) / 0.45) : done < 1.4 ? '#c67a26' : mix('#c67a26', '#5a3318', Math.min(1, (done - 1.4) / 0.6));
  oval(c, x, top, R + 1, (R + 1) * thin, LINE);
  oval(c, x, top, R, R * thin, rim);
  oval(c, x, top, R - 2.5, (R - 2.5) * thin, shade(face, 0.92));
  oval(c, x - 1, top - 1, R - 4, (R - 4) * thin, face);
  if (turned && !flip) for (const [a, b] of [[-3, -2], [2, 1], [-1, 4], [4, -4], [-5, 2]]) rect(c, x + a, top + b, 2, 1, '#a8631f');
  else if (!flip && done > 0.3) for (const [a, b] of [[-3, -3], [3, 0], [-1, 3]]) rect(c, x + a, top + b, 1, 1, shade(face, 0.7));
}

/** The edge is brown: now. */
export function drawReady(c: Ctx, x: number, y: number, t: number): void {
  for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.39, d = PAN.piece + 3 + (Math.floor(t * 6) % 2); rect(c, x + Math.cos(a) * d - 1, y + Math.sin(a) * d - 1, 2, 2, '#ffe88a'); }
}

// ---- cutting board

/** What gets cut lies between -half and +half. */
export const BOARD = { half: 42, high: 10 };
export type Cut = 'veg' | 'sheet' | 'loaf';

/** What is on the board: dough, bread, or the first thing in the dish that is worth cutting. */
export function cutOf(r: Recipe): { kind: Cut; color: string } {
  const ids = r.needs.map((k) => k.id);
  if (ids[0] === 'flour') return { kind: 'sheet', color: r.color };
  if (ids.includes('bread')) return { kind: 'loaf', color: recipe('bread').color };
  const long = ids.find((id) => isCropId(id) && ['long', 'root', 'cob'].includes(crop(id).icon)) ?? ids.find((id) => isCropId(id) && crop(id).icon !== 'grain') ?? ids[0];
  return { kind: 'veg', color: isCropId(long) ? crop(long).color : isFree(long) ? ANY[long][0] : isRawId(long) ? good(long).color : r.color };
}

export function drawBoard(c: Ctx, x: number, y: number): void {
  rect(c, x - 52, y - 26, 108, 57, SHADOW);
  rect(c, x - 54, y - 29, 108, 57, LINE);
  rect(c, x - 53, y - 28, 106, 55, '#e6bd84');
  rect(c, x - 53, y - 28, 106, 1, '#f8d9a8');
  rect(c, x - 53, y + 24, 106, 3, WOOD.light);
  const r = random(8);
  for (let i = 0; i < 26; i++) rect(c, x - 50 + r() * 84, y - 26 + r() * 48, 8 + r() * 12, 1, '#d8ab70');
  for (const i of [-40, 40]) rect(c, x + i, y - 28, 1, 52, '#d0a266');
}

/** The thing itself, with gaps where it was cut. `cuts` lie between -half and +half. */
export function drawFood(c: Ctx, x: number, y: number, what: { kind: Cut; color: string }, cuts: readonly number[]): void {
  const { half, high } = BOARD, { kind, color } = what, all = [-half, ...[...cuts].sort((a, b) => a - b), half], flesh = kind === 'loaf' ? '#f6e3b8' : mix(color, '#fffbe6', 0.55);
  for (let s = 0; s + 1 < all.length; s++) {
    const from = Math.round(all[s] + (s ? 1 : 0)), to = Math.round(all[s + 1] - (s + 2 < all.length ? 1 : 0)), push = Math.round((s - (all.length - 2) / 2) * 1.4);
    for (let i = from; i <= to; i++) {
      const k = kind === 'sheet' ? high + 4 : Math.max(3, Math.round(high * Math.min(1, Math.sqrt(1 - Math.max(0, (Math.abs(i) - half + 9) / 9.5) ** 2)) + (kind === 'loaf' ? 2 : 0))), a = x + i + push, end = i === from || i === to;
      rect(c, a, y - k - 1, 1, k * 2 + 3, LINE);
      if (end) { if (s && i === from) rect(c, a, y - k, 1, k * 2 + 1, flesh); continue; }
      rect(c, a, y - k, 1, k * 2 + 1, color);
      rect(c, a, y - k + 1, 1, Math.max(2, k * 0.5), shade(color, 1.1));
      rect(c, a, y + k - Math.round(k * 0.45), 1, Math.round(k * 0.45) + 1, shade(color, 0.78));
      if (s && i <= from + 2) rect(c, a, y - k + 1, 1, k * 2 - 1, flesh);
      if (kind === 'loaf' && Math.abs(i % 16) < 2) rect(c, a, y - k + 3, 1, 5, shade(color, 1.3));
      if (kind === 'veg' && (i * 7) % 13 === 0) rect(c, a, y - 2 + ((i * 5) % 7), 1, 2, shade(color, 0.86));
      if (kind === 'sheet' && (i * 7) % 11 === 0) rect(c, a, y - 8 + ((i * 5) & 15), 2, 1, '#fff4e0');
    }
  }
}

/** Lines to cut along. Those that are done are gone. */
export function drawMarks(c: Ctx, x: number, y: number, marks: readonly number[]): void {
  for (const m of marks) for (let j = -BOARD.high - 7; j <= BOARD.high + 7; j += 4) { rect(c, x + m - 1, y + j, 3, 3, LINE); rect(c, x + m, y + j, 1, 2, '#ffffff'); }
}

/** The knife from above, its blade goes along x. `down` presses it to the board. */
export function drawKnife(c: Ctx, x: number, y: number, down: number): void {
  const top = y - 33 + down * 3;
  if (!down) rect(c, x + 3, top + 6, 3, 50, SHADOW);
  rect(c, x - 2, top, 5, 47, LINE);
  rect(c, x - 1, top + 1, 3, 45, IRON.light);
  rect(c, x - 1, top + 1, 1, 45, '#ffffff');
  rect(c, x - 3, top + 46, 7, 24, LINE);
  rect(c, x - 2, top + 47, 5, 22, '#5a3420');
  rect(c, x - 2, top + 47, 2, 22, '#8a5a35');
  for (const j of [51, 58, 65]) rect(c, x, top + j, 1, 1, IRON.pale);
}

// ---- churn

/** How far the handle goes down, and where it is when it is up, seen from the foot of the barrel. */
export const CHURN = { up: -85, way: 20 };

/** A barrel with a stick in it. `down` goes from 0 to 1. */
export function drawChurn(c: Ctx, x: number, y: number, down: number): void {
  const at = y + CHURN.up + Math.round(down * CHURN.way);
  oval(c, x + 2, y + 1, 30, 4, SHADOW);
  // the stick first, the lid hides its lower end
  rect(c, x - 3, at, 7, y - 52 - at, LINE); rect(c, x - 2, at, 5, y - 52 - at, WOOD.light); rect(c, x - 2, at, 2, y - 52 - at, WOOD.pale);
  rect(c, x - 14, at - 3, 29, 8, LINE); rect(c, x - 13, at - 2, 27, 6, WOOD.base); rect(c, x - 13, at - 2, 27, 2, WOOD.pale); rect(c, x - 13, at + 3, 27, 1, WOOD.deep);
  for (let j = 0; j < 50; j++) {
    const k = 27 - Math.round((j / 50) * 8), b = y - 1 - j;
    rect(c, x - k - 1, b, k * 2 + 3, 1, LINE);
    rect(c, x - k, b, k * 2 + 1, 1, WOOD.light);
    for (let s = -3; s <= 3; s++) rect(c, x + Math.round((s / 3.5) * k), b, 1, 1, WOOD.dark);
    rect(c, x - k, b, Math.round(k * 0.35), 1, 'rgba(255,236,200,.28)');
    rect(c, x + Math.round(k * 0.45), b, k - Math.round(k * 0.45) + 1, 1, 'rgba(60,30,12,.26)');
    if ((j > 6 && j < 12) || (j > 36 && j < 42)) { rect(c, x - k, b, k * 2 + 1, 1, j % 6 === 1 ? IRON.light : j % 6 === 5 ? IRON.deep : IRON.base); rect(c, x - k + 4, b, 5, 1, IRON.pale); }
  }
  oval(c, x, y - 51, 21, 5, LINE); oval(c, x, y - 52, 20, 4, WOOD.pale); oval(c, x, y - 52, 5, 2, LINE);
  // the piece of the stick in front of the hole
  rect(c, x - 3, y - 60, 7, 8, LINE); rect(c, x - 2, y - 60, 5, 8, WOOD.light); rect(c, x - 2, y - 60, 2, 8, WOOD.pale);
}

/** Butter on a plate, one pat for every good stroke. */
export function drawButter(c: Ctx, x: number, y: number, n: number, color: string): void {
  oval(c, x, y, 15, 3, LINE); oval(c, x, y - 1, 14, 2, '#ffffff'); rect(c, x - 9, y, 19, 1, '#c4ccd2');
  for (let i = 0; i < n; i++) { const row = i < 3 ? 0 : i < 5 ? 1 : 2, k = row ? (row === 1 ? i - 3 : i - 5) : i, a = x - 11 + k * 8 + row * 4, b = y - 6 - row * 5; if (row > 1 && k > 1) return; rect(c, a, b, 8, 6, LINE); rect(c, a + 1, b + 1, 6, 4, color); rect(c, a + 1, b + 1, 6, 1, shade(color, 1.1)); }
}

/** Drops on their way to the ring. `at` are seconds until they are there, `ring` is wider than a drop. */
export function drawBeat(c: Ctx, x: number, y: number, at: readonly { t: number; state: 'open' | 'good' | 'bad' }[], width: number, win: number, speed: number): void {
  rect(c, x - width / 2 - 1, y - 1, width + 2, 14, LINE);
  rect(c, x - width / 2, y, width, 12, '#6d5648');
  const mid = x - width / 2 + 22, k = Math.max(5, Math.round(win * speed));
  rect(c, mid - k, y, k * 2 + 1, 12, '#6fc04a'); rect(c, mid - k, y, k * 2 + 1, 2, '#a8e070');
  for (const d of at) {
    const a = Math.round(mid + d.t * speed);
    if (d.state === 'good' || a < x - width / 2 + 3 || a > x + width / 2 - 4) continue;
    oval(c, a, y + 6, 4, 4, LINE); oval(c, a, y + 6, 3, 3, d.state === 'bad' ? '#a08a78' : '#ffffff');
  }
  rect(c, mid - k - 1, y - 3, 1, 18, LINE); rect(c, mid + k + 1, y - 3, 1, 18, LINE);
}

// ---- cheese press

/** The wheel, seen from the middle of the foot of the press. */
export const PRESS = { y: -66, r: 20 };

/** A frame with a wheel that pushes a plate down on the cheese. `down` goes from 0 to 1. */
export function drawPress(c: Ctx, x: number, y: number, turn: number, down: number, cheese: string): void {
  const plate = y - 42 + Math.round(down * 14), wy = y + PRESS.y;
  rect(c, x - 44, y - 1, 90, 3, SHADOW);
  for (const s of [-1, 1]) { rect(c, x + s * 36 - 4, y - 74, 8, 70, LINE); rect(c, x + s * 36 - 3, y - 73, 6, 69, WOOD.base); rect(c, x + s * 36 - 3, y - 73, 2, 69, WOOD.light); rect(c, x + s * 36 + 2, y - 73, 1, 69, WOOD.deep); }
  rect(c, x - 44, y - 8, 89, 8, LINE); rect(c, x - 43, y - 7, 87, 6, WOOD.light); rect(c, x - 43, y - 7, 87, 1, WOOD.pale); rect(c, x - 43, y - 2, 87, 1, WOOD.dark);
  rect(c, x - 42, y - 72, 85, 10, LINE); rect(c, x - 41, y - 71, 83, 8, WOOD.light); rect(c, x - 41, y - 71, 83, 2, WOOD.pale); rect(c, x - 41, y - 64, 83, 1, WOOD.dark);
  // the screw
  rect(c, x - 5, y - 62, 11, plate - y + 62, LINE); rect(c, x - 4, y - 62, 9, plate - y + 62, IRON.base);
  for (let j = y - 62; j < plate; j += 3) { rect(c, x - 4, j, 9, 1, IRON.pale); rect(c, x - 4, j + 1, 9, 1, IRON.light); }
  // cheese in its ring
  const soft = Math.round((1 - down) * 4);
  for (let j = plate + 7; j < y - 8; j++) { const bulge = Math.round(Math.sin(((j - plate - 7) / (y - 15 - plate)) * Math.PI) * (2 + down * 3)); rect(c, x - 23 - bulge, j, 47 + bulge * 2, 1, LINE); rect(c, x - 22 - bulge, j, 45 + bulge * 2, 1, j < plate + 10 ? shade(cheese, 1.1) : cheese); rect(c, x + 12, j, 11 + bulge, 1, shade(cheese, 0.86)); }
  for (const [a, b] of [[-14, -14], [-3, -18], [9, -13], [15, -17], [-18, -20]]) if (y + b > plate + 9) rect(c, x + a, y + b, 4, 3, shade(cheese, 0.76));
  for (const j of [y - 22 + soft, y - 12]) if (j > plate + 7) { rect(c, x - 27, j, 55, 4, LINE); rect(c, x - 26, j + 1, 53, 2, WOOD.dark); rect(c, x - 26, j + 1, 53, 1, WOOD.light); }
  rect(c, x - 29, plate, 59, 8, LINE); rect(c, x - 28, plate + 1, 57, 6, WOOD.base); rect(c, x - 28, plate + 1, 57, 2, WOOD.pale); rect(c, x - 28, plate + 6, 57, 1, WOOD.deep);
  // the wheel in front of it all
  const { r } = PRESS;
  for (let k = 0; k < 6; k++) { const a = turn + (k * Math.PI) / 3; line(c, x, wy, x + Math.cos(a) * r, wy + Math.sin(a) * r, 4, LINE); line(c, x, wy, x + Math.cos(a) * r, wy + Math.sin(a) * r, 2, WOOD.light); }
  for (const [d, w, col] of [[r, 7, LINE], [r, 5, WOOD.base]] as const) for (let k = 0; k < 90; k++) { const a = (k / 90) * 6.2832; rect(c, x + Math.cos(a) * d - w / 2, wy + Math.sin(a) * d - w / 2, w, w, col); }
  for (let k = 0; k < 90; k++) { const a = (k / 90) * 6.2832; rect(c, x + Math.cos(a) * (r + 1) - 1, wy + Math.sin(a) * (r + 1) - 1, 1, 1, Math.sin(a + 0.8) < 0 ? WOOD.pale : WOOD.deep); }
  ball(c, x, wy, 5, 5, '#8d969f');
  ball(c, x + Math.cos(turn) * r, wy + Math.sin(turn) * r, 5, 5, '#c2482f');
}

// ---- smoker

/** A hut full of smoke. `done` turns what hangs in it from raw to golden, `air` is how strong the fire is. */
export function drawSmokehouse(c: Ctx, x: number, y: number, r: Recipe, raw: string, done: number, air: number, t: number): void {
  rect(c, x - 42, y - 1, 86, 3, SHADOW);
  rect(c, x - 41, y - 66, 83, 66, LINE); rect(c, x - 40, y - 65, 81, 64, WOOD.dark);
  for (let i = -40; i < 41; i += 10) { rect(c, x + i, y - 65, 1, 64, WOOD.deep); rect(c, x + i + 1, y - 65, 1, 64, WOOD.base); }
  for (let j = 0; j < 14; j++) { const k = 47 - Math.round(j * 1.7); rect(c, x - k - 1, y - 65 - j, k * 2 + 3, 1, LINE); rect(c, x - k, y - 65 - j, k * 2 + 1, 1, j % 4 === 3 ? '#4a5058' : j < 7 ? '#7d8893' : '#8d98a3'); }
  rect(c, x - 7, y - 85, 15, 8, LINE); rect(c, x - 6, y - 84, 13, 6, IRON.base); rect(c, x - 6, y - 84, 4, 6, IRON.light);
  rect(c, x - 33, y - 60, 67, 58, LINE); rect(c, x - 32, y - 59, 65, 56, '#24120b');
  drawGlow(c, x, y - 12, 36, 0.35 + air * 0.6);
  drawFire(c, x, y - 7, 50, 0.3 + air * 0.65, t);
  rect(c, x - 32, y - 55, 65, 2, IRON.base); rect(c, x - 32, y - 55, 65, 1, IRON.light);
  const col = mix(raw, r.color, Math.min(1, done)), ham = !/trout|eel|salmon|mackerel/.test(r.id);
  for (let i = 0; i < 4; i++) {
    const a = x - 22 + i * 15, b = y - 52 + (i % 2);
    rect(c, a, b - 2, 1, 5, IRON.pale);
    if (ham) { ball(c, a, b + 13, 6, 9, col); rect(c, a - 2, b + 1, 5, 4, '#fff4e0'); }
    else {
      for (let j = 0; j < 23; j++) { const k = j < 17 ? Math.round(Math.sin(((j + 2) / 19) * Math.PI) * 5) : j - 16; rect(c, a - k - 1, b + 3 + j, k * 2 + 3, 1, LINE); rect(c, a - k, b + 3 + j, k * 2 + 1, 1, col); if (j < 17) { rect(c, a - k, b + 3 + j, Math.max(1, k * 0.8), 1, shade(col, 1.1)); rect(c, a + 1, b + 3 + j, k, 1, shade(col, 0.82)); } }
      rect(c, a - 2, b + 6, 1, 1, LINE);
    }
  }
  drawSmoke(c, x, y - 86, t, 0.4 + air * 0.6);
}

// ---- jars

export const JAR = { w: 19, h: 32, gap: 6, n: 4 };
export const jarX = (x: number, i: number): number => x + (i - (JAR.n - 1) / 2) * (JAR.w + JAR.gap);

/** A preserving jar with a line to fill it to. `full` and `mark` go from 0 to 1, `lid` closes it. */
export function drawPreserve(c: Ctx, x: number, y: number, color: string, full: number, mark: number, lid: number, now: boolean, good?: boolean): void {
  const { w, h } = JAR, l = Math.round(x - w / 2), inner = h - 5, high = Math.round(Math.min(1.04, full) * inner);
  rect(c, l - 1, y - 1, w + 3, 3, SHADOW);
  rect(c, l, y - h, w, h, LINE); rect(c, l + 1, y - h + 1, w - 2, h - 2, '#d3e6ea'); rect(c, l + 2, y - h + 1, w - 4, h - 3, '#eaf5f7');
  if (high) {
    rect(c, l + 1, y - 2 - high, w - 2, high + 1, color);
    rect(c, l + 1, y - 2 - high, w - 2, 1, shade(color, 1.16));
    rect(c, l + w - 5, y - 1 - high, 4, high, shade(color, 0.8));
    for (const [a, b] of [[5, 4], [10, 9], [6, 14], [12, 18], [8, 22]]) if (b < high - 2) { rect(c, l + a, y - 3 - b, 3, 3, shade(color, 0.72)); rect(c, l + a, y - 3 - b, 1, 1, shade(color, 1.2)); }
  }
  rect(c, l + 3, y - h + 4, 2, h - 9, 'rgba(255,255,255,.75)');
  rect(c, l - 1, y - h - 1, w + 2, 3, LINE); rect(c, l, y - h, w, 1, '#ffffff');
  if (lid <= 0) {
    const m = y - 2 - Math.round(mark * inner);
    for (let i = -2; i < w + 1; i += 4) { rect(c, l + i, m - 1, 3, 3, LINE); rect(c, l + i, m, 3, 1, good === undefined ? (now ? '#ffd84a' : '#fff4d6') : good ? '#a8f05a' : '#e2674a'); }
  } else {
    const b = y - h - 5 - Math.round((1 - lid) * 26);
    rect(c, l - 2, b, w + 4, 7, LINE); rect(c, l - 1, b + 1, w + 2, 5, good ? '#74b544' : '#c98f3a'); rect(c, l - 1, b + 1, w + 2, 1, good ? '#a8e070' : '#f0c878');
  }
}

/** A ladle above a jar. It tips over while it pours. */
export function drawLadle(c: Ctx, x: number, y: number, color: string, pours: boolean): void {
  const tip = pours ? 1 : 0;
  line(c, x + 11, y + 1, x + 15, y - 34, 5, LINE); line(c, x + 11, y + 1, x + 15, y - 34, 3, IRON.light);
  for (let j = 0; j < 11; j++) { const k = Math.round(Math.sqrt(1 - (j / 11.5) ** 2) * 13), a = x + tip * (j < 5 ? 2 : 1); rect(c, a - k - 1, y + j, k * 2 + 3, 1, LINE); rect(c, a - k, y + j, k * 2 + 1, 1, IRON.light); rect(c, a - k, y + j, k * 0.7, 1, IRON.pale); rect(c, a + k * 0.5, y + j, k * 0.5 + 1, 1, IRON.base); }
  rect(c, x - 13, y - 2, 27, 3, LINE); rect(c, x - 12, y - 1, 25, 1, color);
  if (pours) { rect(c, x - 13, y + 1, 3, 3, color); rect(c, x - 14, y, 2, 4, LINE); }
}

/** The stream from the ladle down to what is in the jar already. */
export function drawStream(c: Ctx, x: number, y: number, to: number, color: string, t: number): void {
  for (let j = Math.round(y); j < to; j++) { const w = 3 + ((j + Math.floor(t * 40)) % 7 === 0 ? 1 : 0); rect(c, x - 2, j, w + 1, 1, shade(color, 0.8)); rect(c, x - 1, j, w - 1, 1, color); }
}

// ---- signs

/** The hand that shows how it goes. */
export function drawHand(c: Ctx, x: number, y: number, kind: Extract<CursorId, 'hand' | 'grab'>, pressed = false): void {
  paintCursor(c, kind, Math.round(x) - (kind === 'hand' ? 3 : 5) + 1, Math.round(y) + (pressed ? 1 : 3) + 1, 1, 'rgba(43,25,15,.4)');
  paintCursor(c, kind, Math.round(x) - (kind === 'hand' ? 3 : 5), Math.round(y) + (pressed ? 0 : 2), 1);
}
