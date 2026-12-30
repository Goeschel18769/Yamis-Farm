import type { PenId } from '../core/animals';
import { canvas, rect, shade, type Ctx } from './pixel';

/** Animals for the close-up view. They look to the left and stand on the line y = base. */
export const AFRAME = { w: 64, h: 54, x: 32, base: 52 };
export type Size = 'young' | 'half' | 'grown';
const SCALE: Record<Size, number> = { young: 0.66, half: 0.84, grown: 1 };

export interface Pose {
  size: Size;
  look: number;
  /** How far the head is lowered, in art pixels. */
  head: number;
  /** Full udder, thick wool or honey in the frames. */
  ready: boolean;
}

/** Wool patches of a sheep and frames of a hive, relative to the middle of the feet of a grown animal. */
export interface PartBox { x: number; y: number; w: number; h: number }
const at = (x: number, y: number, w: number, h: number): PartBox => ({ x, y, w, h });
const WOOL: readonly PartBox[] = [at(-16, -35, 13, 13), at(-5, -37, 13, 13), at(6, -35, 13, 13), at(-16, -25, 13, 13), at(-5, -24, 13, 13), at(6, -25, 13, 13)];
const COMBS: readonly PartBox[] = [at(-12, -47, 11, 12), at(1, -47, 11, 12)];
export const partsOf = (id: PenId): readonly PartBox[] => (id === 'fold' ? WOOL : id === 'hives' ? COMBS : []);

/** Where the hand has to be on an animal, relative to the middle of the feet. */
export const HEAD: Record<PenId, PartBox> = {
  coop: at(-13, -27, 12, 14), cowbarn: at(-32, -46, 16, 24), goatshed: at(-26, -46, 16, 24), fold: at(-28, -38, 12, 20), pigpen: at(-30, -34, 18, 24), hives: at(-15, -34, 30, 34),
};
export const BODY: Record<PenId, PartBox> = {
  coop: at(-13, -27, 26, 27), cowbarn: at(-32, -46, 56, 46), goatshed: at(-26, -46, 46, 46), fold: at(-28, -40, 48, 40), pigpen: at(-30, -36, 52, 36), hives: at(-15, -47, 30, 47),
};
/** Where the milk comes from. */
export const UDDER: PartBox = at(-6, -22, 26, 22);
export const scaleOf = (size: Size): number => SCALE[size];

/** Draws in a grid that can shrink, so that outlines of young animals stay whole. With a step from -1 to 1 the legs go two and two. */
export class Brush {
  private legs = 0;
  constructor(private c: Ctx, private s: number, private dy = 0, private step = 0) {}
  private X = (x: number): number => AFRAME.x + (x - 32) * this.s;
  private Y = (y: number): number => AFRAME.base + (y + this.dy - 52) * this.s;
  shift(dy: number): Brush { return new Brush(this.c, this.s, dy); }
  /** How far the feet of a hen are apart. */
  get stride(): number { return this.step * 2.5; }
  box(x: number, y: number, w: number, h: number, color: string): void {
    rect(this.c, this.X(x), this.Y(y), Math.max(1, w * this.s), Math.max(1, h * this.s), color);
  }
  /** A round shape with light from above. p = 2 is an oval, more is boxier. */
  oval(cx: number, cy: number, rx: number, ry: number, color: string, o: { p?: number; line?: boolean; clip?: (x: number, y: number) => boolean } = {}): (x: number, y: number) => boolean {
    const { p = 2, line = true, clip } = o;
    const X = Math.round(this.X(cx)), Y = Math.round(this.Y(cy)), a = rx * this.s, b = ry * this.s;
    const inside = (i: number, j: number): boolean => Math.abs(i / a) ** p + Math.abs(j / b) ** p < 1;
    const edge = shade(color, 0.5), hi = shade(color, 1.06), lo = shade(color, 0.84);
    for (let j = -Math.ceil(b); j <= b; j++) for (let i = -Math.ceil(a); i <= a; i++) {
      if (!inside(i, j) || (clip && !clip(X + i, Y + j))) continue;
      const out = line && (!inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1));
      const l = (i / a) * 0.35 + j / b;
      rect(this.c, X + i, Y + j, 1, 1, out ? edge : l < -0.5 ? hi : l > 0.42 ? lo : color);
    }
    // for patches: everything but the outline
    return (x, y) => inside(x - X - 1, y - Y) && inside(x - X + 1, y - Y) && inside(x - X, y - Y - 1) && inside(x - X, y - Y + 1);
  }
  leg(x: number, y: number, w: number, color: string, hoof: string): void {
    x += this.step * [-3.4, 3.4, 3.4, -3.4][this.legs++ % 4];
    this.box(x, y, w, 52 - y, shade(color, 0.5));
    this.box(x + 1, y, w - 2, 50 - y, color);
    this.box(x, 50, w, 2, hoof);
  }
  eye(x: number, y: number): void {
    this.box(x, y, 2, 3, '#2b190f');
    this.box(x, y, 1, 1, '#ffffff');
  }
}

