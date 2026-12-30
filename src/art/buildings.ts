import { pen, type PenId } from '../core/animals';
import type { BuildingId } from '../core/balance';
import { coatSwap } from './coats';
import { blob, canvas, recolor, rect, shade, type Ctx } from './pixel';

/** Buildings are drawn on a canvas of this size, standing on the middle of the line y = BASE. */
export const SPRITE = { w: 132, h: 116 };
export const BASE = 110;
const MID = SPRITE.w / 2;

export interface Building {
  el: HTMLCanvasElement;
  /** Outline of the building, one pixel wide. */
  outline: HTMLCanvasElement;
  /** Relative to the middle of the ground line. */
  windows: { x: number; y: number; w: number; h: number }[];
  chimney?: { x: number; y: number };
  /** The part that reacts to the mouse. */
  box: { x: number; y: number; w: number; h: number };
}

function roof(c: Ctx, x: number, y: number, w: number, h: number, light: string, dark: string, line: string): void {
  for (let j = 0; j < h; j++) {
    const out = j >> 2;
    rect(c, x - out, y + j, w + out * 2, 1, j % 5 === 4 ? line : j < h / 2 ? light : dark);
    if (j % 5 !== 4) for (let i = (Math.floor(j / 5) % 2) * 4; i < w; i += 8) rect(c, x + i, y + j, 1, 1, line);
  }
  rect(c, x - 1, y - 1, w + 2, 2, shade(light, 1.15));
}

function wall(c: Ctx, x: number, y: number, w: number, h: number, color: string, line: string): void {
  rect(c, x, y, w, h, color);
  for (let j = 3; j < h; j += 4) rect(c, x, y + j, w, 1, line);
  rect(c, x, y, w, 2, shade(color, 0.6));
  rect(c, x + w - 2, y, 2, h, line);
}

function pane(c: Ctx, x: number, y: number, flowers: boolean): void {
  rect(c, x, y, 10, 10, '#5d3a22');
  rect(c, x + 1, y + 1, 8, 8, '#9fdcec');
  rect(c, x + 1, y + 1, 4, 3, '#d8f5fa');
  rect(c, x + 5, y + 1, 1, 8, '#5d3a22');
  rect(c, x + 1, y + 5, 8, 1, '#5d3a22');
  rect(c, x - 1, y + 10, 12, 2, '#8a5a35');
  if (flowers) [0, 3, 6, 9].forEach((o, i) => rect(c, x - 1 + o, y + 9, 2, 2, i % 2 ? '#f5a3c0' : '#ffe066'));
}

/** A door in its frame, or the lit room behind it. */
function door(c: Ctx, x: number, w: number, h: number, open: boolean, color = '#9a6238'): void {
  const y = BASE - h;
  rect(c, x - 1, y - 1, w + 2, h + 1, '#6b4226');
  if (!open) {
    rect(c, x, y, w, h, color);
    rect(c, x, y, 1, h, shade(color, 1.15));
    rect(c, x + w - 3, y + (h >> 1), 2, 2, '#f4d060');
    return;
  }
  rect(c, x, y, w, h, '#3a2314');
  rect(c, x + 2, y + 2, w - 2, h - 2, '#ffd873');
  rect(c, x + 3, y + 3, w - 5, h - 6, '#fff0b8');
  // the leaf, swung to the left
  rect(c, x - 4, y, 4, h + 1, shade(color, 0.8));
  rect(c, x - 4, y, 1, h + 1, color);
}

type Paint = Pick<Building, 'windows' | 'chimney' | 'box'>;

