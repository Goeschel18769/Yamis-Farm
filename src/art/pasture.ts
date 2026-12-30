import type { GrazerId } from '../core/animals';
import { GATE, type Meadow, type ThingKind } from '../core/flock';
import { STABLE } from './buildings';
import { coatSwap } from './coats';
import { blob, canvas, random, recolor, rect, shade, type Ctx } from './pixel';

const SHADOW = 'rgba(20,50,10,.28)', DIRT = ['#d9b877', '#d2b06e', '#c6a263', '#b8935f'];
const HEDGE = ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], DEEP = ['#7fbf45', '#549838', '#376f2c', '#244f24'];
const FLOWERS = ['#ffffff', '#ffe066', '#f5a3c0', '#a987e0'];

/** Everything that lies on the ground: grass, the way from the stable to the gate, flowers on the pasture, and a hedge at the top. */
export function drawPasture(h: number, m: Meadow, seed: number): HTMLCanvasElement {
  const { w, tall, fence, mid, top, low, house } = m, { el, ctx: c } = canvas(w, h), r = random(seed * 31 + 7);
  rect(c, 0, 0, w, h, '#74b544');
  const [px, py, pw, ph] = tall ? [0, 0, w, fence] : [fence, 0, w - fence, h];
  rect(c, px, py, pw, ph, '#80c24b');
  const rich = (x: number, y: number): boolean => (tall ? y < fence : x > fence);
  // big soft spots first, then blades of grass
  for (let i = 0; i < (w * h) / 900; i++) { const x = r() * w, y = r() * h, a = 9 + r() * 16; c.fillStyle = r() < 0.5 ? 'rgba(150,214,92,.2)' : 'rgba(60,120,40,.13)'; for (let j = -4; j <= 4; j++) { const b = a * Math.sqrt(1 - (j / 5) ** 2); c.fillRect(Math.round(x - b), Math.round(y + j), Math.round(b * 2), 1); } }
  for (let i = 0; i < (w * h) / 46; i++) {
    const x = Math.floor(r() * w), y = Math.floor(r() * h), lush = rich(x, y), light = r() < 0.55;
    rect(c, x, y, 1, lush ? 3 : 2, light ? (lush ? '#a2de66' : '#92cf58') : lush ? '#62a63a' : '#5d9c37');
    if (r() < 0.4) rect(c, x + 1, y + 1, 1, lush ? 2 : 1, light ? '#8fd056' : '#549433');
  }
  // the way they walk every day
  const gate = tall ? { x: mid, y: fence } : { x: fence, y: mid }, door = { x: house.x + house.w * 0.55, y: house.y + house.h + 5 };
  const n = Math.ceil(Math.hypot(gate.x - door.x, gate.y - door.y) / 6);
  for (let i = 0; i <= n + 3; i++) {
    const k = i / n, bend = Math.sin(k * Math.PI) * (tall ? 9 : -7), x = door.x + (gate.x - door.x) * k + (tall ? bend : 0), y = door.y + (gate.y - door.y) * k + (tall ? 0 : bend);
    blob(c, Math.round(x + (r() - 0.5) * 4), Math.round(y + (r() - 0.5) * 3), 8, 4, DIRT, seed + i);
  }
  for (let i = 0; i < 7; i++) blob(c, Math.round(gate.x + (tall ? (i - 3) * 6 : (r() - 0.5) * 8)), Math.round(gate.y + (tall ? (r() - 0.5) * 6 : (i - 3) * 5)), 8, 5, [DIRT[0], DIRT[0], DIRT[1], DIRT[1]], seed + 40 + i);
  // flowers, most of them on the pasture
  for (let i = 0; i < (w * h) / 420; i++) {
    const x = 6 + Math.floor(r() * (w - 12)), y = top + 6 + Math.floor(r() * (h - top - 10));
    if (!rich(x, y) && r() < 0.75) continue;
    const color = FLOWERS[Math.floor(r() * FLOWERS.length)];
    rect(c, x + 1, y + 2, 1, 3, '#4c8f33');
    rect(c, x, y, 3, 2, color); rect(c, x + 1, y, 1, 1, '#fff4c0');
  }
  // water for whoever is out
  const tx = tall ? w - 30 : w - 24, ty = tall ? top + 14 : low - 12;
  rect(c, tx - 14, ty + 5, 31, 2, SHADOW); rect(c, tx - 14, ty - 5, 30, 10, '#5d3a22'); rect(c, tx - 13, ty - 4, 28, 4, '#5db6d3'); rect(c, tx - 13, ty - 4, 12, 1, '#c4eef4'); rect(c, tx - 13, ty, 28, 4, '#a8713f'); rect(c, tx - 13, ty, 28, 1, '#c99560');
  // a hedge with trees behind it, up to the edge of the picture
  rect(c, 0, top + 2, w, 3, 'rgba(20,50,10,.2)');
  if (top > 24) rect(c, 0, 0, w, top - 22, DEEP[2]);
  for (let y = -6, k = 0; y < top - 26; y += 13, k++) for (let x = -10 + (k % 2) * 12; x < w + 12; x += 24) blob(c, x + Math.floor(r() * 8), y + Math.floor(r() * 5), 15, 13, DEEP, x + y * 7 + seed + 200);
  for (let x = -6; x < w + 10; x += 22) blob(c, x + Math.floor(r() * 8), top - 13 - Math.floor(r() * 6), 13, 12, DEEP, x + seed + 60);
  for (let x = -4; x < w + 10; x += 13) blob(c, x + Math.floor(r() * 4), top - 4 + Math.floor(r() * 4), 10, 8, HEDGE, x + seed + 90);
  return el;
}

