import type { BuildingId } from '../core/balance';
import { blob, canvas, random, rect, shade, type Ctx } from './pixel';

/** The building site: one wall seen from the front, with everything that goes into it. */

/** Width of a unit on the ground, height of a board and of a row on the roof, and width of a piece on it. */
export const UNIT = 8, BOARD = 9, ROW = 9, TILE = 12;
const SHADOW = 'rgba(20,50,10,.3)';

type Front = (c: Ctx, x: number, y: number, w: number, h: number, open: boolean, coat: string) => void;
export interface Look {
  units: number;
  boards: number;
  /** Half the width of every row of the roof, from the bottom up. */
  roof: readonly number[];
  /** Colours of the pieces on it, and of the wall before anybody paints it. */
  tiles: readonly string[];
  wall: string;
  /** Room between the wall and the roof, for a stall that is open. */
  gap?: number;
  /** Panes in a frame instead of boards. */
  glass?: boolean;
  front: Front;
}

const FRAME = '#fff4e0', DARK = '#3a2314';
function win(c: Ctx, x: number, y: number, w: number, h: number, open: boolean, flowers = false): void {
  rect(c, x - 2, y - 2, w + 4, h + 4, FRAME);
  rect(c, x - 2, y + h + 1, w + 4, 1, '#d8c8a8');
  rect(c, x, y, w, h, open ? '#ffd873' : '#7cc4dc');
  rect(c, x, y, w * 0.45, h * 0.4, open ? '#fff0b8' : '#d8f5fa');
  rect(c, x + w / 2 - 1, y, 2, h, FRAME);
  rect(c, x, y + h / 2, w, 1, FRAME);
  if (!flowers) return;
  rect(c, x - 3, y + h + 1, w + 6, 4, '#8a5a35');
  for (let i = 0; i < w + 2; i += 4) { rect(c, x - 1 + i, y + h - 1, 3, 3, '#4c9137'); rect(c, x + i, y + h - 2, 2, 2, ['#e8344a', '#ffe066', '#f5a3c0'][(i / 4) % 3]); }
}
/** One leaf, or two that open to both sides. */
function gate(c: Ctx, x: number, y: number, w: number, h: number, open: boolean, o: { color?: string; two?: boolean; cross?: boolean } = {}): void {
  const { color = '#8a5a35', two = false, cross = false } = o;
  rect(c, x - 2, y - 2, w + 4, h + 2, FRAME);
  rect(c, x + w + 1, y - 2, 1, h + 2, '#d8c8a8');
  const leaf = (a: number, k: number): void => {
    rect(c, a, y, k, h, color);
    for (let i = 5; i < k; i += 6) rect(c, a + i, y, 1, h, shade(color, 0.8));
    rect(c, a, y, 1, h, shade(color, 1.12));
    rect(c, a + 1, y + 6, k - 2, 2, shade(color, 0.76));
    rect(c, a + 1, y + h - 9, k - 2, 2, shade(color, 0.76));
    if (cross) for (let j = 8; j < h - 9; j++) { const t = (j - 8) / (h - 18); rect(c, a + 1 + t * (k - 4), y + j, 2, 1, FRAME); rect(c, a + k - 3 - t * (k - 4), y + j, 2, 1, FRAME); }
  };
  if (!open) {
    if (two) { leaf(x, w / 2); leaf(x + w / 2, w / 2); rect(c, x + w / 2 - 1, y, 1, h, shade(color, 0.6)); } else { leaf(x, w); rect(c, x + 3, y + (h >> 1), 3, 3, '#f4d060'); }
    return;
  }
  rect(c, x, y, w, h, '#2b190f');
  rect(c, x + 3, y + 3, w - 6, h - 3, '#7a4a22');
  rect(c, x + 5, y + 6, w - 10, h - 6, '#d99a3e');
  rect(c, x + 8, y + 10, w - 16, h - 10, '#ffd873');
  for (const a of two ? [x - 8, x + w + 2] : [x + w + 1]) { rect(c, a, y, 6, h, shade(color, 0.9)); rect(c, a + (a < x ? 0 : 5), y, 1, h, shade(color, 0.6)); }
}
/** The corners in white. */
const corners = (c: Ctx, x: number, y: number, w: number, h: number): void => { for (const a of [x, x + w - 5]) { rect(c, a, y, 5, h, FRAME); rect(c, a + 4, y, 1, h, '#d8c8a8'); } };

