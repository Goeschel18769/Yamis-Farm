import type { GearId } from '../core/gear';
import type { MaterialId } from '../core/materials';
import { HEAT, drawFire, glow } from './kiln';
import { canvas, random, rect, shade, type Ctx } from './pixel';
import { drawWheel } from './workshop';

/** The forge: a dark room with a hearth, an anvil and a tub of water. */

const SHADOW = 'rgba(10,6,4,.45)', LINE = '#1d120c';
const IRON = { base: '#6d7680', light: '#aab4bd', dark: '#474e55' };

// ---- what lies on the anvil

/** What a piece looks like from the side, column by column: its upper and its lower edge. */
type Shape = (x: number) => readonly [number, number] | null;
const BAR: Shape = (x) => (Math.abs(x) <= 11 ? [-4, 4] : null);
const HEADS: Record<GearId, { reach: number; shape: Shape }> = {
  axe: { reach: 13, shape: (x) => (x < -11 || x > 13 ? null : x < -4 ? [-5, 5] : x < 3 ? [-4, 4] : [-4 - (x - 3) ** 1.35 * 0.4, 4 + (x - 3) ** 1.35 * 0.4]) },
  pickaxe: { reach: 18, shape: (x) => { if (Math.abs(x) > 18) return null; const a = -6 + (x * x) / 34; return [a, a + 7 - Math.abs(x) * 0.33]; } },
  hammer: { reach: 11, shape: (x) => (Math.abs(x) > 11 ? null : Math.abs(x) > 5 ? [-7, 7] : [-5, 5]) },
  can: { reach: 19, shape: (x) => (x < -9 ? (x < -13 ? null : [-5, 2]) : x <= 8 ? [-7, 7] : x <= 19 ? [2 - (x - 8) * 0.8, 5 - (x - 8) * 0.75] : null) },
  rod: { reach: 21, shape: (x) => (Math.abs(x) > 21 ? null : x < -14 ? [-2, 2] : x > -11 && x < -2 ? [-2, 6 - Math.abs(x + 6.5) * 0.7] : [-1, 1]) },
};

/** A piece on its way from a bar to the head of a tool. `k` is how far it has come, `heat` how much it glows. */
export function drawHead(c: Ctx, x: number, y: number, id: GearId, k: number, heat: number, cold: string): void {
  const { reach, shape } = HEADS[id], col = heat > 0.02 ? glow(heat) : cold, far = 11 + (reach - 11) * k;
  for (let i = -22; i <= 22; i++) {
    const a = BAR(i), b = shape(i), s = a && b ? [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] : b && Math.abs(i) <= far ? [b[0] * (0.6 + 0.4 * k), b[1] * (0.6 + 0.4 * k)] : a && k < 0.5 ? a : undefined;
    if (!s) continue;
    const p = Math.round(s[0]), q = Math.max(p + 1, Math.round(s[1])), n = q - p;
    rect(c, x + i, y + p - 1, 1, n + 2, LINE);
    rect(c, x + i, y + p, 1, n, col);
    rect(c, x + i, y + p, 1, 1, shade(col, 1.25));
    if (n > 3) rect(c, x + i, y + q - 1, 1, 1, shade(col, 0.72));
  }
  // the hole for the handle
  if (k > 0.4 && id !== 'can' && id !== 'rod') rect(c, x + (id === 'axe' ? -9 : -2), y - 2, 4, 4, LINE);
  if (k > 0.4 && id === 'can') for (let j = 0; j < 7; j++) rect(c, x - 14 - (j > 1 && j < 5 ? 1 : 0), y - 4 + j, 2, 1, col);
}

