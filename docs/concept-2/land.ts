import { blob, canvas, random, rect, shade, type Ctx } from '../../src/art/pixel';
import { drawMeadow } from './parts';

/** Everything the valley is made of, besides the buildings that the game already has. */
export const SHADOW = 'rgba(20,50,10,.28)';
export type TreeKind = 'round' | 'deep' | 'pine' | 'birch' | 'oak';
const LEAF: Record<TreeKind, readonly string[]> = {
  round: ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], deep: ['#7fbf45', '#549838', '#376f2c', '#244f24'], pine: ['#5c9a5c', '#37784a', '#27603c', '#183f2b'], birch: ['#c2e870', '#92cc4e', '#64a438', '#3c7428'], oak: ['#83b83f', '#5d9431', '#437327', '#2c4f1d'],
};
const made = new Map<string, HTMLCanvasElement>();
/** A tree the size of those around the farm. It stands on (25, 58) of its picture. */
export function smallTree(kind: TreeKind, seed: number): HTMLCanvasElement {
  const key = kind + (seed % 5);
  let el = made.get(key);
  if (el) return el;
  const made2 = canvas(50, 64), c = made2.ctx, x = 25, y = 58, col = LEAF[kind], s = (seed % 5) * 0.05;
  el = made2.el;
  const wide = kind === 'oak' ? 17 : kind === 'pine' ? 9 : kind === 'birch' ? 8 : 12;
  for (let j = -4; j <= 4; j++) { const w = Math.round(Math.sqrt(1 - (j / 4.5) ** 2) * wide); rect(c, x - w + 4, y + j, w * 2, 1, SHADOW); }
  if (kind === 'pine') {
    rect(c, x - 1, y - 7, 3, 8, '#643a24');
    for (let k = 0; k < 4; k++) for (let j = 0; j < 11; j++) { const h = Math.round(((3 + k * 2.2) * (j + 1)) / 11), v = y - 40 + k * 8 + j; for (let i = -h; i <= h; i++) rect(c, x + i, v, 1, 1, Math.abs(i) === h || j === 10 ? col[3] : i < -h * 0.2 ? col[0] : i < h * 0.4 ? col[1] : col[2]); }
  } else if (kind === 'birch') {
    rect(c, x - 1, y - 24, 3, 25, '#efe9da'); rect(c, x + 1, y - 24, 1, 25, '#b5ae9c');
    for (const k of [3, 8, 14, 19]) rect(c, x - 1, y - k, 2, 1, '#3a3a36');
    blob(c, x, y - 28, 9, 11, col, seed + 5); blob(c, x - 4, y - 21, 6, 6, col, seed + 9);
  } else if (kind === 'oak') {
    rect(c, x - 4, y - 14, 8, 15, '#6b4226'); rect(c, x - 4, y - 14, 3, 15, '#8a5a35'); rect(c, x - 6, y - 1, 12, 2, '#5a3620');
    blob(c, x, y - 30, 17, 15, col, seed + 7); blob(c, x - 10, y - 22, 10, 8, col, seed + 3); blob(c, x + 10, y - 23, 10, 9, col, seed + 4);
  } else {
    const r = Math.round(12 * (0.95 + s));
    rect(c, x - 2, y - 8, 5, 9, '#6b4226'); rect(c, x - 2, y - 8, 2, 9, '#8a5a35');
    blob(c, x, y - 17, r, r, col, seed * 7 + 3);
  }
  made.set(key, el);
  return el;
}

/** Points along a smooth line through the given ones. */
export function curve(pts: readonly (readonly number[])[]): number[][] {
  const out: number[][] = [], at = (i: number): readonly number[] => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.ceil(Math.hypot(d[0] - b[0], d[1] - b[1]) / 2);
    for (let k = 0; k < n; k++) { const t = k / n; out.push(b.map((_, j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t ** 3))); }
  }
  out.push([...at(pts.length - 1)]);
  return out;
}
const disc = (c: Ctx, x: number, y: number, rx: number, ry: number, col: string): void => { for (let j = -Math.floor(ry); j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2))); rect(c, x - w, y + j, w * 2 + 1, 1, col); } };