const long = (units: number): number[] => [0, 1, 2, 3].map((j) => (units * UNIT) / 2 + 11 - j * 6);
const stable = (roof: string, wall: string, front: Front): Look => ({ units: 12, boards: 5, roof: long(12), tiles: [roof], wall, front });

export const LOOKS: Record<Exclude<BuildingId, 'oak'>, Look> = {
  coop: stable('#c8503a', '#d99a4e', (c, x, y, w, h, open) => { corners(c, x, y, w, h); win(c, x + 15, y + 12, 15, 11, open); gate(c, x + w - 42, y + h - 33, 28, 33, open); }),
  cowbarn: stable('#8a5a3a', '#f3ead6', (c, x, y, w, h, open) => { win(c, x + 9, y + 12, 12, 11, open); win(c, x + w - 21, y + 12, 12, 11, open); gate(c, x + w / 2 - 20, y + h - 36, 40, 36, open, { two: true, cross: true }); }),
  goatshed: stable('#6f9f4a', '#a9b0a6', (c, x, y, w, h, open) => { corners(c, x, y, w, h); gate(c, x + 14, y + h - 32, 26, 32, open, { color: '#a8713f' }); win(c, x + 54, y + 12, 24, 12, open); }),
  fold: stable('#e0b850', '#b98049', (c, x, y, w, h, open) => { win(c, x + 8, y + 12, 11, 11, open); win(c, x + w - 19, y + 12, 11, 11, open); gate(c, x + w / 2 - 19, y + h - 30, 38, 30, open, { color: '#95622f', two: true }); }),
  pigpen: stable('#7d8a96', '#cf8f7a', (c, x, y, w, h, open) => { corners(c, x, y, w, h); gate(c, x + 13, y + h - 26, 34, 26, open, { color: '#7a5236' }); for (const a of [58, 74]) win(c, x + a, y + 14, 9, 9, open); }),
  barn: { units: 12, boards: 5, roof: [56, 51, 42, 27, 10], tiles: ['#8d969f'], wall: '#b8402d', front: (c, x, y, w, h, open) => { corners(c, x, y, w, h); gate(c, x + w / 2 - 22, y + h - 38, 44, 38, open, { color: '#97321f', two: true, cross: true }); } },
  farmhouse: { units: 12, boards: 5, roof: long(12), tiles: ['#d4553a'], wall: '#f0dcb4', front: (c, x, y, w, h, open) => { win(c, x + 11, y + 13, 15, 13, open, true); win(c, x + w - 26, y + 13, 15, 13, open, true); gate(c, x + w / 2 - 10, y + h - 32, 20, 32, open, { color: '#9a6238' }); } },
  silo: { units: 7, boards: 8, roof: [31, 28, 21, 10], tiles: ['#b8402d'], wall: '#c4ccd2', front: (c, x, y, w, h, open) => {
    for (let j = 4; j < h - 2; j += 6) rect(c, x + w - 15, y + j, 9, 1, '#6d766f');
    for (const a of [15, 6]) rect(c, x + w - a, y + 1, 1, h - 3, '#6d766f');
    rect(c, x + 6, y + h - 24, 22, 24, '#6d766f');
    rect(c, x + 8, y + h - 22, 18, 22, open ? '#3a2314' : '#8d969f');
    if (open) { rect(c, x + 8, y + h - 13, 18, 13, '#e9b93c'); rect(c, x + 3, y + h - 6, 30, 6, '#e9b93c'); rect(c, x - 1, y + h - 2, 38, 2, '#c9982c'); rect(c, x + 10, y + h - 13, 9, 2, '#fff0a8'); } else rect(c, x + 22, y + h - 12, 2, 4, DARK);
  } },
  market: { units: 12, boards: 3, roof: [58, 54], tiles: ['#f07a1c', '#fff4e0'], wall: '#a8713f', gap: 24, front: (c, x, y, w, _h, open) => {
    rect(c, x - 3, y - 3, w + 6, 4, '#c99560');
    rect(c, x - 3, y, w + 6, 1, '#6b4226');
    ['#e23b2a', '#f0801f', '#7cc444', '#e9b93c', '#a987e0'].forEach((col, i) => {
      const a = x + 3 + i * 18;
      rect(c, a, y - 10, 16, 7, '#8a5a35');
      rect(c, a, y - 10, 16, 1, '#c99560');
      if (open) for (let k = 0; k < 4; k++) { rect(c, a + 1 + k * 4, y - 14 + (k % 2), 4, 4, col); rect(c, a + 1 + k * 4, y - 14 + (k % 2), 2, 1, shade(col, 1.2)); }
    });
  } },
  toolshed: { units: 11, boards: 5, roof: long(11), tiles: ['#7d8a80'], wall: '#8a5a35', front: (c, x, y, _w, h, open) => {
    gate(c, x + 10, y + h - 33, 24, 33, open, { color: '#a8713f' });
    // tools on the wall
    rect(c, x + 44, y + 9, 36, 2, '#5d3a22');
    for (const [a, col, k] of [[47, '#c4ccd2', 7], [58, '#c4ccd2', 9], [70, '#d49b1c', 6]] as const) { rect(c, x + a + k / 2 - 1, y + 11, 2, 24, '#c99560'); rect(c, x + a, y + 11, k, 5, col); rect(c, x + a, y + 11, k, 1, shade(col, 1.2)); }
  } },
  butcher: { units: 12, boards: 5, roof: long(12), tiles: ['#a8483a'], wall: '#efe3d0', front: (c, x, y, _w, h, open) => {
    gate(c, x + 10, y + h - 33, 22, 33, open, { color: '#7d4a30' });
    win(c, x + 44, y + 17, 40, 16, open);
    for (let i = 0; i < 5; i++) { rect(c, x + 47 + i * 8, y + 17, 1, 3, DARK); rect(c, x + 45 + i * 8, y + 20, 4, 8, ['#c23a33', '#e08078', '#cf5a52'][i % 3]); }
    for (let i = 0; i < 6; i++) { const col = i % 2 ? FRAME : '#b3261e'; rect(c, x + 40 + i * 8, y + 8, 8, 7, col); rect(c, x + 41 + i * 8, y + 15, 6, 2, shade(col, 0.8)); }
  } },
  jetty: { units: 12, boards: 5, roof: long(12), tiles: ['#4f7fae'], wall: '#c99560', front: (c, x, y, w, h, open) => {
    corners(c, x, y, w, h);
    gate(c, x + w / 2 - 20, y + h - 32, 40, 32, open, { color: '#3f6a96', two: true });
    if (open) { for (let j = 0; j < 10; j++) { const k = 16 - Math.max(0, j - 4) * 1.8; rect(c, x + w / 2 - k, y + h - 12 + j, k * 2, 1, j < 2 ? '#e0b27a' : '#a8482c'); } }
    // a life belt
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const d = Math.hypot(i, j); if (d < 5.4 && d > 2.4) rect(c, x + 15 + i, y + 18 + j, 1, 1, Math.abs(i) > Math.abs(j) + 1 || Math.abs(j) > Math.abs(i) + 1 ? '#d8432f' : FRAME); }
    rect(c, x + w - 18, y + 9, 2, 26, '#8a5a35'); rect(c, x + w - 20, y + 9, 6, 9, '#c99560');
  } },
  greenhouse: { units: 12, boards: 5, roof: [54, 49, 42], tiles: ['#bfe9ee', '#a9dfe6'], wall: '#eef6f2', glass: true, front: (c, x, y, w, h, open) => {
    gate(c, x + w / 2 - 12, y + h - 34, 24, 34, open, { color: '#6fae8a' });
    if (!open) rect(c, x + w / 2 - 7, y + h - 28, 14, 14, '#cdeef2');
  } },
  hives: { units: 11, boards: 5, roof: long(11), tiles: ['#dcb14a'], wall: '#b98049', front: (c, x, y, _w, _h, open) => {
    for (let k = 0; k < 6; k++) {
      const a = x + 8 + (k % 3) * 25, b = y + 5 + Math.floor(k / 3) * 20, col = ['#f2c94c', '#8fc7d6', '#f0b7a0', '#e08078', '#a5d08a', '#f2c94c'][k];
      rect(c, a, b, 22, 15, DARK);
      rect(c, a + 1, b + 1, 20, 13, col);
      rect(c, a + 1, b + 1, 20, 1, shade(col, 1.2));
      rect(c, a + 6, b + 9, 10, 2, open ? '#f0a81f' : DARK);
      rect(c, a + 3, b + 12, 16, 2, '#8a5a35');
    }
  } },
};