function farmhouse(c: Ctx, level: number, open: boolean): Paint {
  const tier = level < 3 ? 0 : level < 5 ? 1 : level < 8 ? 2 : 3;
  const w = [36, 48, 60, 82][tier], h = [20, 26, 32, 36][tier];
  const x = MID - (w >> 1), y = BASE - h;
  const windows: Paint['windows'] = [];
  const win = (a: number, b: number): void => {
    pane(c, a, b, level > 1);
    windows.push({ x: a + 1 - MID, y: b + 1 - BASE, w: 8, h: 8 });
  };
  const chimneyX = x + (tier === 0 ? w - 9 : 6);
  const chimneyY = y - [17, 24, 28, 28][tier];
  const chimney = (): void => {
    rect(c, chimneyX, chimneyY, 7, 14, '#9a8f8a');
    rect(c, chimneyX + 5, chimneyY, 2, 14, '#7d736e');
    rect(c, chimneyX - 1, chimneyY, 9, 2, '#c4bab4');
  };
  chimney();
  if (tier === 0) {
    wall(c, x, y, w, h, '#a8713f', '#8a5a35');
    roof(c, x - 3, y - 14, w + 6, 16, '#dcb14a', '#c9982c', '#a5761f');
  } else if (tier < 3) {
    wall(c, x, y, w, h, '#f0dcb4', '#d9bf90');
    roof(c, x - 3, y - 20 - tier * 2, w + 6, 22 + tier * 2, '#d4553a', '#b8402d', '#8c2c22');
  } else {
    wall(c, x, y, w, h, '#f7ecd6', '#d9bf90');
    roof(c, x - 3, y - 24, w + 6, 26, '#4f7fae', '#3f6a96', '#2d4f73');
    // gable on the right
    wall(c, x + w - 28, y - 14, 26, h + 14, '#f7ecd6', '#d9bf90');
    roof(c, x + w - 31, y - 32, 32, 20, '#4f7fae', '#3f6a96', '#2d4f73');
    win(x + w - 20, y - 8);
  }
  if (tier) chimney();
  const dw = tier ? 12 : 10, dh = tier ? 19 : 14, dx = MID - (dw >> 1);
  door(c, dx, dw, dh, open);
  win(x + 4, BASE - (tier ? 17 : 15));
  if (tier) win(x + w - (tier === 3 ? 20 : 14), BASE - 17);
  if (tier === 2) {
    win(x + 5, y + 2);
    win(x + w - 15, y + 2);
  }
  if (tier === 3) win(x + 20, BASE - 17);
  // small things that come level by level
  if (level === 4 || level >= 6) {
    rect(c, dx - 6, BASE - 16, 3, 4, '#ffd873');
    rect(c, dx - 6, BASE - 17, 3, 1, '#3a2314');
    rect(c, dx + dw + 3, BASE - 16, 3, 4, '#ffd873');
    rect(c, dx + dw + 3, BASE - 17, 3, 1, '#3a2314');
  }
  if (level >= 7) for (let i = 0; i < 26; i++) rect(c, x + w - 5 - ((i * 7) % 9), BASE - 2 - i, 3, 2, i % 3 ? '#4c9137' : '#74b544');
  if (level >= 9) {
    const px = x + 30, py = y - 24;
    rect(c, px, py - 9, 1, 9, '#3a2314');
    rect(c, px - 4, py - 5, 9, 1, '#3a2314');
    rect(c, px - 3, py - 12, 5, 3, '#f4d060');
    rect(c, px + 2, py - 13, 2, 2, '#f4d060');
  }
  if (level >= 10) for (let i = 0; i < 8; i++) {
    const bx = x + 2 + i * 7, by = y + 2 + (i % 4 === 1 || i % 4 === 2 ? 1 : 0);
    rect(c, bx, by, 6, 1, '#3a2314');
    rect(c, bx + 1, by + 1, 4, 2, ['#f07a1c', '#ffe066', '#4c9137', '#b3261e'][i % 4]);
    rect(c, bx + 2, by + 3, 2, 1, ['#f07a1c', '#ffe066', '#4c9137', '#b3261e'][i % 4]);
  }
  const top = tier === 3 ? 34 : [17, 24, 28][tier];
  return { windows, chimney: { x: chimneyX + 3 - MID, y: chimneyY - BASE }, box: { x: x - 6 - MID, y: y - top - BASE, w: w + 12, h: h + top + 2 } };
}

function silo(c: Ctx, level: number, open: boolean): Paint {
  const tower = (x: number, w: number, h: number): void => {
    const y = BASE - h;
    rect(c, x, y, w, h, '#c4ccd2');
    rect(c, x, y, Math.round(w * 0.28), h, '#e6ebee');
    rect(c, x + w - 4, y, 4, h, '#9aa4ad');
    for (let j = 6; j < h; j += 7) rect(c, x, y + j, w, 1, '#9aa4ad');
    const cap = Math.round(w / 3);
    for (let j = 0; j < cap; j++) rect(c, x - 1 + j * 1.4, y - 1 - j, w + 2 - j * 2.8, 1, j < cap / 2 ? '#b8402d' : '#d4553a');
    rect(c, x - 1, y - 1, w + 2, 2, '#8c2c22');
  };
  const big = { w: 18 + Math.min(level, 6), h: 26 + level * 4 };
  const two = level >= 5, three = level >= 8;
  const total = big.w + (two ? 16 : 0) + (three ? 14 : 0);
  const x = MID - (total >> 1);
  if (two) tower(x + big.w - 1, 17, big.h - 14);
  if (three) tower(x + big.w + 15, 15, big.h - 24);
  tower(x, big.w, big.h);
  // ladder
  for (let j = 12; j < big.h - 4; j += 4) rect(c, x + big.w - 7, BASE - j, 4, 1, '#6d766f');
  rect(c, x + big.w - 8, BASE - big.h + 3, 1, big.h - 14, '#6d766f');
  rect(c, x + big.w - 3, BASE - big.h + 3, 1, big.h - 14, '#6d766f');
  // hatch
  rect(c, x + 3, BASE - 11, 9, 11, '#6d766f');
  rect(c, x + 4, BASE - 10, 7, 9, open ? '#3a2314' : '#8d969f');
  if (open) {
    rect(c, x + 4, BASE - 6, 7, 6, '#e9b93c');
    rect(c, x + 2, BASE - 3, 12, 3, '#e9b93c');
    rect(c, x, BASE - 1, 16, 1, '#c9982c');
    rect(c, x + 5, BASE - 6, 3, 1, '#fff0a8');
  } else rect(c, x + 9, BASE - 6, 1, 2, '#3a2314');
  return { windows: [], box: { x: x - 3 - MID, y: -big.h - 9, w: total + 6, h: big.h + 11 } };
}

