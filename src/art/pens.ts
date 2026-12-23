import type { PenId } from '../core/animals';
import { blob, canvas, random, rect, shade, type Ctx } from './pixel';

/** The close-up view of a pen. FOCUS is the part that always fits on the screen. */
export const PWORLD = { w: 640, h: 380 };
export const FOCUS = { x: 180, y: 118, w: 280, h: 140 };
/** The trough: its middle, and the area that takes a dropped crop. */
export const TROUGH = { x: 320, y: 244, w: 132, h: 18 };
const MIDX = 320;
/** The wall behind the animals stands on this line. */
const WALL = 150;

/** On an upright screen a pen is narrow and deep, so the animals stay big enough for a finger. */
export const FOCUS_TALL = { x: 236, y: 104, w: 168, h: 214 };
let deeper = 0;
export function setTall(tall: boolean): void {
  deeper = tall ? 56 : 0;
  TROUGH.y = 244 + deeper;
}

/** Where the feet of an animal are. Small ones stand in rows of six, big ones in rows of three. */
export function spotOf(id: PenId, i: number): { x: number; y: number } {
  if (deeper) {
    if (id === 'hives') return { x: MIDX - 54 + (i % 3) * 54 + (i > 2 ? 27 : 0), y: i > 2 ? 258 : 206 };
    if (id === 'coop') return { x: MIDX - 62 + (i % 4) * 40 + (i > 3 && i < 8 ? 8 : 0), y: 190 + Math.floor(i / 4) * 40 };
    return { x: MIDX - 36 + (i % 2) * 80 - (i > 1 && i < 4 ? 8 : 0), y: 188 + Math.floor(i / 2) * 45 };
  }
  if (id === 'hives') return { x: MIDX - 108 + i * 54, y: i % 2 ? 214 : 200 };
  if (id === 'coop') return { x: MIDX - 112 + (i % 6) * 45 + (i > 5 ? 10 : 0), y: i > 5 ? 220 : 187 };
  return { x: MIDX - 82 + (i % 3) * 88 + (i > 2 ? 10 : 0), y: i > 2 ? 226 : 184 };
}
export const nestPos = (i: number): { x: number; y: number } => (deeper ? { x: MIDX - 65 + (i % 6) * 22, y: i > 5 ? 112 : 136 } : { x: MIDX - 130 + i * 22, y: 136 });
export const NEST = { w: 20, h: 16 };

const STYLE: Record<Exclude<PenId, 'hives'>, { wall: string; line: string; roof: string; ground: string; dots: [string, string] }> = {
  coop: { wall: '#d99a4e', line: '#b97a35', roof: '#c8503a', ground: '#d9bd83', dots: ['#c6a263', '#e8d29c'] },
  cowbarn: { wall: '#f3ead6', line: '#d9c9a8', roof: '#8a5a3a', ground: '#82c254', dots: ['#6fae42', '#9bd56a'] },
  goatshed: { wall: '#a9b0a6', line: '#868d84', roof: '#6f9f4a', ground: '#8cc65a', dots: ['#74b044', '#a8dc72'] },
  fold: { wall: '#b98049', line: '#95622f', roof: '#e0b850', ground: '#86c456', dots: ['#6fae42', '#a0d86c'] },
  pigpen: { wall: '#cf8f7a', line: '#ad6f5c', roof: '#7d8a96', ground: '#9a7048', dots: ['#83593a', '#b1865a'] },
};

function fenceBack(c: Ctx, x0: number, x1: number, y: number): void {
  for (let x = x0; x < x1; x += 34) { rect(c, x, y - 26, 6, 28, '#a8713f'); rect(c, x, y - 26, 2, 28, '#c99560'); rect(c, x, y - 28, 6, 2, '#dba970'); }
  for (const o of [20, 10]) { rect(c, x0, y - o, x1 - x0, 5, '#c99560'); rect(c, x0, y - o, x1 - x0, 1, '#e0b27a'); rect(c, x0, y - o + 4, x1 - x0, 1, '#8a5a35'); }
}

