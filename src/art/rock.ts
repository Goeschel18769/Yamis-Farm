import { HOLLOW, LAKE, MINE, mineOf, metres, type RockId } from '../core/rock';
import type { Season } from '../core/seasons';
import { blob, canvas, random, rect, shade, type Ctx } from './pixel';
import { dress } from './seasons';
import { number } from './site';

/** Rock from close by: the wall of the quarry, and everything below ground. */

/** Edge of a block. */
export const BLOCK = 20;
const LINE = '#2b190f', DARK = '#17130f';
/** Plain rock gets darker and colder every twenty metres. */
const STONE = ['#8d918c', '#7f837f', '#6d7178', '#6f6068', '#5a5674'];
const SOFT: Partial<Record<RockId, string>> = { earth: '#8a5a38', sand: '#dcc07e', clay: '#b87a5c', chest: '#8a5a38' };
const ORE: Partial<Record<RockId, readonly [string, string]>> = { coal: ['#26262d', '#5a5a66'], copper: ['#d8763a', '#ffb888'], iron: ['#c79f8c', '#f6e2d6'], gold: ['#f7c93a', '#fff3b0'], crystal: ['#3fc9c8', '#dcfffa'] };
export const rockColor = (id: RockId, zone = 0): string => SOFT[id] ?? STONE[zone];
/** What flies off when it is hit. */
export const chips = (id: RockId, zone = 0): string[] => { const base = rockColor(id, zone); return [shade(base, 1.15), base, ORE[id]?.[1] ?? '#fff4d6']; };

/** One block, seen from the front. */
export function drawBlock(c: Ctx, x: number, y: number, id: RockId, seed: number, zone = 0): void {
  const base = rockColor(id, zone), r = random(seed * 57 + 11), T = BLOCK, hard = !SOFT[id];
  rect(c, x, y, T, T, base);
  for (let i = 0; i < 16; i++) { const w = 2 + Math.floor(r() * 4), k = 1 + Math.floor(r() * 2); rect(c, x + Math.floor(r() * (T - w + 1)), y + Math.floor(r() * (T - k + 1)), w, k, shade(base, r() < 0.5 ? 0.86 : 1.02)); }
  if (hard) {
    // joints between the stones
    const a = 5 + Math.floor(r() * 8), b = 5 + Math.floor(r() * 8), joint = shade(base, 0.66);
    rect(c, x, y + a, T, 1, joint);
    rect(c, x + b, y, 1, a, joint);
    rect(c, x + ((b + 9) % T), y + a, 1, T - a, joint);
    rect(c, x, y + a + 1, T, 1, shade(base, 1.05));
  } else if (id === 'sand') for (let j = 3; j < T; j += 5) for (let i = 0; i < T; i++) if (r() < 0.75) rect(c, x + i, y + j + Math.round(Math.sin((i + seed * 3) / 4)), 1, 1, shade(base, 0.85));
  if (id === 'clay') for (let k = 0; k < 3; k++) { const a = x + 2 + r() * 10, b = y + 3 + k * 6; rect(c, a, b, 6 + r() * 3, 1, shade(base, 1.12)); rect(c, a + 1, b + 1, 5, 1, shade(base, 0.76)); }
  if (id === 'earth') for (let k = 0; k < 3; k++) { const a = x + 2 + r() * 13, b = y + 2 + r() * 13; rect(c, a, b, 3, 2, '#a9aea8'); rect(c, a, b + 2, 3, 1, '#5d3a22'); }
  const ore = ORE[id];
  if (ore) for (const [i, j] of [[3, 4], [12, 3], [7, 10], [14, 12], [3, 14]]) {
    const n = 3 + Math.floor(r() * 2), a = x + Math.min(T - n - 1, i + Math.floor(r() * 2)), b = y + Math.min(T - n - 1, j);
    if (id === 'crystal') {
      // spikes instead of lumps
      const up = n + 2;
      for (let k = -1; k <= up; k++) { const w = k < 2 ? k + 1 : 3; rect(c, a - 1 + (3 - w) / 2, b - 2 + k, w + 2, 1, shade(base, 0.5)); }
      for (let k = 0; k < up; k++) { const w = k < 2 ? k + 1 : 3; rect(c, a + (3 - w) / 2, b - 2 + k, w, 1, k < up - 2 ? ore[0] : '#2a9aa6'); rect(c, a + (3 - w) / 2, b - 2 + k, 1, 1, ore[1]); }
      continue;
    }
    rect(c, a - 1, b, n + 2, n, shade(base, 0.6));
    rect(c, a, b - 1, n, n + 2, shade(base, 0.6));
    rect(c, a, b, n, n, ore[0]);
    rect(c, a, b, 2, 1, ore[1]);
  }
  if (id === 'chest') {
    rect(c, x + 2, y + 5, 16, 12, LINE);
    rect(c, x + 3, y + 6, 14, 4, '#c99560');
    rect(c, x + 3, y + 6, 14, 1, '#e6bd86');
    rect(c, x + 3, y + 11, 14, 5, '#a8713f');
    for (const a of [4, 14]) rect(c, x + a, y + 6, 2, 10, '#8d969f');
    rect(c, x + 9, y + 9, 3, 4, '#ffd84a');
  }
  if (id === 'fossil') {
    // a snail that has been here for a while
    const bone = '#efe2c2', deep = shade(base, 0.6);
    for (let a = 0; a < 46; a++) { const k = a / 46, q = k * 2.6 * Math.PI * 2, rr = 1 + k * 6.4; rect(c, x + 10 + Math.cos(q) * rr - 1, y + 10 + Math.sin(q) * rr - 1, 3, 3, deep); }
    for (let a = 0; a < 46; a++) { const k = a / 46, q = k * 2.6 * Math.PI * 2, rr = 1 + k * 6.4; rect(c, x + 10 + Math.cos(q) * rr, y + 10 + Math.sin(q) * rr, 2, 2, a % 5 ? bone : '#c9b88f'); }
  }
}