const COW = [['#f7f1e6', '#5b3a2a'], ['#f7f1e6', '#2f2a2c'], ['#c98a52', '#f3e2c4']];
function cow(b: Brush, p: Pose): void {
  const [coat, patch] = COW[p.look];
  for (const x of [22, 43]) b.leg(x, 36, 5, shade(coat, 0.72), '#3a2a22');
  b.box(53, 20, 2, 15, shade(coat, 0.6));
  b.box(52, 34, 4, 5, '#4a2f22');
  if (p.ready) {
    b.oval(42, 41, 7, 5, '#f2a7a4');
    for (const x of [38, 41, 44]) b.box(x, 45, 2, 3, '#d97f80');
  } else b.oval(42, 39, 5, 3, '#eeb0ab');
  const body = b.oval(35, 28, 19, 12, coat, { p: 2.8 });
  b.oval(43, 23, 8, 7, patch, { line: false, clip: body });
  b.oval(27, 31, 6, 6, patch, { line: false, clip: body });
  b.oval(33, 18, 5, 3, patch, { line: false, clip: body });
  for (const x of [18, 47]) b.leg(x, 37, 6, coat, '#3a2a22');
  const h = b.shift(p.head);
  h.oval(18, 22, 7, 8, coat, { line: false });
  if (p.size !== 'young') for (const x of [7, 17]) { h.box(x, 7, 3, 5, '#e9dcc0'); h.box(x + (x > 9 ? 2 : -1), 5, 2, 4, '#c9b48c'); }
  h.oval(4, 14, 4, 2.6, patch);
  h.oval(22, 14, 4, 2.6, patch);
  const face = h.oval(13, 17, 8, 9, coat, { p: 2.6 });
  h.oval(18, 14, 4, 6, patch, { line: false, clip: face });
  h.oval(12, 24, 8, 5, '#f0b3a6', { p: 2.6 });
  h.box(8, 23, 2, 2, '#a8605c');
  h.box(14, 23, 2, 2, '#a8605c');
  h.eye(8, 15);
  h.eye(16, 15);
}

const GOAT = [['#eadcc0', '#b08d62'], ['#a87a50', '#5a3a26'], ['#6d625c', '#f1e8d8']];
function goat(b: Brush, p: Pose): void {
  const [coat, mark] = GOAT[p.look];
  for (const x of [24, 40]) b.leg(x, 38, 4, shade(coat, 0.72), '#3a2a22');
  b.box(47, 22, 5, 3, shade(coat, 0.5));
  b.box(48, 20, 4, 3, coat);
  if (p.ready) {
    b.oval(39, 41, 5, 4, '#f2a7a4');
    b.box(37, 44, 2, 3, '#d97f80');
    b.box(40, 44, 2, 3, '#d97f80');
  } else b.oval(39, 39, 4, 2.5, '#eeb0ab');
  const body = b.oval(34, 30, 15, 9, coat, { p: 2.5 });
  b.oval(35, 22, 14, 4, mark, { line: false, clip: body });
  for (const x of [20, 43]) b.leg(x, 38, 5, coat, '#3a2a22');
  const h = b.shift(p.head);
  h.oval(20, 24, 6, 9, coat, { line: false });
  h.box(15, 21, 1, 10, shade(coat, 0.5));
  if (p.size !== 'young') {
    h.box(16, 6, 3, 8, '#8a7a66');
    h.box(18, 4, 4, 3, '#a89a84');
    h.box(21, 5, 3, 4, '#8a7a66');
  }
  h.oval(24, 16, 4.5, 2.4, mark);
  h.oval(14, 18, 7, 6.5, coat, { p: 2.4 });
  h.oval(9, 21, 5, 4, shade(coat, 1.02), { p: 2.4 });
  h.box(5, 19, 2, 2, '#4a2f22');
  h.box(7, 23, 4, 1, shade(coat, 0.5));
  if (p.size === 'grown') { h.box(9, 25, 4, 5, mark); h.box(10, 30, 2, 2, mark); }
  h.eye(12, 15);
}