const post = (c: Ctx, x: number, y: number, tall: number): void => {
  rect(c, x - 1, y, 6, 2, SHADOW);
  rect(c, x - 1, y - tall, 5, tall, '#5d3a22');
  rect(c, x, y - tall, 3, tall - 1, '#c99560');
  rect(c, x + 2, y - tall, 1, tall - 1, '#8a5a35');
  rect(c, x - 1, y - tall - 1, 5, 2, '#dba970');
};

/** The fence. Between its two big posts is the gate, which goes shut behind the last one. */
export function drawFence(c: Ctx, h: number, m: Meadow, shut: boolean): void {
  const { w, tall, fence, mid, top } = m, rail = (x: number, y: number, len: number): void => {
    if (len <= 0) return;
    if (tall) { rect(c, x, y, len, 2, '#dba970'); rect(c, x, y + 2, len, 1, '#8a5a35'); } else { rect(c, y, x, 1, len, '#dba970'); rect(c, y + 1, x, 1, len, '#a8713f'); }
  };
  if (tall) {
    for (const [a, b] of [[-4, mid - GATE - 3], [mid + GATE + 3, w + 4]]) {
      for (const y of [fence - 9, fence - 5]) rail(a, y, b - a);
      for (let x = a === -4 ? b - 20 : a + 20; x > -4 && x < w; x += a === -4 ? -20 : 20) post(c, x - 1, fence, 11);
    }
    const a = mid - GATE - 3, b = mid + GATE;
    if (shut) { for (const y of [fence - 10, fence - 5]) rail(a + 3, y, b - a - 3); for (let k = 0; k < b - a - 4; k++) rect(c, a + 4 + k, fence - 9 + Math.round((k / (b - a)) * 6), 1, 2, '#c99560'); } else {
      // open, towards the pasture
      for (let k = 0; k < 15; k++) for (const [y, color] of [[-10, '#dba970'], [-5, '#c99560']] as const) rect(c, a - 1 - Math.round(k * 0.35), fence + y - k, 2, 1, color);
      rect(c, a - 7, fence - 28, 2, 12, '#a8713f');
    }
    for (const x of [a, b]) post(c, x, fence + 1, 16);
    return;
  }
  for (const [a, b] of [[top - 2, mid - GATE - 1], [mid + GATE + 5, h + 6]]) {
    for (const x of [fence, fence + 2]) rail(a, x, b - a - 5);
    for (let y = a < mid ? b - 18 : a + 18; y > a && y < b; y += a < mid ? -18 : 18) post(c, fence, y, 11);
  }
  const a = mid - GATE, b = mid + GATE + 5;
  if (shut) { for (const x of [fence, fence + 2]) rail(a - 8, x, b - a); for (let y = a; y < b - 8; y += 9) rect(c, fence - 1, y - 6, 5, 2, '#c99560'); } else {
    for (const y of [-9, -4]) { rect(c, fence + 4, a + y, 26, 2, '#dba970'); rect(c, fence + 4, a + y + 2, 26, 1, '#8a5a35'); }
    rect(c, fence + 28, a - 11, 2, 12, '#a8713f'); rect(c, fence + 5, a + 2, 26, 1, SHADOW);
  }
  for (const y of [a, b]) post(c, fence, y, 16);
}

