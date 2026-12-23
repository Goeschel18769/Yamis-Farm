import type { WaterId } from '../core/fish';
import { blob, canvas, random, rect, shade, type Ctx } from './pixel';

/** The view from the jetty. Screens show the middle of it, the rest is for wide and tall windows. */
export const VIEW = { w: 480, h: 260 };
/** The far shore, or the horizon. */
export const HORIZON = 104;
/** Where a float lands: as near as this, and as far as that. */
export const NEAR_Y = 188, FAR_Y = 118;
export const JETTY_Y = 218;

const LEAF = ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'];
const DEEP = ['#7fbf45', '#549838', '#376f2c', '#244f24'];
const PINE = ['#5f9a5a', '#3f7a48', '#2c5f3a', '#1c452c'];

function sky(c: Ctx, colors: string[], clouds: [number, number, number][], seed: number): void {
  const h = Math.ceil(HORIZON / colors.length);
  colors.forEach((col, i) => { rect(c, 0, i * h, VIEW.w, h + 1, col); for (let x = 0; x < VIEW.w; x += 4) if ((x / 4 + i) % 2) rect(c, x, i * h - 1, 2, 1, col); });
  const r = random(seed);
  for (const [x, y, w] of clouds) for (let k = 0; k < 7; k++) {
    const a = x + (k - 3) * w * 0.28, b = w * (0.16 + 0.2 * Math.sin((k + 0.5) / 7 * Math.PI)) + r() * 2;
    rect(c, a - b, y - b * 0.9, b * 2, b * 0.9 + 3, '#ffffff');
    rect(c, a - b, y + 1, b * 2, 2, '#dcebf5');
  }
}

/** Bands that get lighter to the far shore, with short strokes on them. */
function surface(c: Ctx, near: string, far: string, glint: string, seed: number): void {
  const part = (hex: string, i: number): number => parseInt(hex.slice(i, i + 2), 16);
  for (let y = HORIZON; y < VIEW.h; y++) {
    const t = Math.min(1, (y - HORIZON) / 96), k = Math.floor(Math.sqrt(t) * 9) / 9;
    rect(c, 0, y, VIEW.w, 1, `rgb(${[1, 3, 5].map((i) => Math.round(part(far, i) + (part(near, i) - part(far, i)) * k)).join()})`);
  }
  const r = random(seed);
  for (let i = 0; i < 620; i++) {
    const y = HORIZON + 2 + r() ** 1.7 * (VIEW.h - HORIZON), w = 2 + (y - HORIZON) / 9 * (0.5 + r());
    rect(c, r() * VIEW.w, y, w, 1, r() < 0.4 ? glint : r() < 0.5 ? shade(near, 0.86) : shade(near, 1.05));
  }
}

function reeds(c: Ctx, x: number, y: number, n: number, size: number, r: () => number): void {
  for (let i = 0; i < n; i++) {
    const a = x + r() * n * 2.4, h = size * (0.6 + r() * 0.6), lean = (r() - 0.5) * 8;
    for (let k = 0; k < h; k++) rect(c, a + lean * (k / h) ** 2, y - k, k < h * 0.5 ? 2 : 1, 1, i % 3 ? '#4c8a3a' : '#6fae42');
    if (i % 3 === 0) rect(c, a + lean - 1, y - h - 6, 3, 8, '#7a4b2c');
  }
}

function pond(c: Ctx): void {
  const r = random(12);
  sky(c, ['#8fcfee', '#9bd5f0', '#aadcf2', '#bde5f3', '#d2eef2'], [[90, 30, 34], [250, 22, 26], [380, 40, 38]], 3);
  for (let x = 0; x < VIEW.w; x++) { rect(c, x, 78 + Math.sin(x / 47) * 9 + Math.sin(x / 19) * 2, 1, 40, '#9ccb7a'); rect(c, x, 88 + Math.sin(x / 31 + 2) * 6, 1, 30, '#83bb5f'); }
  for (let i = 0; i < 46; i++) { const x = i * 11 - 6 + r() * 5, size = 9 + r() * 7 + (x < 110 || x > 370 ? 9 : 0); blob(c, x, HORIZON - 6 - size * 0.5, size, size * 0.95, i % 2 ? LEAF : DEEP, i + 9); }
  rect(c, 0, HORIZON - 4, VIEW.w, 4, '#6b8a3a');
  surface(c, '#2f7d96', '#8cc6b8', '#b9e4dc', 4);
  // the wood mirrored in the water
  for (let i = 0; i < 260; i++) { const y = HORIZON + r() ** 1.5 * 22; rect(c, r() * VIEW.w, y, 6 + r() * 14, 1, r() < 0.6 ? '#4f8f6a' : '#6faa7c'); }
  for (let i = 0; i < 90; i++) reeds(c, (i * 37) % VIEW.w, HORIZON + 1, 1, 7, r);
  // water lilies
  for (const [x, y, w] of [[84, 150, 12], [104, 158, 15], [70, 168, 17], [352, 140, 10], [372, 148, 13], [356, 158, 14], [150, 124, 7], [306, 122, 6], [400, 170, 18]]) {
    for (let j = -w / 5; j <= w / 5; j++) rect(c, x - w * Math.sqrt(1 - (j / (w / 4.6)) ** 2), y + j, w * 2 * Math.sqrt(1 - (j / (w / 4.6)) ** 2), 1, j < 0 ? '#6fb84a' : '#4c9137');
    rect(c, x + w * 0.3, y - 1, w * 0.6, 1, '#2f7d96');
    if (w > 11) { rect(c, x - 4, y - 4, 7, 3, '#f5a3c0'); rect(c, x - 3, y - 6, 5, 3, '#ffd3e0'); rect(c, x - 1, y - 4, 1, 1, '#ffd84a'); }
  }
  for (const [x, n] of [[0, 20], [424, 24]]) reeds(c, x, JETTY_Y + 10, n, 62, r);
}