const SHEEP = [['#f6efdf', '#3a3234'], ['#e9d9bb', '#7a5a42'], ['#8d8078', '#2d2628']];
function puff(b: Brush, x: number, y: number, r: number, color: string): void {
  b.oval(x, y, r, r * 0.95, color);
  b.box(x - r * 0.4, y - r * 0.2, 3, 1, shade(color, 0.8));
  b.box(x + r * 0.1, y + r * 0.35, 3, 1, shade(color, 0.8));
}
function sheep(b: Brush, p: Pose): void {
  const [wool, face] = SHEEP[p.look];
  for (const x of [25, 42]) b.leg(x, 40, 4, shade(face, 0.8), '#1f1816');
  // underneath the wool it is much slimmer
  const skin = p.look === 2 ? '#a89a90' : '#f1d9c4';
  b.oval(34, 31, 15, 9, skin, { p: 2.4 });
  for (const x of [28, 34, 40]) b.box(x, 25, 1, 5, shade(skin, 0.86));
  b.oval(49, 28, 3, 3, p.ready ? wool : skin);
  for (const x of [21, 44]) b.leg(x, 39, 4, face, '#1f1816');
  const h = b.shift(p.head);
  h.oval(19, 25, 5, 6, skin, { line: false });
  h.oval(20, 18, 4, 2.2, face);
  h.oval(12, 22, 6, 8, face, { p: 2.3 });
  puff(h, 13, 14, 5, wool);
  h.eye(9, 19);
  h.box(7, 27, 2, 1, shade(face, 1.4));
}

const PIG = ['#f3a9a8', '#e58f94', '#c98a74'];
function pig(b: Brush, p: Pose): void {
  const coat = PIG[p.look], dark = shade(coat, 0.62);
  for (const x of [24, 42]) b.leg(x, 42, 5, shade(coat, 0.75), dark);
  b.box(53, 25, 3, 2, dark); b.box(55, 23, 2, 3, dark); b.box(52, 22, 4, 2, dark);
  const body = b.oval(35, 33, 19, 12, coat, { p: 2.5 });
  if (p.look === 2) for (const [x, y, r] of [[40, 28, 6], [28, 37, 4]]) b.oval(x, y, r, r, '#5a3f38', { line: false, clip: body });
  for (const x of [19, 46]) b.leg(x, 43, 6, coat, dark);
  const h = b.shift(p.head);
  h.oval(22, 21, 4, 5, shade(coat, 0.85));
  const face = h.oval(15, 30, 9, 9, coat, { p: 2.3 });
  h.oval(12, 34, 6, 4, shade(coat, 1.02), { line: false, clip: face });
  h.oval(11, 21, 4, 5, shade(coat, 0.9));
  h.oval(7, 32, 4.5, 4.5, shade(coat, 0.92), { p: 2.4 });
  h.box(5, 31, 1, 3, '#7d3f44');
  h.box(8, 31, 1, 3, '#7d3f44');
  h.eye(12, 26);
}

const HEN = [['#fbf6ea', '#d9cdb8'], ['#b8703a', '#7d4522'], ['#4a4348', '#2d282c']];
function chicken(b: Brush, p: Pose): void {
  const chick = p.size === 'young';
  const [coat, tail] = chick ? ['#ffd84a', '#e9b528'] : HEN[p.look];
  for (const x of [30 - b.stride, 35 + b.stride]) { b.box(x, 45, 2, 7, '#e39a1f'); b.box(x - 2, 51, 4, 1, '#e39a1f'); }
  if (!chick) { b.oval(43, 32, 4, 6, tail); b.oval(40, 30, 4, 6, tail); }
  b.oval(33, 39, 10, 8, coat);
  b.oval(36, 39, 6, 4.5, tail);
  const h = b.shift(p.head);
  h.oval(26, 34, 4, 7, coat, { line: false });
  if (!chick) for (const [x, y] of [[23, 23], [25, 21], [28, 22]]) h.box(x, y, 2, 4, '#d8302a');
  h.oval(25, 29, 5, 5, coat);
  h.box(18, 29, 3, 2, '#f0a020');
  h.box(18, 31, 2, 1, '#c97a14');
  if (!chick) h.box(21, 32, 2, 4, '#d8302a');
  h.box(23, 27, 2, 2, '#2b190f');
}

