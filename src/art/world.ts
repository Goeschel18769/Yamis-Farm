import { TANKS_AT } from '../core/fish';
import { ORDERS_FARM, PLOTS_AT, PLOT_ORDER, UPGRADES, type BuildingId } from '../core/balance';
import { DOG_AT, type PenId } from '../core/animals';
import { WOODS_AT, type WildKind } from '../core/materials';
import { QUARRY } from '../core/rock';
import type { Season } from '../core/seasons';
import { BLOSSOM, dress } from './seasons';
import { GATE_X, GROUND, MEADOW, PEN_IDS, PLOT, SITES, TILE, WORLD, gateAt, plotPos } from './layout';
import { blob, canvas, random, rect, shade, type Ctx } from './pixel';
import { BARK, LEAVES } from './woods';

const LEAF = ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'];
const DEEP = ['#7fbf45', '#549838', '#376f2c', '#244f24'];
const FRUIT_LEAF = ['#a5d85c', '#74b544', '#4c9137', '#2f6a2b'];
const SHADOW = 'rgba(20,50,10,.28)';

function tree(c: Ctx, x: number, y: number, size = 1, colors = LEAF, fruit?: string): void {
  for (let j = -4; j <= 4; j++) {
    const w = Math.round(Math.sqrt(1 - (j / 4.5) ** 2) * 12 * size);
    rect(c, x - w + 4, y + j, w * 2, 1, SHADOW);
  }
  rect(c, x - 2, y - 8, 5, 9, '#6b4226');
  rect(c, x - 2, y - 8, 2, 9, '#8a5a35');
  const r = Math.round(12 * size);
  blob(c, x, y - 17, r, r, colors, x * 7 + y);
  if (fruit) for (const [i, j] of [[-6, -20], [3, -23], [6, -14], [-3, -13], [0, -18]]) {
    rect(c, x + i, y + j, 2, 2, fruit);
    rect(c, x + i, y + j, 1, 1, '#fff0c0');
  }
}

/** A slim white one, as they grow in the woods. */
function birch(c: Ctx, x: number, y: number): void {
  for (let j = -2; j <= 2; j++) rect(c, x - 6 + Math.abs(j), y + j, 16 - Math.abs(j) * 2, 1, SHADOW);
  rect(c, x - 1, y - 19, 3, 20, BARK.birch.light);
  rect(c, x + 1, y - 19, 1, 20, BARK.birch.dark);
  for (const [a, b] of [[-1, 4], [0, 8], [-1, 13]]) rect(c, x + a, y - b, 2, 1, BARK.birch.mark);
  blob(c, x, y - 26, 8, 8, LEAVES.birch, x * 5 + y);
  blob(c, x - 1, y - 18, 9, 5, LEAVES.birch, x * 3 + y);
}

/** Where the way into the woods begins, and the sign that shows it. */
export const WOODS = { x: 40, y: GROUND + 3 };
/** The sign, 26 by 30 pixels, with its post in the middle. */
export function drawSignpost(hot: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(28, 30), wood = hot ? '#e8bd84' : '#c99560';
  rect(c, 11, 27, 11, 2, SHADOW);
  rect(c, 13, 3, 3, 25, '#8a5a35');
  rect(c, 15, 3, 1, 25, '#6b4226');
  // an arrow to the left
  for (let i = 0; i < 27; i++) { const k = i < 6 ? 5 - i : 0; rect(c, i, 5 + k, 1, 12 - k * 2, i === 26 ? shade(wood, 0.6) : wood); rect(c, i, 5 + k, 1, 1, shade(wood, 1.15)); rect(c, i, 16 - k, 1, 1, shade(wood, 0.6)); }
  // with a birch on it
  rect(c, 14, 10, 1, 6, BARK.birch.light);
  rect(c, 14, 12, 1, 1, BARK.birch.mark);
  rect(c, 12, 7, 5, 4, '#4c9137');
  rect(c, 13, 6, 3, 3, '#7cc444');
  return el;
}

