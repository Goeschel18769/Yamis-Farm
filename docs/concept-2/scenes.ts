import { SMALL, drawSmall } from '../../src/art/animals';
import { BASE, drawBuilding } from '../../src/art/buildings';
import { PLANT_H, PLANT_W, drawPlant } from '../../src/art/plants';
import { canvas, random, rect, type Ctx } from '../../src/art/pixel';
import { snowed } from '../../src/art/seasons';
import { crop } from '../../src/core/crops';
import { THINGS, picture } from './icons';
import {
  drawBoat, drawBridge, drawHall, drawHouse, drawLighthouse, drawMill, drawPuff, drawRails, drawRiver, drawRoad, drawSand, drawSea, drawStation, drawTrain, drawWheel, smallTree,
} from './land';
import { drawGrass, drawMeadow } from './parts';
import { drawForest, drawStump, drawTree, drawTrunk } from './trees';
import type { Thing } from './icons';

/** Still pictures for the plan: the four projects and the five kinds of weather. */
export const SCENE = { w: 148, h: 84 };
type Paint = (c: Ctx, w: number, h: number) => void;

const tree = (c: Ctx, kind: Parameters<typeof smallTree>[0], x: number, y: number, seed = 1): void => { c.drawImage(smallTree(kind, seed), x - 25, y - 58); };
const small = (c: Ctx, thing: Thing, x: number, y: number): void => { const img = picture(THINGS[thing]); if (img.complete && img.width) c.drawImage(img, x, y); else img.addEventListener('load', () => c.drawImage(img, x, y), { once: true }); };
const veil = (c: Ctx, w: number, h: number, color: string): void => { c.fillStyle = color; c.fillRect(0, 0, w, h); };
/** Heavy clouds along the upper edge. */
const clouds = (c: Ctx, w: number, y: number, dark: string): void => {
  const { el, ctx } = canvas(w, 46);
  for (let x = -20, k = 0; x < w; x += 19, k++) ctx.drawImage(drawPuff(k % 7), x, y - 12 + (k % 3) * 4);
  ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = dark; ctx.fillRect(0, 0, w, 46);
  c.drawImage(el, 0, 0);
};

/** The one that wins the autumn fair: fat ribs, light from the upper left. */
function giantPumpkin(c: Ctx, x: number, y: number): void {
  const RX = 18, RY = 13, RIBS = 7;
  for (let i = -RX; i <= RX; i += 3) rect(c, x + i, y + RY, 3, 1, 'rgba(60,40,20,.3)');
  for (let b = -RY; b <= RY; b++) {
    const half = RX * Math.sqrt(1 - ((b + 0.3) / (RY + 0.6)) ** 2);
    for (let a = -Math.floor(half); a <= Math.floor(half); a++) {
      const at = (Math.asin(a / (half + 0.4)) / Math.PI + 0.5) * RIBS, in01 = at - Math.floor(at), lit = -a / RX * 0.45 - b / RY * 0.75 + (0.5 - Math.abs(in01 - 0.42)) * 1.5;
      // the ribs bulge a little over the edge at the top
      if (b < -RY + 2 && in01 > 0.8) continue;
      rect(c, x + a, y + b, 1, 1, in01 < 0.1 ? '#a8480f' : lit > 1.15 ? '#ffc46a' : lit > 0.7 ? '#ff9a35' : lit > 0.05 ? '#f07a1c' : '#cc5c10');
    }
  }
  for (const [a, b, m, n, col] of [[-2, -17, 4, 5, '#3f7a2c'], [-1, -19, 4, 3, '#4f9138'], [-2, -17, 1, 5, '#6fae48'], [-9, -14, 6, 2, '#5fae3c'], [-11, -13, 4, 2, '#3f7a2c'], [4, -14, 6, 2, '#4f9138']] as const) rect(c, x + a, y + b, m, n, col);
  // and the rosette
  rect(c, x + 6, y - 2, 5, 5, '#d8432f'); rect(c, x + 7, y - 3, 3, 7, '#d8432f'); rect(c, x + 5, y - 1, 7, 3, '#d8432f'); rect(c, x + 7, y - 1, 3, 3, '#ffe08a'); rect(c, x + 6, y + 4, 2, 4, '#b3301f'); rect(c, x + 9, y + 4, 2, 4, '#b3301f');
}