const HIVE = [['#f2c94c', '#e0a92e'], ['#8fc7d6', '#6aa8ba'], ['#f0b7a0', '#d89478']];
function hive(b: Brush, p: Pose): void {
  const [paint, line] = HIVE[p.look];
  for (const x of [20, 41]) b.box(x, 47, 3, 5, '#6b4226');
  for (const [y, h] of [[34, 13], [20, 13]]) {
    b.box(17, y, 30, h, shade(paint, 0.5));
    b.box(18, y + 1, 28, h - 2, paint);
    b.box(18, y + h - 4, 28, 3, line);
    b.box(18, y + 1, 28, 1, shade(paint, 1.1));
    b.box(29, y + 5, 6, 2, shade(paint, 0.5));
  }
  b.box(24, 43, 16, 2, '#3a2314');
  b.box(22, 45, 20, 2, '#8a5a35');
  if (p.ready) b.box(18, 18, 28, 2, '#3a2314');
  else {
    b.box(15, 16, 34, 4, '#6d766f');
    b.box(15, 16, 34, 1, '#a9b2ab');
  }
}

const PAINT: Record<PenId, (b: Brush, p: Pose) => void> = { coop: chicken, cowbarn: cow, goatshed: goat, fold: sheep, pigpen: pig, hives: hive };

export function drawAnimal(id: PenId, p: Pose): HTMLCanvasElement {
  const { el, ctx } = canvas(AFRAME.w, AFRAME.h);
  PAINT[id](new Brush(ctx, SCALE[p.size]), p);
  return el;
}

/** Half as big and on its way, for the pasture. */
export const MID = { w: 34, h: 28, x: 17, base: 27, scale: 0.5 };
export function drawMid(id: PenId, look: number, young: boolean, step: number, head = 0): HTMLCanvasElement {
  const big = canvas(AFRAME.w, AFRAME.h), { el, ctx } = canvas(MID.w, MID.h), s = MID.scale * (young ? 0.74 : 1);
  PAINT[id](new Brush(big.ctx, s, 0, step), { size: young ? 'young' : 'grown', look, head, ready: false });
  if (id === 'fold') WOOL.forEach(({ x, y, w, h }) => puff(new Brush(big.ctx, s), 32 + x + w / 2, 52 + y + h / 2 + 1, 7.4, SHEEP[look][0]));
  ctx.drawImage(big.el, MID.x - AFRAME.x, MID.base - AFRAME.base);
  return el;
}

/** One wool patch or one honeycomb frame in the same picture frame. */
export function drawPart(id: PenId, k: number, size: Size, look: number): HTMLCanvasElement {
  const { el, ctx } = canvas(AFRAME.w, AFRAME.h);
  const b = new Brush(ctx, SCALE[size]);
  const { x, y, w, h } = partsOf(id)[k];
  if (id === 'fold') puff(b, 32 + x + w / 2, 52 + y + h / 2 + 1, 7.4, SHEEP[look][0]);
  else {
    b.box(32 + x, 52 + y, w, 14, '#8a5a35');
    b.box(32 + x + 1, 52 + y + 2, w - 2, 12, '#f0a81f');
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) b.box(32 + x + 1 + i * 3 + (j % 2), 52 + y + 3 + j * 3, 2, 1, '#c97a14');
    b.box(32 + x + 1, 52 + y + 2, w - 2, 1, '#ffe08a');
    b.box(32 + x - 1, 52 + y, w + 2, 2, '#a8713f');
  }
  return el;
}

const cache = new Map<string, string>();
/** Picture for cards: the whole animal, with its wool or honey. */
export function animalImage(id: PenId, size: Size = 'grown', look = 0): string {
  const key = `${id}${size}${look}`;
  let url = cache.get(key);
  if (!url) {
    const el = drawAnimal(id, { size, look, head: 0, ready: id !== 'hives' });
    if (id === 'fold') WOOL.forEach((_, k) => el.getContext('2d')!.drawImage(drawPart(id, k, size, look), 0, 0));
    const b = BODY[id], s = SCALE[size];
    const { el: out, ctx } = canvas(Math.ceil((b.w + 6) * s), Math.ceil((b.h + 4) * s));
    ctx.drawImage(el, -Math.round(AFRAME.x + (b.x - 3) * s), out.height - AFRAME.base - 1);
    cache.set(key, url = out.toDataURL());
  }
  return url;
}

// ---- the small ones on the farm