export function drawRoad(c: Ctx, pts: readonly (readonly number[])[], wide = 5): void {
  const line = curve(pts), r = random(line.length + 3);
  for (const [x, y] of line) disc(c, x, y, wide + 1, wide * 0.7 + 1, '#a9844f');
  for (const [x, y] of line) disc(c, x, y, wide, wide * 0.7, '#d9b877');
  for (const [x, y] of line) if (r() < 0.6) rect(c, x + (r() - 0.5) * wide * 1.6, y + (r() - 0.5) * wide, 2, 1, r() < 0.5 ? '#c6a263' : '#e8cc92');
}
export function drawRiver(c: Ctx, pts: readonly (readonly number[])[], bank = '#5b8a35'): void {
  const line = curve(pts);
  for (const [x, y, w] of line) disc(c, x, y, w + 3, w * 0.6 + 2, bank);
  for (const [x, y, w] of line) disc(c, x, y, w + 1, w * 0.6 + 1, '#2a76a3');
  for (const [x, y, w] of line) disc(c, x, y + 1, w, w * 0.6, '#3d9ac4');
  for (const [x, y, w] of line) disc(c, x - 1, y + 1, w * 0.62, w * 0.36, '#5db6d3');
}

/** Rock with a sunny side and a shady side, and snow on what is high enough. */
export function drawMountain(c: Ctx, peaks: readonly (readonly [x: number, y: number, steep: number])[], base: number, snow: number): void {
  const r = random(41), x0 = Math.min(...peaks.map(([x, y, k]) => x - (base - y) / k)), x1 = Math.max(...peaks.map(([x, y, k]) => x + (base - y) / k));
  let jag = 0;
  for (let x = Math.floor(x0); x < x1; x++) {
    jag += (r() - 0.5) * 2.4; jag *= 0.86;
    const own = peaks.map(([a, y, k]) => ({ a, y, top: y + Math.abs(x - a) * k })).sort((a, b) => a.top - b.top)[0], top = Math.round(own.top + jag * 1.8);
    for (let y = Math.max(0, top); y < base; y++) {
      const edge = own.a + Math.sin(y / 6) * 5 + Math.sin(y / 17 + own.a) * 9 + (y - own.y) * 0.16, light = x < edge, n = r();
      const crack = (x * 3 + y * 5 + Math.floor(Math.sin(y / 9) * 8)) % 29 < 2;
      let col = light ? (n < 0.12 ? '#c4c0b2' : crack ? '#8d897c' : '#aba798') : n < 0.12 ? '#8b887c' : crack ? '#5d5b54' : '#76736a';
      if (y < snow + Math.sin(x / 4) * 4 + Math.sin(x / 1.7) * 2 + (light ? 6 : -2)) col = light ? '#ffffff' : '#cfe0ea';
      if (y < top + 1) col = light ? '#d8d4c6' : '#5d5b54';
      rect(c, x, y, 1, 1, col);
    }
  }
  for (let x = Math.floor(x0) - 4; x < x1 + 8; x += 8) blob(c, x + r() * 5, base - 1 + r() * 3, 7 + r() * 3, 5 + r() * 2, LEAF.deep, x + 50);
}