/** Everything that does not move: stable, fence and ground. */
export function drawPenGround(id: PenId): HTMLCanvasElement {
  const { w: W, h: H } = PWORLD;
  const { el, ctx: c } = canvas(W, H);
  const r = random(41 + id.length * 7);
  rect(c, 0, 0, W, H, '#74b544');
  for (let j = 0; j < H / 32; j++) for (let i = 0; i < W / 32; i++) if ((i * 5 + j * 3) % 7 < 3) rect(c, i * 32, j * 32, 32, 32, '#7bbd49');
  for (let i = 0; i < 3600; i++) rect(c, r() * W, r() * H, 1, 1 + Math.floor(r() * 3), ['#64a43b', '#8fce5a', '#69ad3d'][Math.floor(r() * 3)]);
  // trees behind
  rect(c, 0, 0, W, 96, '#376f2c');
  for (let i = 0; i < 120; i++) blob(c, (i * 53) % W, i * 0.8, 17, 15, i % 3 ? ['#7fbf45', '#549838', '#376f2c', '#244f24'] : ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], i + 3);
  const flowers = (n: number, y0: number, y1: number): void => {
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = y0 + r() * (y1 - y0), col = ['#ffffff', '#ffe066', '#f5a3c0', '#a987e0'][i % 4];
      rect(c, x, y + 2, 1, 4, '#377a2b');
      rect(c, x - 2, y, 5, 1, col); rect(c, x, y - 2, 1, 5, col); rect(c, x - 1, y - 1, 3, 3, col); rect(c, x, y, 1, 1, '#f0a020');
    }
  };
  if (id === 'hives') {
    fenceBack(c, 0, W, WALL);
    flowers(320, 160, H - 10);
    for (let i = 0; i < 5; i++) {
      const { x, y } = spotOf(id, i);
      for (let j = -6; j <= 6; j++) { const k = Math.sqrt(1 - (j / 6.5) ** 2) * 24; rect(c, x - k, y - 1 + j, k * 2, 1, '#8ccb58'); }
    }
    return el;
  }
  const s = STYLE[id];
  // the trodden ground of the pen
  rect(c, 120, WALL - 2, 400, 128 + deeper, s.ground);
  for (let i = 0; i < (deeper ? 1300 : 900); i++) rect(c, 120 + r() * 398, WALL + r() * (124 + deeper), 2, 1, s.dots[i % 2]);
  if (id === 'pigpen') for (const [x, y, rx, ry] of deeper ? [[276, 214, 38, 11], [362, 260, 40, 13]] : [[250, 210, 54, 14], [400, 196, 42, 11]]) for (let j = -ry; j <= ry; j++) {
    const k = Math.sqrt(1 - (j / (ry + 0.5)) ** 2) * rx;
    rect(c, x - k, y + j, k * 2, 1, j < -ry * 0.5 ? '#5a3a24' : '#6f4a2e');
    if (j % 4 === 0) rect(c, x - k * 0.5, y + j, k * 0.7, 1, '#8a6242');
  }
  if (id === 'coop' || id === 'fold') for (let i = 0; i < 130; i++) rect(c, 124 + r() * 388, WALL + 8 + r() * (110 + deeper), 3 + r() * 5, 1, r() < 0.5 ? '#f0cb6a' : '#c9982c');
  // the stable
  const x = 150, w = 340, top = 62;
  rect(c, x + 4, WALL - 1, w + 6, 5, 'rgba(20,50,10,.28)');
  rect(c, x, top, w, WALL - top, s.wall);
  if (id === 'goatshed' || id === 'pigpen') {
    for (let j = 0; j < (WALL - top) / 8; j++) for (let i = -1; i < w / 16; i++) { const a = x + i * 16 + (j % 2) * 8; rect(c, Math.max(x, a), top + j * 8, 1, 8, s.line); if (i === 0) rect(c, x, top + j * 8 + 7, w, 1, s.line); }
  } else for (let a = x; a < x + w; a += 13) { rect(c, a, top, 1, WALL - top, s.line); rect(c, a + 1, top, 1, WALL - top, shade(s.wall, 1.05)); }
  for (let j = 0; j < 34; j++) rect(c, x - 14 - j / 3, 30 + j, w + 28 + (j * 2) / 3, 1, j % 9 === 8 ? shade(s.roof, 0.66) : j < 18 ? s.roof : shade(s.roof, 0.86));
  for (let j = 0; j < 3; j++) for (let a = x - 10 + (j % 2) * 8; a < x + w + 10; a += 16) rect(c, a, 30 + j * 9, 1, 8, shade(s.roof, 0.72));
  rect(c, x, 64, w, 5, shade(s.wall, 0.62));
  // doors, open to the dark and full of straw
  const door = (a: number, b: number): void => {
    rect(c, a - 3, 84, b + 6, WALL - 84, '#fff4e0');
    rect(c, a, 87, b, WALL - 87, '#3a2314');
    rect(c, a, WALL - 12, b, 12, '#d9a93c');
    for (let i = 0; i < 26; i++) rect(c, a + r() * (b - 4), WALL - 12 + r() * 11, 4, 1, i % 2 ? '#f0cb6a' : '#b98a2a');
  };
  if (id !== 'coop') { door(x + 40, 48); door(x + w - 88, 48); if (deeper) door(MIDX - 24, 48); }
  const pane = (a: number): void => { rect(c, a, 84, 26, 24, '#5d3a22'); rect(c, a + 2, 86, 22, 20, '#9fdcec'); rect(c, a + 2, 86, 9, 7, '#d8f5fa'); rect(c, a + 12, 86, 2, 20, '#5d3a22'); };
  if (id !== 'coop') { pane(x + 112); pane(x + w - 138); }
  else {
    for (const a of [x + 30, x + w / 2 - 13, x + w - 56]) pane(a);
    // the shelf the nests stand on
    rect(c, MIDX - 138, WALL + 2, 276, 5, '#8a5a35');
    rect(c, MIDX - 138, WALL + 2, 276, 1, '#c99560');
    if (deeper) { rect(c, MIDX - 74, WALL - 22, 148, 4, '#8a5a35'); rect(c, MIDX - 74, WALL - 22, 148, 1, '#c99560'); }
  }
  for (const a of [120, x + w]) fenceBack(c, a, a + 30, WALL);
  // sides and front of the fence
  for (const a of [118, 516]) { rect(c, a, WALL - 24, 6, 134 + deeper, '#a8713f'); rect(c, a, WALL - 24, 2, 134 + deeper, '#c99560'); }
  for (let a = 118; a < 520; a += 57) { const b = 262 + deeper; rect(c, a, b, 6, 26, '#a8713f'); rect(c, a, b, 2, 26, '#c99560'); rect(c, a, b - 2, 6, 2, '#dba970'); }
  for (const b of [266 + deeper, 276 + deeper]) { rect(c, 118, b, 404, 5, '#c99560'); rect(c, 118, b, 404, 1, '#e0b27a'); rect(c, 118, b + 4, 404, 1, '#8a5a35'); }
  if (id === 'cowbarn' || id === 'goatshed' || id === 'fold') for (let i = 0; i < 26; i++) {
    const a = 128 + r() * 380, b = WALL + 14 + r() * 84, col = ['#ffffff', '#ffe066'][i % 2];
    rect(c, a - 1, b, 3, 1, col); rect(c, a, b - 1, 1, 3, col);
  }
  flowers(70, 296 + deeper, H - 8);
  return el;
}