function market(c: Ctx, level: number, open: boolean): Paint {
  const w = 36 + level * 5, x = MID - (w >> 1), y = BASE - 38;
  const post = level > 2 ? '#8a5a35' : '#6b4226';
  rect(c, x + 2, y + 8, 2, 30, post);
  rect(c, x + w - 4, y + 8, 2, 30, post);
  if (level > 3) wall(c, x + 4, y + 10, w - 8, 14, '#c99560', '#a8713f');
  rect(c, x, BASE - 15, w, 15, '#a8713f');
  rect(c, x, BASE - 15, w, 2, '#c99560');
  rect(c, x, BASE - 7, w, 1, '#8a5a35');
  const goods = ['#e23b2a', '#f0801f', '#7cc444', '#e9b93c', '#7a3f9e', '#ee7d1b'].slice(0, level + 1);
  goods.forEach((col, i) => {
    const a = x + 3 + Math.round((i * (w - 6)) / goods.length);
    const lift = open && i % 2 ? 1 : 0;
    rect(c, a, BASE - 20, 7, 5, col);
    rect(c, a + 1, BASE - 21 - lift, 4, 1 + lift, shade(col, 1.2));
    rect(c, a, BASE - 16, 7, 1, shade(col, 0.7));
  });
  // awning: its fringe swings to the side
  const n = Math.round(w / 8), s = (w + 6) / n;
  for (let i = 0; i < n; i++) {
    const a = x - 3 + Math.round(i * s), b = Math.ceil(s);
    rect(c, a, y, b, 11, i % 2 ? '#fff4e0' : '#f07a1c');
    rect(c, a, y, b, 1, i % 2 ? '#ffffff' : '#ff9d4a');
    rect(c, a + (open ? 2 : 1), y + 11, b - 2, open ? 3 : 2, i % 2 ? '#e2d3b4' : '#c95f0e');
  }
  if (level > 1) {
    rect(c, MID - 11, y - 9, 22, 8, '#8a5a35');
    rect(c, MID - 10, y - 8, 20, 6, '#c99560');
    rect(c, MID - 2, y - 7, 4, 4, '#ffd84a');
  }
  return { windows: [], box: { x: x - 4 - MID, y: -40 - (level > 1 ? 8 : 0), w: w + 8, h: 42 + (level > 1 ? 8 : 0) } };
}

/** Not built yet: planks and a sign with a hammer. */
function lot(c: Ctx, open: boolean): Paint {
  // an empty lot
  rect(c, MID - 18, BASE - 4, 22, 2, '#c99560');
  rect(c, MID - 16, BASE - 6, 20, 2, '#a8713f');
  rect(c, MID - 18, BASE - 2, 24, 2, '#8a5a35');
  rect(c, MID + 12, BASE - 10, 2, 10, '#6b4226');
  rect(c, MID + 4, BASE - 21, 18, 12, '#6b4226');
  rect(c, MID + 5, BASE - 20, 16, 10, open ? '#ffd84a' : '#dba970');
  rect(c, MID + 12, BASE - 17, 2, 6, '#8a5a35');
  rect(c, MID + 9, BASE - 18, 8, 3, '#6d766f');
  return { windows: [], box: { x: -20, y: -23, w: 44, h: 25 } };
}

/** Before there is a shed, people saw in the open. */
function sawPlace(c: Ctx, open: boolean): Paint {
  rect(c, MID - 18, BASE - 1, 40, 2, 'rgba(20,50,10,.28)');
  for (const x of [MID - 19, MID + 17]) { rect(c, x, BASE - 26, 2, 26, '#8a5a35'); rect(c, x + 1, BASE - 26, 1, 26, '#6b4226'); }
  // the log on its horse, with the saw in it
  for (const x of [MID - 12, MID + 1]) { rect(c, x, BASE - 8, 1, 8, '#8a5a35'); rect(c, x + 3, BASE - 8, 1, 8, '#b98049'); rect(c, x, BASE - 4, 4, 1, '#c99560'); }
  rect(c, MID - 14 + (open ? 3 : 0), BASE - 17, 16, 5, '#c4ccd2');
  rect(c, MID - 14 + (open ? 3 : 0), BASE - 17, 16, 1, '#f2f6f4');
  rect(c, MID + 2 + (open ? 3 : 0), BASE - 18, 4, 6, '#8a5a35');
  rect(c, MID - 15, BASE - 13, 20, 5, '#e8e3d4');
  rect(c, MID - 15, BASE - 13, 20, 2, '#fffdf4');
  for (const x of [-10, -5, 1]) rect(c, MID + x, BASE - 12, 1, 3, '#3a3a36');
  rect(c, MID - 15, BASE - 13, 2, 5, '#f2d8a8');
  for (const [x, y] of [[8, 5], [13, 5], [10, 9]]) { rect(c, MID + x - 1, BASE - y, 5, 5, '#e8e3d4'); rect(c, MID + x, BASE - y, 3, 4, '#f2d8a8'); rect(c, MID + x + 1, BASE - y + 1, 1, 2, '#c89a60'); }
  for (let i = 0; i < 42; i++) { const col = Math.floor(i / 6) % 2 ? '#f3e6c8' : '#5a93b0', sag = Math.round(Math.sin((i / 41) * Math.PI) * 2); rect(c, MID - 21 + i, BASE - 30 + sag, 1, 6, col); rect(c, MID - 21 + i, BASE - 30 + sag, 1, 1, shade(col, 1.12)); rect(c, MID - 21 + i, BASE - 24 + sag, 1, 1, shade(col, 0.8)); }
  return { windows: [], box: { x: -21, y: -31, w: 42, h: 33 } };
}

function toolshed(c: Ctx, level: number, open: boolean): Paint {
  if (level === 0) return sawPlace(c, open);
  const w = 30 + level * 5, h = 20 + level * 2, x = MID - (w >> 1), y = BASE - h;
  wall(c, x, y, w, h, level > 2 ? '#8f6a4a' : '#8a5a35', '#6b4226');
  roof(c, x - 2, y - 11 - level, w + 4, 13 + level, '#7d8a80', '#6d766f', '#4f5751');
  door(c, x + 5, 11, 15, open, '#a8713f');
  // the kiln behind it needs a chimney
  const smoke = { x: x + w - 9, y: y - 16 - level };
  rect(c, smoke.x, smoke.y, 6, 9, '#a84f38'); rect(c, smoke.x + 4, smoke.y, 2, 9, '#7f3626'); rect(c, smoke.x - 1, smoke.y, 8, 2, '#c96a4c');
  // tools on the wall
  const a = x + 21;
  rect(c, a, BASE - 15, 1, 13, '#c99560');
  rect(c, a - 2, BASE - 17, 5, 3, '#c4ccd2');
  if (level > 1) {
    rect(c, a + 6, BASE - 13, 1, 11, '#c99560');
    [-2, 0, 2].forEach((o) => rect(c, a + 6 + o, BASE - 17, 1, 4, '#c4ccd2'));
  }
  if (level > 2) {
    rect(c, a + 10, BASE - 8, 8, 6, '#b98049');
    rect(c, a + 11, BASE - 10, 6, 1, '#6b4226');
    rect(c, a + 10, BASE - 5, 8, 1, '#6b4226');
  }
  if (level > 3) {
    rect(c, x + 7, y - 7, 9, 2, '#ffd84a');
    rect(c, x + 14, y - 6, 2, 5, '#ffd84a');
    rect(c, x + 8, y - 5, 1, 1, '#d49b1c');
  }
  return { windows: [], chimney: { x: smoke.x + 3 - MID, y: smoke.y - BASE }, box: { x: x - 4 - MID, y: smoke.y - BASE, w: w + 8, h: BASE + 2 - smoke.y } };
}

