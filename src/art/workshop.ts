import { TOOLS, type ToolId } from '../core/harvest';
import type { Season } from '../core/seasons';
import { drawSmall, SMALL } from './animals';
import { paintCursor } from './cursors';
import { blob, canvas, random, rect, shade, type Ctx } from './pixel';
import { dress } from './seasons';
import { BARK, drawForest } from './woods';

/** The workshop next to the toolshed: a saw horse, a saw that runs by itself, and the piles on both sides. */

const SHADOW = 'rgba(30,18,8,.3)';
/** What lies on the saw horse, and what comes off it. Birch turns into planks, old oak into beams. */
export type Timber = 'log' | 'hardwood';
const WOOD = { log: { bark: BARK.birch, raw: ['#f0d2a0', '#e6c48e'], ring: ['#dcb880', '#b98a52'] }, hardwood: { bark: BARK.oak, raw: ['#d9a668', '#cc9656'], ring: ['#bd8748', '#8f5c30'] } } as const;
/** The log on the saw horse. */
export const LOG = { w: 92, h: 15 };
/** How high the log lies on the saw horse. */
export const HORSE = 27;

/** The end of a log, with its rings. */
function logEnd(c: Ctx, x: number, y: number, r: number, kind: Timber): void {
  const { bark, ring } = WOOD[kind];
  for (let j = -r; j <= r; j++) {
    const k = Math.round(Math.sqrt(1 - (j / (r + 0.5)) ** 2) * r);
    rect(c, x - k, y + j, k * 2 + 1, 1, j < 0 ? bark.light : bark.mid);
    if (Math.abs(j) < r) rect(c, x - k + 1, y + j, Math.max(1, k * 2 - 1), 1, bark.face);
  }
  rect(c, x - r + 1, y + r, r * 2 - 1, 1, bark.dark);
  for (let k = 2; k < r; k += 2) { rect(c, x - k + 1, y - k, k * 2 - 1, 1, ring[0]); rect(c, x - k + 1, y + k, k * 2 - 1, 1, ring[0]); rect(c, x - k, y - k + 1, 1, k * 2 - 1, ring[0]); rect(c, x + k, y - k + 1, 1, k * 2 - 1, ring[0]); }
  rect(c, x, y, 1, 1, ring[1]);
}

/** Logs that wait to be cut, at most ten of them. The middle of the pile stands at (x, y). */
export function drawPile(c: Ctx, x: number, y: number, n: number, kind: Timber): void {
  if (n > 0) rect(c, x - 23, y - 1, 48, 3, SHADOW);
  for (let row = 0, left = Math.min(10, n); left > 0; row++) for (let i = 0; i < 4 - row && left > 0; i++, left--) logEnd(c, x - 17 + i * 11 + row * 5.5, y - 5 - row * 9, 5, kind);
}

/** One board, or one beam. */
export function drawTimber(c: Ctx, x: number, y: number, kind: Timber): void {
  const { raw } = WOOD[kind], h = kind === 'log' ? 4 : 8;
  rect(c, x, y, 38, h, raw[0]);
  rect(c, x, y, 38, 1, shade(raw[0], 1.1));
  rect(c, x, y + h - 1, 38, 1, shade(raw[0], 0.66));
  if (h > 4) { rect(c, x + 6, y + 3, 14, 1, shade(raw[0], 0.86)); rect(c, x + 18, y + 5, 13, 1, shade(raw[0], 0.86)); rect(c, x, y, 2, h, shade(raw[0], 0.84)); }
}