/** The trough, empty or filled with a crop of some colour. */
export function drawTrough(color?: string): HTMLCanvasElement {
  const { w, h } = TROUGH;
  const { el, ctx: c } = canvas(w, h + 6);
  rect(c, 3, h + 2, w - 4, 3, 'rgba(20,50,10,.28)');
  rect(c, 0, 4, w, h - 2, '#6b4226');
  rect(c, 3, 6, w - 6, 7, '#3a2314');
  if (color) {
    const r = random(9);
    rect(c, 4, 5, w - 8, 8, shade(color, 0.85));
    for (let i = 0; i < 120; i++) rect(c, 4 + r() * (w - 11), 3 + r() * 9, 3, 2, r() < 0.5 ? color : shade(color, 1.12));
  }
  rect(c, 0, 12, w, h - 8, '#a8713f');
  rect(c, 0, 12, w, 1, '#dba970');
  rect(c, 0, 17, w, 1, '#8a5a35');
  for (const a of [0, w - 5]) { rect(c, a, 2, 5, h + 2, '#8a5a35'); rect(c, a, 2, 5, 2, '#dba970'); }
  return el;
}

/** A nest box, with room for two eggs. */
export function drawNest(): HTMLCanvasElement {
  const { w, h } = NEST;
  const { el, ctx: c } = canvas(w, h);
  rect(c, 0, 0, w, h, '#8a5a35');
  rect(c, 1, 1, w - 2, h - 2, '#4a2c1a');
  rect(c, 1, h - 6, w - 2, 5, '#e0b850');
  for (let i = 0; i < 9; i++) rect(c, 1 + i * 2, h - 7 + (i % 2), 3, 1, i % 3 ? '#f0cb6a' : '#b98a2a');
  rect(c, 0, h - 2, w, 2, '#c99560');
  return el;
}