/** Cracks, more with every point it took. */
export function drawCracks(c: Ctx, x: number, y: number, n: number, seed: number): void {
  for (let i = 0; i < n * 3; i++) { const q = (i * 7 + seed * 3) % 15, p = (i * 5 + seed) % 13; rect(c, x + 3 + q, y + 4 + p, 1, 3, 'rgba(20,14,10,.75)'); rect(c, x + 4 + q, y + 6 + p, 2, 1, 'rgba(20,14,10,.75)'); }
}

/** Where the rock gives way. */
export function drawGlitter(c: Ctx, x: number, y: number, t: number, seed: number): void {
  const s = 1 + +(Math.sin(t * 5 + seed) > 0);
  rect(c, x - s, y, s * 2 + 1, 1, '#ffffff');
  rect(c, x, y - s, 1, s * 2 + 1, '#ffffff');
}

/** A frame around the block below the pointer. */
export function drawPick(c: Ctx, x: number, y: number, col = '#fff4d6'): void {
  for (const [i, j, m, n] of [[0, 0, BLOCK, 1], [0, BLOCK - 1, BLOCK, 1], [0, 0, 1, BLOCK], [BLOCK - 1, 0, 1, BLOCK]]) rect(c, x + i, y + j, m, n, col);
}

// ---- quarry