/** A stack of planks, one layer for every two of them, or of beams. */
export function drawStack(c: Ctx, x: number, y: number, n: number, kind: Timber): void {
  const { raw } = WOOD[kind], rows = kind === 'log' ? Math.min(11, Math.ceil(n / 2)) : Math.min(5, Math.ceil(n / 2));
  if (kind === 'hardwood') {
    if (rows) rect(c, x - 20, y - 1, 43, 3, SHADOW);
    for (let i = 0; i < rows; i++) {
      const a = x - 20 + ((i * 5) % 3), b = y - 2 - (i + 1) * 9;
      for (const k of [-14, 9]) rect(c, x + k, b + 8, 5, 1, '#6b4226');
      drawTimber(c, a, b, kind);
      // The second one of a layer lies behind it, only its end sticks out.
      if (i < rows - 1 || n % 2 === 0) rect(c, a + 38, b, 3, 7, shade(raw[1], 0.8));
    }
    return;
  }
  if (rows) rect(c, x - 20, y - 1, 43, 3, SHADOW);
  for (let i = 0, up = 0; i < rows; i++) {
    if (i % 4 === 0) { for (const a of [-14, 9]) rect(c, x + a, y - up - 2, 5, 2, '#8a5a35'); up += 2; }
    const a = x - 20 + ((i * 7) % 4), last = i === rows - 1 && n % 2 && n < 22, color = raw[i % 2];
    rect(c, a, y - up - 4, 38, 4, color);
    rect(c, a, y - up - 4, 38, 1, shade(color, 1.06));
    rect(c, a, y - up - 1, 38, 1, shade(color, 0.66));
    rect(c, a + 5 + ((i * 5) % 9), y - up - 3, 12, 1, shade(color, 0.86));
    if (last) rect(c, a + 30, y - up - 4, 8, 4, shade(color, 0.8));
    up += 4;
  }
}

/** Two trestles. */
export function drawHorse(c: Ctx, x: number, y: number): void {
  rect(c, x - 40, y - 1, 84, 3, SHADOW);
  for (const a of [-29, 29]) {
    for (let j = 0; j < HORSE + 6; j++) {
      const k = Math.round((j - 9) * 0.36);
      rect(c, x + a - k - 2, y - HORSE - 5 + j, 4, 1, '#8a5a35');
      rect(c, x + a + k - 1, y - HORSE - 5 + j, 4, 1, '#b98049');
      rect(c, x + a + k + 2, y - HORSE - 5 + j, 1, 1, '#6b4226');
    }
    rect(c, x + a - 7, y - 11, 15, 3, '#c99560');
    rect(c, x + a - 7, y - 9, 15, 1, '#6b4226');
  }
}

/** A log seen from its side. */
export function drawLog(seed: number, kind: Timber): HTMLCanvasElement {
  const { w, h } = LOG, { el, ctx: c } = canvas(w, h), r = random(seed * 57 + 5), { bark } = WOOD[kind];
  rect(c, 0, 1, w, h - 2, bark.mid);
  rect(c, 1, 0, w - 2, h, bark.mid);
  rect(c, 1, 1, w - 2, 5, bark.light);
  rect(c, 1, h - 4, w - 2, 3, shade(bark.mid, 0.9));
  rect(c, 1, h - 1, w - 2, 1, bark.dark);
  for (let i = 8; i < w - 4; i += 5 + Math.floor(r() * 7)) { const len = 2 + Math.floor(r() * 5), y = 2 + r() * (h - 8); rect(c, i, y, 1, len, bark.mark); if (r() < 0.5) rect(c, i + 1, y + 1, 1, len - 1, shade(bark.dark, 0.8)); }
  rect(c, 0, 1, 3, h - 2, bark.dark);
  rect(c, 0, 2, 2, h - 4, bark.face);
  return el;
}

/** The long saw. Its teeth are on the lower edge. */
export const BLADE = { w: 88, h: 15 };
let sawing: HTMLCanvasElement | undefined;
export function drawSaw(): HTMLCanvasElement {
  if (sawing) return sawing;
  const { el, ctx: c } = canvas(BLADE.w + 18, BLADE.h + 5);
  for (let i = 0; i < BLADE.w; i++) {
    const top = Math.round((1 - i / BLADE.w) * 7);
    rect(c, i, top, 1, BLADE.h - 2 - top, i % 9 === 4 ? '#d9e0dd' : '#c4ccd2');
    rect(c, i, top, 1, 1, '#f2f6f4');
    rect(c, i, BLADE.h - 4, 1, 1, '#98a2a6');
    if (i % 4 < 3) rect(c, i, BLADE.h - 2, 1, 2 - (i % 4 === 0 ? 1 : 0), '#8d979b');
  }
  // the handle
  const x = BLADE.w - 5;
  rect(c, x, 0, 20, 19, '#8a5a35');
  rect(c, x, 0, 20, 2, '#b98049');
  rect(c, x, 0, 2, 19, '#b98049');
  rect(c, x + 18, 2, 2, 17, '#6b4226');
  rect(c, x + 2, 17, 18, 2, '#6b4226');
  c.clearRect(x + 7, 5, 8, 9);
  c.clearRect(x + 18, 0, 2, 2);
  c.clearRect(x + 18, 17, 2, 2);
  c.clearRect(x, 15, 4, 4);
  rect(c, x + 3, 4, 2, 2, '#f0c040');
  rect(c, x + 3, 10, 2, 2, '#f0c040');
  return (sawing = el);
}

