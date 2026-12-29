import type { WildKind } from '../core/materials';
import { CTILE, FRAME, SOIL_LINE } from './closeup';
import { blob, canvas, random, rect, type Ctx } from './pixel';

/** What gets in the way on a field in the close-up view, and what helps the plants. */

/** Soil that has just been watered. Lies on top of a tile. */
export function drawWetSoil(): HTMLCanvasElement {
  const { el, ctx: c } = canvas(CTILE + 2, CTILE + 2), r = random(12);
  rect(c, 1, 1, CTILE, CTILE, 'rgba(26,12,8,.46)');
  for (let i = 0; i < 16; i++) rect(c, 2 + r() * 27, 3 + r() * 27, 2 + r() * 2, 1, 'rgba(120,170,200,.38)');
  return el;
}

/** What peas and soybeans leave behind: dark crumbs with a bit of green. */
export function drawRichSoil(): HTMLCanvasElement {
  const { el, ctx: c } = canvas(CTILE + 2, CTILE + 2), r = random(41);
  for (let i = 0; i < 60; i++) rect(c, 2 + r() * 28, 2 + r() * 29, 1 + r() * 2, 1, r() < 0.6 ? '#33190c' : '#46260f');
  for (let i = 0; i < 9; i++) { const x = 3 + r() * 26, y = 4 + r() * 25; rect(c, x, y, 2, 1, '#8fce4e'); rect(c, x + 1, y + 1, 1, 1, '#4c9137'); }
  return el;
}

/** Dandelions between the plants, in the frame of a plant. */
export function drawWeed(sway: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(FRAME.w, FRAME.h);
  c.translate(FRAME.x, FRAME.y);
  const sprig = (x: number, y: number, tall: number, flower: boolean): void => {
    for (const [dx, h] of [[-4, 3], [4, 4], [-2, 6], [2, 5]]) for (let k = 0; k < h; k++) rect(c, x + Math.round((dx * k) / h), y - k, 2, 1, k > h - 2 ? '#d8e85a' : dx < 0 ? '#b3cc3a' : '#8fae2e');
    if (!flower) return;
    rect(c, x + sway, y - tall, 1, tall, '#8fae2e');
    rect(c, x - 2 + sway, y - tall - 2, 5, 3, '#ffd23a');
    rect(c, x - 1 + sway, y - tall - 3, 3, 5, '#ffd23a');
    rect(c, x + sway, y - tall - 1, 1, 1, '#f0a020');
  };
  sprig(5, SOIL_LINE + 3, 9, true);
  sprig(26, SOIL_LINE + 4, 11, true);
  sprig(16, SOIL_LINE + 5, 0, false);
  return el;
}

/** Tall grass in place of soil, where nobody has dug yet. */
export function drawWildGround(variant: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(CTILE + 2, CTILE + 2), r = random(70 + variant * 13);
  rect(c, 0, 0, CTILE + 2, CTILE + 2, '#5f9c37');
  for (let i = 0; i < 90; i++) rect(c, r() * 33, r() * 31, 1, 3, r() < 0.5 ? '#4d8a2e' : '#6fae42');
  for (let i = 0; i < 5; i++) {
    const x = 4 + r() * 25, y = 8 + r() * 24;
    for (let k = -2; k <= 2; k++) { const h = 3 + Math.floor(r() * 4); rect(c, x + k, y - h, 1, h, r() < 0.5 ? '#4d8a2e' : '#8fce5a'); }
  }
  return el;
}

const shadow = (c: Ctx, x: number, y: number, w: number): void => { rect(c, x, y, w, 3, 'rgba(20,50,10,.3)'); rect(c, x + 3, y + 3, w - 6, 1, 'rgba(20,50,10,.3)'); };