/** A terrace: its left edge and the ground it stands on. */
export interface Terrace { x: number; y: number; cols: number }
/** The quarry in the daylight. Behind the blocks there is old rock that nobody digs out. */
export function drawQuarry(w: number, h: number, list: readonly Terrace[], rows: number, door: { x: number; y: number } | undefined, season?: Season): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w, h), r = random(71), T = BLOCK, sky = ['#a9dcec', '#bfe6f0', '#d3eff2', '#e6f6ee'], top = Math.min(...list.map((k) => k.y)) - rows * T;
  for (let y = 0; y < h; y++) rect(c, 0, y, w, 1, sky[Math.min(3, Math.floor((y / Math.max(1, top)) * 4))]);
  for (let i = 0; i < 4; i++) { const a = r() * w, b = 6 + r() * Math.max(4, top - 40); for (let k = 0; k < 4; k++) rect(c, a + k * 7, b - (k % 2) * 3, 13, 6, '#f4fbfb'); }
  for (let x = -4; x < w + 12; x += 12) blob(c, x + r() * 6, top - 10 + r() * 5, 13, 10, ['#7fbf45', '#549838', '#376f2c', '#244f24'], x + 3);
  list.forEach((k, n) => {
    const edge = k.y - rows * T - 4, low = n < list.length - 1 && list[n + 1].y !== k.y ? list[n + 1].y - rows * T - 4 : h;
    // the old wall, once for all that stand side by side
    if (list[n - 1]?.y !== k.y) for (let y = edge; y < low; y += 10) for (let x = -(Math.floor(y / 10) % 2) * 8; x < w; x += 16) { const col = ['#767a75', '#6d716c', '#7f837e'][Math.floor(r() * 3)]; rect(c, x, y, 16, 10, '#565a55'); rect(c, x + 1, y + 1, 15, 9, col); rect(c, x + 1, y + 1, 15, 1, shade(col, 1.04)); }
    // grass hangs over the edge
    rect(c, 0, edge - 5, w, 6, '#74b544');
    rect(c, 0, edge - 5, w, 1, '#a5d85c');
    for (let x = 0; x < w; x += 3) rect(c, x, edge + 1, 2, 1 + Math.floor(r() * 5), r() < 0.5 ? '#5fa63a' : '#4f9138');
    for (let x = 0; x < w; x += 7) rect(c, x + r() * 5, edge - 7, 1, 2, '#8fce5a');
    // where blocks are taken out it is darker
    rect(c, k.x - 3, k.y - rows * T, k.cols * T + 6, rows * T, '#4a4640');
    for (let i = 0; i < k.cols * rows * 1.4; i++) rect(c, k.x + r() * (k.cols * T - 4), k.y - r() * rows * T, 3 + r() * 3, 1, r() < 0.5 ? '#5a554d' : '#3f3b36');
    rect(c, k.x - 3, k.y - rows * T, 2, rows * T, '#38342f');
  });
  // the ground: gravel, with the rails for the cart
  const floor = Math.max(...list.map((k) => k.y));
  for (const k of list) {
    const deep = k.y === floor ? h - k.y : 5;
    rect(c, 0, k.y, w, deep, '#a08a6c');
    rect(c, 0, k.y, w, 2, '#6f5d47');
    for (let i = 0; i < (deep * w) / 26; i++) rect(c, r() * w, k.y + 2 + r() * (deep - 3), 2 + r() * 2, 1, ['#b9a383', '#85714f', '#c9b795', '#8d918c'][Math.floor(r() * 4)]);
  }
  for (let x = 2; x < w; x += 9) rect(c, x, floor + 13, 5, 7, '#7a5236');
  for (const y of [14, 18]) { rect(c, 0, floor + y, w, 1, '#c4ccd2'); rect(c, 0, floor + y + 1, w, 1, '#6d766f'); }
  if (door) {
    // the way into the mine
    const { x, y } = door;
    rect(c, x - 15, y - 34, 30, 34, DARK);
    for (let i = 0; i < 12; i++) rect(c, x - 12 + i, y - 1 - i * 2, 24 - i * 2, 1, '#2a211a');
    for (const a of [-17, 13]) { rect(c, x + a, y - 36, 4, 36, '#8a5a35'); rect(c, x + a, y - 36, 1, 36, '#c99560'); rect(c, x + a + 3, y - 36, 1, 36, '#5d3a22'); }
    rect(c, x - 20, y - 41, 40, 6, LINE);
    rect(c, x - 19, y - 40, 38, 4, '#a8713f');
    rect(c, x - 19, y - 40, 38, 1, '#dba970');
    // a lamp above it
    rect(c, x - 3, y - 35, 6, 8, LINE);
    rect(c, x - 2, y - 34, 4, 5, '#ffe08a');
    for (let j = 0; j < 7; j++) for (const s of [-1, 1]) rect(c, x + s * (3 + j * 0.5) - 1, y - 2 - j * 3, 2, 1, '#8d969f');
  }
  return dress(el, season);
}