export function drawQuarry(c: Ctx, x: number, y: number): void {
  disc(c, x, y + 3, 39, 9, '#b8a888'); disc(c, x, y + 3, 36, 7, '#d8c69c');
  // terraces cut into the rock, the widest at the back
  for (let k = 0; k < 4; k++) {
    const w = 37 - k * 4, t = y - 42 + k * 10;
    for (let i = -w; i <= w; i++) {
      const sag = Math.round((1 - (i / w) ** 2) * 5) - 5, top = t + sag;
      rect(c, x + i, top, 1, 3, i < 0 ? '#e2e5dc' : '#cdd1c8');
      rect(c, x + i, top + 3, 1, 12, (i + 60 + k * 4) % 11 === 0 ? '#7d827a' : i < -w * 0.4 ? '#b4b9b1' : i < w * 0.4 ? '#a3a8a0' : '#8b9089');
    }
  }
  disc(c, x, y + 3, 26, 6, '#e0d0a8'); disc(c, x, y + 4, 22, 4, '#d8c69c');
  // cut blocks and a crane
  for (const [a, b] of [[-17, 3], [-7, 7], [9, 5]]) { rect(c, x + a, y + b - 5, 9, 7, '#b4b9b1'); rect(c, x + a, y + b - 5, 9, 2, '#f0f2ea'); rect(c, x + a + 8, y + b - 5, 1, 7, '#72776f'); rect(c, x + a + 1, y + b + 2, 9, 1, 'rgba(60,50,30,.35)'); }
  rect(c, x + 27, y - 32, 3, 38, '#8a5a35'); rect(c, x + 27, y - 32, 1, 38, '#c99560');
  for (let i = 0; i < 25; i++) rect(c, x + 28 - i, y - 32 - i * 0.35, 1, 2, '#a8713f');
  rect(c, x + 4, y - 40, 1, 16, '#3a2314'); rect(c, x + 1, y - 24, 7, 6, '#c3c8c0'); rect(c, x + 1, y - 24, 7, 1, '#ffffff');
}
export function drawPortal(c: Ctx, x: number, y: number): void {
  disc(c, x, y + 3, 24, 7, '#a98658');
  for (let j = 0; j < 30; j++) { const w = 21 * Math.sqrt(1 - (1 - j / 30) ** 2.4); rect(c, x - w, y - 30 + j, w * 2, 1, j < 3 ? '#c4c0b2' : '#8d897c'); }
  rect(c, x - 11, y - 21, 22, 22, '#17120e'); rect(c, x - 9, y - 19, 18, 6, '#241b14');
  for (const a of [x - 13, x + 10]) { rect(c, a, y - 22, 4, 24, '#8a5a35'); rect(c, a, y - 22, 1, 24, '#c99560'); }
  rect(c, x - 15, y - 25, 31, 5, '#a8713f'); rect(c, x - 15, y - 25, 31, 1, '#dba970'); rect(c, x - 15, y - 21, 31, 1, '#5d3a22');
  rect(c, x - 1, y - 20, 2, 3, '#3a2314'); rect(c, x - 2, y - 17, 4, 5, '#ffd873'); rect(c, x - 2, y - 12, 4, 1, '#3a2314');
  // rails and a cart full of ore
  for (let i = 0; i < 6; i++) rect(c, x - 9 + i * 0.5, y + 2 + i * 3, 19, 2, '#6b4226');
  for (const a of [-6, 6]) for (let i = 0; i < 18; i++) rect(c, x + a + i * 0.18, y + 1 + i, 1, 1, '#c3c8c0');
  rect(c, x - 6, y + 7, 16, 9, '#5a626a'); rect(c, x - 6, y + 7, 16, 1, '#9aa4ad'); rect(c, x - 4, y + 16, 3, 3, '#2b190f'); rect(c, x + 5, y + 16, 3, 3, '#2b190f');
  for (const [a, b, k] of [[-4, 5, '#d8763a'], [0, 4, '#b8c4cc'], [4, 5, '#f7c93a'], [2, 6, '#8d918c']] as const) rect(c, x + a, y + b, 4, 3, k);
}

/** A bridge of planks. `up` is one that crosses from top to bottom. */
export function drawBridge(c: Ctx, x: number, y: number, len: number, up: boolean): void {
  if (up) {
    rect(c, x - 9, y - len / 2, 22, len, SHADOW);
    for (let j = 0; j < len; j += 4) { rect(c, x - 8, y - len / 2 + j, 17, 3, j % 8 ? '#c99560' : '#dba970'); rect(c, x - 8, y - len / 2 + j + 3, 17, 1, '#8a5a35'); }
    for (const a of [x - 10, x + 8]) { rect(c, a, y - len / 2 - 4, 3, len + 6, '#a8713f'); rect(c, a, y - len / 2 - 4, 1, len + 6, '#dba970'); for (let j = 0; j <= len; j += 12) rect(c, a - 1, y - len / 2 - 6 + j, 5, 4, '#8a5a35'); }
    return;
  }
  const h = (i: number): number => Math.round(Math.sin((i / len) * Math.PI) * 6);
  for (let i = 0; i < len; i++) { const a = x - len / 2 + i, b = y - h(i); rect(c, a, b + 8, 1, 6, SHADOW); rect(c, a, b - 5, 1, 12, i % 4 === 3 ? '#8a5a35' : i % 8 < 4 ? '#dba970' : '#c99560'); rect(c, a, b + 7, 1, 2, '#6b4226'); }
  for (const o of [-9, 5]) for (let i = 0; i < len; i++) { const a = x - len / 2 + i, b = y - h(i) + o; rect(c, a, b - 3, 1, 2, '#c99560'); rect(c, a, b - 1, 1, 1, '#6b4226'); if (i % 11 === 0) { rect(c, a, b - 5, 2, 9, '#8a5a35'); rect(c, a, b - 5, 1, 9, '#dba970'); } }
}

