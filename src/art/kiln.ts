import type { Season } from '../core/seasons';
import { blob, canvas, random, rect, shade, type Ctx } from './pixel';
import { dress } from './seasons';
import { drawForest } from './woods';
import { drawWheel } from './workshop';

/** The yard with the kiln: clay in moulds, a dome of bricks with a fire in it, and glass on a pipe. */

const SHADOW = 'rgba(30,18,8,.3)', LINE = '#2b190f';
const CLAY = { base: '#b87a5c', light: '#d59a78', dark: '#8a5540' }, SAND = { base: '#dcc07e', light: '#f2dea6', dark: '#b3935a' };
export const BRICK = { base: '#c8623f', light: '#e58a62', dark: '#8f3f28' };
/** What the kiln turns into what. */
export type Ware = 'brick' | 'glass';

/** Glowing things, from barely warm to white hot. */
export const HEAT = ['#6e3a22', '#8f3a1e', '#c4431c', '#ea6a1c', '#ffa02c', '#ffd35a', '#fff3b8'];
export const glow = (k: number): string => HEAT[Math.max(0, Math.min(HEAT.length - 1, Math.floor(k * HEAT.length)))];

/** Embers and flames on a line that is `w` wide. */
export function drawFire(c: Ctx, x: number, y: number, w: number, heat: number, t: number): void {
  for (let i = 0; i < w; i += 2) { const b = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.85 + t * (1 + heat * 3))); rect(c, x - w / 2 + i, y - 2 - Math.round(b * 2), 2, 4 + Math.round(b * 2), glow(heat * b)); }
  for (let i = 0; i < w / 5; i++) {
    const a = x - w / 2 + 3 + i * 5, n = Math.round((3 + heat * 14) * Math.abs(Math.sin(t * 6 + i * 2.1)));
    for (let j = 0; j < n; j++) rect(c, a + Math.sin(t * 8 + j * 0.5 + i) * 1.4, y - 3 - j, j > n * 0.6 ? 1 : 3, 1, j < n * 0.35 ? '#ffd35a' : j < n * 0.7 ? '#ff9a2c' : '#e2512f');
  }
}

/** Warm light around a fire. */
export function drawGlow(c: Ctx, x: number, y: number, r: number, heat: number): void {
  for (const [k, a] of [[1, 0.05], [0.7, 0.07], [0.42, 0.09]]) { c.fillStyle = `rgba(255,150,50,${a * (0.4 + heat)})`; c.beginPath(); c.arc(x, y, r * k, 0, 7); c.fill(); }
}

/** A dome of bricks. Its mouth is dark, the fire is drawn into it. */
function dome(c: Ctx, x: number, y: number, half: number, high: number, mouth: number): void {
  rect(c, x - half - 2, y - 1, half * 2 + 6, 3, SHADOW);
  for (let j = 0; j < high; j++) {
    const k = j < high * 0.45 ? half : Math.round(Math.sqrt(1 - ((j - high * 0.45) / (high * 0.57)) ** 2) * half), a = y - 1 - j;
    rect(c, x - k - 1, a, k * 2 + 2, 1, LINE);
    rect(c, x - k, a, k * 2, 1, j % 5 === 4 ? '#7a4632' : '#a8634a');
    if (j % 5 !== 4) {
      for (let i = -k + ((Math.floor(j / 5) * 5) % 9); i < k; i += 9) rect(c, x + i, a, 1, 1, '#7a4632');
      rect(c, x - k, a, Math.max(2, k * 0.3), 1, 'rgba(255,220,180,.22)');
      rect(c, x + k - Math.max(2, k * 0.28), a, Math.max(2, k * 0.28), 1, 'rgba(50,20,10,.26)');
    }
  }
  // the mouth with its arch
  for (let j = 0; j < mouth * 1.7; j++) {
    const k = j < mouth * 0.8 ? mouth : Math.round(Math.sqrt(Math.max(0, 1 - ((j - mouth * 0.8) / (mouth * 0.92)) ** 2)) * mouth);
    if (k < 1) continue;
    rect(c, x - k - 3, y - 4 - j, k * 2 + 6, 1, '#d8a684');
    rect(c, x - k - 1, y - 4 - j, k * 2 + 2, 1, LINE);
    rect(c, x - k, y - 4 - j, k * 2, 1, '#1d0f0a');
  }
  rect(c, x - mouth - 4, y - 5, mouth * 2 + 8, 4, '#8d918c');
  rect(c, x - mouth - 4, y - 5, mouth * 2 + 8, 1, '#c9ccc6');
}