/** The cart on the rails. `full` goes from 0 to 1. */
export function drawCart(c: Ctx, x: number, y: number, full: number): void {
  if (full > 0) blob(c, x + 14, y - 16, 12, 3 + Math.round(full * 5), ['#c9ccc6', '#a9aea8', '#8d918c', '#5d625c'], 5);
  for (let j = 0; j < 12; j++) { const k = 15 - Math.round(j * 0.35); rect(c, x + 14 - k - 1, y - 16 + j, k * 2 + 2, 1, LINE); rect(c, x + 14 - k, y - 16 + j, k * 2, 1, j % 5 === 4 ? '#6b4226' : '#a8713f'); }
  rect(c, x - 2, y - 17, 32, 2, '#8d969f');
  for (const a of [4, 20]) { blob(c, x + a + 2, y - 2, 3, 3, ['#c4ccd2', '#8d969f', '#6d766f', LINE], 3); rect(c, x + a + 2, y - 2, 1, 1, LINE); }
}

// ---- mine

/** Height of what can be seen above the ground: the hut over the shaft and a bit of sky. */
export const SKY = 58;
let mine: { day: number; el: HTMLCanvasElement } | undefined;
/** All blocks of a day in one picture, with the caves in it. */
export function drawMine(day: number): HTMLCanvasElement {
  if (mine?.day === day) return mine.el;
  const { cols, rows, zone } = MINE, { el, ctx: c } = canvas(cols * BLOCK, rows * BLOCK);
  mineOf(day).forEach((id, i) => drawBlock(c, (i % cols) * BLOCK, Math.floor(i / cols) * BLOCK, id, i + (day % 97), Math.floor(i / cols / zone)));
  mine = { day, el };
  return el;
}

/** An empty place below ground. `solid` tells which sides are rock: left, right, above and below. */
export function drawHole(c: Ctx, x: number, y: number, i: number, solid: readonly [boolean, boolean, boolean, boolean]): void {
  const T = BLOCK, zone = Math.floor(i / MINE.cols / MINE.zone), base = ['#33271d', '#2e2a26', '#292a2f', '#2b2529', '#25222f'][zone], edge = shade(base, 0.66), r = random(i * 31 + 7);
  rect(c, x, y, T, T, base);
  for (let k = 0; k < 4; k++) rect(c, x + r() * 15, y + 3 + r() * 14, 2 + r() * 3, 1, shade(base, 1.0001));
  if (solid[2]) { rect(c, x, y, T, 3, edge); for (let k = 0; k < 3; k++) rect(c, x + r() * 17, y + 3, 2, 1 + r() * 2, edge); }
  if (solid[0]) rect(c, x, y, 2, T, edge);
  if (solid[1]) rect(c, x + T - 2, y, 2, T, edge);
  if (solid[3]) { rect(c, x, y + T - 2, T, 2, shade(base, 1.02)); for (let k = 0; k < 3; k++) rect(c, x + r() * 16, y + T - 3, 3, 1, '#5d5148'); }
}