/** A wheel with a hen in it, which drives whatever stands next to it. `turn` is how far it has gone. */
export function drawWheel(c: Ctx, wx: number, wy: number, turn: number, runs: boolean): void {
  const R = 17;
  for (let j = 0; j < 20; j++) { rect(c, wx - 2 - j * 0.7, wy + j, 3, 1, '#6b4226'); rect(c, wx + j * 0.7, wy + j, 3, 1, '#6b4226'); }
  c.fillStyle = 'rgba(48,28,14,.42)';
  c.beginPath(); c.arc(wx, wy, R - 1, 0, 7); c.fill();
  for (let k = 0; k < 6; k++) for (let i = 3; i < R - 1; i++) rect(c, wx + Math.cos(turn + (k * Math.PI) / 3) * i, wy + Math.sin(turn + (k * Math.PI) / 3) * i, 1, 1, '#a8713f');
  for (let a = 0; a < 100; a++) { const k = (a / 100) * Math.PI * 2, rung = Math.floor(((k - turn) / (Math.PI * 2)) * 16 + 160) % 2; rect(c, wx + Math.cos(k) * R - 1, wy + Math.sin(k) * R - 1, 2, 2, rung ? '#c99560' : '#8a5a35'); }
  const step = runs ? Math.floor(turn * 3) % 2 : 0;
  c.drawImage(drawSmall('coop', 0, false, step), Math.round(wx - SMALL.w / 2), wy + R - SMALL.h - 1 - step);
}

/** The saw that works alone. `part` is how far the log on it is. */
export function drawMill(c: Ctx, x: number, y: number, logs: number, part: number, turn: number, kind: Timber): void {
  const { bark, raw } = WOOD[kind];
  rect(c, x - 40, y - 1, 88, 3, SHADOW);
  drawWheel(c, x - 23, y - 19, turn, logs > 0);
  // the blade and the table in front of it
  const tx = x + 23, ty = y - 18, r = 10;
  for (let j = -r; j <= 2; j++) { const k = Math.sqrt(r * r - j * j); rect(c, tx - k, ty + j, k * 2, 1, '#c4ccd2'); rect(c, tx - k, ty + j, 2, 1, '#eef3f1'); }
  for (let k = 0; k < 14; k++) { const a = turn * 2.4 + (k * Math.PI) / 7; if (Math.sin(a) < 0.1) rect(c, tx + Math.cos(a) * (r + 0.5) - 0.5, ty + Math.sin(a) * (r + 0.5) - 0.5, 2, 2, '#8d979b'); }
  rect(c, tx - 1, ty - 2, 3, 3, '#6d766f');
  if (logs) {
    const at = Math.round(tx - 17 + part * 34), cut = Math.max(0, Math.min(22, tx - (at - 11)));
    rect(c, at - 11, ty - 5, 22, 7, bark.mid);
    rect(c, at - 11, ty - 5, 22, 2, bark.light);
    for (const i of [4, 9, 15, 19]) rect(c, at - 11 + i, ty - 3, 1, 3, bark.mark);
    // what has passed the blade is wood already
    if (cut < 22) { rect(c, at - 11 + cut, ty - 5, 22 - cut, 3, raw[0]); rect(c, at - 11 + cut, ty - 2, 22 - cut, 1, '#a8713f'); rect(c, at - 11 + cut, ty - 1, 22 - cut, 3, raw[1]); }
  }
  rect(c, x - 2, ty + 2, 50, 4, '#c99560');
  rect(c, x - 2, ty + 2, 50, 1, '#e0b27a');
  rect(c, x - 2, ty + 5, 50, 1, '#6b4226');
  for (const a of [x, x + 42]) { rect(c, a, ty + 6, 4, 12, '#a8713f'); rect(c, a + 3, ty + 6, 1, 12, '#6b4226'); }
  for (let i = 0; i < Math.min(5, logs - 1); i++) logEnd(c, x + 9 + i * 7, y - 3, 3, kind);
}