function chimney(c: Ctx, x: number, y: number, w: number, h: number): void {
  rect(c, x - 1, y - h - 1, w + 2, h + 1, LINE);
  rect(c, x, y - h, w, h, '#a8634a');
  for (let j = 4; j < h; j += 5) rect(c, x, y - j, w, 1, '#7a4632');
  rect(c, x, y - h, 2, h, '#c98468');
  rect(c, x + w - 2, y - h, 2, h, '#7a4632');
  rect(c, x - 2, y - h - 2, w + 4, 4, LINE);
  rect(c, x - 1, y - h - 1, w + 2, 2, '#c9ccc6');
}

/** The big kiln. The middle of its foot stands at (x, y), its fire burns at `FIRE` above it. */
export const KILN = { half: 32, high: 62, mouth: 14, fire: 6 };
function kiln(c: Ctx, x: number, y: number): void {
  chimney(c, x + 9, y - KILN.high + 14, 12, 24);
  dome(c, x, y, KILN.half, KILN.high, KILN.mouth);
}

/** Leather bellows on the ground, `air` is how far they are pressed together. The nozzle points to the right. */
export function drawBellows(c: Ctx, x: number, y: number, air: number): void {
  const s = Math.round(air * 7);
  rect(c, x - 15, y - 1, 34, 2, SHADOW);
  for (let j = 0; j < 12 - s; j++) { const k = 26 - Math.abs(j - (12 - s) / 2) * 1.2; rect(c, x - 13, y - 14 + s + j, k, 1, j % 3 ? '#a8543a' : '#7d3a28'); }
  rect(c, x - 15, y - 17 + s, 30, 3, '#c99560');
  rect(c, x - 15, y - 15 + s, 30, 1, '#8a5a35');
  rect(c, x - 15, y - 3, 30, 3, '#8a5a35');
  rect(c, x + 13, y - 8, 10, 3, '#8d969f');
  rect(c, x - 21, y - 17 + s, 7, 2, '#8a5a35');
}

/** Clay or sand in a heap. The middle of its foot stands at (x, y). */
export function drawHeap(c: Ctx, x: number, y: number, n: number, ware: Ware): void {
  if (n <= 0) return;
  const col = ware === 'brick' ? CLAY : SAND, half = Math.min(23, 9 + Math.sqrt(n) * 2.2), high = Math.min(22, 5 + Math.sqrt(n) * 2.4), r = random(n * 3 + 7);
  rect(c, x - half - 1, y - 1, half * 2 + 5, 3, SHADOW);
  for (let j = 0; j < high; j++) {
    const k = Math.round(half * Math.sqrt(1 - (j / high) ** 1.6));
    rect(c, x - k, y - 1 - j, k * 2, 1, col.base);
    rect(c, x - k, y - 1 - j, k * 0.7, 1, col.light);
    rect(c, x + k * 0.55, y - 1 - j, k * 0.45, 1, col.dark);
  }
  for (let i = 0; i < 22; i++) { const j = r() * high * 0.9, k = half * Math.sqrt(1 - (j / high) ** 1.6) - 2; rect(c, x + (r() * 2 - 1) * k, y - 2 - j, ware === 'brick' ? 3 : 1, 1, r() < 0.5 ? col.light : col.dark); }
  if (ware === 'brick') return;
  // a shovel sticks in the sand
  rect(c, x + 7, y - high - 12, 2, 16, '#a8713f');
  rect(c, x + 5, y - high - 14, 6, 3, '#8a5a35');
}

/** A brick, still soft or out of the fire. */
export function drawBrick(c: Ctx, x: number, y: number, col: { base: string; light: string; dark: string } = BRICK): void {
  rect(c, x, y, 12, 6, LINE);
  rect(c, x + 1, y + 1, 10, 4, col.base);
  rect(c, x + 1, y + 1, 10, 1, col.light);
  rect(c, x + 1, y + 4, 10, 1, col.dark);
}
/** A jar of glass, its foot at (x, y). */
export function drawJar(c: Ctx, x: number, y: number): void {
  rect(c, x - 4, y - 10, 9, 10, '#4f8fa0');
  rect(c, x - 3, y - 9, 7, 8, '#bfe9ee');
  rect(c, x - 3, y - 12, 7, 3, '#4f8fa0');
  rect(c, x - 2, y - 11, 5, 1, '#e8fbfd');
  rect(c, x - 2, y - 8, 2, 5, '#ffffff');
  rect(c, x + 2, y - 6, 2, 5, '#8fcbd6');
}