/** The ladder in the shaft. Where the lift goes there are rails and a rope as well. */
export function drawShaft(c: Ctx, x: number, y: number, row: number, lifted: boolean): void {
  const T = BLOCK;
  for (const a of [2, 8]) { rect(c, x + a, y, 1, T, '#8a5a35'); rect(c, x + a + 1, y, 1, T, '#5d3a22'); }
  for (let j = 2; j < T; j += 6) rect(c, x + 2, y + j, 8, 1, '#c99560');
  if (!lifted) return;
  rect(c, x + 12, y, 1, T, '#8d969f');
  rect(c, x + 18, y, 1, T, '#8d969f');
  rect(c, x + 15, y, 1, T, row % 2 ? '#c9b27a' : '#bca56c');
}
/** Where the lift stops: a platform with a lamp. */
export function drawStop(c: Ctx, x: number, y: number): void {
  const T = BLOCK;
  rect(c, x, y + T - 3, T, 3, LINE);
  rect(c, x, y + T - 3, T, 2, '#c99560');
  rect(c, x, y + T - 3, T, 1, '#e6bd86');
  rect(c, x + 1, y + 1, 5, 6, LINE);
  rect(c, x + 2, y + 2, 3, 4, '#ffe08a');
}

/** The cage of the lift. */
export function drawCage(c: Ctx, x: number, y: number): void {
  rect(c, x + 1, y - 18, 18, 18, LINE);
  rect(c, x + 2, y - 17, 16, 16, '#5d3a22');
  for (let i = 0; i < 16; i += 4) rect(c, x + 2 + i, y - 17, 1, 16, '#c99560');
  rect(c, x + 1, y - 19, 18, 3, '#8d969f');
  rect(c, x + 1, y - 2, 18, 2, '#c99560');
}

/** Crossed boards that close a way for now, with the farm level that opens it. */
export function drawBarrier(c: Ctx, x: number, y: number, level: number): void {
  for (const s of [-1, 1]) for (let i = -16; i <= 16; i++) { const b = y + Math.round(i * 0.6 * s); rect(c, x + i, b - 3, 1, 7, LINE); }
  for (const s of [-1, 1]) for (let i = -15; i <= 15; i++) { const b = y + Math.round(i * 0.6 * s); rect(c, x + i, b - 2, 1, 5, '#c99560'); rect(c, x + i, b - 2, 1, 1, '#f0d2a0'); rect(c, x + i, b + 2, 1, 1, '#8a5a35'); }
  rect(c, x - 9, y - 6, 18, 13, LINE);
  rect(c, x - 8, y - 5, 16, 11, '#ffd84a');
  rect(c, x - 8, y - 5, 16, 1, '#fff0a8');
  number(c, level, x, y + 1, '#fff4d6');
}
/** The same for a whole row of rock: a beam from side to side. */
export function drawLimit(c: Ctx, x: number, y: number, w: number): void {
  rect(c, x, y - 1, w, 7, LINE);
  rect(c, x, y, w, 5, '#a8713f');
  rect(c, x, y, w, 1, '#dba970');
  rect(c, x, y + 4, w, 1, '#6b4226');
  for (let i = 9; i < w; i += 20) rect(c, x + i, y + 2, 2, 2, '#8d969f');
}

/** How deep it is here, on a small board. */
export function drawDepth(c: Ctx, x: number, y: number, row: number): void {
  const n = metres(row), d = String(n).length * 4, w = d + 13, m = x + d + 4;
  rect(c, x, y - 6, w, 12, LINE);
  rect(c, x + 1, y - 5, w - 2, 10, '#c99560');
  rect(c, x + 1, y - 5, w - 2, 1, '#e6bd86');
  rect(c, x + 2, y - 4, w - 4, 8, LINE);
  number(c, n, x + 3 + d / 2, y, '#fff4d6');
  rect(c, m, y, 5, 1, '#fff4d6');
  for (const i of [0, 2, 4]) rect(c, m + i, y + 1, 1, 2, '#fff4d6');
}