/** The stable they live in, seen from the front, in the colours of the farm. The feet are at the bottom of the picture. */
export function drawStableFront(id: GrazerId, color: number): HTMLCanvasElement {
  const W = 78, H = 66, { el, ctx: c } = canvas(W, H), { wall, line, roof } = STABLE[id], x = 6, y = 27, w = 62, h = H - y - 2;
  rect(c, x - 2, H - 3, w + 8, 3, SHADOW);
  rect(c, x - 1, y - 2, w + 2, h + 2, '#3a2314');
  rect(c, x, y, w, h, wall);
  for (let i = 6; i < w; i += 7) rect(c, x + i, y, 1, h, line);
  rect(c, x, y, w, 3, shade(line, 0.7));
  rect(c, x, H - 5, w, 3, shade(line, 0.8));
  for (let j = 0; j < 26; j++) {
    const a = Math.max(0, 9 - j * 0.42), b = j % 6;
    rect(c, x - 5 + a - 1, 3 + j, w + 10 - a * 2 + 2, 1, shade(roof[2], 0.6));
    if (j < 25) rect(c, x - 5 + a, 3 + j, w + 10 - a * 2, 1, b === 5 ? roof[2] : b === 0 ? shade(roof[0], 1.02) : roof[j < 13 ? 0 : 1]);
  }
  for (let j = 0; j < 4; j++) for (let i = (j % 2) * 5; i < w + 6; i += 10) rect(c, x - 2 + i, 5 + j * 6, 1, 4, roof[2]);
  rect(c, x + 3, 2, w - 6, 2, shade(roof[2], 0.6));
  const small = id === 'coop', dw = small ? 13 : id === 'cowbarn' ? 24 : 18, dh = small ? 14 : 27, dx = x + Math.round(w * 0.55 - dw / 2), dy = H - 2 - dh;
  rect(c, dx - 2, dy - 2, dw + 4, dh + 2, '#fff4e0');
  rect(c, dx, dy, dw, dh, '#2b190f');
  rect(c, dx, H - 6, dw, 4, '#e0b850'); rect(c, dx + 2, H - 7, dw - 5, 1, '#f0cb6a');
  // the door stands open
  rect(c, dx + dw + 2, dy, 7, dh, shade(line, 0.72)); rect(c, dx + dw + 3, dy + 1, 5, dh - 2, wall); rect(c, dx + dw + 3, dy + Math.round(dh / 2), 5, 2, line);
  for (const a of small ? [x + 6, x + w - 14] : [x + 5]) { rect(c, a, y + 9, 10, 9, '#5d3a22'); rect(c, a + 1, y + 10, 8, 7, '#9fdcec'); rect(c, a + 1, y + 10, 4, 3, '#d4f1f7'); rect(c, a + 4, y + 10, 1, 7, '#5d3a22'); }
  if (small) for (let i = 0; i < 9; i++) rect(c, dx - 5 + i * 0.4, H - 5 + i * 0.35, 9, 1, i % 2 ? '#8a5a35' : '#c99560');
  const swap = coatSwap(id, color);
  return swap ? recolor(el, swap) : el;
}

/** Hay, a bush, a boulder or a stump. The point it stands on is (w / 2, h - 4). */
export function drawThing(kind: ThingKind, seed: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(32, 30), r = random(seed + 3), x = 16, y = 26;
  rect(c, 4, y - 1, 25, 4, SHADOW);
  if (kind === 'hay') {
    for (const [a, b] of [[3, 12], [17, 12], [10, 1]]) {
      rect(c, a - 1, b, 14, 13, '#8a6420'); rect(c, a, b + 1, 12, 11, '#e0b850');
      rect(c, a, b + 1, 12, 3, '#f4d678'); rect(c, a, b + 10, 12, 2, '#c49634');
      rect(c, a + 3, b + 1, 1, 11, '#a8713f'); rect(c, a + 8, b + 1, 1, 11, '#a8713f');
      for (let k = 0; k < 5; k++) rect(c, a + r() * 11, b + 4 + r() * 6, 2, 1, '#f4d678');
    }
    for (let k = 0; k < 5; k++) rect(c, 2 + r() * 26, y + r() * 2, 3, 1, '#e0b850');
  } else if (kind === 'bush') {
    blob(c, x, y - 10, 13, 11, HEDGE, seed + 9);
    for (let k = 0; k < 7; k++) rect(c, x - 9 + r() * 17, y - 17 + r() * 13, 2, 2, k % 2 ? '#d8402f' : '#f06a55');
  } else if (kind === 'rock') {
    blob(c, x, y - 7, 11, 9, ['#dfe3dc', '#b4b9b1', '#8f948d', '#5f645d'], seed + 9);
    blob(c, x + 8, y - 2, 5, 4, ['#dfe3dc', '#b4b9b1', '#8f948d', '#5f645d'], seed + 10);
  } else {
    rect(c, x - 8, y - 9, 16, 10, '#4a2f1c'); rect(c, x - 7, y - 8, 14, 8, '#7a5232'); rect(c, x - 5, y - 8, 2, 8, '#94683f'); rect(c, x - 10, y - 2, 4, 3, '#4a2f1c'); rect(c, x + 6, y - 2, 5, 3, '#4a2f1c');
    rect(c, x - 7, y - 12, 14, 5, '#4a2f1c'); rect(c, x - 6, y - 11, 12, 3, '#e8c896'); rect(c, x - 3, y - 10, 6, 1, '#b98a55');
  }
  return el;
}
