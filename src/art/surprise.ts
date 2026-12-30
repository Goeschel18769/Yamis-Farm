import { AFRAME, Brush } from './animals';
import { canvas, rect, shade, type Ctx } from './pixel';

const BLACK = '#3a3946', BEAK = '#d8b078';
/** Looking to the left, over its shoulder, down at the ground, and two beats of the wings. */
export type CrowPose = 'look' | 'back' | 'peck' | 'up' | 'down';
/** Its feet are at (x, base) of the picture. */
export const CROW_PIC = { w: 30, h: 27, x: 15, base: 24 };

export function drawCrow(pose: CrowPose): HTMLCanvasElement {
  const big = canvas(AFRAME.w, AFRAME.h), b = new Brush(big.ctx, 0.5), fly = pose === 'up' || pose === 'down', wing = shade(BLACK, 1.24);
  if (pose === 'up') b.oval(38, 21, 5, 13, shade(BLACK, 0.8));
  if (!fly) for (const x of [29, 37]) { b.box(x, 43, 2.4, 9, BEAK); b.box(x - 4, 50.4, 7, 1.8, BEAK); }
  b.oval(51, pose === 'peck' ? 26 : fly ? 33 : 38, 8, 3.2, BLACK);
  b.oval(35, pose === 'peck' ? 34 : 36, 12.5, 8.4, BLACK, { p: 2.2 });
  if (pose === 'peck') {
    b.oval(22, 40, 6, 6.4, BLACK, { line: false });
    b.oval(18, 44, 6.4, 5.6, BLACK);
    b.box(10, 47, 4, 5, BEAK); b.box(14, 41.4, 3, 3, '#ffffff'); b.box(14, 42.8, 1.6, 1.6, '#17171c');
  } else {
    const y = fly ? 30 : 23;
    b.oval(26, y + 7, 5.6, 7, BLACK, { line: false });
    b.oval(23, y, 7, 6.4, BLACK);
    if (pose === 'back') { b.box(29, y - 1, 9, 3.4, BEAK); b.box(24, y - 3, 3, 3, '#ffffff'); b.box(25.6, y - 2, 1.6, 1.6, '#17171c'); }
    else { b.box(8, y - 1, 9, 3.4, BEAK); b.box(19, y - 3, 3, 3, '#ffffff'); b.box(19, y - 2, 1.6, 1.6, '#17171c'); }
  }
  if (pose === 'up') b.oval(33, 20, 6, 14, wing);
  else if (pose === 'down') b.oval(36, 46, 7, 12, wing);
  else b.oval(39, pose === 'peck' ? 32 : 35, 10, 5.6, wing, { p: 1.8 });
  const { el, ctx } = canvas(CROW_PIC.w, CROW_PIC.h);
  ctx.drawImage(big.el, CROW_PIC.x - AFRAME.x, CROW_PIC.base - AFRAME.base);
  return el;
}
export function crowImage(): string {
  const { el, ctx } = canvas(27, 22);
  ctx.drawImage(drawCrow('look'), -1, -4);
  return el.toDataURL();
}

/** One that sits on the farm, seen from far away. */
export function drawSmallCrow(peck: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(9, 8), D = '#23222b';
  rect(c, 3, 3, 4, 3, BLACK); rect(c, 6, peck ? 2 : 4, 3, 1, D); rect(c, 4, 6, 1, 2, BEAK); rect(c, 6, 6, 1, 2, BEAK);
  rect(c, 1, peck ? 4 : 1, 3, 3, BLACK); rect(c, 0, peck ? 6 : 2, 1, 1, BEAK); rect(c, 2, peck ? 5 : 2, 1, 1, '#ffffff');
  return el;
}