export function drawHouse(c: Ctx, x: number, y: number, roof: string, w = 32, tall = 17): void {
  rect(c, x - w / 2 + 3, y - 1, w + 3, 4, SHADOW);
  rect(c, x - w / 2, y - tall, w, tall, '#f3e3c2'); rect(c, x + w / 2 - 3, y - tall, 3, tall, '#d8c49a'); rect(c, x - w / 2, y - 2, w, 2, '#b8a888');
  for (let j = 0; j < 15; j++) { const o = Math.round(w / 2 + 3 - Math.max(0, 9 - j) * 0.9); rect(c, x - o, y - tall - 14 + j, o * 2, 1, j % 5 === 4 ? shade(roof, 0.62) : j < 6 ? shade(roof, 1.12) : roof); if (j % 5 !== 4) for (let i = (Math.floor(j / 5) % 2) * 4; i < o * 2; i += 8) rect(c, x - o + i, y - tall - 14 + j, 1, 1, shade(roof, 0.72)); }
  rect(c, x + w / 2 - 9, y - tall - 19, 5, 8, '#9a8f8a'); rect(c, x + w / 2 - 10, y - tall - 20, 7, 2, '#b8aea8');
  rect(c, x - 4, y - 12, 8, 12, '#5d3a22'); rect(c, x - 3, y - 11, 6, 11, '#9a6238'); rect(c, x + 1, y - 6, 1, 1, '#f4d060');
  for (const a of [x - w / 2 + 3, x + w / 2 - 11]) { rect(c, a, y - 13, 7, 7, '#fff8e8'); rect(c, a + 1, y - 12, 5, 5, '#7cc4dc'); rect(c, a + 1, y - 12, 2, 2, '#d8f5fa'); rect(c, a - 1, y - 6, 9, 1, '#8a5a35'); for (let i = 0; i < 9; i += 3) rect(c, a - 1 + i, y - 7, 2, 1, ['#f5a3c0', '#ffe066', '#e8344a'][i / 3]); }
}
/** Town hall with its clock, where the square is. */
export function drawHall(c: Ctx, x: number, y: number): void {
  drawHouse(c, x, y, '#4f7fb8', 44, 20);
  rect(c, x - 8, y - 52, 16, 34, '#f3e3c2'); rect(c, x + 5, y - 52, 3, 34, '#d8c49a');
  for (let j = 0; j < 14; j++) rect(c, x - 1 - j * 0.75, y - 66 + j, 3 + j * 1.5, 1, j % 4 === 3 ? '#2f527e' : '#4f7fb8');
  rect(c, x, y - 71, 1, 6, '#3a2314'); rect(c, x + 1, y - 71, 5, 3, '#f07a1c');
  disc(c, x, y - 43, 5, 5, '#3a2314'); disc(c, x, y - 43, 4, 4, '#fff8e8'); rect(c, x, y - 46, 1, 4, '#3a2314'); rect(c, x, y - 43, 3, 1, '#3a2314');
}
export function drawMill(c: Ctx, x: number, y: number): void {
  rect(c, x - 14, y - 1, 34, 4, SHADOW);
  rect(c, x - 15, y - 22, 30, 23, '#b4b9b1'); for (let j = 0; j < 22; j += 5) { rect(c, x - 15, y - 22 + j + 4, 30, 1, '#8a8f88'); for (let i = (j % 2) * 5; i < 30; i += 10) rect(c, x - 15 + i, y - 22 + j, 1, 4, '#8a8f88'); }
  rect(c, x - 14, y - 33, 28, 12, '#c99560'); for (let i = 0; i < 28; i += 5) rect(c, x - 14 + i, y - 33, 1, 12, '#8a5a35');
  for (let j = 0; j < 15; j++) { const o = 5 + j; rect(c, x - o - 1, y - 48 + j, o * 2 + 2, 1, j % 5 === 4 ? '#7d2820' : j < 7 ? '#d9604a' : '#c0482f'); }
  rect(c, x - 4, y - 12, 8, 13, '#5d3a22'); rect(c, x - 3, y - 11, 6, 12, '#8a5a35'); rect(c, x - 3, y - 30, 6, 6, '#7cc4dc'); rect(c, x - 3, y - 30, 2, 2, '#d8f5fa');
}
/** The wheel, turning by its angle. */
export function drawWheel(c: Ctx, x: number, y: number, a: number): void {
  for (let k = 0; k < 44; k++) { const q = (k / 44) * 6.283; rect(c, x + Math.cos(q) * 12, y + Math.sin(q) * 12, 2, 2, '#6b4226'); rect(c, x + Math.cos(q) * 10, y + Math.sin(q) * 10, 1, 1, '#a8713f'); }
  for (let k = 0; k < 8; k++) { const q = a + (k / 8) * 6.283; for (let i = 1; i < 13; i++) rect(c, x + Math.cos(q) * i, y + Math.sin(q) * i, 1, 1, '#8a5a35'); rect(c, x + Math.cos(q) * 13 - 1, y + Math.sin(q) * 13 - 1, 4, 3, '#c99560'); }
  rect(c, x - 1, y - 1, 4, 4, '#3a2314');
}
export function drawLighthouse(c: Ctx, x: number, y: number, built: boolean): void {
  blob(c, x, y + 1, 21, 8, ['#c4c0b2', '#a5a195', '#7f7c72', '#57554e'], 8); blob(c, x - 12, y + 4, 10, 5, ['#c4c0b2', '#a5a195', '#7f7c72', '#57554e'], 5);
  if (!built) { rect(c, x - 8, y - 12, 16, 12, '#b4b9b1'); rect(c, x - 8, y - 12, 16, 2, '#d2d6ce'); rect(c, x - 11, y - 26, 2, 26, '#c99560'); rect(c, x + 9, y - 26, 2, 26, '#c99560'); rect(c, x - 13, y - 18, 26, 2, '#dba970'); return; }
  for (let j = 0; j < 46; j++) { const w = 5 + (j / 46) * 4, red = Math.floor(j / 9) % 2 === 0; rect(c, x - w, y - 48 + j, w * 2, 1, red ? '#d8432f' : '#fff8f0'); rect(c, x - w, y - 48 + j, 2, 1, red ? '#f07a6a' : '#ffffff'); rect(c, x + w - 3, y - 48 + j, 3, 1, red ? '#a42e1e' : '#d8d0c4'); }
  rect(c, x - 9, y - 50, 18, 3, '#3a2314'); rect(c, x - 5, y - 59, 10, 9, '#ffe08a'); rect(c, x - 5, y - 59, 2, 9, '#3a2314'); rect(c, x + 3, y - 59, 2, 9, '#3a2314'); rect(c, x - 1, y - 59, 1, 9, '#c99560');
  for (let j = 0; j < 6; j++) rect(c, x - 1 - j, y - 66 + j, 2 + j * 2, 1, '#a42e1e'); rect(c, x - 1, y - 68, 2, 3, '#3a2314'); rect(c, x - 3, y - 9, 6, 9, '#5d3a22');
}
export function drawStation(c: Ctx, x: number, y: number): void {
  rect(c, x - 34, y - 3, 74, 7, '#b4b9b1'); rect(c, x - 34, y - 3, 74, 2, '#dfe2da');
  drawHouse(c, x - 12, y - 3, '#c8603f', 38, 17);
  for (const a of [x + 13, x + 34]) { rect(c, a, y - 22, 2, 19, '#3f6fa8'); }
  rect(c, x + 8, y - 26, 32, 5, '#3f6fa8'); rect(c, x + 8, y - 26, 32, 1, '#7fa8d8'); for (let i = 0; i < 32; i += 4) rect(c, x + 8 + i, y - 21, 2, 2, '#fff8e8');
  rect(c, x + 18, y - 6, 10, 2, '#a8713f'); rect(c, x + 19, y - 4, 1, 2, '#5d3a22'); rect(c, x + 26, y - 4, 1, 2, '#5d3a22');
}
export function drawRails(c: Ctx, x0: number, x1: number, y: number): void {
  rect(c, x0, y - 1, x1 - x0, 8, '#a98658');
  for (let x = x0; x < x1; x += 6) rect(c, x, y - 1, 3, 8, '#6b4226');
  for (const o of [0, 5]) { rect(c, x0, y + o, x1 - x0, 1, '#d2d6ce'); rect(c, x0, y + o + 1, x1 - x0, 1, '#72776f'); }
}
/** An engine with two wagons, driving to the left. x is its front. */
export function drawTrain(c: Ctx, x: number, y: number, t: number): void {
  const wheel = (a: number): void => { rect(c, a, y - 4, 5, 5, '#2b190f'); rect(c, a + 1 + (Math.floor(t * 8) % 2), y - 3, 2, 2, '#9aa4ad'); };
  rect(c, x, y - 14, 20, 11, '#3f7a4a'); rect(c, x, y - 14, 20, 2, '#6fae6a'); rect(c, x + 18, y - 22, 12, 19, '#2f5f3a'); rect(c, x + 17, y - 24, 15, 3, '#c8503a'); rect(c, x + 20, y - 19, 7, 6, '#ffe08a'); rect(c, x + 3, y - 21, 5, 8, '#2b190f'); rect(c, x + 2, y - 22, 7, 2, '#4a4a52'); rect(c, x + 11, y - 17, 4, 3, '#f7c93a'); rect(c, x - 2, y - 5, 3, 3, '#c8503a');
  for (const a of [2, 10, 22]) wheel(x + a);
  for (const [k, col] of [[0, '#a8713f'], [1, '#c8603f']] as const) { const a = x + 34 + k * 27; rect(c, a - 3, y - 5, 4, 1, '#2b190f'); rect(c, a, y - 14, 23, 11, col); rect(c, a, y - 14, 23, 2, shade(col, 1.25)); for (let i = 0; i < 4; i++) rect(c, a + 2 + i * 5, y - 17, 4, 4, ['#e23b2a', '#f7d038', '#8fd052', '#ee7d1b'][(i + k) % 4]); wheel(a + 2); wheel(a + 15); }
}
export function drawBoat(c: Ctx, x: number, y: number): void {
  for (let j = 0; j < 6; j++) rect(c, x - 13 + j, y - 6 + j, 26 - j * 2, 1, j < 2 ? '#fff8f0' : '#c8503a');
  rect(c, x - 6, y - 14, 10, 8, '#fff8f0'); rect(c, x - 4, y - 12, 5, 3, '#7cc4dc'); rect(c, x - 7, y - 15, 12, 2, '#3f6fa8'); rect(c, x + 6, y - 21, 1, 15, '#6b4226'); rect(c, x + 7, y - 21, 6, 4, '#f07a1c');
}
const bay = (x: number): number => Math.round(Math.sin(x / 41) * 3 + Math.sin(x / 13) * 1.4);
/** Sand at the lower end, and the sea in front of it. */
export function drawSand(c: Ctx, w: number, y: number): void {
  const r = random(19);
  for (let x = 0; x < w; x++) { const k = y + bay(x); rect(c, x, k - 1, 1, 1, '#5b8a35'); rect(c, x, k, 1, 20, '#f0dca4'); rect(c, x, k + 11, 1, 9, '#d9c088'); }
  for (let i = 0; i < w / 3; i++) rect(c, r() * w, y + 3 + r() * 9, 2, 1, r() < 0.5 ? '#dcc48c' : '#fff0c4');
}
export function drawSea(c: Ctx, w: number, h: number, y: number): void {
  for (let x = 0; x < w; x++) { const k = y + 16 + bay(x + 30); for (let j = k; j < h; j++) rect(c, x, j, 1, 1, j < k + 2 ? '#d8f5f4' : j < k + 7 ? '#7fd0de' : j < k + 14 ? '#5db6d3' : '#3d9ac4'); }
}
/** Sky and far hills above the valley. */
export function drawSky(c: Ctx, w: number, y: number): void {
  const { el, ctx } = canvas(w, y + 30);
  drawMeadow(ctx, w, y + 30, y + 6, 17);
  c.drawImage(el, 0, 0);
}

const puffs = new Map<number, HTMLCanvasElement>();
/** One cloud, 60 by 40, its middle at (30, 20). */
export function drawPuff(seed: number): HTMLCanvasElement {
  let el = puffs.get(seed);
  if (el) return el;
  const made3 = canvas(60, 40), c = made3.ctx, r = random(seed * 13 + 5);
  el = made3.el;
  const parts = Array.from({ length: 6 }, (_, i) => [30 + (i - 2.5) * 7 + (r() - 0.5) * 6, 21 + (r() - 0.5) * 8 - (i > 0 && i < 5 ? 4 : 0), 8 + r() * 5]);
  for (const [x, y, s] of parts) disc(c, x, y + 3, s + 1, s * 0.82, '#a9c3d2');
  for (const [x, y, s] of parts) disc(c, x, y, s, s * 0.8, '#dceaf2');
  for (const [x, y, s] of parts) disc(c, x - 1, y - 2, s * 0.82, s * 0.62, '#ffffff');
  puffs.set(seed, el);
  return el;
}