/** Small things from the bench: how the piece looks after so many strokes, from 0 to 1. */
export function drawPiece(c: Ctx, x: number, y: number, id: MaterialId, k: number, heat: number): void {
  const col = heat > 0.02 ? glow(heat) : id === 'nails' ? '#c98a5a' : '#8d979f';
  if (id === 'nails') {
    // a rod that turns into nails, from the right to the left
    const n = Math.round(k * 4);
    for (let i = 0; i < 4 - n; i++) { rect(c, x - 13 + i * 6, y - 2, 7, 4, LINE); rect(c, x - 13 + i * 6, y - 1, 7, 2, col); }
    for (let i = 0; i < n; i++) nail(c, x + 9 - i * 6, y - 5, col);
    return;
  }
  // a hinge: the bar gets flat, wide, and holes at last
  const w = Math.round(9 + k * 7), h = Math.round(4 - k * 2);
  rect(c, x - w - 1, y - h - 1, w * 2 + 2, h * 2 + 2, LINE);
  rect(c, x - w, y - h, w * 2, h * 2, col);
  rect(c, x - w, y - h, w * 2, 1, shade(col, 1.25));
  if (k > 0.6) { rect(c, x - 2, y - h - 2, 4, h * 2 + 4, LINE); rect(c, x - 1, y - h - 1, 2, h * 2 + 2, shade(col, 1.2)); }
  if (k > 0.3) for (const a of [-w + 3, w - 5]) rect(c, x + a, y - 1, 2, 2, LINE);
}
const nail = (c: Ctx, x: number, y: number, col: string): void => { rect(c, x - 2, y, 5, 2, LINE); rect(c, x - 1, y, 3, 1, shade(col, 1.2)); rect(c, x - 1, y + 2, 3, 7, LINE); rect(c, x, y + 1, 1, 7, col); };

export function drawNail(c: Ctx, x: number, y: number): void {
  nail(c, x, y - 9, '#d8935c');
}
export function drawHinge(c: Ctx, x: number, y: number): void {
  rect(c, x - 9, y - 6, 18, 6, LINE);
  rect(c, x - 8, y - 5, 16, 4, '#8d979f');
  rect(c, x - 8, y - 5, 16, 1, '#c4ccd2');
  rect(c, x - 1, y - 7, 2, 8, LINE);
  for (const a of [-6, 5]) rect(c, x + a, y - 3, 1, 1, LINE);
}
export function drawIngot(c: Ctx, x: number, y: number): void {
  rect(c, x - 7, y - 6, 15, 6, LINE);
  rect(c, x - 5, y - 5, 11, 1, '#fff3b0');
  rect(c, x - 6, y - 4, 13, 3, '#f7c93a');
  rect(c, x - 6, y - 2, 13, 1, '#c58f1e');
}
const WARES: Partial<Record<MaterialId, (c: Ctx, x: number, y: number) => void>> = { nails: drawNail, fittings: drawHinge, 'gold-bar': drawIngot };
export const drawWare = (c: Ctx, x: number, y: number, id: MaterialId): void => WARES[id]!(c, x, y);

/** A table with what is finished on it. */
export function drawShelf(c: Ctx, x: number, y: number, n: number, id: MaterialId): void {
  rect(c, x - 21, y - 1, 45, 3, SHADOW);
  for (const a of [-19, 16]) { rect(c, x + a, y - 22, 4, 22, '#7a5232'); rect(c, x + a + 3, y - 22, 1, 22, '#4a2c1a'); }
  rect(c, x - 18, y - 9, 36, 2, '#6b4226');
  rect(c, x - 22, y - 25, 44, 4, '#a8713f');
  rect(c, x - 22, y - 25, 44, 1, '#c99560');
  rect(c, x - 22, y - 22, 44, 1, '#5d3a22');
  const at: readonly [number, number][] = id === 'nails' ? Array.from({ length: 16 }, (_, i) => [-15 + (i % 8) * 4.4, -25 - Math.floor(i / 8) * 7]) : id === 'fittings' ? [[-11, -25], [11, -25], [-11, -32], [11, -32], [0, -39], [0, -46]] : [[-13, -25], [2, -25], [-6, -31], [9, -31], [2, -37]];
  for (let i = 0; i < Math.min(at.length, n); i++) drawWare(c, Math.round(x + at[i][0]), y + at[i][1], id);
}
export const shelfHigh = (n: number, id: MaterialId): number => (id === 'nails' ? 28 + (n > 8 ? 7 : 0) : 27 + Math.min(3, Math.floor(n / 2)) * 6);

// ---- the room