/** The hill behind the barn that is dug away: the middle of its foot. */
export const PIT = { x: 440, y: 86 };
/** How much of it can be clicked, measured from there. The way into the mine is in the front, on the right. */
export const PIT_BOX = { x: -48, y: -52, w: 96, h: 56 }, MINE_BOX = { x: 11, y: -26, w: 26, h: 30 };
/** The hill, 104 by 62 pixels, and the door of the mine in it. `hot` is the part with the mouse on it. */
export function drawPit(mine: boolean, hot?: 'quarry' | 'mine'): HTMLCanvasElement {
  const { el, ctx: c } = canvas(104, 62), r = random(23), foot = 56, pit = hot === 'quarry';
  rect(c, 6, foot, 95, 3, SHADOW);
  // layer by layer, and lower down it comes further out
  const layers = [[14, '#8a5a38', 22, 80], [24, '#b87a5c', 13, 86], [34, '#dcc07e', 9, 90], [foot, '#8d918c', 5, 98]] as const;
  for (let x = 1; x < 103; x++) {
    const k = (x - 50) / (x < 50 ? 48 : 52), top = Math.round(5 + Math.abs(k) ** 3 * 38 + Math.sin(x / 5) * 0.9 + (x > 60 && x < 74 ? 1.5 : 0)), grass = 4 + Math.round(r() * 2);
    for (let y = top; y < foot; y++) {
      const [, base, from, to] = layers.find(([low]) => y < low)!, spot = r(), rock = x >= from && x < to;
      rect(c, x, y, 1, 1, !rock || y < top + grass ? (y === top && Math.abs(k) < 0.8 ? '#a5d85c' : y > top + grass - 2 && rock ? '#4f9138' : spot < 0.2 ? '#64a43b' : '#74b544') : spot < 0.14 ? shade(base, 0.86) : spot < 0.22 ? shade(base, 1.02) : pit ? shade(base, 1.0001) : base);
    }
  }
  // joints between the stones, and holes where some were taken out
  for (let j = 0; j < 3; j++) { rect(c, 5, 41 + j * 6, 93, 1, 'rgba(43,25,15,.35)'); for (let i = 0; i < 10; i++) rect(c, 7 + i * 10 + (j % 2) * 5, 36 + j * 6, 1, 5, 'rgba(43,25,15,.35)'); }
  for (const [x, y, w, h] of [[13, 35, 15, 6], [18, 41, 10, 6], [43, 35, 10, 6], [58, 25, 12, 9], [52, 29, 6, 5], [66, 16, 13, 8], [60, 20, 6, 4]]) { const base = shade(layers.find(([low]) => y < low)![1], 0.62); rect(c, x, y, w, h, base); rect(c, x, y, w, 1, shade(base, 0.8)); for (let i = 0; i < 4; i++) rect(c, x + 1 + r() * (w - 4), y + 1 + r() * (h - 2), 3, 1, shade(base, 0.86)); }
  for (const [y, from, to] of [[24, 13, 86], [34, 5, 95]]) { rect(c, from, y, to - from, 1, pit ? '#fff4d6' : '#efe2c2'); rect(c, from, y - 1, to - from, 1, 'rgba(43,25,15,.45)'); rect(c, from, y + 1, to - from, 1, 'rgba(43,25,15,.2)'); }
  // a ladder, and what has come down
  for (let y = 14; y < foot; y++) for (const a of [0, 5]) rect(c, 30 + a - (y - 14) * 0.12, y, 1, 1, '#c99560');
  for (let y = 17; y < foot; y += 4) rect(c, 30 - (y - 14) * 0.12, y, 6, 1, '#8a5a35');
  for (const [x, s] of [[9, 6], [17, 4], [43, 5], [49, 4]]) { rect(c, x, foot - s + 1, s + 2, s, '#72776f'); rect(c, x, foot - s + 1, s + 1, s - 2, '#9a9f98'); rect(c, x + 1, foot - s, s - 1, 1, '#c3c8c0'); }
  if (!mine) return el;
  const x = 76, y = foot, lit = hot === 'mine';
  rect(c, x - 8, y - 18, 16, 18, '#17130f');
  if (lit) for (let j = 0; j < 7; j++) rect(c, x - 2 - j * 0.6, y - 13 + j * 2, 4 + j * 1.2, 2, `rgba(255,205,110,${0.5 - j * 0.05})`);
  for (const a of [-10, 7]) { rect(c, x + a, y - 20, 3, 21, lit ? '#a8713f' : '#8a5a35'); rect(c, x + a, y - 20, 1, 21, lit ? '#e8bd84' : '#c99560'); rect(c, x + a + 2, y - 20, 1, 21, '#5d3a22'); }
  rect(c, x - 13, y - 23, 26, 4, '#2b190f');
  rect(c, x - 12, y - 22, 24, 2, lit ? '#e8bd84' : '#c99560');
  rect(c, x - 2, y - 19, 4, 5, '#2b190f');
  rect(c, x - 1, y - 18, 2, 3, '#ffd873');
  // rails, with the cart on them
  for (let j = 0; j < 3; j++) rect(c, x - 6 - j, y - 1 + j * 2, 12 + j * 2, 1, '#6b4226');
  for (let j = 0; j < 7; j++) for (const s of [-1, 1]) rect(c, x + s * (3 + j * 0.5), y - 2 + j, 1, 1, '#c4ccd2');
  return el;
}