function pine(c: Ctx, x: number, y: number, h: number, seed: number): void {
  const r = random(seed);
  rect(c, x - 1, y - 4, 3, 5, '#5a3a24');
  for (let j = 0; j < h; j++) { const w = 1 + (j / h) * h * 0.3 + (j % 6) * 0.7; rect(c, x - w, y - h - 3 + j, w * 2 + 1, 1, PINE[2]); rect(c, x - w, y - h - 3 + j, w * 0.9, 1, j % 6 > 3 ? PINE[1] : PINE[r() < 0.3 ? 0 : 1]); }
}

function river(c: Ctx): void {
  const r = random(23);
  sky(c, ['#7fc4ea', '#90cdee', '#a4d7f0', '#bce3f2', '#d6eff4'], [[60, 26, 30], [330, 30, 36]], 8);
  // mountains with snow
  for (const [mx, top, w, col, lit] of [[130, 26, 120, '#8f9fb4', '#a9b7c8'], [290, 14, 150, '#7f90a8', '#9cacc0'], [430, 36, 110, '#8f9fb4', '#a9b7c8']] as const) for (let y = top; y < HORIZON; y++) {
    const k = ((y - top) / (HORIZON - top)) * w * 0.8 + Math.sin(y / 3) * 1.5;
    rect(c, mx - k, y, k * 2, 1, col);
    rect(c, mx - k, y, k * 0.8, 1, lit);
    if (y < top + 24 + Math.sin(y * 2) * 4) { rect(c, mx - k, y, k * 1.3, 1, '#ffffff'); rect(c, mx + k * 0.3, y, k * 0.6, 1, '#dbe6f0'); }
  }
  for (let x = 0; x < VIEW.w; x++) rect(c, x, 86 + Math.sin(x / 38) * 6, 1, 24, '#6fae5a');
  for (let i = 0; i < 44; i++) { const x = i * 11.5 + r() * 6; if (Math.abs(x - 240) > 26) pine(c, x, HORIZON - 3 + r() * 3, 20 + r() * 16 + Math.abs(x - 240) / 12, i + 4); }
  rect(c, 0, HORIZON - 3, VIEW.w, 4, '#8a7a52');
  surface(c, '#2c8aa0', '#9fdcd8', '#d8f4f0', 6);
  // a waterfall far back
  for (let y = 84; y < HORIZON + 4; y++) { rect(c, 230 - (y - 84) * 0.3, y, 20 + (y - 84) * 0.6, 1, '#cdeef4'); for (let k = 0; k < 5; k++) rect(c, 231 + r() * 18, y, 1, 1, '#ffffff'); }
  for (let i = 0; i < 60; i++) rect(c, 218 + r() * 42, HORIZON + r() * 6, 3 + r() * 5, 1, '#ffffff');
  // rocks with foam
  for (const [x, y, w] of [[76, 146, 15], [120, 128, 9], [366, 136, 12], [400, 158, 19], [318, 122, 7], [168, 120, 6]]) {
    for (let j = 0; j < w * 0.8; j++) { const k = w * Math.sqrt(1 - (1 - j / (w * 0.8)) ** 2); rect(c, x - k, y - w * 0.8 + j, k * 2, 1, j < w * 0.25 ? '#c3c8c0' : '#8d948b'); rect(c, x + k * 0.3, y - w * 0.8 + j, k * 0.7, 1, '#72776f'); }
    for (let i = 0; i < w * 1.6; i++) rect(c, x - w * 1.3 + r() * w * 2.6, y - 1 + r() * 3, 3, 1, '#ffffff');
  }
  for (const x of [-10, 440]) for (let k = 0; k < 4; k++) blob(c, x + k * 14, JETTY_Y + 4 - k * 3, 20, 14, ['#c3c8c0', '#a4aba2', '#838a81', '#5f655d'], k + x);
}