/** The middle of the hearth's foot, how high its coals lie, and half its width. */
export const HEARTH = { high: 36, half: 34 };
function hearth(c: Ctx, x: number, y: number, hood: number): void {
  const top = y - HEARTH.high, r = random(5);
  // the hood and the chimney above it
  for (let j = 0; j < 30; j++) { const k = 10 + j * 0.8; rect(c, x - k - 1, top - 54 + j, k * 2 + 2, 1, LINE); rect(c, x - k, top - 54 + j, k * 2, 1, j % 8 === 7 ? '#4e4842' : '#7d766e'); rect(c, x - k, top - 54 + j, k * 0.5, 1, '#948d84'); }
  rect(c, x - 11, hood, 22, Math.max(0, top - 54 - hood), LINE);
  rect(c, x - 10, hood, 20, Math.max(0, top - 54 - hood), '#6e675f');
  rect(c, x - 10, hood, 5, Math.max(0, top - 54 - hood), '#857e75');
  for (let j = hood + 5; j < top - 54; j += 8) rect(c, x - 10, j, 20, 1, '#4e4842');
  rect(c, x - 36, top - 25, 72, 5, LINE);
  rect(c, x - 35, top - 24, 70, 3, '#9a938a');
  // posts, and the dark behind the fire
  rect(c, x - 27, top - 20, 54, 20, '#140c09');
  for (const a of [-33, 27]) { rect(c, x + a, top - 20, 6, 20, '#746d65'); rect(c, x + a, top - 20, 2, 20, '#8f887f'); }
  // the body
  rect(c, x - HEARTH.half - 1, y - 1, HEARTH.half * 2 + 6, 3, SHADOW);
  rect(c, x - HEARTH.half - 1, top, HEARTH.half * 2 + 2, HEARTH.high, LINE);
  for (let j = 0; j * 8 < HEARTH.high; j++) for (let i = -1; i < 5; i++) {
    const a = Math.max(-HEARTH.half, -HEARTH.half + i * 17 + (j % 2) * 8), b = Math.min(HEARTH.half, -HEARTH.half + (i + 1) * 17 + (j % 2) * 8), col = ['#7d766e', '#746d65', '#867f76'][Math.floor(r() * 3)];
    if (b - a < 2) continue;
    rect(c, x + a, top + 4 + j * 8, b - a - 1, 7, col);
    rect(c, x + a, top + 4 + j * 8, b - a - 1, 1, shade(col, 1.1));
  }
  rect(c, x - HEARTH.half - 3, top - 1, HEARTH.half * 2 + 6, 5, LINE);
  rect(c, x - HEARTH.half - 2, top, HEARTH.half * 2 + 4, 3, '#9a938a');
  rect(c, x - HEARTH.half - 2, top, HEARTH.half * 2 + 4, 1, '#b9b2a8');
}

/** The top of the anvil is this far above the floor. */
export const ANVIL = 28;
function anvil(c: Ctx, x: number, y: number): void {
  rect(c, x - 17, y - 1, 38, 3, SHADOW);
  rect(c, x - 14, y - 12, 28, 12, LINE);
  rect(c, x - 13, y - 11, 26, 11, '#6b4226');
  rect(c, x - 13, y - 11, 26, 2, '#8a5a35');
  rect(c, x - 13, y - 5, 26, 1, '#3a2314');
  rect(c, x - 11, y - 15, 22, 4, LINE);
  rect(c, x - 10, y - 14, 20, 3, '#5a626a');
  rect(c, x - 7, y - 21, 14, 7, LINE);
  rect(c, x - 6, y - 20, 12, 6, IRON.dark);
  rect(c, x - 34, y - ANVIL - 1, 12, 5, LINE);
  rect(c, x - 23, y - ANVIL - 1, 47, 9, LINE);
  rect(c, x - 22, y - ANVIL, 45, 7, IRON.base);
  rect(c, x - 32, y - ANVIL, 10, 3, IRON.base);
  rect(c, x - 32, y - ANVIL, 55, 1, IRON.light);
  rect(c, x - 22, y - ANVIL + 6, 45, 1, IRON.dark);
}

function tub(c: Ctx, x: number, y: number): void {
  rect(c, x - 16, y - 1, 35, 3, SHADOW);
  rect(c, x - 15, y - 24, 30, 24, LINE);
  rect(c, x - 14, y - 23, 28, 22, '#8a5a35');
  for (let i = -14; i < 14; i += 5) { rect(c, x + i, y - 23, 1, 22, '#6b4226'); rect(c, x + i + 1, y - 23, 1, 22, '#a8713f'); }
  for (const j of [19, 7]) { rect(c, x - 15, y - j, 30, 2, '#8d969f'); rect(c, x - 15, y - j, 30, 1, '#c4ccd2'); }
  rect(c, x - 13, y - 23, 26, 3, '#3d9ac4');
  rect(c, x - 11, y - 23, 12, 1, '#a9e2ea');
}