const LEAF = ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'];

/** The old oak with its stone altar. It starts as a sapling and grows with the farm. */
function oak(c: Ctx, level: number, open: boolean): Paint {
  const w = 5 + level, h = 12 + level * 3, q = 13 + Math.round(level * 2.5), t = BASE - 5;
  for (let j = -5; j <= 5; j++) {
    const k = Math.round(Math.sqrt(1 - (j / 5.5) ** 2) * (q + 2));
    rect(c, MID - k + 3, t + j, k * 2, 1, 'rgba(20,50,10,.28)');
  }
  const left = MID - (w >> 1);
  rect(c, left, t - h, w, h + 2, '#6b4226');
  rect(c, left, t - h, w >> 1, h + 2, '#8a5a35');
  for (const [d, n] of [[-1, 3], [1, 3]]) for (let i = 0; i < n + (level >> 1); i++) rect(c, MID + d * ((w >> 1) + i) - 1, t - 3 + i * 0.6, 2, 4 - (i >> 1), '#6b4226');
  for (let i = 4; i < h; i += 7) rect(c, MID - 2 + (i % 3), t - i, 1, 4, '#5a3420');
  const y = t - h - Math.round(q * 0.45);
  if (level > 3) for (const [d, seed] of [[-1, 3], [1, 5]]) blob(c, MID + d * Math.round(q * 0.6), y + 5, Math.round(q * 0.62), Math.round(q * 0.5), LEAF, level + seed);
  blob(c, MID, y, q, Math.round(q * 0.76), LEAF, level + 1);
  const windows: Paint['windows'] = [];
  // the lanterns, one more with every level
  if (level > 1) for (let i = 0; i < level; i++) {
    const a = MID - q + 6 + i * Math.round((q * 2 - 10) / level), b = y + Math.round(q * 0.45) + (i % 2) * 4;
    rect(c, a, b, 1, 4, '#3a2314');
    rect(c, a - 1, b + 4, 3, 4, '#ffd873');
    rect(c, a - 1, b + 4, 3, 1, '#fff0b8');
    windows.push({ x: a - 1 - MID, y: b + 4 - BASE, w: 3, h: 4 });
  }
  if (level > 7) for (let i = 0; i < 14; i++) {
    const g = i * 2.4, d = q * (0.35 + (i % 4) * 0.14);
    rect(c, MID + Math.cos(g) * d, y + Math.sin(g) * d * 0.7, 2, 2, '#ffe066');
  }
  // the altar: gifts rise and the stone glows with the mouse over it
  rect(c, MID - 14, t - 1, 28, 8, '#9a9f98');
  rect(c, MID - 16, t - 3, 32, 4, open ? '#fff0b8' : '#c3c8c0');
  rect(c, MID - 14, t + 3, 28, 1, '#72776f');
  if (open) rect(c, MID - 10, t + 1, 20, 1, '#ffd873');
  const gifts = ['#f0801f', '#7cc444', '#e23b2a', '#e9b93c'].slice(0, 1 + Math.ceil(level / 3));
  gifts.forEach((col, i) => {
    const a = MID - gifts.length * 3 + i * 6, b = t - 7 - (open ? 2 + (i % 2) * 2 : 0);
    rect(c, a, b, 5, 4, col);
    rect(c, a + 1, b - 1, 3, 1, shade(col, 1.2));
    rect(c, a, b + 3, 5, 1, shade(col, 0.7));
  });
  const top = y - Math.round(q * 0.76), half = Math.max(20, Math.min(40, q + 2));
  return { windows, box: { x: -half, y: top - 2 - BASE, w: half * 2, h: BASE - top + 6 } };
}