/** Where the parts are. `ground` is the lower edge of the wall. */
export const wallH = (l: Look): number => l.boards * BOARD;
/** Upper edge of a row of the roof. */
export const roofY = (l: Look, ground: number, j: number): number => ground - wallH(l) - (l.gap ?? 0) - (j + 1) * ROW + 3;
/** From where to where a piece of the roof goes, measured from the middle. Every other row of tiles is shifted by half a piece, stripes are not. */
export function span(l: Look, j: number, i: number): [number, number] {
  const half = l.roof[j], from = l.gap ? -l.roof[0] : -half - (j % 2 ? 0 : TILE / 2), cut = (x: number): number => Math.max(-half, Math.min(half, x));
  return [cut(from + i * TILE), cut(from + (i + 1) * TILE)];
}
/** All pieces of a row that are wide enough to be seen. */
export const pieces = (l: Look, j: number): number[] => Array.from({ length: Math.ceil((l.roof[0] * 2) / TILE) + 1 }, (_, i) => i).filter((i) => { const [a, b] = span(l, j, i); return b - a > 1; });

const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
/** A small number with an outline, its middle at (x, y). */
export function number(c: Ctx, n: number, x: number, y: number, color: string): void {
  const text = String(n), at = Math.round(x - text.length * 2 + 0.5);
  const all = (dx: number, dy: number, col: string): void => [...text].forEach((k, i) => [...DIGITS[+k]].forEach((on, p) => on === '1' && rect(c, at + i * 4 + (p % 3) + dx, y - 2 + Math.floor(p / 3) + dy, 1, 1, col)));
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) all(dx, dy, '#2b190f');
  all(0, 0, color);
}