/** The room itself. In a tall window the shelf and the wheel stand further back, on a step of their own. */
export function drawSmithy(w: number, h: number, back: number, front: number, at: { hearth: number; anvil: number; tub: number }): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w, h), r = random(12), floor = Math.min(back, front) - 13;
  rect(c, 0, 0, w, h, '#3b2f29');
  for (let y = floor % 9 - 9, j = 0; y < floor; y += 9, j++) for (let x = -(j % 2) * 9; x < w; x += 18) { const k = ['#54443c', '#4d3e36', '#5a4a41'][Math.floor(r() * 3)]; rect(c, x + 1, y + 1, 16, 7, k); rect(c, x + 1, y + 1, 16, 1, shade(k, 1.12)); }
  // slabs on the floor
  for (let y = floor, n = 0; y < h; n++) {
    const k = 9 + n * 2;
    rect(c, 0, y, w, k, '#2e2621');
    for (let x = -r() * 26; x < w; x += 30) { const col = ['#5d554d', '#554d46', '#655d54'][Math.floor(r() * 3)]; rect(c, x + 1, y + 1, 28, k - 1, col); rect(c, x + 1, y + 1, 28, 1, shade(col, 1.08)); }
    y += k;
  }
  rect(c, 0, floor, w, 2, '#241a14');
  // a beam with things on hooks
  const beam = floor - 84;
  rect(c, 0, beam, w, 6, LINE);
  rect(c, 0, beam + 1, w, 4, '#6b4226');
  rect(c, 0, beam + 1, w, 1, '#8a5a35');
  for (let x = at.anvil - 14; x < w - 10; x += 26) {
    const kind = Math.floor(x / 26) % 3;
    rect(c, x, beam + 5, 1, 4, '#8d969f');
    if (kind === 0) for (const a of [-2, 2]) for (let j = 0; j < 17; j++) rect(c, x + a * (j < 7 ? 0.5 : j < 9 ? 0 : 1 - (j - 9) * 0.06), beam + 9 + j, 1, 1, '#8d969f');
    else if (kind === 1) { rect(c, x, beam + 9, 1, 14, '#a8713f'); rect(c, x - 4, beam + 9, 9, 5, '#6d7680'); rect(c, x - 4, beam + 9, 9, 1, '#aab4bd'); }
    else for (let a = -4; a <= 28; a++) { const k = ((a / 24) * 1.25 + 0.875) * Math.PI; rect(c, x + Math.cos(k) * 4.5 - 1, beam + 15 + Math.sin(k) * 5.5 - 1, 2, 2, '#8d969f'); }
  }
  hearth(c, at.hearth, front, 0);
  anvil(c, at.anvil, front);
  tub(c, at.tub, front);
  return el;
}

/** A hammer that a hen lifts, and what it is working on. */
export function drawTripHammer(c: Ctx, x: number, y: number, left: number, turn: number, t: number): void {
  rect(c, x - 40, y - 1, 88, 3, SHADOW);
  // the block, and a small hearth behind it
  const bx = x + 31, beat = left ? (turn * 1.3) % 1 : 0.5, up = left ? (beat < 0.75 ? (beat / 0.75) ** 1.4 : 1 - (beat - 0.75) / 0.25) : 0;
  rect(c, bx - 11, y - 15, 23, 15, LINE);
  rect(c, bx - 10, y - 14, 21, 14, '#6b4226');
  rect(c, bx - 10, y - 14, 21, 2, '#8a5a35');
  rect(c, bx - 13, y - 21, 27, 7, LINE);
  rect(c, bx - 12, y - 20, 25, 5, IRON.base);
  rect(c, bx - 12, y - 20, 25, 1, IRON.light);
  if (left) { rect(c, bx - 6, y - 23, 12, 3, LINE); rect(c, bx - 5, y - 23, 10, 2, glow(0.75 + 0.12 * Math.sin(t * 5))); }
  // the arm turns on its post
  const px = x + 6, py = y - 27, far = 25, a = -0.42 * up;
  rect(c, px - 3, py - 2, 6, 29, LINE);
  rect(c, px - 2, py - 1, 4, 28, '#8a5a35');
  rect(c, px - 2, py - 1, 1, 28, '#b98049');
  for (let i = -8; i <= far; i++) { const ax = px + Math.cos(a) * i, ay = py + Math.sin(a) * i; rect(c, ax, ay - 2, 2, 5, LINE); }
  for (let i = -8; i <= far; i++) { const ax = px + Math.cos(a) * i, ay = py + Math.sin(a) * i; rect(c, ax, ay - 1, 2, 3, i % 7 ? '#a8713f' : '#c99560'); }
  const hx = Math.round(px + Math.cos(a) * far), hy = Math.round(py + Math.sin(a) * far);
  rect(c, hx - 5, hy - 5, 11, 12, LINE);
  rect(c, hx - 4, hy - 4, 9, 10, '#7d868f');
  rect(c, hx - 4, hy - 4, 3, 10, '#a9b4bd');
  rect(c, hx - 4, hy + 4, 9, 2, '#5a626a');
  drawWheel(c, x - 23, y - 19, turn, left > 0);
}