function sea(c: Ctx): void {
  const r = random(31);
  sky(c, ['#6fc0ec', '#84cbef', '#9cd7f1', '#b8e4f3', '#d6f0f2'], [[70, 40, 46], [210, 26, 30], [330, 50, 40], [440, 30, 34]], 5);
  surface(c, '#1f6f9c', '#7cc4d8', '#c9ecf2', 9);
  rect(c, 0, HORIZON, VIEW.w, 1, '#5aa9c6');
  // an island, and a cliff with a lighthouse
  for (let x = 0; x < 70; x++) { const h = 11 * Math.sin((x / 70) * Math.PI) ** 0.7; rect(c, 96 + x, HORIZON - h, 1, h, '#7fae6a'); rect(c, 96 + x, HORIZON - 2, 1, 3, '#e8d29c'); }
  for (const x of [118, 130, 141]) { rect(c, x, HORIZON - 20, 1, 11, '#7a5a3a'); for (const [a, b] of [[-4, 1], [-3, -1], [2, -1], [3, 1]]) rect(c, x + a, HORIZON - 20 + b, 3, 1, '#4c9137'); }
  for (let x = 0; x < 96; x++) { const h = 8 + (x / 96) ** 0.6 * 24 + Math.sin(x / 4) * 1.4; rect(c, 384 + x, HORIZON - h, 1, h + 3, x % 9 < 3 ? '#a08a72' : '#8d7862'); rect(c, 384 + x, HORIZON - h, 1, 4, '#7fb85a'); }
  for (let j = 0; j < 42; j++) { const w = 5 + j / 14; rect(c, 424 - w, HORIZON - 64 + j, w * 2, 1, Math.floor(j / 8) % 2 ? '#d8432f' : '#fff4e0'); rect(c, 424 + w * 0.3, HORIZON - 64 + j, w * 0.7, 1, Math.floor(j / 8) % 2 ? '#b3321f' : '#e2d3b4'); }
  rect(c, 417, HORIZON - 66, 14, 2, '#3a2314'); rect(c, 420, HORIZON - 73, 8, 7, '#ffe88a'); rect(c, 420, HORIZON - 73, 1, 7, '#3a2314'); rect(c, 427, HORIZON - 73, 1, 7, '#3a2314'); rect(c, 418, HORIZON - 76, 12, 3, '#d8432f');
  // a sailing boat
  rect(c, 214, HORIZON - 1, 20, 4, '#8a4a2c'); rect(c, 216, HORIZON + 3, 16, 1, '#5d3018'); rect(c, 223, HORIZON - 22, 1, 21, '#5d3a22');
  for (let j = 0; j < 17; j++) { rect(c, 225, HORIZON - 21 + j, j * 0.55, 1, '#fff4e0'); rect(c, 222 - j * 0.4, HORIZON - 19 + j * 0.9, j * 0.4, 1, '#ffd9a0'); }
  for (let i = 0; i < 40; i++) { const y = HORIZON + 8 + r() * 100, w = 5 + (y - HORIZON) / 5; rect(c, r() * VIEW.w, y, w, 1, '#eaf8fa'); }
}

/** Everything that does not move: sky, shore, water and the end of the jetty. */
export function drawView(id: WaterId): HTMLCanvasElement {
  const { el, ctx: c } = canvas(VIEW.w, VIEW.h);
  ({ pond, river, sea })[id](c);
  // the planks under your feet
  const y0 = JETTY_Y;
  for (let y = y0; y < VIEW.h; y++) rect(c, 0, y, VIEW.w, 1, '#a8713f');
  for (let i = -16; i <= 16; i++) for (let y = y0 + 3; y < VIEW.h; y++) { const x = VIEW.w / 2 + i * (15 + (y - y0) * 0.16); rect(c, x, y, 1, 1, '#6b4226'); rect(c, x + 1, y, 1, 1, '#c98f58'); }
  const r = random(5);
  for (let i = 0; i < 120; i++) rect(c, r() * VIEW.w, y0 + 5 + r() * 36, 1, 2 + r() * 5, i % 2 ? '#8f5e33' : '#bb8450');
  rect(c, 0, y0 - 1, VIEW.w, 4, '#c99560');
  rect(c, 0, y0 - 1, VIEW.w, 1, '#e8bd86');
  rect(c, 0, y0 + 3, VIEW.w, 1, '#6b4226');
  return el;
}