/** Finished bricks in layers of three, or jars on two boards. */
export function drawWares(c: Ctx, x: number, y: number, n: number, ware: Ware): void {
  if (ware === 'glass') {
    rect(c, x - 21, y - 1, 45, 3, SHADOW);
    for (const a of [-20, 18]) { rect(c, x + a, y - 36, 3, 36, '#8a5a35'); rect(c, x + a, y - 36, 1, 36, '#b98049'); }
    [0, 17].forEach((up, row) => {
      rect(c, x - 20, y - 4 - up, 41, 3, '#c99560');
      rect(c, x - 20, y - 2 - up, 41, 1, '#6b4226');
      for (let i = 0; i < Math.min(4, n - row * 4); i++) drawJar(c, x - 13 + i * 9, y - 4 - up);
    });
    return;
  }
  const rows = Math.min(7, Math.ceil(n / 3));
  if (rows) rect(c, x - 20, y - 1, 43, 3, SHADOW);
  for (let i = 0; i < rows; i++) for (let k = 0; k < (i === rows - 1 && n < 21 ? n - i * 3 : 3); k++) drawBrick(c, x - 19 + k * 12 + (i % 2) * 3, y - 6 - i * 5);
}
export const waresHigh = (n: number, ware: Ware): number => (ware === 'glass' ? 14 : 6 + Math.min(7, Math.ceil(n / 3)) * 5);

/** Four moulds on a table. How full each one is goes from 0 to 1. */
export const MOULD = { w: 18, h: 11, high: 25 };
export const mouldX = (x: number, i: number): number => x - 39 + i * 20;
export function drawTable(c: Ctx, x: number, y: number): void {
  rect(c, x - 42, y - 1, 88, 3, SHADOW);
  for (const a of [-39, 34]) { rect(c, x + a, y - MOULD.high + 5, 5, MOULD.high - 5, '#a8713f'); rect(c, x + a + 4, y - MOULD.high + 5, 1, MOULD.high - 5, '#6b4226'); }
  rect(c, x - 35, y - 10, 70, 2, '#8a5a35');
  rect(c, x - 43, y - MOULD.high - 7, 86, 10, '#c99560');
  rect(c, x - 43, y - MOULD.high - 7, 86, 1, '#e0b27a');
  rect(c, x - 43, y - MOULD.high + 3, 86, 3, '#8a5a35');
}
export function drawMould(c: Ctx, x: number, y: number, full: number): void {
  const { w, h } = MOULD;
  rect(c, x, y, w, h, LINE);
  rect(c, x + 1, y + 1, w - 2, h - 2, '#dba970');
  rect(c, x + 1, y + 1, w - 2, 1, '#f0d2a0');
  rect(c, x + 3, y + 3, w - 6, h - 6, '#4a2c1a');
  if (full <= 0) return;
  const k = Math.max(1, Math.round((w - 6) * Math.min(1, full)));
  rect(c, x + 3, y + 3, k, h - 6, CLAY.base);
  rect(c, x + 3, y + 3, k, 1, CLAY.light);
  if (full < 1) { rect(c, x + 3 + k - 2, y + 4, 2, h - 8, CLAY.light); return; }
  rect(c, x + 2, y + 2, w - 4, h - 4, CLAY.base);
  rect(c, x + 2, y + 2, w - 4, 1, CLAY.light);
  rect(c, x + 2, y + h - 3, w - 4, 1, CLAY.dark);
}

/** The pipe lies on a fork. `size` is the bubble at its end, from 0 to a bit more than 1. */
export const PIPE = { high: 34, tip: 12, max: 15 };
export const bubble = (size: number): number => 4 + Math.max(0, size) * (PIPE.max - 4);
export function drawPipe(c: Ctx, x: number, y: number, size: number, heat: number, t: number): void {
  const a = x + PIPE.tip, b = y - PIPE.high, r = bubble(size);
  rect(c, x - 34, y - 1, 60, 3, SHADOW);
  // the fork, and the bench that catches the heat
  for (const k of [-28, -8]) { rect(c, x + k, b + 2, 3, PIPE.high - 2, '#8a5a35'); rect(c, x + k, b + 2, 1, PIPE.high - 2, '#b98049'); rect(c, x + k - 2, b, 2, 4, '#8a5a35'); rect(c, x + k + 3, b, 2, 4, '#8a5a35'); }
  rect(c, x - 44, b - 1, 44 + PIPE.tip, 4, LINE);
  rect(c, x - 43, b, 42 + PIPE.tip, 2, '#aab4bd');
  rect(c, x - 43, b, 42 + PIPE.tip, 1, '#e2e9ec');
  rect(c, x - 45, b - 1, 5, 4, '#8a5a35');
  if (heat <= 0) return;
  const col = heat > 0.5 ? glow(heat) : '#bfe9ee', sway = Math.sin(t * 2) * 0.6;
  for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) {
    const d = Math.hypot(i, j * 1.06) / r;
    if (d > 1.08) continue;
    rect(c, a + r + i - 2, b + 1 + j + sway, 1, 1, d > 0.94 ? shade(col, 0.62) : i < -r * 0.2 && j < -r * 0.2 && d > 0.45 && d < 0.75 ? '#ffffff' : d > 0.7 ? shade(col, 0.9) : col);
  }
}

