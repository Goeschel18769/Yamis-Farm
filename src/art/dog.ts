import { AFRAME, Brush } from './animals';
import { canvas, rect, shade, type Ctx } from './pixel';

/** Colours for the collar. */
export const COLLAR: readonly string[] = ['#d8402f', '#f0b52a', '#4f9e3a', '#3f8fd8', '#8a5ac4', '#ef8fb4'];
export interface DogPose {
  /** Legs, from -1 to 1. */
  step?: number;
  bark?: boolean;
  sit?: boolean;
  puppy?: boolean;
  /** The tail goes up and down. */
  wag?: number;
}
const COAT = '#2e2d38', WHITE = '#f6f1e8', TAN = '#c98f58';

function paint(b: Brush, { bark = false, sit = false, puppy = false, wag = 0 }: DogPose, collar: string): void {
  // tail
  if (sit) { b.oval(48, 47, 6, 3, COAT); b.oval(53, 45, 3, 2.6, WHITE); }
  else { b.oval(49, 29 - wag, 5, 3.4, COAT); b.oval(53, 24 - wag * 2.4, 3.4, 4.6, COAT); b.oval(54, 20 - wag * 3, 2.6, 3, WHITE); }
  if (sit) {
    b.oval(40, 43, 9, 9, COAT);
    b.leg(27, 38, 4, shade(WHITE, 0.82), '#d8cfc0');
    b.oval(33, 36, 9, 11, COAT, { p: 2.3 });
    b.leg(23, 37, 5, WHITE, '#e2d9ca');
    b.oval(43, 50, 7, 2.4, WHITE);
  } else {
    b.leg(25, 39, 4, shade(WHITE, 0.8), '#cfc6b6');
    b.leg(42, 39, 4, shade(COAT, 0.8), '#cfc6b6');
    const body = b.oval(34, 34, 14, 7.6, COAT, { p: 2.6 });
    b.oval(30, 40, 12, 3, WHITE, { line: false, clip: body });
    b.leg(21, 38, 5, WHITE, '#e2d9ca');
    b.leg(44, 38, 5, COAT, '#e2d9ca');
  }
  // chest and neck
  b.oval(22, 32, 5.5, 8, WHITE);
  b.oval(26, 29, 4.5, 7, COAT, { line: false });
  b.box(17.4, 28, 10, 3.4, collar);
  b.box(17.4, 30.4, 10, 1, shade(collar, 0.7));
  b.box(19, 31, 2.4, 2.4, '#ffd84a');
  const h = b.shift(puppy ? 1 : bark ? -2 : 0), big = puppy ? 2.2 : 0, up = bark ? 2 : 0;
  // the ear on the other side
  if (puppy) h.oval(10, 15, 3, 4, shade(COAT, 0.8));
  else h.oval(12, 14 - up / 2, 2.8, 4, COAT);
  h.oval(17, 21, 8 + big, 7 + big, COAT, { p: 2.2 });
  h.box(11.6, 15 - big, 2.4, 9, WHITE);
  if (bark) { h.oval(12, 28, 5, 2.4, WHITE); h.box(6.5, 25.4, 6, 2, '#a8404a'); h.box(6.5, 26.6, 5, 1.6, '#ef8a86'); }
  h.oval(9.5, 24 - up, 5.4, 3.6, WHITE, { p: 2.3 });
  h.box(3.4, 21 - up, 3, 3, '#17171c');
  if (puppy) h.oval(24, 20, 3.4, 5.6, shade(COAT, 0.86));
  else h.oval(22, 15 - up / 2, 3.2, 4.4, COAT);
  h.box(15, 16 - big / 2, 2.6, 1.4, TAN);
  // An eye that can be seen on black
  h.box(14.6, 18.4, 2.6, 2.8, '#17171c');
  h.box(14.6, 18.4, 1.4, 1.4, '#fff4d6');
}