export function drawEgg(): HTMLCanvasElement {
  const { el, ctx: c } = canvas(7, 8);
  ['..www..', '.wwwww.', '.whwww.', 'wwhwwww', 'wwwwwws', 'wwwwwss', '.wwsss.', '..sss..'].forEach((row, y) => [...row].forEach((k, x) => k !== '.' && rect(c, x, y, 1, 1, { w: '#f7e6cb', h: '#ffffff', s: '#d9bd95' }[k]!)));
  return el;
}

/** A heap of earth with a truffle inside. The more it is dug, the more shows. */
export function drawMound(dug: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(22, 14);
  if (dug) { blob(c, 11, 6 - dug, 5, 4, ['#7d5a44', '#5a4030', '#443026', '#2b1c14'], 4); }
  const top = 4 + dug * 2;
  for (let j = 0; j < 14 - top; j++) { const k = 5 + j * 0.9; rect(c, 10 - k, top + j, k * 2 + 2, 1, '#3f2816'); rect(c, 11 - k, top + j, k * 2, 1, j < 2 ? '#dcb078' : j % 3 ? '#b98552' : '#9a6c40'); }
  rect(c, 6, 9, 2, 1, '#e8c594'); rect(c, 14, 11, 2, 1, '#e8c594');
  return el;
}

/** The pail for milking. `fill` goes from 0 to 1. */
export function drawPail(fill: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(16, 17);
  rect(c, 3, 0, 10, 1, '#6d766f'); rect(c, 2, 1, 1, 4, '#6d766f'); rect(c, 13, 1, 1, 4, '#6d766f');
  for (let j = 0; j < 11; j++) { const k = 7 - (j >> 2); rect(c, 8 - k, 5 + j, k * 2, 1, '#aab4bb'); rect(c, 8 - k, 5 + j, 3, 1, '#d5dde2'); rect(c, 8 + k - 2, 5 + j, 2, 1, '#7d8893'); }
  rect(c, 2, 5, 12, 2, '#4a5058');
  if (fill > 0) rect(c, 3, 5, 10, 2, '#ffffff');
  if (fill >= 1) { rect(c, 3, 3, 10, 2, '#ffffff'); rect(c, 5, 2, 5, 1, '#ffffff'); }
  return el;
}