export const STONE_H = 11;
/** A stone that is `n` units long. */
export function drawStone(c: Ctx, x: number, y: number, n: number, seed: number): void {
  const r = random(seed * 91 + n), base = ['#b4b9b1', '#a9aea8', '#bfc3ba'][seed % 3], w = n * UNIT - 1;
  rect(c, x, y, w, STONE_H, shade(base, 0.55));
  rect(c, x + 1, y + 1, w - 2, 9, base);
  rect(c, x + 1, y + 1, w - 2, 2, shade(base, 1.1));
  rect(c, x + 1, y + 8, w - 2, 2, shade(base, 0.8));
  for (let i = 0; i < n * 2; i++) rect(c, x + 2 + r() * (w - 5), y + 3 + r() * 4, 2, 1, shade(base, r() < 0.5 ? 0.85 : 1.06));
}

/** A board of the wall. Its grain comes from the seed, its colour from the paint. */
export function drawBoard(c: Ctx, x: number, y: number, w: number, color: string, seed: number, glass = false): void {
  if (glass) {
    rect(c, x, y, w, BOARD, '#bfe9ee');
    for (let i = 0; i < w; i += 16) { rect(c, x + i + 3, y + 1, 4, 3, '#e6f8fa'); rect(c, x + i, y, 2, BOARD, color); }
    rect(c, x + w - 2, y, 2, BOARD, color);
    rect(c, x, y + BOARD - 1, w, 1, shade(color, 0.8));
    rect(c, x, y, w, 1, color);
    return;
  }
  const r = random(seed * 17 + 3);
  rect(c, x, y, w, BOARD, color);
  rect(c, x, y, w, 1, shade(color, 1.06));
  rect(c, x, y + BOARD - 1, w, 1, shade(color, 0.66));
  for (let i = 0; i < w / 14; i++) rect(c, x + r() * (w - 8), y + 2 + r() * 5, 4 + r() * 5, 1, shade(color, 0.86));
}

/** A thick beam with its cut ends. */
export function drawBeam(c: Ctx, x: number, y: number, w: number): void {
  rect(c, x, y, w, 6, '#b98049');
  rect(c, x, y, w, 1, '#dba970');
  rect(c, x, y + 5, w, 1, '#7a5232');
  for (let i = 7; i < w - 6; i += 13) rect(c, x + i, y + 2 + (i % 2), 6, 1, '#a06c3c');
  for (const a of [x, x + w - 3]) { rect(c, a, y, 3, 6, '#e6c48e'); rect(c, a + 1, y + 2, 1, 2, '#b98a52'); }
}