/** The farm dog looks to the left, in the picture frame of the animals. */
export function drawDog(collar: number, pose: DogPose = {}, scale = 1): HTMLCanvasElement {
  const { el, ctx } = canvas(AFRAME.w, AFRAME.h);
  paint(new Brush(ctx, scale * (pose.puppy ? 0.7 : 1), 0, pose.step), pose, COLLAR[collar] ?? COLLAR[0]);
  return el;
}

/** Its head and body for cards and buttons. */
export function dogImage(collar = 0, pose: DogPose = {}): string {
  const big = drawDog(collar, pose), s = pose.puppy ? 0.7 : 1, { el, ctx } = canvas(Math.ceil(58 * s), Math.ceil(46 * s));
  ctx.drawImage(big, -Math.round(AFRAME.x - 31 * s), el.height - AFRAME.base - 1);
  return el.toDataURL();
}

/** Only its head, for buttons. */
export function dogFace(collar = 0, puppy = false): string {
  const { el, ctx } = canvas(26, 26);
  ctx.drawImage(drawDog(collar, { puppy }), puppy ? -11 : -2, puppy ? -24 : -9);
  return el.toDataURL();
}

/** Small ones for the farm. */
export const DOG_SMALL = { w: 16, h: 13 };
export function drawSmallDog(collar: number, step: number, puppy = false): HTMLCanvasElement {
  const { el, ctx: c } = canvas(DOG_SMALL.w, DOG_SMALL.h), a = step ? 1 : 0, w = puppy ? 5 : 7, x = 5, y = puppy ? 7 : 5, leg = puppy ? 3 : 4;
  for (const [k, d, color] of [[0, a, WHITE], [2, -a, shade(COAT, 0.7)], [w - 3, a, shade(COAT, 0.7)], [w - 1, -a, WHITE]] as const) rect(c, x + k + d, y + 13 - 5 - leg - (puppy ? 1 : 0), 1, leg, color);
  rect(c, x, y, w, 4, COAT);
  rect(c, x, y + 3, w - 1, 1, WHITE);
  rect(c, x + w, y - 1 - a, 1, 2, COAT); rect(c, x + w + 1, y - 2 - a, 1, 2, WHITE);
  rect(c, x - 1, y, 2, 3, WHITE);
  rect(c, x - 1, y, 2, 1, COLLAR[collar] ?? COLLAR[0]);
  rect(c, x - 3, y - 4, 4, 4, COAT);
  rect(c, x - 4, y - 2, 2, 2, WHITE); rect(c, x - 5, y - 2, 1, 1, '#17171c');
  rect(c, x - 2, y - 5, 1, 1, COAT); rect(c, x, y - 5, 1, 2, COAT);
  rect(c, x - 2, y - 3, 1, 1, '#ffffff');
  return el;
}

/** Its little house, with its door to the left at the bottom. The name stands above the door. */
export const KENNEL = { w: 30, h: 28 };
export function drawKennel(collar: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(KENNEL.w, KENNEL.h), roof = COLLAR[collar] ?? COLLAR[0];
  rect(c, 2, 26, 27, 2, 'rgba(20,50,10,.28)');
  rect(c, 3, 11, 24, 16, '#6b4226');
  rect(c, 4, 11, 22, 15, '#c08a54');
  for (let y = 14; y < 26; y += 4) rect(c, 4, y, 22, 1, '#a8713f');
  rect(c, 8, 15, 11, 11, '#6b4226'); rect(c, 9, 14, 9, 1, '#6b4226');
  rect(c, 9, 16, 9, 10, '#2b190f'); rect(c, 10, 15, 7, 1, '#2b190f');
  for (let j = 0; j < 10; j++) { const w = 8 + j * 2.2; roofRow(c, 15 - w / 2, 2 + j, w, j, roof); }
  rect(c, 11, 1, 8, 1, shade(roof, 0.5));
  return el;
}
function roofRow(c: Ctx, x: number, y: number, w: number, j: number, color: string): void {
  rect(c, x - 1, y, w + 2, 1, shade(color, 0.5));
  if (j < 9) rect(c, x, y, w, 1, j % 3 === 2 ? shade(color, 0.8) : j < 2 ? shade(color, 1.08) : color);
}