export const SMALL = { w: 18, h: 15 };
type Mini = { body: [number, number]; leg: number; head: [number, number]; coat: (look: number) => string; mark: (look: number) => string; up: number };
const MINI: Record<Exclude<PenId, 'hives'>, Mini> = {
  coop: { body: [5, 4], leg: 2, head: [2, 3], up: 3, coat: (l) => HEN[l][0], mark: (l) => HEN[l][1] },
  cowbarn: { body: [10, 6], leg: 3, head: [4, 4], up: 1, coat: (l) => COW[l][0], mark: (l) => COW[l][1] },
  goatshed: { body: [7, 4], leg: 3, head: [3, 3], up: 2, coat: (l) => GOAT[l][0], mark: (l) => GOAT[l][1] },
  fold: { body: [9, 6], leg: 2, head: [3, 4], up: 0, coat: (l) => SHEEP[l][0], mark: (l) => SHEEP[l][1] },
  pigpen: { body: [9, 5], leg: 2, head: [4, 4], up: 0, coat: (l) => PIG[l], mark: (l) => shade(PIG[l], 0.75) },
};

/** A small animal looking left, with its feet at the bottom. Two steps make it walk. */
export function drawSmall(id: PenId, look: number, young: boolean, step: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(SMALL.w, SMALL.h);
  if (id === 'hives') return el;
  const m = MINI[id], k = young ? 0.7 : 1;
  const chick = id === 'coop' && young;
  const coat = chick ? '#ffd84a' : m.coat(look), mark = chick ? '#e9b528' : m.mark(look), line = shade(coat, 0.55);
  const w = Math.round(m.body[0] * k), h = Math.round(m.body[1] * k), leg = Math.max(1, Math.round(m.leg * k));
  const x = Math.round((SMALL.w - w) / 2) + 1, y = SMALL.h - leg - h;
  const legs = id === 'coop' ? '#e39a1f' : id === 'fold' ? m.mark(look) : line;
  const a = step ? 1 : 0;
  rect(c, x + a, y + h, 1, leg, legs);
  rect(c, x + w - 1 - a, y + h, 1, leg, legs);
  if (id !== 'coop' && !young) { rect(c, x + 2 - a, y + h, 1, leg, legs); rect(c, x + w - 3 + a, y + h, 1, leg, legs); }
  rect(c, x, y, w, h, coat);
  rect(c, x, y + h - 1, w, 1, shade(coat, 0.8));
  if (id === 'fold') { rect(c, x + 1, y - 1, w - 2, 1, coat); rect(c, x + 2, y + 2, 2, 1, line); rect(c, x + 6, y + 3, 2, 1, line); }
  else if (id === 'cowbarn') { rect(c, x + Math.round(w * 0.55), y, 3, 3, mark); rect(c, x + 1, y + 2, 2, 2, mark); }
  else if (id === 'coop') { rect(c, x + w, y - 1, 1, 3, mark); rect(c, x + 2, y + 1, 2, 2, mark); }
  else rect(c, x + 1, y, w - 2, 1, mark);
  if (id !== 'coop') rect(c, x + w, y + (id === 'pigpen' ? 1 : 0), 1, id === 'cowbarn' ? 4 : 2, line);
  const hw = Math.max(2, Math.round(m.head[0] * k)), hh = Math.max(2, Math.round(m.head[1] * k));
  const hx = x - hw + 1, hy = y - m.up + (step ? 1 : 0);
  const face = id === 'fold' ? mark : coat;
  rect(c, hx, hy, hw, hh, face);
  rect(c, hx + (id === 'coop' ? 0 : 1), hy + 1, 1, 1, id === 'fold' ? '#ffffff' : '#2b190f');
  if (id === 'cowbarn') { rect(c, hx, hy + hh - 1, 2, 1, '#f0b3a6'); if (!young) { rect(c, hx, hy - 1, 1, 1, '#e9dcc0'); rect(c, hx + hw - 1, hy - 1, 1, 1, '#e9dcc0'); } }
  if (id === 'pigpen') rect(c, hx - 1, hy + 2, 1, 2, mark);
  if (id === 'goatshed' && !young) { rect(c, hx + 1, hy - 2, 1, 2, '#8a7a66'); rect(c, hx, hy + hh, 1, 1, mark); }
  if (id === 'coop') { rect(c, hx - 1, hy + 1, 1, 1, '#f0a020'); if (!young) rect(c, hx, hy - 1, 2, 1, '#d8302a'); }
  return el;
}