function barn(c: Ctx, level: number, open: boolean): Paint {
  const w = 34 + Math.round(level * 1.2) * 2, h = 17 + level, top = 13 + level, x = MID - (w >> 1), y = BASE - h;
  rect(c, x, y, w, h, '#b8402d');
  for (let i = 4; i < w; i += 4) rect(c, x + i, y, 1, h, '#97321f');
  // gable with a bent roof
  for (let j = 0; j < top; j++) {
    const k = j / top;
    const half = Math.round(k < 0.45 ? 3 + (k / 0.45) * (w * 0.36 - 3) : w * 0.36 + ((k - 0.45) / 0.55) * (w * 0.14 + 2));
    rect(c, MID - half, y - top + j, half * 2, 1, '#b8402d');
    for (let i = 4; i < w; i += 4) if (Math.abs(x + i - MID) < half - 3) rect(c, x + i, y - top + j, 1, 1, '#97321f');
    for (const a of [MID - half - 1, MID + half - 2]) { rect(c, a, y - top + j, 3, 1, '#6d766f'); }
  }
  rect(c, MID - 4, y - top - 1, 8, 2, '#8d969f');
  rect(c, x - 1, y, w + 2, 1, '#fff4e0');
  rect(c, x, y, 2, h, '#fff4e0');
  rect(c, x + w - 2, y, 2, h, '#e2d3b4');
  // hay loft
  rect(c, MID - 5, y - 11, 10, 9, '#fff4e0');
  rect(c, MID - 4, y - 10, 8, 7, '#3a2314');
  if (open) { rect(c, MID - 4, y - 7, 8, 4, '#e9b93c'); rect(c, MID - 6, y - 4, 12, 2, '#f0cb6a'); }
  // double door
  const dw = level < 5 ? 14 : 20, dh = Math.min(h - 3, 20), dx = MID - (dw >> 1), dy = BASE - dh;
  rect(c, dx - 1, dy - 1, dw + 2, dh + 1, '#fff4e0');
  if (open) {
    rect(c, dx, dy, dw, dh, '#3a2314');
    rect(c, dx + 2, dy + 2, dw - 4, dh - 2, '#ffd873');
    rect(c, dx + 2, BASE - 5, dw - 4, 5, '#d9a93c');
    for (const a of [dx - 6, dx + dw + 1]) { rect(c, a, dy, 5, dh, '#97321f'); rect(c, a, dy, 5, 1, '#fff4e0'); }
  } else {
    rect(c, dx, dy, dw, dh, '#97321f');
    rect(c, MID - 1, dy, 2, dh, '#fff4e0');
    for (let j = 0; j < dh; j++) {
      const a = Math.round((j / dh) * ((dw >> 1) - 2));
      for (const b of [dx + a, dx + (dw >> 1) - 2 - a, MID + 1 + a, dx + dw - 1 - a]) rect(c, b, dy + j, 1, 1, '#f0dcb4');
    }
  }
  const bale = (a: number, b: number): void => {
    rect(c, a, b, 10, 7, '#d9a93c');
    rect(c, a, b, 10, 1, '#f0cb6a');
    rect(c, a + 3, b, 1, 7, '#8a5a35');
    rect(c, a + 7, b, 1, 7, '#8a5a35');
  };
  if (level >= 3) bale(x - 3, BASE - 7);
  if (level >= 6) bale(x + w - 8, BASE - 7);
  if (level >= 8) bale(x + w - 7, BASE - 14);
  if (level >= 9) { rect(c, MID, y - top - 10, 1, 9, '#3a2314'); rect(c, MID - 4, y - top - 7, 9, 1, '#3a2314'); rect(c, MID - 2, y - top - 12, 5, 3, '#f4d060'); }
  const up = top + (level >= 9 ? 12 : 2);
  return { windows: [], box: { x: x - 4 - MID, y: y - up - BASE, w: w + 8, h: h + up + 2 } };
}

function butcher(c: Ctx, level: number, open: boolean): Paint {
  if (level === 0) return lot(c, open);
  const w = 34 + level * 6, h = 22 + level * 3, x = MID - (w >> 1), y = BASE - h;
  wall(c, x, y, w, h, '#efe3d0', '#d6c6ac');
  rect(c, x, BASE - 5, w, 5, '#9a8f8a');
  roof(c, x - 3, y - 13 - level, w + 6, 15 + level, '#a8483a', '#8f382e', '#6b2620');
  const awn = BASE - 21;
  for (let i = 0; i < 5; i++) { rect(c, x + w - 24 + i * 5, awn, 5, 5, i % 2 ? '#fff4e0' : '#b3261e'); rect(c, x + w - 24 + i * 5 + (open ? 1 : 0), awn + 5, 4, open ? 3 : 2, i % 2 ? '#e2d3b4' : '#8c1f1a'); }
  rect(c, x + w - 22, awn + 6, 19, 9, '#5d3a22');
  rect(c, x + w - 21, awn + 7, 17, 7, open ? '#ffd873' : '#9fdcec');
  for (let i = 0; i < 3; i++) rect(c, x + w - 19 + i * 5, awn + 7, 3, 4 + (i % 2), ['#c23a33', '#e08078', '#cf5a52'][i]);
  door(c, x + 5, 11, 17, open, '#7d4a30');
  // the sign over the door
  rect(c, x + 3, y - 1, 15, 8, '#5d3a22');
  rect(c, x + 4, y, 13, 6, '#fff4e0');
  rect(c, x + 6, y + 1, 7, 4, '#e08078');
  rect(c, x + 13, y + 2, 2, 2, '#fff');
  if (level > 1) { rect(c, x + w + 1, BASE - 12, 9, 12, '#8a5a35'); rect(c, x + w + 2, BASE - 11, 7, 8, '#c98f62'); rect(c, x + w, BASE - 13, 11, 1, '#c99560'); }
  if (level > 2) { rect(c, x + 6, y - 24, 6, 12, '#9a8f8a'); rect(c, x + 5, y - 25, 8, 2, '#c4bab4'); }
  const up = 15 + level + (level > 2 ? 9 : 0);
  return { windows: [{ x: x + w - 21 - MID, y: awn + 7 - BASE, w: 17, h: 7 }], box: { x: x - 5 - MID, y: y - up - BASE, w: w + 10 + (level > 1 ? 6 : 0), h: h + up + 2 } };
}