/** A pot of melted gold above a mould that is cut open. `full` goes from 0 to a bit more than 1, `tilt` is how far the pot leans. */
export const CAST = { w: 34, h: 13 };
export function drawCast(c: Ctx, x: number, y: number, full: number, tilt: number, heat: number, green: readonly [number, number]): void {
  const { w, h } = CAST, top = y - h, in0 = h - 4;
  rect(c, x - w / 2 - 1, top - 1, w + 2, h + 1, LINE);
  rect(c, x - w / 2, top, w, h, '#8d918c');
  rect(c, x - w / 2, top, w, 1, '#c9ccc6');
  rect(c, x - w / 2 + 4, top, w - 8, in0, '#2b221c');
  const level = Math.round(Math.min(1, full) * in0);
  if (level) { rect(c, x - w / 2 + 4, top + in0 - level, w - 8, level, '#ffb32c'); rect(c, x - w / 2 + 4, top + in0 - level, w - 8, 1, '#fff3b8'); }
  if (full > 1) { rect(c, x - w / 2 - 2, top - 1, w + 4, 2, '#ffb32c'); rect(c, x + w / 2, top, 2, h - 3, '#ffb32c'); }
  // the line it should reach
  for (const a of [-w / 2, w / 2 - 3]) rect(c, x + a, top + in0 - Math.round(green[1] * in0), 3, Math.max(2, Math.round((green[1] - green[0]) * in0)), '#6fc04a');
  // the pot
  const px = x + 24, py = top - 17;
  c.save();
  c.translate(px, py);
  c.rotate(-tilt * 0.9);
  rect(c, -9, -7, 18, 15, LINE);
  rect(c, -8, -6, 16, 13, '#6d5648');
  rect(c, -8, -6, 4, 13, '#8a7566');
  rect(c, -7, -6, 14, 3, HEAT[Math.min(6, 3 + Math.round(heat * 3))]);
  rect(c, 9, -1, 13, 3, LINE);
  rect(c, 9, 0, 12, 1, '#8d969f');
  c.restore();
  if (tilt > 0.6) for (let j = 0; j < 17; j++) rect(c, x + 8 - Math.round(Math.sqrt(j) * 0.8), py + 2 + j, 2 + +(j % 3 === 0), 1, j % 4 ? '#ffb32c' : '#fff3b8');
}

/** Rings that close in on the piece. A blow counts most when they meet. */
export function drawRing(c: Ctx, x: number, y: number, r: number, col: string): void {
  const n = Math.max(20, Math.round(r * 4));
  for (let a = 0; a < n; a++) for (const k of [0, 1]) rect(c, x + Math.cos((a / n) * 6.283) * (r + k), y + Math.sin((a / n) * 6.283) * (r + k) * 0.8, 1, 1, col);
}

/** The hammer in the hand, from straight up to flat on the piece. */
export function drawHammer(c: Ctx, x: number, y: number, col: string): void {
  rect(c, x + 6, y + 1, 30, 4, LINE);
  rect(c, x + 7, y + 2, 28, 2, '#a8713f');
  rect(c, x + 7, y + 2, 28, 1, '#c99560');
  rect(c, x - 7, y - 6, 15, 17, LINE);
  rect(c, x - 6, y - 5, 13, 15, col);
  rect(c, x - 6, y - 5, 4, 15, shade(col, 1.18));
  rect(c, x - 6, y + 7, 13, 3, shade(col, 0.72));
}

let pic: string | undefined;
/** An anvil in front of a fire, for buttons and the Farm Book. */
export function forgeImage(): string {
  if (pic) return pic;
  const { el, ctx: c } = canvas(48, 48);
  drawFire(c, 24, 46, 40, 0.9, 1.3);
  c.save();
  c.translate(27, 46);
  c.scale(0.72, 1.02);
  anvil(c, 0, 0);
  c.restore();
  return (pic = el.toDataURL());
}