/** A stump, a rock or a bush. `hits` is how often somebody has struck it already. */
export function drawWildThing(kind: WildKind, hits: number, variant = 0): HTMLCanvasElement {
  const { el, ctx: c } = canvas(FRAME.w, FRAME.h), r = random(variant * 31 + 5);
  c.translate(FRAME.x, FRAME.y);
  if (kind === 'stump') {
    const y = 27 - hits, lean = hits > 1 ? 1 : 0;
    shadow(c, 3, 25, 27);
    // roots
    for (const [x, w, d] of [[2, 7, 0], [22, 8, 0], [9, 5, 2], [18, 5, 2]]) { rect(c, x, y - 3 + d, w, 3, '#5a3420'); rect(c, x + 1, y - 3 + d, w - 2, 1, '#8a5a35'); }
    rect(c, 7 + lean, y - 14, 18, 14, '#6b4226');
    rect(c, 7 + lean, y - 14, 5, 13, '#8a5a35');
    rect(c, 8 + lean, y - 13, 2, 11, '#a8713f');
    rect(c, 21 + lean, y - 14, 4, 14, '#4a2c1a');
    for (const [x, h] of [[13, 9], [17, 6], [19, 10]]) rect(c, x + lean, y - 11, 1, h, '#4a2c1a');
    // rings on top
    rect(c, 7 + lean, y - 18, 18, 6, '#c99560'); rect(c, 9 + lean, y - 19, 14, 8, '#c99560');
    rect(c, 10 + lean, y - 18, 12, 6, '#e3bb85'); rect(c, 12 + lean, y - 17, 8, 4, '#c99560'); rect(c, 14 + lean, y - 16, 4, 2, '#e3bb85'); rect(c, 15 + lean, y - 15, 2, 1, '#8a5a35');
    for (let k = 0; k < hits; k++) for (let j = -3; j <= 3; j++) rect(c, (k ? 25 - 4 + Math.abs(j) : 7) + lean, y - 7 + j, 4 - Math.abs(j), 1, '#f0d2a0');
    if (variant % 2) { rect(c, 22 + lean, y - 20, 4, 2, '#5fae3c'); rect(c, 23 + lean, y - 22, 2, 2, '#8fce4e'); }
    return el;
  }
  if (kind === 'rock') {
    shadow(c, 2, 25, 29);
    const g = ['#dfe3dc', '#b4b9b1', '#8f948d', '#5f645d'];
    blob(c, 15, 17, 13, 10, g, 40 + variant);
    if (hits < 2) blob(c, 25, 23, 6, 5, g, 50 + variant);
    rect(c, 6, 10, 6, 2, '#eef1ec'); rect(c, 5, 12, 2, 3, '#eef1ec');
    // cracks grow with every swing
    const line = (list: [number, number, number, number][]): void => { for (const [x, y, w, h] of list) rect(c, x, y, w, h, '#3f443e'); };
    if (hits > 0) line([[15, 7, 1, 4], [16, 11, 1, 3], [14, 14, 2, 1], [13, 15, 1, 4]]);
    if (hits > 1) line([[17, 13, 4, 1], [21, 12, 3, 1], [12, 19, 1, 4], [9, 18, 3, 1], [18, 14, 1, 6], [19, 20, 1, 4]]);
    for (let i = 0; i < 4; i++) rect(c, 3 + r() * 24, 24 + r() * 3, 3, 1, '#6aa83e');
    return el;
  }
  shadow(c, 3, 25, 27);
  const G = ['#8fce4e', '#5fae3c', '#3f822f', '#2a5c28'];
  for (const [x, y, dx] of [[13, 27, -5], [16, 27, 1], [19, 27, 6]]) for (let k = 0; k < 14; k++) rect(c, x + (dx * k) / 13, y - k, 2, 1, '#6b4226');
  if (!hits) {
    blob(c, 8, 17, 9, 8, G, variant + 3); blob(c, 24, 17, 9, 8, G, variant + 9); blob(c, 16, 12, 11, 10, G, variant + 21); blob(c, 16, 20, 12, 7, G, variant + 14);
    for (const [x, y] of [[8, 14], [20, 9], [25, 18], [13, 19], [17, 15]]) { rect(c, x, y, 3, 3, '#e8452a'); rect(c, x, y, 1, 1, '#ffb0a0'); }
  } else {
    blob(c, 9, 19, 7, 6, G, variant + 3); blob(c, 23, 20, 7, 6, G, variant + 9);
    rect(c, 22, 18, 3, 3, '#e8452a'); rect(c, 22, 18, 1, 1, '#ffb0a0');
  }
  return el;
}

export const PUMP = { w: 22, h: 34, x: 11, y: 32 };
/** The old hand pump next to every piece of land. `down` pushes its handle. The can stands below the spout, drawn on its own. */
export function drawPump(down: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(PUMP.w, PUMP.h);
  const R = (x: number, y: number, w: number, h: number, paint: string): void => rect(c, x, y, w, h, paint);
  R(1, 31, 20, 2, 'rgba(20,50,10,.3)');
  // stone base
  R(2, 26, 18, 5, '#a9aea8'); R(2, 26, 18, 1, '#d3d7d0'); R(2, 30, 18, 1, '#6d726a'); R(8, 27, 1, 3, '#7d827a'); R(14, 27, 1, 3, '#7d827a');
  // column
  R(12, 6, 6, 20, '#3f6f8a'); R(12, 6, 2, 20, '#6fa3bd'); R(17, 6, 1, 20, '#2b4d62');
  R(11, 5, 8, 3, '#3f6f8a'); R(11, 5, 8, 1, '#8fc0d6'); R(11, 22, 8, 3, '#2b4d62'); R(11, 22, 8, 1, '#6fa3bd'); R(13, 2, 4, 3, '#2b4d62'); R(14, 0, 2, 2, '#6fa3bd');
  // spout
  R(6, 11, 6, 3, '#3f6f8a'); R(6, 11, 6, 1, '#8fc0d6'); R(5, 12, 3, 5, '#3f6f8a'); R(5, 12, 1, 5, '#6fa3bd');
  // handle
  if (down) { R(16, 3, 4, 2, '#2b4d62'); R(19, 4, 2, 10, '#2b4d62'); R(18, 13, 4, 2, '#c8503a'); } else { R(16, 2, 4, 2, '#2b4d62'); R(19, 0, 2, 4, '#2b4d62'); R(18, 0, 4, 2, '#c8503a'); }
  return el;
}

/** A drop above a plant that would like some water. */
export function drawDrop(): HTMLCanvasElement {
  const { el, ctx: c } = canvas(9, 11);
  ['....k....', '...kwk...', '...kbk...', '..kwbbk..', '..kwbbk..', '.kwbbbbk.', '.kwbbbdk.', '.kbbbbdk.', '..kbbdk..', '...kkk...'].forEach((row, y) => [...row].forEach((k, x) => k !== '.' && rect(c, x, y, 1, 1, { k: '#1f3f5a', w: '#e2f6ff', b: '#4fa8d8', d: '#2f7fb0' }[k]!)));
  return el;
}