export const POND = { x: 128, y: 236 };
/** Half width and height of the pond, which appears with level 2 and grows. */
export function pondSize(level: number): { rx: number; ry: number } | undefined {
  if (level < 2) return undefined;
  const k = level < 3 ? 0 : level < 8 ? 1 : 2;
  return { rx: [18, 28, 44][k], ry: [11, 17, 30][k] };
}

function pond(c: Ctx, level: number, r: () => number): void {
  const size = pondSize(level);
  if (!size) return;
  const { rx, ry } = size;
  for (let j = -ry - 4; j <= ry + 4; j++) for (let i = -rx - 5; i <= rx + 5; i++) {
    const d = (i / rx) ** 2 + (j / ry) ** 2 + Math.sin(i / 6 + j / 4) * 0.06;
    if (d < 1.24) rect(c, POND.x + i, POND.y + j, 1, 1, d > 1.02 ? '#d9b877' : d > 0.97 ? '#b18f55' : d > 0.84 ? '#a9e2ea' : d > 0.5 ? '#5db6d3' : '#3d9ac4');
  }
  for (let i = 0; i < rx / 7; i++) {
    const x = POND.x - rx * 0.6 + r() * rx, y = POND.y + (r() - 0.4) * ry;
    rect(c, x, y, 7, 4, '#4c9137');
    rect(c, x + 1, y - 1, 5, 1, '#74b544');
    rect(c, x + 5, y, 2, 2, '#3d9ac4');
    if (i % 2) rect(c, x + 1, y - 2, 2, 2, '#f5a3c0');
  }
}

/** Fish ponds in a row below the big one. */
export const basins = (n: number): [number, number][] => Array.from({ length: n }, (_, i) => [POND.x - n * 11 + 2 + i * 22, POND.y + 39]);

/** A small fenced pasture, muddy for the pigs and full of flowers for the bees. */
function meadow(c: Ctx, id: PenId, r: () => number): void {
  const x = SITES[id].x + MEADOW.x, y = SITES[id].y + MEADOW.y, { w, h } = MEADOW;
  rect(c, x, y, w, h, id === 'hives' ? '#6fae42' : '#8ccb58');
  for (let i = 0; i < 90; i++) rect(c, x + r() * (w - 1), y + r() * (h - 3), 1, 2, r() < 0.5 ? '#74b544' : '#a5d85c');
  if (id === 'pigpen') for (let j = -7; j <= 7; j++) { const k = Math.sqrt(1 - (j / 7.5) ** 2) * 24; rect(c, x + 44 - k, y + 19 + j, k * 2, 1, j < -4 ? '#6b4a30' : '#8a6242'); }
  if (id === 'coop') for (let i = 0; i < 26; i++) rect(c, x + 6 + r() * 64, y + 6 + r() * 22, 2, 1, '#e8cc92');
  if (id === 'hives') for (let i = 0; i < 46; i++) { const a = x + 3 + r() * (w - 8), b = y + 8 + r() * (h - 14), col = ['#ffffff', '#ffe066', '#f5a3c0', '#a987e0'][i % 4]; rect(c, a, b, 3, 1, col); rect(c, a + 1, b - 1, 1, 3, col); }
  // fence
  const rail = (a: number, b: number, len: number): void => { rect(c, a, b, len, 1, '#e0b27a'); rect(c, a, b + 1, len, 1, '#8a5a35'); };
  for (const b of [y + h - 6, y + h - 3]) rail(x, b, w);
  for (const a of [x, x + w - 2]) { rect(c, a, y - 2, 2, h + 1, '#c99560'); rect(c, a + 1, y - 2, 1, h + 1, '#8a5a35'); }
  for (let a = x; a < x + w; a += 19) { rect(c, a, y + h - 8, 2, 8, '#c99560'); rect(c, a + 1, y + h - 8, 1, 8, '#8a5a35'); }
}