/** Grass, sky and the hut above the shaft, `h` high. The left edge of the shaft is at `x`, its wheel is drawn apart. */
export function drawPithead(w: number, h: number, x: number, season?: Season): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w, h), y = h, T = BLOCK;
  rect(c, 0, 0, w, h, '#9fdcec');
  for (let i = 0; i < 6; i++) rect(c, 0, y - 60 + i * 9, w, 9, ['#a9dfee', '#b4e4f0', '#c0e9f0', '#cdeef0', '#daf3ee', '#e6f6ea'][i]);
  for (let i = -6; i < w + 14; i += 14) blob(c, i, y - 11, 12, 10, ['#7fbf45', '#549838', '#376f2c', '#244f24'], i + 9);
  rect(c, 0, y - 6, w, 6, '#74b544');
  rect(c, 0, y - 6, w, 1, '#a5d85c');
  for (let i = 0; i < w; i += 5) rect(c, i, y - 8, 1, 2, '#8fce5a');
  rect(c, 0, y - 1, w, 1, '#4f7d2e');
  const out = dress(el, season), d = out.getContext('2d')!, cx = x + T / 2;
  for (const a of [x - 5, x + T + 1]) { rect(d, a - 1, y - 40, 6, 40, LINE); rect(d, a, y - 39, 4, 39, '#8a5a35'); rect(d, a, y - 39, 1, 39, '#c99560'); }
  for (let j = 0; j < 12; j++) { const k = T / 2 + 14 - j * 1.9; rect(d, cx - k - 1, y - 41 - j, k * 2 + 2, 1, LINE); rect(d, cx - k, y - 41 - j, k * 2, 1, j % 4 === 3 ? '#8f2f20' : '#c8503a'); }
  return out;
}
/** The wheel for the rope, its middle at (x, y). */
export function drawPulley(c: Ctx, x: number, y: number, turn: number): void {
  for (let a = 0; a < 40; a++) rect(c, x + Math.cos((a / 40) * 6.28) * 7 - 1, y + Math.sin((a / 40) * 6.28) * 7 - 1, 2, 2, '#6d766f');
  for (let k = 0; k < 4; k++) for (let i = 0; i < 7; i++) rect(c, x + Math.cos(turn + (k * Math.PI) / 2) * i, y + Math.sin(turn + (k * Math.PI) / 2) * i, 1, 1, '#c4ccd2');
}

/** The lamp hangs where somebody has been digging. */
export function drawLamp(c: Ctx, x: number, y: number, part: number, t: number, calm: boolean): void {
  const low = part < 0.16, on = !low || calm || Math.sin(t * 9) > -0.2, r = calm ? 0 : Math.sin(t * 7) * 1.5;
  if (on) for (const [q, a] of [[58, 0.05], [40, 0.07], [24, 0.1]]) { c.fillStyle = `rgba(255,205,110,${a * (0.4 + part * 0.6)})`; c.beginPath(); c.arc(x, y, q + r, 0, 7); c.fill(); }
  rect(c, x - 1, y - 9, 3, 2, '#8a6a3a');
  rect(c, x - 3, y - 7, 7, 11, LINE);
  rect(c, x - 2, y - 6, 5, 9, on ? '#ffe08a' : '#a8713f');
  rect(c, x - 1, y - 3, 3, 4, on ? '#fff8d8' : '#8a5a35');
  rect(c, x - 11, y + 7, 23, 4, LINE);
  rect(c, x - 10, y + 8, 21, 2, '#4a3320');
  rect(c, x - 10, y + 8, Math.max(1, Math.round(21 * Math.min(1, part))), 2, low ? '#e2512f' : '#ffc52e');
}