/** One piece of the roof. */
export function drawPiece(c: Ctx, l: Look, x: number, y: number, w: number, j: number, i: number, cloth = l.tiles[0]): void {
  if (l.gap) {
    // stripes of an awning, with a fringe at the lower edge
    const col = i % 2 ? l.tiles[1] : cloth;
    rect(c, x, y, w, ROW + 1, col);
    rect(c, x, y, w, 1, shade(col, 1.08));
    if (!j) rect(c, x + 1, y + ROW + 1, w - 2, 3, shade(col, 0.82));
    return;
  }
  if (l.glass) {
    rect(c, x, y, w, ROW + 1, l.tiles[(i + j) % 2]);
    rect(c, x + 2, y + 2, 3, 3, '#e6f8fa');
    rect(c, x, y, 1, ROW + 1, cloth);
    rect(c, x, y, w, 1, cloth);
    return;
  }
  const col = shade(l.tiles[0], [1, 0.94, 1.02][(i * 7 + j * 3) % 3] > 1 ? 0.97 : [1, 0.94][(i + j) % 2]);
  rect(c, x, y, w, ROW + 1, col);
  rect(c, x, y, w, 1, shade(col, 1.1));
  rect(c, x, y + ROW - 1, w, 2, shade(col, 0.62));
  rect(c, x + w - 1, y, 1, ROW, shade(col, 0.72));
}

/** Rafters that carry a row, before anything lies on them. */
export function drawRafters(c: Ctx, half: number, cx: number, y: number): void {
  for (let x = -half; x <= half - 3; x += 14) rect(c, cx + x, y, 3, ROW, '#a8713f');
  rect(c, cx - half, y + ROW - 2, half * 2, 2, '#8a5a35');
}

/** Planks that float on the pond. */
export function drawRaft(c: Ctx, mid: number, top: number, low: number, half: number): void {
  rect(c, mid - half - 2, low, half * 2 + 4, 3, '#3d9ac4');
  for (let y = top; y < low; y += 7) {
    const h = Math.min(6, low - y);
    rect(c, mid - half, y, half * 2, h, (y - top) % 14 ? '#b98049' : '#c08850');
    rect(c, mid - half, y, half * 2, 1, '#dba970');
    rect(c, mid - half, y + h, half * 2, 1, '#7a5232');
  }
  for (const x of [mid - half + 5, mid + half - 8]) for (let y = top + 2; y < low - 2; y += 7) rect(c, x, y, 2, 2, '#7a5232');
}

/** One of the builders with a hammer, looking to the right or with `side` = -1 to the left. */
export function drawBuilder(c: Ctx, x: number, y: number, look: number, side: -1 | 1, up: boolean): void {
  const shirt = ['#3f6fa8', '#c8603f', '#6a9a4e'][look % 3];
  rect(c, x - 5, y - 1, 11, 2, SHADOW);
  rect(c, x - 3, y - 8, 3, 8, '#5a4a3a'); rect(c, x + 1, y - 8, 3, 8, '#4a3c2e');
  rect(c, x - 4, y - 18, 9, 11, shirt); rect(c, x - 4, y - 18, 9, 1, shade(shirt, 1.1));
  rect(c, x - 3, y - 26, 7, 8, '#f2c9a0'); rect(c, x - 4, y - 28, 9, 4, '#ffc52e'); rect(c, x - 5, y - 25, 11, 1, '#d99a1a');
  rect(c, x + side * 2, y - 22, 1, 2, '#2b190f');
  rect(c, x + side * 4 - (side < 0 ? 5 : 0), y - (up ? 22 : 15), 6, 3, '#f2c9a0');
  rect(c, x + side * 9 - (side < 0 ? 2 : 0), y - (up ? 28 : 17), 2, 9, '#8a5a35');
  rect(c, x + side * 9 - 2, y - (up ? 30 : 19), 6, 4, '#8d8378');
}