/** The land around the farm. The forest steps back with every farm level. */
export function drawWorld(level: number, sheds: Record<BuildingId, number>, season?: Season): HTMLCanvasElement {
  const { w: W, h: H } = WORLD;
  const { el, ctx: c } = canvas(W, H);
  const r = random(77);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(r() * list.length)];

  // meadow
  rect(c, 0, 0, W, H, '#74b544');
  for (let j = 0; j < H / 16; j++) for (let i = 0; i < W / 16; i++) if ((i * 5 + j * 3) % 7 < 3) rect(c, i * 16, j * 16, 16, 16, '#7bbd49');
  for (let i = 0; i < 2600; i++) rect(c, Math.floor(r() * W), Math.floor(r() * H), 1, r() < 0.5 ? 2 : 1, pick(['#64a43b', '#8fce5a']));
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(r() * W), y = Math.floor(r() * H), col = pick(['#ffffff', '#ffe066', '#f5a3c0']);
    rect(c, x, y - 1, 1, 3, col);
    rect(c, x - 1, y, 3, 1, col);
    rect(c, x, y, 1, 1, '#f0a020');
  }

  // paths
  const shedOpen = level >= WOODS_AT || sheds.toolshed > 0;
  // The street leads on into the woods.
  const west = SITES.market.x - (level >= ORDERS_FARM ? 72 : 30), from = level >= WOODS_AT ? 0 : west, to = level >= 4 ? SITES.butcher.x + 30 : shedOpen ? SITES.toolshed.x + 30 : SITES.silo.x + 22;
  const pens = PEN_IDS.filter((id) => level >= UPGRADES[id][0].farm);
  const paths: [number, number, number, number][] = [[from, GROUND + 6, to - from, 11], [SITES.farmhouse.x - 5, GROUND - 2, 11, 10], [SITES.barn.x - 5, GROUND - 2, 11, 10]];
  if (level >= 2) paths.push([POND.x + 6, GROUND + 6, 11, POND.y - GROUND - 8 - (pondSize(level)?.ry ?? 0)]);
  // between barn and silo to the quarry
  if (level >= QUARRY.level) paths.push([429, PIT.y + 2, 9, GROUND + 6 - PIT.y], [PIT.x - 34, PIT.y, 72, 7]);
  if (pens.length) paths.push([GATE_X - 5, GROUND + 6, 10, gateAt(level) - GROUND - 6 - (level < DOG_AT ? 24 : 0)]);
  for (const [x, y, w, h] of paths) rect(c, x - 1, y - 1, w + 2, h + 2, '#a9844f');
  for (const [x, y, w, h] of paths) {
    rect(c, x, y, w, h, '#d9b877');
    for (let i = 0; i < (w * h) / 14; i++) rect(c, x + Math.floor(r() * (w - 2)), y + Math.floor(r() * h), 2, 1, pick(['#c6a263', '#e8cc92']));
  }
  // the trodden circle around the oak
  for (let j = -9; j <= 9; j++) {
    const w = Math.round(Math.sqrt(1 - (j / 9.5) ** 2) * (30 + level));
    rect(c, SITES.oak.x - w - 1, GROUND + 2 + j, w * 2 + 2, 1, j < -7 ? '#a9844f' : '#d9b877');
    rect(c, SITES.oak.x - w * r(), GROUND + 2 + j, 2, 1, '#c6a263');
    rect(c, SITES.oak.x + w * r() * 0.9, GROUND + 2 + j, 2, 1, '#e8cc92');
  }
  pond(c, level, r);
  basins(TANKS_AT[sheds.jetty]).forEach(([x, y]) => { rect(c, x - 1, y - 1, 20, 12, '#72776f'); rect(c, x - 1, y - 1, 20, 2, '#c3c8c0'); rect(c, x + 1, y + 1, 16, 8, '#3d9ac4'); rect(c, x + 1, y + 1, 16, 1, '#2a76a3'); rect(c, x + 4, y + 4, 4, 1, '#a9e2ea'); rect(c, x + 10, y + 6, 4, 2, ['#f0803a', '#8fce4e', '#fff4e0', '#f0803a'][x % 4]); });
  for (const id of pens) if (sheds[id]) meadow(c, id, r);

  // things that make the farm feel lived in
  const bed = (x: number, y: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      rect(c, x + i * 5, y + 1, 3, 2, '#4c9137');
      rect(c, x + i * 5, y - 1, 3, 2, ['#f5a3c0', '#ffe066', '#ffffff', '#e8344a'][i % 4]);
    }
  };
  if (level >= 2) bed(SITES.farmhouse.x - 34, GROUND + 1, 4);
  if (level >= 4) bed(SITES.farmhouse.x + 15, GROUND + 1, 4);
  if (level >= 3) {
    // well
    const x = 172, y = 196;
    rect(c, x + 3, y + 11, 16, 3, SHADOW);
    rect(c, x, y, 16, 12, '#9a9f98');
    rect(c, x, y, 16, 3, '#c3c8c0');
    rect(c, x + 2, y + 1, 12, 2, '#2f83b2');
    for (const o of [4, 9]) rect(c, x, y + o, 16, 1, '#72776f');
    rect(c, x, y - 12, 2, 12, '#6b4226');
    rect(c, x + 14, y - 12, 2, 12, '#6b4226');
    for (let j = 0; j < 6; j++) rect(c, x - 2 + j, y - 13 - j, 20 - j * 2, 1, '#d4553a');
  }
  if (level >= 5) {
    // scarecrow next to the field
    const x = 178, y = 274;
    rect(c, x + 2, y + 23, 10, 2, SHADOW);
    rect(c, x + 3, y, 2, 24, '#6b4226');
    rect(c, x - 5, y + 8, 18, 2, '#8a5a35');
    rect(c, x, y + 7, 8, 9, '#b3261e');
    rect(c, x + 1, y, 6, 6, '#e8cc92');
    rect(c, x - 1, y - 1, 10, 2, '#c9982c');
    rect(c, x + 1, y - 4, 6, 3, '#dcb14a');
  }
  if (level >= 9) for (const x of [SITES.market.x - 74, SITES.market.x + 38, SITES.toolshed.x + 36]) {
    rect(c, x, GROUND - 14, 1, 16, '#3a2314');
    rect(c, x - 2, GROUND - 19, 5, 6, '#3a2314');
    rect(c, x - 1, GROUND - 18, 3, 4, '#ffd873');
  }
  if (level >= 10) for (let x = west; x < to - 15; x += 20) bed(x, GROUND + 20, 4);

  // shadows of the buildings
  const widths: Record<BuildingId, number> = { oak: 0, jetty: 0, greenhouse: sheds.greenhouse ? 42 + sheds.greenhouse * 13 : 0, barn: 34 + Math.round(sheds.barn * 2.4), market: 38 + sheds.market * 5, farmhouse: sheds.farmhouse < 3 ? 40 : sheds.farmhouse < 5 ? 52 : sheds.farmhouse < 8 ? 64 : 86, silo: sheds.silo < 5 ? 26 : sheds.silo < 8 ? 42 : 58, toolshed: shedOpen ? 34 + sheds.toolshed * 4 : 0, butcher: level >= 4 ? 40 + sheds.butcher * 5 : 0, ...Object.fromEntries(PEN_IDS.map((id) => [id, sheds[id] && id !== 'hives' ? 30 + sheds[id] * 2 : 0])) as Record<PenId, number> };
  for (const id of Object.keys(SITES) as BuildingId[]) if (widths[id]) rect(c, SITES[id].x - (widths[id] >> 1) + 3, SITES[id].y - 1, widths[id] + 3, 4, SHADOW);

  // stepping stones to the greenhouse
  if (sheds.greenhouse) for (let i = 0; i < 9; i++) { const x = SITES.greenhouse.x - 4 + ((i * 5) % 7), y = SITES.greenhouse.y + 4 + i * 6; rect(c, x, y, 8, 4, '#9a9f98'); rect(c, x, y, 7, 2, '#c3c8c0'); }

  // forest, drawn from back to front with a clearing in the middle
  const kinds = ([[LEAF, 1], [DEEP, 1.1], [LEAF, 0.9], [DEEP, 0.95], [BLOSSOM, 0.95]] as [string[], number][]).map(([colors, size]) => {
    const t = canvas(40, 44);
    tree(t.ctx, 17, 38, size, colors);
    return t.el;
  });
  const keep: [number, number, number, number][] = [[west - 6, GROUND - 52, to - west + 12, 76]];
  if (level >= WOODS_AT) keep.push([0, GROUND + 6, west, 12]);
  if (level >= QUARRY.level) keep.push([PIT.x - 46, PIT.y - 46, 92, GROUND - PIT.y]);
  for (const p of PLOT_ORDER.slice(0, PLOTS_AT[level])) {
    const { x, y } = plotPos(p);
    keep.push([x - 8, y - 6, PLOT.w + 16, PLOT.h + 14]);
  }
  const size = pondSize(level);
  if (size) keep.push([POND.x - size.rx - 8, GROUND, size.rx * 2 + 16, POND.y + size.ry + 8 - GROUND]);
  if (level >= 3) keep.push([168, 178, 24, 34]);
  if (level >= 5) keep.push([166, 268, 30, 34]);
  if (level >= UPGRADES.greenhouse[0].farm) keep.push([58, 282, 104, 74]);
  if (level >= 7) keep.push([198, 362, 236, 36]);
  if (level >= DOG_AT) keep.push([GATE_X - 20, gateAt(level) - 24, 40, 30]);
  for (const id of pens) keep.push([SITES[id].x + MEADOW.x, SITES[id].y - 30, MEADOW.w, MEADOW.h + 36]);
  const cleared = (x: number, y: number): boolean =>
    ((x - 312) / (112 + level * 20)) ** 2 + ((y - 178) / (70 + level * 17)) ** 2 < 1 || keep.some(([a, b, w, h]) => x > a - 12 && x < a + w + 10 && y > b - 2 && y - 32 < b + h);
  for (let y = 6, row = 0; y < H + 34; y += 11, row++) for (let x = -6 + (row % 2) * 8; x < W + 12; x += 16) {
    const i = x + Math.floor(r() * 7), j = y + Math.floor(r() * 5), kind = Math.floor(r() * 4);
    // In spring a few trees are in bloom.
    if (!cleared(i, j)) c.drawImage(kinds[season === 0 && (i * 7 + j * 3) % 8 === 0 ? 4 : kind], i - 17, j - 38);
  }
  if (level >= WOODS_AT) for (const [x, y] of [[9, GROUND + 1], [25, GROUND - 3], [55, GROUND - 1], [14, GROUND + 53], [33, GROUND + 57], [50, GROUND + 52]]) birch(c, x, y);
  // orchard
  if (level >= 7) for (let k = 0; k < (level >= 8 ? 6 : 3); k++) tree(c, 222 + k * 38, 394, 0.95, season === 0 ? BLOSSOM : FRUIT_LEAF, season === 0 || season === 3 ? undefined : ['#e23b2a', '#f4d92f', '#c81f3a', '#f0801f', '#e23b2a', '#f4d92f'][k]);
  return dress(el, season);
}