/** Water and a small jetty in the cave with the lake. `x` and `y` are its upper left corner. */
export function drawLake(c: Ctx, x: number, y: number, t: number): void {
  const w = LAKE.cols * BLOCK, h = LAKE.rows * BLOCK, top = y + h - BLOCK + 2;
  rect(c, x, top, w, BLOCK - 2, '#1f5f74');
  rect(c, x, top, w, 1, '#8fe0e6');
  rect(c, x, top + 4, w, 2, '#2f7f92');
  for (let i = 0; i < 6; i++) rect(c, x + ((i * 19 + t * 4) % (w - 8)), top + 3 + (i % 3) * 5, 8, 1, i % 2 ? '#6fcfd8' : '#3f93a4');
  // glowing mushrooms, drops from above
  for (const [a, s] of [[14, 0], [38, 1], [w - 20, 2]]) { rect(c, x + a, top - 5, 2, 5, '#cfe8d8'); rect(c, x + a - 3, top - 8, 8, 3, s === 1 ? '#6fe0b8' : '#7fc8f0'); rect(c, x + a - 2, top - 9, 6, 1, '#d8fff0'); }
  for (let i = 0; i < 3; i++) { const k = (t * 0.7 + i * 0.37) % 1; rect(c, x + 22 + i * 26, y + 4 + k * (h - BLOCK - 4), 1, 3, '#a9e2ea'); }
  rect(c, x + w - 46, top - 3, 26, 3, '#c99560');
  rect(c, x + w - 46, top - 1, 26, 1, '#6b4226');
  for (const a of [-42, -26]) rect(c, x + w + a, top - 3, 2, 10, '#6b4226');
}

/** Big crystals on the floor of their cave. */
export function drawHollow(c: Ctx, x: number, y: number, t: number): void {
  const w = HOLLOW.cols * BLOCK, h = HOLLOW.rows * BLOCK, r = random(19);
  for (let i = 0; i < 13; i++) {
    const a = x + 6 + i * 13.4, n = 9 + Math.floor(r() * 20), up = i % 3 === 2, lean = (r() - 0.5) * 0.3, col = i % 2 ? '#3fc9c8' : '#8a7fe0';
    for (let j = 0; j < n; j++) { const k = Math.min(3, (n - j) * 0.55), b = up ? y + j : y + h - 1 - j; rect(c, a + j * lean - k, b, k * 2 + 1, 1, col); rect(c, a + j * lean - k, b, Math.max(1, k * 0.7), 1, shade(col, 1.35)); }
    if (Math.sin(t * 2 + i * 1.9) > 0.75) { const b = up ? y + n * 0.5 : y + h - n * 0.6; rect(c, a - 1, b, 3, 1, '#ffffff'); rect(c, a, b - 1, 1, 3, '#ffffff'); }
  }
  rect(c, x, y + h - 1, w, 1, '#2a9aa6');
}

const pictures = new Map<string, string>();
const paint = (key: string, draw: (c: Ctx) => void): string => {
  let url = pictures.get(key);
  if (!url) { const { el, ctx } = canvas(48, 48); draw(ctx); pictures.set(key, url = el.toDataURL()); }
  return url;
};
/** Small pictures for buttons and the Farm Book. */
export const quarryImage = (): string => paint('quarry', (c) => {
  (['earth', 'sand', 'clay', 'stone'] as const).forEach((id, i) => drawBlock(c, 4 + (i % 2) * BLOCK, 6 + Math.floor(i / 2) * BLOCK, id, i + 3));
  for (let i = 0; i < 40; i++) rect(c, 4 + i, 4, 1, 3 + ((i * 7) % 4), i % 3 ? '#5fa63a' : '#8fce5a');
  rect(c, 3, 46, 42, 2, 'rgba(20,50,10,.3)');
});
export const mineImage = (): string => paint('mine', (c) => {
  rect(c, 10, 14, 28, 32, DARK);
  for (const a of [7, 36]) { rect(c, a, 12, 5, 34, LINE); rect(c, a + 1, 12, 3, 34, '#8a5a35'); rect(c, a + 1, 12, 1, 34, '#c99560'); }
  rect(c, 3, 7, 42, 7, LINE);
  rect(c, 4, 8, 40, 5, '#a8713f');
  rect(c, 4, 8, 40, 1, '#dba970');
  for (const a of [20, 26]) rect(c, a, 24, 1, 22, '#8a5a35');
  for (let j = 26; j < 46; j += 5) rect(c, 20, j, 7, 1, '#c99560');
  rect(c, 19, 14, 9, 11, LINE);
  rect(c, 20, 15, 7, 8, '#ffe08a');
  rect(c, 22, 17, 3, 4, '#fff8d8');
});