/** What stands around it. In the open there is only an awning, later the shed has walls and a board for the tools. */
export function drawWorkshop(w: number, h: number, ground: number, front: number, level: number, tools: readonly ToolId[], season?: Season): HTMLCanvasElement {
  const wide = front === ground, top = ground - 13, mid = Math.round(w / 2);
  if (!level) {
    const el = drawForest(w, h, [top], 'birch'), c = el.getContext('2d')!, r = random(9);
    // trodden ground with sawdust
    const deep = (front - ground) / 2 + 24, at = ground - 10 + deep, side = Math.min(w * 0.52, 165);
    for (let j = -deep; j <= deep; j++) { const k = (1 - Math.abs(j / deep) ** 3) ** 0.4 * side + r() * 3; rect(c, mid - k, at + j, k * 2, 1, j < 3 - deep ? '#a9844f' : '#c9a468'); }
    for (let i = 0; i < deep * 9; i++) rect(c, mid + (r() - 0.5) * side * 1.7, at + (r() - 0.5) * deep * 1.8, 2, 1, ['#e6c48e', '#b48d55', '#f0d2a0'][i % 3]);
    // the awning
    const half = Math.min(150, Math.floor(w / 2) - 5), y = ground - (wide ? 84 : 96);
    for (const a of [mid - half, mid + half - 4]) { rect(c, a, y, 4, ground - y - 2, '#8a5a35'); rect(c, a, y, 1, ground - y - 2, '#b98049'); rect(c, a + 3, y, 1, ground - y - 2, '#6b4226'); }
    for (let i = -half - 3; i < half + 3; i++) {
      const sag = Math.round(Math.sin(((i + half) / (half * 2)) * Math.PI) * 5), stripe = Math.floor((i + 600) / 12) % 2 ? '#f3e6c8' : '#5a93b0';
      rect(c, mid + i, y - 7 + sag, 1, 13, stripe);
      rect(c, mid + i, y - 7 + sag, 1, 2, shade(stripe, 1.12));
      rect(c, mid + i, y + 6 + sag, 1, 3 - (Math.abs(((i + 600) % 12) - 5.5) > 4 ? 2 : 0), shade(stripe, 0.8));
    }
    return dress(el, season);
  }
  const { el, ctx: c } = canvas(w, h), r = random(31), wood = ['#a87a50', '#9e7049', '#b28258'];
  for (let x = 0, n = 0; x < w; x += 13, n++) {
    const col = wood[(n * 7) % 3];
    rect(c, x, 0, 13, top, col);
    rect(c, x, 0, 1, top, shade(col, 1.08));
    rect(c, x + 12, 0, 1, top, '#6b4a30');
    for (let i = 0; i < top / 26; i++) { const y = r() * top, k = 3 + r() * 6; rect(c, x + 3 + r() * 6, y, 1, 6 + r() * 14, shade(col, 0.86)); if (r() < 0.2) rect(c, x + k, y, 3, 2, '#6b4a30'); }
  }
  for (const y of [top - 78, top - 3]) { rect(c, 0, y, w, 6, '#7a5236'); rect(c, 0, y, w, 1, '#a8744c'); rect(c, 0, y + 5, w, 1, '#4a2f1c'); }
  // floor
  for (let y = top, n = 0; y < h; n++) { const k = 6 + n * 1.5; rect(c, 0, y, w, k, n % 2 ? '#8b6643' : '#846040'); rect(c, 0, y, w, 1, '#6a4a30'); for (let x = r() * 60; x < w; x += 50 + r() * 60) rect(c, x, y, 1, k, '#6a4a30'); y += k; }
  for (let i = 0; i < 260; i++) { const a = mid + (r() + r() - 1) * Math.min(w * 0.5, 160); rect(c, a, ground - 4 + r() * 34, 2, 1, ['#e6c48e', '#c9a468', '#f0d2a0'][i % 3]); }
  // a window with the trees outside
  const window = (x: number, y: number): void => {
    const { el: out, ctx } = canvas(36, 28);
    rect(ctx, 0, 0, 36, 28, '#a9dcec');
    rect(ctx, 0, 0, 36, 8, '#c6ebf2');
    for (let i = 0; i < 4; i++) blob(ctx, 4 + i * 10, 24, 7, 7, ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], i + 5);
    rect(c, x - 2, y - 2, 40, 32, '#5d3d26');
    c.drawImage(dress(out, season), x, y);
    rect(c, x + 17, y, 2, 28, '#7a5236');
    rect(c, x, y + 13, 36, 2, '#7a5236');
    rect(c, x - 4, y + 30, 44, 3, '#b98049');
    rect(c, x - 4, y + 32, 44, 1, '#6b4226');
  };
  // Tools hang on the wall. The ones to come are only drawn on the board.
  const board = (x: number, y: number): void => {
    rect(c, x - 2, y - 2, 94, 22, '#4a2f1c');
    rect(c, x, y, 90, 18, '#6f4b30');
    TOOLS.forEach((t, i) => paintCursor(c, t.id, x + 5 + i * 17, y + 3, 1, tools.includes(t.id) ? undefined : '#5c3c26'));
  };
  const shelf = (x: number, y: number): void => {
    rect(c, x, y, 52, 3, '#c99560');
    rect(c, x, y + 2, 52, 1, '#6b4226');
    for (const a of [x + 4, x + 46]) rect(c, a, y + 3, 2, 4, '#6b4226');
    [['#d8574a', 7, 9], ['#3f8fc8', 6, 7], ['#e8b83a', 8, 8], ['#8d979b', 6, 5], ['#6fae52', 7, 9]].slice(0, level).forEach(([col, a, b], i) => {
      const px = x + 4 + i * 9, pw = a as number, ph = b as number;
      rect(c, px, y - ph, pw, ph, col as string);
      rect(c, px, y - ph, 1, ph, shade(col as string, 1.2));
      rect(c, px + pw - 1, y - ph, 1, ph, shade(col as string, 0.7));
      rect(c, px + 1, y - ph - 1, pw - 2, 1, '#3a2314');
    });
  };
  const y = top - 62;
  if (wide) { window(mid - 138, y); board(mid - 82, y + 2); shelf(mid + 34, y + 18); window(mid + 104, y); }
  else { board(mid - 45, y - 34); window(mid - 78, y); shelf(mid - 24, y + 20); window(mid + 42, y); }
  return el;
}