/** The part of the world the camera may show. It opens up as the farm grows. */
export function viewAt(level: number): { x: number; y: number; w: number; h: number } {
  // The pastures lie on the right, jetty and order board on the left. The view opens for all of them when they come, wide enough to see them at once.
  const wide = level >= 2, n = Math.max(3, level), x = wide ? 8 - Math.min(8, n) : 43, h = Math.min(WORLD.h, wide ? 360 + (n - 3) * 9 : 303);
  const w = Math.min(WORLD.w, wide ? 645 + (n - 3) * 5 : 580) - x;
  return { x, y: Math.min(Math.max(0, 176 - h / 2), WORLD.h - h), w, h };
}

export function drawSoil(): HTMLCanvasElement {
  const { el, ctx } = canvas(TILE, TILE);
  rect(ctx, 0, 0, TILE, TILE, '#5b8a35');
  rect(ctx, 0, 0, TILE - 1, TILE - 1, '#7a4b2c');
  for (let j = 2; j < TILE - 1; j += 5) {
    rect(ctx, 0, j, TILE - 1, 2, '#643b22');
    if (j + 2 < TILE - 1) rect(ctx, 0, j + 2, TILE - 1, 1, '#8f5b38');
  }
  return el;
}

/** A tile of your own land that still has to be cleared. */
export function drawWildTile(kind: WildKind, variant: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(TILE, TILE), r = random(900 + variant * 17);
  rect(c, 0, 0, TILE, TILE, '#5f9c37');
  for (let i = 0; i < 20; i++) rect(c, r() * TILE, r() * (TILE - 3), 1, 3, r() < 0.5 ? '#4d8a2e' : '#7bb84a');
  const x = 4 + variant, y = 7;
  rect(c, x + 1, y + 7, 12, 2, SHADOW);
  if (kind === 'bush') blob(c, x + 5, y + 3, 6, 5, LEAF, variant + 3);
  else if (kind === 'rock') {
    rect(c, x + 1, y + 1, 10, 7, '#9a9f98'); rect(c, x + 3, y - 1, 6, 2, '#c3c8c0'); rect(c, x + 1, y + 1, 5, 2, '#c3c8c0'); rect(c, x + 8, y + 3, 3, 5, '#72776f'); rect(c, x + 1, y + 7, 10, 1, '#72776f');
  } else {
    rect(c, x + 1, y + 1, 9, 7, '#6b4226'); rect(c, x, y + 6, 11, 2, '#6b4226'); rect(c, x + 1, y + 1, 2, 6, '#8a5a35');
    rect(c, x + 1, y - 2, 9, 4, '#c99560'); rect(c, x + 3, y - 1, 5, 2, '#e3bb85'); rect(c, x + 5, y - 1, 1, 1, '#8a5a35');
  }
  return el;
}

