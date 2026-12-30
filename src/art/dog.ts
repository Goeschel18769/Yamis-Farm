import { AFRAME, Brush } from './animals';
import { canvas, rect, shade } from './pixel';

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
const COAT = '#2e2d38', WHITE = '#f6f1e8', TAN = '#c98f58', SHADOW = 'rgba(20,50,10,.28)';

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
export function drawSmallDog(collar: number, step: number, puppy = false, sit = false): HTMLCanvasElement {
  const { el, ctx: c } = canvas(DOG_SMALL.w, DOG_SMALL.h), a = step ? 1 : 0, w = puppy ? 5 : 7, x = 5, y = puppy ? 7 : 5, leg = puppy ? 3 : 4;
  if (sit) {
    // Upright in front, with its tail on the ground.
    rect(c, x + 1, y + 2, w - 3, 11 - y, COAT); rect(c, x + w - 3, y + 4, 2, 9 - y, COAT);
    rect(c, x + w - 1, 11 - a, 2, 1, COAT); rect(c, x + w + 1, 10 - a, 1, 1, WHITE);
    rect(c, x, y + 2, 1, 11 - y, WHITE); rect(c, x + 2, y + 4, 1, 9 - y, shade(WHITE, 0.82));
  } else {
    for (const [k, d, color] of [[0, a, WHITE], [2, -a, shade(COAT, 0.7)], [w - 3, a, shade(COAT, 0.7)], [w - 1, -a, WHITE]] as const) rect(c, x + k + d, y + 13 - 5 - leg - (puppy ? 1 : 0), 1, leg, color);
    rect(c, x, y, w, 4, COAT);
    rect(c, x, y + 3, w - 1, 1, WHITE);
    rect(c, x + w, y - 1 - a, 1, 2, COAT); rect(c, x + w + 1, y - 2 - a, 1, 2, WHITE);
  }
  rect(c, x - 1, y, 2, 3, WHITE);
  rect(c, x - 1, y, 2, 1, COLLAR[collar] ?? COLLAR[0]);
  rect(c, x - 3, y - 4, 4, 4, COAT);
  rect(c, x - 4, y - 2, 2, 2, WHITE); rect(c, x - 5, y - 2, 1, 1, '#17171c');
  rect(c, x - 2, y - 5, 1, 1, COAT); rect(c, x, y - 5, 1, 2, COAT);
  rect(c, x - 2, y - 3, 1, 1, '#ffffff');
  return el;
}

/** Its little house on the farm, with a roof in the colour of its collar. It stands on row 20. */
export const KENNEL = { w: 24, h: 23, base: 20 };
export function drawKennel(collar: number, hot = false): HTMLCanvasElement {
  const { el, ctx: c } = canvas(KENNEL.w, KENNEL.h), roof = COLLAR[collar] ?? COLLAR[0], wood = hot ? '#d9a468' : '#c08a54', dark = '#6b4226';
  rect(c, 3, 20, 20, 2, SHADOW);
  rect(c, 3, 9, 17, 11, dark); rect(c, 4, 9, 15, 11, wood);
  rect(c, 4, 12, 15, 1, shade(wood, 0.86)); rect(c, 4, 16, 15, 1, shade(wood, 0.86));
  rect(c, 7, 13, 8, 7, dark); rect(c, 8, 12, 6, 1, dark); rect(c, 8, 13, 6, 7, '#2b190f');
  for (let j = 0; j < 8; j++) {
    const w = 7 + j * 2;
    rect(c, 11 - (w >> 1), 1 + j, w, 1, shade(roof, 0.5));
    if (j > 0) rect(c, 12 - (w >> 1), 1 + j, w - 2, 1, j === 7 ? shade(roof, 0.72) : j % 3 === 0 ? shade(roof, 0.84) : hot ? shade(roof, 1.08) : roof);
  }
  return el;
}

/** The way out to the pasture, at the end of the path to the pens. It stands on row 22. */
export const GATE_PIC = { w: 38, h: 25, x: 19, base: 22 };
export function drawGate(hot: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(GATE_PIC.w, GATE_PIC.h), wood = hot ? '#e0ad70' : '#c08a54', dark = '#6b4226', light = shade(wood, 1.1);
  for (const [a, n] of [[1, 9], [28, 9]]) { rect(c, a + 1, 22, n, 1, SHADOW); for (const y of [12, 17]) { rect(c, a, y, n, 3, dark); rect(c, a, y, n, 2, wood); } }
  // a wing that stands open
  for (const y of [13, 18]) { rect(c, 26, y, 2, 3, dark); rect(c, 26, y, 2, 2, light); }
  for (const x of [9, 26]) { rect(c, x, 4, 3, 19, dark); rect(c, x, 4, 2, 18, wood); rect(c, x + 3, 22, 3, 1, SHADOW); }
  // a board with a paw
  rect(c, 7, 0, 24, 9, dark); rect(c, 8, 1, 22, 7, wood); rect(c, 8, 1, 22, 1, light);
  for (const [x, y, w, h] of [[15, 3, 1, 2], [17, 2, 1, 2], [20, 2, 1, 2], [22, 3, 1, 2], [17, 5, 4, 2], [16, 6, 6, 1]]) rect(c, x, y, w, h, '#fff4d6');
  return el;
}

/** What a storm has left at the door: logs, branches and leaves. It lies on row 14. */
export const WINDFALL = { w: 34, h: 17, x: 17, base: 14 };
export function drawWindfall(oak: boolean, hot: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(WINDFALL.w, WINDFALL.h);
  rect(c, 3, 14, 29, 2, SHADOW);
  const log = (x: number, y: number, n: number, bark: string, end: string): void => {
    const b = hot ? shade(bark, 1.08) : bark;
    rect(c, x, y, n, 5, shade(bark, 0.6)); rect(c, x, y, n, 4, b); rect(c, x, y, n, 1, shade(b, 1.12));
    for (let i = 5; i < n - 3; i += 6) rect(c, x + i, y + 1 + (i % 2), 2, 1, shade(bark, 0.6));
    rect(c, x - 1, y, 3, 5, shade(end, 0.6)); rect(c, x - 1, y + 1, 2, 3, end);
  };
  log(6, 9, 21, '#e9e4d8', '#f0d2a0');
  log(13, 5, 17, oak ? '#8a5a35' : '#e9e4d8', '#f0d2a0');
  // twigs and leaves
  for (const [x, y, w, h] of [[2, 7, 8, 1], [3, 5, 1, 3], [6, 4, 1, 4], [24, 12, 8, 1], [30, 9, 1, 4], [27, 10, 1, 3], [18, 2, 1, 4], [21, 3, 1, 3]]) rect(c, x, y, w, h, '#6b4226');
  for (const [x, y, k] of [[1, 4, 0], [4, 3, 1], [6, 2, 0], [16, 1, 1], [20, 1, 0], [22, 2, 2], [29, 7, 0], [31, 9, 1], [26, 9, 2], [9, 13, 1], [2, 10, 2]]) { rect(c, x, y, 3, 2, ['#8fce4e', '#5fae3c', '#3f822f'][k]); rect(c, x + 1, y - 1, 1, 1, '#8fce4e'); }
  return el;
}