/** The stables. Every kind has its own colours and shape, and grows a little with every level. */
export const STABLE: Record<Exclude<PenId, 'hives'>, { wall: string; line: string; roof: [string, string, string]; h: number }> = {
  coop: { wall: '#d99a4e', line: '#b97a35', roof: ['#c8503a', '#a83c2c', '#7d2820'], h: 13 },
  cowbarn: { wall: '#f3ead6', line: '#d9c9a8', roof: ['#8a5a3a', '#744830', '#553220'], h: 17 },
  goatshed: { wall: '#a9b0a6', line: '#868d84', roof: ['#6f9f4a', '#5a863b', '#3f6428'], h: 15 },
  fold: { wall: '#b98049', line: '#95622f', roof: ['#e0b850', '#c99b34', '#a5761f'], h: 14 },
  pigpen: { wall: '#cf8f7a', line: '#ad6f5c', roof: ['#7d8a96', '#66727d', '#4c565f'], h: 13 },
};
const stable = (id: Exclude<PenId, 'hives'>) => (c: Ctx, level: number, open: boolean): Paint => {
  if (level === 0) return lot(c, open);
  const s = STABLE[id];
  const w = 28 + level * 2 + (id === 'cowbarn' ? 4 : 0), h = s.h + Math.floor(level / 3), x = MID - (w >> 1), feet = id === 'coop' ? 4 : 0, y = BASE - h - feet;
  const top = 9 + Math.floor(level / 4);
  if (feet) for (const a of [x + 2, x + w - 4]) rect(c, a, BASE - feet, 2, feet, '#6b4226');
  wall(c, x, y, w, h, s.wall, s.line);
  roof(c, x - 2, y - top, w + 4, top + 2, ...s.roof);
  if (id === 'coop') {
    // round hole and a ramp
    rect(c, MID - 4, y + 5, 8, 8, '#6b4226');
    rect(c, MID - 3, y + 4, 6, 9, open ? '#ffd873' : '#3a2314');
    if (open) { rect(c, MID - 2, y + 7, 4, 4, '#fbf6ea'); rect(c, MID - 1, y + 5, 2, 2, '#d8302a'); }
    for (let i = 0; i < 6; i++) rect(c, MID - 4 - i, BASE - feet + Math.round(i * 0.7), 7, 1, i % 2 ? '#8a5a35' : '#c99560');
  } else {
    const dw = id === 'cowbarn' ? 14 : 11, dh = Math.min(h - 2, 13);
    rect(c, MID - (dw >> 1) - 1, BASE - dh - 1, dw + 2, dh + 1, '#fff4e0');
    rect(c, MID - (dw >> 1), BASE - dh, dw, dh, open ? '#ffd873' : '#4a2c1a');
    if (!open) { rect(c, MID - (dw >> 1), BASE - 6, dw, 6, '#8a5a35'); rect(c, MID - (dw >> 1), BASE - 6, dw, 1, '#c99560'); } else rect(c, MID - (dw >> 1), BASE - 3, dw, 3, '#e0b850');
  }
  if (level >= 4) for (const a of [x + 3, x + w - 8]) { rect(c, a, y + 4, 5, 5, '#5d3a22'); rect(c, a + 1, y + 5, 3, 3, '#9fdcec'); }
  if (level >= 7) { rect(c, x + w, BASE - 7, 9, 7, '#d9a93c'); rect(c, x + w, BASE - 7, 9, 1, '#f0cb6a'); rect(c, x + w + 4, BASE - 7, 1, 7, '#8a5a35'); }
  if (level >= 9) { rect(c, MID, y - top - 9, 1, 8, '#3a2314'); rect(c, MID - 3, y - top - 6, 7, 1, '#3a2314'); rect(c, MID - 1, y - top - 11, 4, 3, '#f4d060'); }
  const up = top + (level >= 9 ? 11 : 2);
  return { windows: [], box: { x: x - 4 - MID, y: y - up - BASE, w: w + 8 + (level >= 7 ? 6 : 0), h: BASE - y + up + 2 } };
};

function hives(c: Ctx, level: number, open: boolean): Paint {
  if (level === 0) return lot(c, open);
  const n = pen('hives').places(level), w = n * 13 - 2, x = MID - (w >> 1), top = level > 4 ? 19 : 14;
  for (let i = 0; i < n; i++) {
    const a = x + i * 13, col = ['#f2c94c', '#8fc7d6', '#f0b7a0'][i % 3];
    rect(c, a + 1, BASE - 3, 2, 3, '#6b4226');
    rect(c, a + 8, BASE - 3, 2, 3, '#6b4226');
    for (let j = 0; j < (level > 4 ? 3 : 2); j++) { rect(c, a, BASE - 8 - j * 5, 11, 5, col); rect(c, a, BASE - 4 - j * 5, 11, 1, shade(col, 0.72)); }
    rect(c, a + 3, BASE - 5, 5, 1, '#3a2314');
    rect(c, a - 1, BASE - top - 1 - (open ? 2 : 0), 13, 2, '#6d766f');
    rect(c, a - 1, BASE - top - 1 - (open ? 2 : 0), 13, 1, '#a9b2ab');
    if (open) rect(c, a + 1, BASE - top, 9, 1, '#f0a81f');
  }
  return { windows: [], box: { x: x - 3 - MID, y: -top - 5, w: w + 6, h: top + 7 } };
}