const LEAF = ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'];
/** The mast with a rope over its arm that pulls up the beams. `y` is the end of the rope. */
export function drawCrane(c: Ctx, x: number, foot: number, top: number, to: number, y: number): void {
  rect(c, x - 9, foot - 2, 22, 3, SHADOW);
  for (let j = 0; j < 20; j++) { rect(c, x - 8 + j * 0.4, foot - j, 2, 1, '#6b4226'); rect(c, x + 10 - j * 0.4, foot - j, 2, 1, '#6b4226'); }
  rect(c, x, top, 4, foot - top, '#a8713f');
  rect(c, x, top, 1, foot - top, '#c99560');
  rect(c, x + 3, top, 1, foot - top, '#6b4226');
  const left = Math.min(x + 4, to - 3), w = Math.abs(x - to) + 7;
  rect(c, left, top - 1, w, 4, '#b98049');
  rect(c, left, top - 1, w, 1, '#dba970');
  rect(c, left, top + 2, w, 1, '#6b4226');
  for (let j = 0; j < 12; j++) rect(c, x + (to < x ? -j : 3 + j), top + 14 - j, 2, 2, '#8a5a35');
  rect(c, to - 2, top + 3, 5, 4, '#6d766f');
  rect(c, to, top + 5, 1, Math.max(0, y - top - 5), '#e8dcc0');
}

/** The land behind the site, with the trodden ground in front of it, or the pond for a jetty. */
export function drawSite(w: number, h: number, ground: number, half: number, water: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w, h), r = random(9), line = ground - 14, sky = ['#8fd3ea', '#a4dcee', '#bde6f0', '#d8f0ec'], mid = w / 2;
  for (let y = 0; y < line; y++) rect(c, 0, y, w, 1, sky[Math.min(3, Math.floor(y / (line / 4)))]);
  for (let k = 0; k < w / 70; k++) { const x = 12 + k * 72 + r() * 20, y = line * 0.2 + r() * line * 0.25; for (const [a, b, l] of [[0, 0, 22], [4, -3, 13], [-5, 3, 30]]) rect(c, x + a, y + b, l, 3, '#ffffff'); rect(c, x - 5, y + 6, 30, 1, '#cfeaf2'); }
  for (let x = 0; x < w; x++) {
    const a = line - 26 - Math.sin(x / 38 + 1) * 8 - Math.sin(x / 15) * 2, b = line - 12 - Math.sin(x / 27 + 3) * 6;
    rect(c, x, a, 1, line - a, '#9fd07c');
    rect(c, x, a, 1, 2, '#b4dd8e');
    rect(c, x, b, 1, line - b, '#86c25a');
  }
  for (let x = -4; x < w + 12; x += 17 + r() * 16) blob(c, x, line - 5, 7 + r() * 5, 6 + r() * 3, LEAF, x + 3);
  rect(c, 0, line - 2, w, h - line + 2, '#74b544');
  for (let x = 0; x < w; x += 16) for (let y = line; y < h; y += 16) if (((x + y - line) / 16) % 2) rect(c, x, y, 16, 16, '#7bbd49');
  for (let i = 0; i < w * 0.9; i++) rect(c, r() * w, line - 1 + r() * (h - line), 1, 1 + r() * 2, r() < 0.5 ? '#64a43b' : '#8fce5a');
  if (water) {
    // the shore, and the pond in front of it
    rect(c, 0, ground - 1, w, h, '#4fa8d0');
    for (let x = 0; x < w; x++) { const k = Math.sin(x / 13) * 2 + Math.sin(x / 5); rect(c, x, ground - 4 + k, 1, 3, '#d9b877'); rect(c, x, ground - 1 + k, 1, 2, '#a9e2ea'); }
    for (let i = 0; i < w * 0.5; i++) rect(c, r() * w, ground + 4 + r() * (h - ground), 3 + r() * 6, 1, r() < 0.5 ? '#7fcbe0' : '#3d9ac4');
    return el;
  }
  for (let j = -9; j <= 9; j++) { const k = Math.sqrt(1 - (j / 9.5) ** 2) * (half + 24); rect(c, mid - k, ground + j, k * 2, 1, j < -6 ? '#a9844f' : '#c9a468'); }
  for (let i = 0; i < 60; i++) rect(c, mid + (r() - 0.5) * half * 2.2, ground - 5 + r() * 12, 2, 1, i % 2 ? '#b48d55' : '#dcbd82');
  return el;
}