/** A round pumpkin with ribs. */
function pumpkin(c: Ctx, x: number, y: number, RX: number, RY: number, ribs: number): void {
  for (let i = -RX; i <= RX; i++) { const h = Math.round(3 * Math.sqrt(1 - (i / (RX + 1)) ** 2)); rect(c, x + i, y + RY - 1, 1, h, 'rgba(40,20,10,.35)'); }
  for (let b = -RY; b <= RY; b++) {
    const half = RX * Math.sqrt(1 - ((b + 0.3) / (RY + 0.6)) ** 2), next = RX * Math.sqrt(Math.max(0, 1 - ((b + Math.sign(b) + 0.3) / (RY + 0.6)) ** 2));
    for (let a = -Math.floor(half); a <= Math.floor(half); a++) {
      const at = (Math.asin(a / (half + 0.4)) / Math.PI + 0.5) * ribs, k = at - Math.floor(at), lit = (-a / RX) * 0.45 - (b / RY) * 0.75 + (0.5 - Math.abs(k - 0.42)) * 1.5;
      if (b < -RY + 3 && k > 0.8) continue;
      const edge = Math.abs(a) >= Math.floor(half) || Math.abs(a) > next;
      rect(c, x + a, y + b, 1, 1, edge ? '#7a2f08' : k < 0.1 ? '#a8480f' : lit > 1.15 ? '#ffc46a' : lit > 0.7 ? '#ff9a35' : lit > 0.05 ? '#f07a1c' : '#cc5c10');
    }
  }
}
const LEAF = ['#8fce4e', '#5fae3c', '#3f7a2c'];
function leaf(c: Ctx, x: number, y: number, r: number): void {
  for (let j = -r; j <= r; j++) { const w = Math.round(r * 1.3 * Math.sqrt(1 - (j / (r + 0.5)) ** 2)); rect(c, x - w, y + j, w * 2 + 1, 1, j < -r / 3 ? LEAF[0] : j > r / 2 ? LEAF[2] : LEAF[1]); }
  rect(c, x - r, y, r * 2, 1, LEAF[2]);
}

/** Four tiles of the field that have become one pumpkin. The feet of it are at (x, base), and every stroke of the axe opens it a bit more. */
export const GIANT_PIC = { w: 78, h: 72, x: 39, base: 66 };
export function drawGiant(cut: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(GIANT_PIC.w, GIANT_PIC.h), x = GIANT_PIC.x, y = 40;
  leaf(c, 10, 56, 6); leaf(c, 69, 58, 6); leaf(c, 66, 22, 5);
  pumpkin(c, x, y, 31, 25, 9);
  // stalk
  for (const [a, b, m, n, col] of [[-4, -33, 8, 10, '#2f5a22'], [-3, -32, 6, 9, '#4f9138'], [-3, -32, 2, 9, '#7fbf45'], [-6, -35, 7, 4, '#2f5a22'], [-5, -34, 5, 2, '#6fae48'], [-16, -25, 12, 3, LEAF[1]], [-20, -23, 7, 3, LEAF[2]], [5, -25, 12, 3, LEAF[1]], [14, -23, 6, 3, LEAF[2]]] as const) rect(c, x + a, y + b, m, n, col);
  // The notch gets wider and deeper.
  const deep = Math.round(cut * 34), wide = Math.round(1 + cut * 9);
  for (let j = 0; j < deep; j++) { const w = Math.max(1, Math.round(wide * (1 - j / (deep + 2)))); rect(c, x + 6 - w + (j % 5 > 2 ? 1 : 0), y - 20 + j, w * 2, 1, '#7a2f08'); if (w > 1) rect(c, x + 7 - w + (j % 5 > 2 ? 1 : 0), y - 20 + j, w * 2 - 2, 1, j % 4 === 1 ? '#fff0b8' : '#ffd23a'); }
  return el;
}
export function giantImage(): string {
  const { el, ctx } = canvas(70, 66);
  ctx.drawImage(drawGiant(0), -4, -3);
  return el.toDataURL();
}

/** The same on the farm, over two by two small tiles. */
export function drawSmallGiant(): HTMLCanvasElement {
  const { el, ctx: c } = canvas(38, 34);
  pumpkin(c, 19, 19, 15, 12, 7);
  rect(c, 17, 3, 4, 6, '#2f5a22'); rect(c, 18, 3, 2, 5, '#4f9138'); rect(c, 15, 2, 4, 2, '#2f5a22'); rect(c, 9, 6, 7, 2, LEAF[1]); rect(c, 22, 6, 7, 2, LEAF[1]);
  return el;
}