/** Brick below, glass above, and plants to be seen inside. Every level makes it longer. */
function greenhouse(c: Ctx, level: number, open: boolean): Paint {
  if (level === 0) return lot(c, open);
  const w = 40 + level * 13, x = MID - (w >> 1), y = BASE - 24, frame = '#eef6f2', line = '#b9cdc8', glass = '#a9dfe6';
  const windows: Paint['windows'] = [];
  // plants first, the glass goes over them
  rect(c, x, y, w, 24, '#7cc0c9');
  for (let i = 3; i < w - 5; i += 6) {
    const k = 6 + ((i * 7) % 8), col = ['#e23b2a', '#f0a81f', '#a86fd0', '#f7d038', '#5b3378'][(i / 6 | 0) % 5];
    rect(c, x + i, BASE - 8 - k, 5, k, i % 4 ? '#4c9137' : '#5fae3c');
    rect(c, x + i + 1, BASE - 6 - k, 2, 2, col);
    rect(c, x + i + 3, BASE - 11, 2, 2, col);
  }
  c.save();
  c.globalAlpha = 0.45;
  rect(c, x, y, w, 24, open ? '#fff4c0' : '#d6f2f5');
  c.restore();
  // the roof
  for (let j = 0; j < 16; j++) { const k = Math.round(j * 0.55); rect(c, x + 7 - k, y - 16 + j, w - 14 + k * 2, 1, j < 5 ? '#d6f2f5' : j < 11 ? glass : '#8fcfd9'); }
  for (let i = 0; i <= w - 14; i += 9) for (let j = 0; j < 16; j++) rect(c, x + 7 + i + ((i / (w - 14)) - 0.5) * j * 1.1, y - 16 + j, 1, 1, frame);
  rect(c, x + 5, y - 17, w - 10, 2, frame);
  rect(c, x - 2, y - 1, w + 4, 2, frame);
  rect(c, x - 2, y + 1, w + 4, 1, line);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) if (i <= j) { rect(c, x + 14 + i, y - 14 + j, 1, 1, '#ffffff'); }
  // panes and bricks
  for (let i = 0; i < w; i += 9) { rect(c, x + i, y, 1, 18, frame); windows.push({ x: x + i + 1 - MID, y: y + 2 - BASE, w: Math.min(8, w - i - 1), h: 14 }); }
  rect(c, x + w - 1, y, 1, 24, frame);
  rect(c, x, BASE - 7, w, 7, '#b5694a');
  for (let i = 0; i < w; i += 6) { rect(c, x + i, BASE - 6, 5, 2, '#c97f5c'); rect(c, x + ((i + 3) % w), BASE - 3, 5, 2, '#a35a3e'); }
  rect(c, x, BASE - 7, w, 1, '#dba08a');
  // a cupola from level 3, a weather vane at the top level
  if (level >= 3) { rect(c, MID - 8, y - 23, 16, 7, glass); rect(c, MID - 8, y - 23, 16, 1, frame); for (const a of [-8, 0, 7]) rect(c, MID + a, y - 23, 1, 7, frame); rect(c, MID - 10, y - 25, 20, 2, frame); }
  if (level >= 4) { rect(c, MID, y - 33, 1, 8, '#3a2314'); rect(c, MID - 4, y - 32, 9, 1, '#3a2314'); rect(c, MID + 3, y - 34, 3, 3, '#d8432f'); }
  door(c, MID - 5, 11, 19, open, '#6fae8a');
  if (!open) { rect(c, MID - 3, BASE - 17, 7, 8, '#cdeef2'); rect(c, MID, BASE - 17, 1, 8, '#6fae8a'); }
  const top = 24 + 17 + (level >= 4 ? 18 : level >= 3 ? 9 : 0);
  return { windows, box: { x: x - 3 - MID, y: -top, w: w + 6, h: top + 1 } };
}

/** The board for orders, with a note for each one. */
export function drawBoard(notes: number, open: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(34, 36);
  rect(c, 3, 33, 30, 3, 'rgba(20,50,10,.28)');
  for (const x of [4, 26]) { rect(c, x, 6, 3, 29, '#6b4226'); rect(c, x, 6, 1, 29, '#8a5a35'); }
  rect(c, 2, 9, 29, 19, '#6b4226');
  rect(c, 3, 10, 27, 17, '#c99560');
  for (let j = 14; j < 27; j += 5) rect(c, 3, j, 27, 1, '#a8713f');
  for (let j = 0; j < 5; j++) rect(c, 3 - (j >> 1), 4 + j, 27 + (j >> 1) * 2, 1, j < 2 ? '#e8704a' : '#c74a2c');
  rect(c, 3, 3, 27, 1, '#f59a78');
  for (let i = 0; i < Math.min(5, notes); i++) {
    const x = 5 + (i % 3) * 8 + (i > 2 ? 4 : 0), y = (i > 2 ? 19 : 11) - (open && i % 2 === 0 ? 1 : 0);
    rect(c, x, y, 7, 7, i % 2 ? '#fff4d6' : '#ffffff');
    rect(c, x + 1, y + 3, 5, 1, '#c9ab78');
    rect(c, x + 1, y + 5, 3, 1, '#c9ab78');
    rect(c, x + 3, y, 1, 2, ['#d8322a', '#3f8fd8', '#5fae3c'][i % 3]);
  }
  return el;
}