export const PICTURES: Record<string, Paint> = {
  'Brücke': (c, w, h) => {
    drawGrass(c, w, h, 3);
    drawRoad(c, [[-6, 50], [50, 46], [100, 46], [w + 6, 40]], 6);
    drawRiver(c, [[88, -8, 15], [76, 24, 16], [74, 50, 17], [84, h + 8, 18]]);
    drawBridge(c, 75, 46, 56, false);
    tree(c, 'round', 14, 34, 2); tree(c, 'oak', 36, 82, 3); tree(c, 'birch', 112, 80, 1);
    drawHouse(c, 128, 34, '#c8503a', 30, 16);
  },
  'Wassermühle': (c, w, h) => {
    drawGrass(c, w, h, 8);
    drawRiver(c, [[118, -8, 13], [104, 26, 14], [100, 50, 15], [112, h + 8, 16]]);
    drawRoad(c, [[-6, 72], [40, 68], [66, 60]], 5);
    tree(c, 'pine', 18, 52, 2); tree(c, 'deep', 40, 46, 4); tree(c, 'round', 136, 40, 3);
    drawMill(c, 68, 58); drawWheel(c, 90, 50, 0.3);
    for (const [x, y] of [[30, 76], [38, 78], [34, 73]]) { rect(c, x, y - 5, 7, 7, '#a8713f'); rect(c, x, y - 5, 7, 2, '#fff4e0'); rect(c, x + 2, y - 7, 3, 2, '#e8d8b8'); }
  },
  'Leuchtturm': (c, w, h) => {
    drawGrass(c, w, h, 5); drawSand(c, w, 26); drawSea(c, w, h, 26);
    for (let y = 0; y < h; y++) rect(c, 0, y, w, 1, `rgba(20,24,70,${0.5 - y / 300})`);
    const x = 106, y = 74;
    c.fillStyle = 'rgba(255,240,170,.34)'; c.beginPath(); c.moveTo(x, y - 55); c.lineTo(-6, 14); c.lineTo(-6, 48); c.fill();
    drawLighthouse(c, x, y, true); drawBoat(c, 34, 66);
    for (const [a, b] of [[62, 60], [16, 76], [70, 78], [134, 62]]) rect(c, a, b, 7, 1, '#a9d8ee');
  },
  'Bahnhof': (c, w, h) => {
    drawGrass(c, w, h, 11);
    tree(c, 'round', 14, 44, 1); tree(c, 'deep', 134, 42, 2); tree(c, 'pine', 118, 36, 3);
    drawRoad(c, [[60, -6], [62, 24], [70, 50]], 5);
    drawStation(c, 70, 52); drawRails(c, -4, w + 4, 62); drawTrain(c, 26, 65, 0);
    for (const [x, y, s] of [[36, 36, 5], [42, 30, 7], [50, 23, 8]]) rect(c, x, y, s, s - 1, 'rgba(255,255,255,.8)');
  },
  rain: (c, w, h) => {
    drawMeadow(c, w, h, 46, 4); veil(c, w, h, 'rgba(36,58,96,.42)'); clouds(c, w, 8, 'rgba(52,70,98,.62)');
    rect(c, 0, 62, w, 16, '#4d2e18'); for (let x = 2; x < w; x += 7) rect(c, x, 64 + (x % 3), 4, 1, '#6b4226');
    for (let i = 0; i < 7; i++) c.drawImage(drawPlant(crop(['tomato', 'corn', 'carrot'][i % 3]), 3), 10 + i * 20 - PLANT_W / 2, 74 - PLANT_H);
    for (const [x, l] of [[24, 16], [92, 22]]) { rect(c, x, 79, l, 3, '#5db6d3'); rect(c, x + 3, 79, l - 9, 1, '#c4eef4'); }
    const r = random(6); for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h; for (let k = 0; k < 4; k++) rect(c, x - k * 0.4, y + k, 1, 1, '#cfeaf6'); }
  },
  fog: (c, w, h) => {
    drawForest(c, w, h, 62, 7);
    for (const [x, s] of [[26, 2], [116, 4]] as const) { const t = drawTree('oak', s); c.drawImage(t.el, x - t.x, 70 - t.y); }
    for (const [t, x, y] of [['Porcini', 46, 64], ['Chanterelle', 62, 68], ['Porcini', 76, 62], ['Chanterelle', 92, 69], ['Morel', 34, 71]] as const) small(c, t, x, y);
    for (const [y, k, a] of [[22, 7, 0.42], [36, 9, 0.5], [50, 7, 0.4]]) for (let x = 0; x < w; x++) { const d = Math.sin(x / 13 + y) * 3; rect(c, x, y + d, 1, k + Math.sin(x / 7 + y) * 2, `rgba(244,248,244,${a})`); }
  },
  storm: (c, w, h) => {
    drawMeadow(c, w, h, 50, 12); veil(c, w, h, 'rgba(40,44,82,.38)'); clouds(c, w, 8, 'rgba(48,50,84,.66)');
    c.fillStyle = '#fff0a8'; for (let i = 0, x = 108; i < 30; i++) { x += i > 11 && i < 15 ? 2 : -0.8; c.fillRect(Math.round(x), 14 + i, i < 20 ? 3 : 2, 1); }
    const hut = drawBuilding('farmhouse', 2); c.drawImage(hut.el, 36 - 66, 70 - BASE);
    drawStump(c, 118, 68, 'birch'); c.save(); c.translate(136, 74); c.rotate(Math.PI); c.drawImage(drawTrunk('birch', 62), 0, 0); c.restore();
    for (const [x, y] of [[72, 78], [82, 80], [76, 75]]) small(c, 'Log', x, y - 6);
    for (const [x, y, l] of [[60, 38, 26], [14, 26, 20], [96, 50, 22], [70, 58, 16]]) rect(c, x, y, l, 1, 'rgba(255,255,255,.7)');
    const r = random(4); for (let i = 0; i < 16; i++) rect(c, 60 + r() * 86, 24 + r() * 40, 2, 1, ['#92cc4e', '#64a438'][i % 2]);
  },
  sun: (c, w, h) => {
    drawGrass(c, w, h, 2); drawSand(c, w, 12); rect(c, 0, 26, w, 40, '#f0dca4'); drawSea(c, w, h, 46);
    const r = random(8); for (let i = 0; i < 46; i++) rect(c, r() * w, 16 + r() * 42, 2, 1, r() < 0.5 ? '#dcc48c' : '#fff0c4');
    for (const [x, y] of [[14, 24], [48, 28], [84, 23]]) { rect(c, x - 1, y - 1, 30, 16, '#c9ae78'); rect(c, x, y, 28, 14, '#a9e2ea'); rect(c, x, y, 28, 2, '#7fd0de'); for (let k = 0; k < 16; k++) rect(c, x + 2 + r() * 24, y + 3 + r() * 9, 3, 2, '#ffffff'); }
    small(c, 'Salt', 122, 25); small(c, 'Salt', 131, 29); small(c, 'Clam', 118, 42);
    c.fillStyle = 'rgba(255,220,90,.22)'; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 5; k++) { c.fillStyle = 'rgba(255,250,200,.2)'; c.beginPath(); c.moveTo(w, 0); c.lineTo(w - 40 - k * 34, h); c.lineTo(w - 24 - k * 34, h); c.fill(); }
  },
  snow: (c, w, h) => {
    drawMeadow(c, w, h, 40, 6); veil(c, w, 40, 'rgba(210,226,244,.55)');
    rect(c, 0, 36, w, h, '#f4f8fc'); for (let x = 0; x < w; x++) rect(c, x, 34 + Math.sin(x / 17) * 2, 1, 4, '#f4f8fc');
    const r = random(5); for (let i = 0; i < 60; i++) rect(c, r() * w, 42 + r() * 42, 4, 1, '#dbe6f0');
    for (const [x, y, s] of [[18, 52, 1], [44, 46, 3], [130, 50, 2]] as const) c.drawImage(snowed(smallTree('pine', s), 58), x - 25, y - 58);
    // tracks that lead to a store of nuts
    for (let k = 0; k < 15; k++) { const x = 10 + k * 7, y = 78 - Math.sin(k / 3.4) * 7 - k * 0.5; rect(c, x, y, 2, 2, '#9fb6cc'); rect(c, x + 3, y - 3, 2, 2, '#9fb6cc'); }
    rect(c, 116, 66, 16, 8, '#8a5a38'); rect(c, 118, 68, 12, 4, '#4d2e18'); small(c, 'Hazelnut', 114, 60); small(c, 'Hazelnut', 122, 62); small(c, 'Pine Nut', 128, 58);
    for (let i = 0; i < 40; i++) rect(c, r() * w, r() * h, 1, 1, i % 2 ? '#ffffff' : '#cfe0ee');
  },
  fair: (c, w, h) => {
    drawMeadow(c, w, h, 58, 15); drawHall(c, 74, 72); drawHouse(c, 24, 70, '#c98a2e'); drawHouse(c, 126, 70, '#5b8f4a');
    rect(c, 0, 72, w, h - 72, '#d8bd88'); const r = random(9); for (let i = 0; i < 70; i++) rect(c, r() * w, 73 + r() * 22, 3, 1, r() < 0.5 ? '#c4a56e' : '#e8d3a4');
    // bunting, stalls, and a giant pumpkin
    for (const [a, b, y] of [[0, 62, 36], [86, 148, 36]]) for (let x = a; x < b; x += 1) { const s = Math.round(y + Math.sin(((x - a) / (b - a)) * Math.PI) * 7); rect(c, x, s, 1, 1, '#3a2314'); if (x % 8 < 5) rect(c, x, s + 1, 1, 5 - Math.abs((x % 8) - 2) * 2 + 1, ['#d8432f', '#f7c93a', '#3f8fc8', '#5fae3c'][Math.floor(x / 8) % 4]); }
    for (const [x, col] of [[25, '#d8432f'], [98, '#3f8fc8']] as const) {
      rect(c, x, 82, 26, 9, '#a8713f'); rect(c, x, 82, 26, 2, '#dba970'); rect(c, x, 90, 26, 1, '#7d5030');
      for (const a of [x + 1, x + 24]) rect(c, a, 72, 1, 10, '#6b4226');
      for (let i = 0; i < 28; i += 4) { rect(c, x - 1 + i, 67, 4, 5, i % 8 ? '#fff8f0' : col); rect(c, x + i, 72, 2, 1, i % 8 ? '#fff8f0' : col); }
    }
    small(c, 'Barrel', 27, 74); small(c, 'Sweater', 39, 74); small(c, 'Pot', 100, 74); small(c, 'Candle', 112, 73);
    giantPumpkin(c, 74, 80);
    for (const [k, x, y] of [[0, 14, 94], [1, 136, 94]] as const) c.drawImage(drawSmall('fold', k, false, 0), x - SMALL.w / 2, y - SMALL.h);
  },
};

/** One of the pictures as an element of the page. */
export function scene(id: string, label: string): HTMLCanvasElement {
  const h = id === 'fair' ? 96 : SCENE.h, { el, ctx } = canvas(SCENE.w, h);
  ctx.imageSmoothingEnabled = false;
  PICTURES[id](ctx, SCENE.w, h);
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', label);
  return el;
}