/** 0 and 1 are small sizes for far away. */
export function drawFloat(): HTMLCanvasElement {
  const { el, ctx: c } = canvas(9, 12);
  rect(c, 4, 0, 1, 4, '#3a2314');
  rect(c, 2, 4, 5, 6, '#3a2314'); rect(c, 1, 5, 7, 4, '#3a2314');
  rect(c, 2, 5, 5, 2, '#ffffff'); rect(c, 2, 7, 5, 2, '#d8322a'); rect(c, 3, 9, 3, 1, '#d8322a');
  rect(c, 2, 5, 1, 1, '#dfe6ea'); rect(c, 6, 7, 1, 2, '#a11d14');
  return el;
}

/** The buoy over a fish trap. A full one shows a yellow flag. */
export function drawBuoy(full: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(20, 26);
  rect(c, 9, 2, 2, 14, '#3a2314');
  rect(c, 11, 3, 7, 6, '#3a2314'); rect(c, 11, 4, 6, 4, full ? '#ffd84a' : '#9aa4ad');
  for (let j = 0; j < 10; j++) { const w = 7 * Math.sqrt(1 - ((j - 4.5) / 5.6) ** 2); rect(c, 10 - w - 1, 14 + j, w * 2 + 2, 1, '#3a2314'); rect(c, 10 - w, 14 + j, w * 2, 1, j > 3 && j < 7 ? '#fff4e0' : '#f07a1c'); rect(c, 10 + w * 0.4, 14 + j, w * 0.6, 1, j > 3 && j < 7 ? '#dcbf8b' : '#c4560c'); }
  return el;
}

/** The basket itself, for the bar and for dragging. */
export function trapImage(): string {
  const { el, ctx: c } = canvas(20, 16);
  for (let j = 0; j < 13; j++) { const w = 9 * Math.sqrt(1 - ((j - 6) / 7.2) ** 2); rect(c, 10 - w - 1, 1 + j, w * 2 + 2, 1, '#3a2314'); rect(c, 10 - w, 1 + j, w * 2, 1, j % 3 ? '#c99560' : '#8a5a35'); }
  for (let x = 3; x < 18; x += 3) for (let j = 2; j < 13; j++) if (c.getImageData(x, j, 1, 1).data[3]) rect(c, x, j, 1, 1, '#6b4226');
  rect(c, 7, 5, 6, 5, '#2b190f');
  rect(c, 9, 0, 2, 2, '#fff4e0');
  return el.toDataURL();
}

/** The hands that hold the rod, with the reel. */
export function drawHands(): HTMLCanvasElement {
  const { el, ctx: c } = canvas(44, 40);
  const skin = ['#f2c39a', '#e2a878', '#c98a5c', '#8f5a38'];
  for (let i = 0; i < 26; i++) { rect(c, 18 + i, 16 + i * 0.9, 1, 15, '#8c1f1a'); rect(c, 18 + i, 17 + i * 0.9, 1, 12, i % 7 < 3 ? '#c23a2c' : '#a82e22'); }
  blob(c, 18, 18, 10, 9, skin, 5);
  for (let i = 0; i < 4; i++) { rect(c, 8 + i * 1, 12 + i * 4, 9, 4, '#8f5a38'); rect(c, 9 + i * 1, 12 + i * 4, 8, 3, i ? '#e2a878' : '#f2c39a'); }
  rect(c, 1, 20, 10, 10, '#3a3f46'); rect(c, 2, 21, 8, 8, '#8d969f'); rect(c, 4, 23, 4, 4, '#3a3f46'); rect(c, 2, 21, 8, 1, '#c4ccd2');
  return el;
}

/** Sun and moon stand over the water in turn. */
export function drawOrb(moon: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(26, 26);
  const [out, mid] = moon ? ['#cfd8ee', '#f4f7ff'] : ['#ffe9a0', '#fff8d8'];
  for (let j = 0; j < 26; j++) { const w = Math.sqrt(Math.max(0, 1 - ((j - 12.5) / 13) ** 2)); rect(c, 13 - w * 13, j, w * 26, 1, out); }
  for (let j = 3; j < 23; j++) { const w = Math.sqrt(Math.max(0, 1 - ((j - 12.5) / 10) ** 2)); rect(c, 13 - w * 10, j, w * 20, 1, mid); }
  if (moon) for (const [x, y, s] of [[7, 8, 4], [14, 14, 5], [9, 17, 2], [16, 6, 3]]) rect(c, x, y, s, s, '#dbe2f2');
  return el;
}