/** A small oven that a hen keeps going. */
export function drawOven(c: Ctx, x: number, y: number, left: number, turn: number, t: number, ware: Ware): void {
  rect(c, x - 40, y - 1, 88, 3, SHADOW);
  chimney(c, x + 27, y - 24, 8, 16);
  dome(c, x + 23, y, 20, 34, 8);
  // the rod between the wheel and the bellows
  const s = left ? Math.round((Math.sin(turn * 3) + 1) * 1.6) : 0;
  rect(c, x - 6, y - 9 + s, 9, 6 - s, '#a8543a');
  rect(c, x - 7, y - 11 + s, 11, 2, '#c99560');
  rect(c, x - 7, y - 3, 11, 2, '#8a5a35');
  drawWheel(c, x - 23, y - 19, turn, left > 0);
  if (!left) return;
  drawFire(c, x + 23, y - 4, 13, 0.75, t);
  drawGlow(c, x + 23, y - 8, 20, 0.7);
  for (let i = 0; i < Math.min(4, left - 1); i++) if (ware === 'brick') drawBrick(c, x - 2 + i * 13, y + 1, CLAY); else drawJar(c, x + 2 + i * 10, y + 8);
}

/** Smoke that rises from a chimney. */
export function drawSmoke(c: Ctx, x: number, y: number, t: number, much: number): void {
  for (let i = 0; i < 5; i++) {
    const k = (t * 0.32 + i / 5) % 1;
    c.fillStyle = `rgba(236,232,226,${0.62 * (1 - k) * much})`;
    const s = 3 + Math.round(k * 6);
    c.fillRect(Math.round(x + Math.sin(k * 5 + i) * 3 + k * 7 - s / 2), Math.round(y - k * 32 - s / 2), s, s);
  }
}

/** Everything that stands still: trodden clay in front of the trees, a low wall and the big kiln. */
export function drawKilnYard(w: number, h: number, ground: number, front: number, at: number, season?: Season): HTMLCanvasElement {
  const back = Math.min(ground, front) - 15, el = drawForest(w, h, [back], 'birch'), c = el.getContext('2d')!, r = random(23), mid = Math.round(w / 2);
  // a wall of field stones
  for (let x = -4; x < w + 6; x += 13) for (let j = 0; j < 2; j++) {
    const a = x + (j % 2) * 6, k = ['#a9aea8', '#9a9f98', '#b5b9b2'][Math.floor(r() * 3)], y = back - 6 - j * 7;
    rect(c, a, y, 13, 8, '#5d625c');
    rect(c, a + 1, y + 1, 11, 6, k);
    rect(c, a + 1, y + 1, 11, 1, shade(k, 1.1));
  }
  for (let x = 6; x < w; x += 34) blob(c, x + r() * 18, back - 14, 6, 3, ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], x);
  // the ground, red from years of clay
  const deep = (front - ground) / 2 + 24, y = ground - 10 + deep, side = Math.min(w * 0.55, 170);
  for (let j = -deep; j <= deep; j++) { const k = (1 - Math.abs(j / deep) ** 3) ** 0.4 * side + r() * 3; rect(c, mid - k, y + j, k * 2, 1, j < 3 - deep ? '#8f5f42' : '#c08a62'); }
  for (let i = 0; i < deep * 9; i++) rect(c, mid + (r() - 0.5) * side * 1.7, y + (r() - 0.5) * deep * 1.8, 2, 1, ['#d4a27a', '#a87350', '#b87a5c'][i % 3]);
  kiln(c, at, front);
  return dress(el, season);
}

/** How hot it is: what is wanted lies in the green. */
export function drawGauge(c: Ctx, x: number, y: number, w: number, heat: number, low: number, high: number): void {
  rect(c, x - w / 2 - 1, y - 1, w + 2, 8, LINE);
  for (let i = 0; i < w; i++) rect(c, x - w / 2 + i, y, 1, 6, i / w < low ? '#6d5648' : i / w > high ? '#d8432f' : '#6fc04a');
  const a = x - w / 2 + Math.round(Math.min(1, heat) * (w - 1));
  rect(c, a - 1, y - 3, 3, 12, LINE);
  rect(c, a, y - 2, 1, 10, '#ffffff');
}

const pictures = new Map<string, string>();
/** The kiln for buttons and the Farm Book. */
export function kilnImage(): string {
  let url = pictures.get('kiln');
  if (url) return url;
  const { el, ctx: c } = canvas(48, 48);
  chimney(c, 30, 18, 8, 12);
  dome(c, 22, 45, 20, 38, 9);
  drawFire(c, 22, 40, 15, 0.85, 0.7);
  pictures.set('kiln', url = el.toDataURL());
  return url;
}