/** Planks out into the pond. Every level adds something: a crab basket, a lantern, a boat, a net, a flag. */
function jetty(c: Ctx, level: number, open: boolean): Paint {
  if (level === 0) {
    // the sign stands on the shore
    c.save();
    c.translate(-26, -28);
    lot(c, open);
    c.restore();
    return { windows: [], box: { x: -46, y: -51, w: 44, h: 25 } };
  }
  const len = 38, y = BASE - len, wide = level > 1 ? 30 : 20;
  if (level >= 5) {
    // the boat, drawn first because it lies behind
    for (let j = 0; j < 8; j++) { const k = 13 - Math.max(0, j - 3) * 1.6; rect(c, MID - 30 - k, BASE - 13 + j, k * 2, 1, j < 2 ? '#e0b27a' : j < 4 ? '#5d3018' : '#a8482c'); }
    rect(c, MID - 38, BASE - 11, 16, 2, '#6b4226'); rect(c, MID - 32, BASE - 12, 2, 4, '#c99560');
  }
  for (const [x, b] of [[MID - 6, y + 12], [MID + 5, y + 12], [MID - (wide >> 1), BASE - 2], [MID + (wide >> 1) - 2, BASE - 2]]) { rect(c, x, b - 6, 2, 9, '#6b4226'); rect(c, x - 1, b + 3, 4, 1, '#a9e2ea'); }
  const plank = (x: number, b: number, w: number, h: number): void => { rect(c, x, b, w, h, '#c99560'); for (let j = 0; j < h; j += 3) { rect(c, x, b + j, w, 1, '#8a5a35'); rect(c, x, b + j + 1, w, 1, '#dba970'); } rect(c, x, b + h, w, 2, '#6b4226'); };
  plank(MID - 5, y, 11, len - 10);
  plank(MID - (wide >> 1), BASE - 13, wide, 10);
  // a rod that leans on its stand and swings when the mouse is near
  const tip = open ? -4 : 0;
  for (let i = 0; i < 20; i++) rect(c, MID + 4 + i * 0.55, BASE - 9 - i + (i > 14 ? tip * (i - 14) / -6 : 0), 1, 1, i < 5 ? '#3a2314' : '#8a4a2c');
  for (let i = 0; i < 12; i++) rect(c, MID + 15 + (open ? i * 0.3 : 0), BASE - 27 + i * 2 - tip, 1, 1, '#eef6f8');
  rect(c, MID + 14 + (open ? 3 : 0), BASE - 4, 3, 2, '#d8322a');
  if (level >= 2) { rect(c, MID - 13, BASE - 17, 9, 7, '#8a5a35'); rect(c, MID - 13, BASE - 17, 9, 1, '#dba970'); for (const x of [-11, -8, -6]) rect(c, MID + x, BASE - 16, 1, 6, '#c99560'); }
  if (level >= 3) { rect(c, MID - 9, y - 9, 2, 18, '#3a2314'); rect(c, MID - 11, y - 13, 6, 6, '#3a2314'); rect(c, MID - 10, y - 12, 4, 4, open ? '#fff0b8' : '#ffd873'); }
  if (level >= 4) { rect(c, MID - 13, BASE - 23, 8, 6, '#a8713f'); rect(c, MID - 13, BASE - 23, 8, 1, '#dba970'); for (const x of [-11, -8]) rect(c, MID + x, BASE - 22, 1, 5, '#6b4226'); }
  if (level >= 6) { rect(c, MID + 7, y + 2, 2, 17, '#6b4226'); for (let j = 0; j < 9; j++) for (let i = 0; i < 9 - j * 0.6; i++) if ((i + j) % 2) rect(c, MID + 9 + i, y + 4 + j, 1, 1, '#e8dfca'); }
  if (level >= 7) { rect(c, MID + 8, y - 14, 1, 17, '#3a2314'); rect(c, MID + 9, y - 14 + (open ? 1 : 0), 9, 6, '#ffd84a'); rect(c, MID + 11, y - 12 + (open ? 1 : 0), 4, 2, '#3f6a96'); }
  const up = level >= 7 ? 16 : level >= 3 ? 14 : 2;
  return { windows: level >= 3 ? [{ x: -10, y: y - 12 - BASE, w: 4, h: 4 }] : [], box: { x: level >= 5 ? -44 : -17, y: y - up - BASE, w: (level >= 5 ? 44 : 17) + 20, h: len + up + 2 } };
}

const PAINT: Record<BuildingId, (c: Ctx, level: number, open: boolean) => Paint> = { oak, farmhouse, silo, barn, market, toolshed, butcher, jetty, greenhouse, hives, coop: stable('coop'), cowbarn: stable('cowbarn'), goatshed: stable('goatshed'), fold: stable('fold'), pigpen: stable('pigpen') };
const cache = new Map<string, Building>();

/** A building at a level. `open` is how it looks with the mouse over it, `color` what somebody has painted it with. */
export function drawBuilding(id: BuildingId, level: number, open = false, color = 0): Building {
  const key = `${id}-${level}-${open}-${color}`;
  let b = cache.get(key);
  if (!b) {
    const { el, ctx } = canvas(SPRITE.w, SPRITE.h);
    const paint = PAINT[id](ctx, level, open), swap = level ? coatSwap(id, color) : undefined;
    cache.set(key, b = { el: swap ? recolor(el, swap) : el, outline: outline(el), ...paint });
  }
  return b;
}

function outline(of: HTMLCanvasElement): HTMLCanvasElement {
  const { el, ctx } = canvas(SPRITE.w, SPRITE.h);
  for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(of, x, y);
  ctx.globalCompositeOperation = 'source-in';
  rect(ctx, 0, 0, SPRITE.w, SPRITE.h, '#fff4d6');
  return el;
}

/** Wooden scaffold around a building that is being worked on. */
export function drawScaffold(w: number, h: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(w + 8, h + 4);
  const H = h + 4;
  for (const x of [1, w + 4]) {
    rect(c, x, 0, 3, H, '#c99560');
    rect(c, x + 2, 0, 1, H, '#8a5a35');
  }
  for (let y = H - 14; y > 2; y -= 15) {
    rect(c, 0, y, w + 8, 3, '#dba970');
    rect(c, 0, y + 2, w + 8, 1, '#8a5a35');
  }
  for (let i = 0; i < Math.min(w, H) - 4; i++) rect(c, 4 + (i * w) / Math.min(w, H), H - 2 - i, 2, 2, '#a8713f');
  return el;
}

/** One frame of the building as a picture for dialogs, cut to its size. */
export function buildingImage(id: BuildingId, level: number, color = 0): string {
  const { el, box } = drawBuilding(id, level, false, color);
  const { el: out, ctx } = canvas(box.w, box.h);
  ctx.drawImage(el, -(MID + box.x), -(BASE + box.y));
  return out.toDataURL();
}