const crates = new Map<boolean, string>();
/** A crate with planks and stones, for farms from before there was any material. */
export function crateImage(open: boolean): string {
  let url = crates.get(open);
  if (url) return url;
  const { el, ctx: c } = canvas(48, 42), x = 6, y = 16, w = 36, h = 24;
  rect(c, x - 3, y + h - 1, w + 6, 3, 'rgba(20,50,10,.25)');
  if (open) {
    [[10, 3, '#dba970'], [16, 0, '#c99560'], [22, 5, '#e6bd86']].forEach(([a, b, col]) => { rect(c, a as number, b as number, 5, 18, '#7a5232'); rect(c, (a as number) + 1, (b as number) + 1, 3, 17, col as string); rect(c, (a as number) + 1, (b as number) + 1, 3, 1, '#fbe3b8'); });
    [[28, 9, 7], [34, 11, 6], [31, 5, 6]].forEach(([a, b, k]) => { rect(c, a, b + 1, k, k - 1, '#5d625c'); rect(c, a + 1, b, k - 2, k, '#5d625c'); rect(c, a + 1, b + 1, k - 2, k - 2, '#a9aea8'); rect(c, a + 1, b + 1, k - 3, 1, '#e2e6df'); });
  }
  rect(c, x, y, w, h, '#3a2314');
  for (let j = 0; j < 4; j++) { rect(c, x + 1, y + 1 + j * 6, w - 2, 5, j % 2 ? '#c08a52' : '#c99560'); rect(c, x + 1, y + 1 + j * 6, w - 2, 1, '#dba970'); }
  for (const a of [x + 1, x + w - 6]) { rect(c, a, y + 1, 5, h - 2, '#a8713f'); rect(c, a + 4, y + 1, 1, h - 2, '#6b4226'); for (const b of [y + 3, y + h - 6]) rect(c, a + 1, b, 2, 2, '#3a2314'); }
  for (let i = 0; i < 24; i++) rect(c, x + 6 + i, y + h - 4 - Math.round(i * 0.75), 2, 3, '#a8713f');
  // The lid leans on the side.
  if (open) for (let j = 0; j < 27; j++) { const a = 5 - Math.round(j * 0.18); rect(c, a - 1, 13 + j, 6, 1, '#3a2314'); if (j && j < 26) { rect(c, a, 13 + j, 4, 1, '#c99560'); rect(c, a, 13 + j, 1, 1, '#fbe3b8'); } } else { rect(c, x - 2, y - 4, w + 4, 6, '#3a2314'); rect(c, x - 1, y - 3, w + 2, 4, '#dba970'); rect(c, x - 1, y - 3, w + 2, 1, '#fbe3b8'); }
  crates.set(open, url = el.toDataURL());
  return url;
}