/** Overgrown land that is not yours yet. Three variants for variety. */
export function drawWild(variant: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(PLOT.w, PLOT.h);
  const r = random(500 + variant * 31);
  rect(c, 0, 0, PLOT.w, PLOT.h, '#5f9c37');
  for (let i = 0; i < 110; i++) {
    const x = Math.floor(r() * PLOT.w), y = Math.floor(r() * (PLOT.h - 3));
    rect(c, x, y, 1, 3, r() < 0.5 ? '#4d8a2e' : '#7bb84a');
  }
  const spot = (): [number, number] => [7 + Math.floor(r() * (PLOT.w - 18)), 8 + Math.floor(r() * (PLOT.h - 16))];
  for (let i = 0; i < 2; i++) {
    const [x, y] = spot();
    rect(c, x, y + 3, 9, 2, SHADOW);
    rect(c, x, y, 7, 4, '#9a9f98');
    rect(c, x + 1, y - 1, 4, 1, '#c3c8c0');
    rect(c, x + 5, y + 2, 2, 2, '#72776f');
  }
  const [bx, by] = spot();
  blob(c, bx, by, 6, 5, LEAF, variant + 3);
  const [sx, sy] = spot();
  rect(c, sx, sy, 7, 5, '#6b4226');
  rect(c, sx, sy - 1, 7, 3, '#c99560');
  rect(c, sx + 2, sy, 3, 1, '#8a5a35');
  return el;
}
