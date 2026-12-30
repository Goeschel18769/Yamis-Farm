import type { GrazerId } from './animals';

/** The yard in front of a stable and the pasture behind its fence, in art pixels. */
export interface Meadow {
  w: number;
  /** Nobody goes further up or down than this. */
  top: number;
  low: number;
  /** On a phone held upright the way out leads up, otherwise to the right. */
  tall: boolean;
  /** Where the fence stands, and the middle of the gate in it. */
  fence: number;
  mid: number;
  /** The stable stands in a corner, and other things in the way. */
  house: { x: number; y: number; w: number; h: number };
  things: readonly Thing[];
}
export type ThingKind = 'hay' | 'bush' | 'rock' | 'stump';
export interface Thing { x: number; y: number; r: number; kind: ThingKind }
const THINGS: readonly (readonly [ThingKind, number])[] = [['hay', 11], ['bush', 11], ['rock', 9], ['stump', 7]];

/** The yard and the pasture in a view of some size. The same seed always gives the same, and with another one the gate is somewhere else. */
export function meadow(w: number, top: number, low: number, seed: number): Meadow {
  let s = (seed * 7_919 + 104_729) % 2_147_483_647;
  const r = (): number => (s = (s * 16_807) % 2_147_483_647) / 2_147_483_647, high = low - top, tall = w < high * 1.3;
  for (let k = 0; k < 4; k++) r();
  const pick = (): readonly [ThingKind, number] => THINGS[Math.floor(r() * THINGS.length)], things: Thing[] = [];
  const add = (x: number, y: number): void => { const [kind, size] = pick(); things.push({ x: Math.round(x), y: Math.round(y), r: size, kind }); };
  if (tall) {
    const fence = Math.round(top + high * 0.3), mid = Math.round(44 + r() * (w - 88)), house = { x: 0, y: fence + 36, w: 62, h: 46 }, under = house.y + house.h;
    // One thing next to the stable, and one below it where there is room.
    add(house.w + 50 + r() * Math.max(0, w - house.w - 92), fence + 56 + r() * 22);
    if (low - under > 78) add(30 + r() * (w - 60), under + 34 + r() * (low - under - 66));
    return { w, top, low, tall, fence, mid, house, things };
  }
  const fence = Math.round(w * 0.64), mid = Math.round(top + 36 + r() * (high - 72)), house = { x: 0, y: top - 10, w: 72, h: 52 }, up = r() < 0.5;
  // One in the upper half and one in the lower half, never right in front of the gate.
  add(fence * (0.6 + r() * 0.12), up ? top + 24 + r() * 14 : low - 34 + r() * 12);
  add(fence * (0.42 + r() * 0.1), up ? low - 34 + r() * 12 : top + 30 + r() * 14);
  return { w, top, low, tall, fence, mid, house, things };
}
export interface Beast { x: number; y: number; vx: number; vy: number; face: 1 | -1; out: boolean; seed: number; /** Seconds a goat still stands there and thinks. */ stubborn: number; /** Where it grazes. */ to?: { x: number; y: number } }

interface Kind {
  /** How close the dog may come, and how hard they push away from it. */
  fear: number;
  push: number;
  /** Pixels per second, and after the dog has barked. */
  speed: number;
  hurry: number;
  /** How much they want to be together, and how far apart they stay. */
  flock: number;
  apart: number;
  /** They have been there before: part of the push that goes towards the gate. */
  sense: number;
  /** How much they stroll around on their own. */
  stroll: number;
  drag: number;
}
/** Hens go in all directions, cows are slow and need the dog close to them, goats have a will of their own, and sheep stay together. */
export const KINDS: Record<GrazerId, Kind> = {
  coop: { fear: 40, push: 400, speed: 56, hurry: 80, flock: 1.2, apart: 13, sense: 0.12, stroll: 14, drag: 3 },
  cowbarn: { fear: 44, push: 270, speed: 38, hurry: 50, flock: 1.1, apart: 27, sense: 0.2, stroll: 5, drag: 2.4 },
  goatshed: { fear: 46, push: 340, speed: 52, hurry: 72, flock: 0.9, apart: 21, sense: 0.12, stroll: 10, drag: 2.5 },
  fold: { fear: 50, push: 330, speed: 48, hurry: 66, flock: 1.8, apart: 20, sense: 0.2, stroll: 7, drag: 2.3 },
};
/** Half as wide as the gate is open. */
export const GATE = 21;
const DOG = 135, BARK = 0.4, SMALL = 0.78;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** A herd on its way to the pasture. The dog runs after the pointer, and everybody shies away from it. */
export class Flock {
  readonly dog: { x: number; y: number; face: 1 | -1; running: boolean };
  readonly beasts: Beast[];
  /** Seconds since the dog has started. They go slower where the ways are longer, so that every window is as good as the next. */
  time = 0;
  /** Seconds the last bark still works. */
  bark = 0;
  private goal: { x: number; y: number } | undefined;
  private begun = false;
  private t = 0;
  private far: number;

  /** For every one of them whether it is out already. */
  constructor(private m: Meadow, readonly id: GrazerId, outs: readonly boolean[], private random: () => number = Math.random) {
    const { tall, low, top, fence, w } = m, gap = KINDS[id].apart, n = outs.length, found: { x: number; y: number }[] = [];
    this.far = Math.max(1, (tall ? Math.hypot(w, low - fence) / SMALL : Math.hypot(fence, low - top)) / 270);
    // They stand all over the yard, each with some room around it.
    const [x0, x1, y0, y1] = tall ? [24, w - 24, fence + (low - fence) * 0.42, low - 16] : [24, fence * 0.62, top + 22, low - 14];
    for (let k = 0, near = gap * 1.7; found.length < n; k++) {
      const p = { x: x0 + random() * (x1 - x0), y: y0 + random() * (y1 - y0) };
      if (k % 40 === 39) near *= 0.85;
      if (k > 900 || (!this.inHouse(p.x, p.y, 12) && m.things.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > o.r + 12) && found.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > near))) found.push(p);
    }
    this.beasts = found.map((p, i) => ({ ...p, ...(outs[i] && this.spot(i, n)), vx: 0, vy: 0, face: i % 3 ? 1 : -1, out: outs[i], seed: i * 1.7 + random() * 3, stubborn: 0, ...(outs[i] && { to: this.spot(i, n) }) }));
    this.dog = tall ? { x: w * 0.7, y: low - 4, face: -1, running: false } : { x: 14, y: low - 4, face: 1, running: false };
  }

  /** Small screens have shorter ways, so everybody is a little slower there. */
  private get pace(): number {
    return this.m.tall ? SMALL : 1;
  }

  /** How far through the fence something is, and how far from the middle of the gate. */
  private past(p: { x: number; y: number }): number { return this.m.tall ? this.m.fence - p.y : p.x - this.m.fence; }
  private aside(p: { x: number; y: number }): number { return this.m.tall ? p.x - this.m.mid : p.y - this.m.mid; }

  get waiting(): number {
    return this.beasts.filter((b) => !b.out).length;
  }

  lead(x: number, y: number): void {
    this.goal = { x, y };
    this.begun = true;
  }

  /** How high the dog is in the air. No fence is in its way. */
  get hop(): number {
    return Math.abs(this.aside(this.dog)) < GATE - 4 ? 0 : Math.max(0, 1 - (this.past(this.dog) / 13) ** 2);
  }

  /** The pointer is gone, and the dog stays where it is. */
  stay(): void {
    this.goal = undefined;
  }

  call(): void {
    this.bark = BARK;
    this.begun = true;
  }

  private inHouse(x: number, y: number, by: number): boolean {
    const { house: k } = this.m;
    return x > k.x - by && x < k.x + k.w + by && y > k.y - by && y < k.y + k.h + by * 0.4;
  }

  /** Goes on for a moment. Gives back who went through the gate. */
  step(dt: number): Beast[] {
    this.t += dt;
    this.bark = Math.max(0, this.bark - dt);
    if (this.begun && this.waiting) this.time += dt / this.far;
    this.run(dt);
    const now: Beast[] = [];
    this.beasts.forEach((b, i) => { if (b.out) this.graze(b, dt); else if (this.flee(b, dt)) { b.out = true; b.to = this.spot(i, this.beasts.length); now.push(b); } });
    return now;
  }

  private run(dt: number): void {
    const { dog, goal, m } = this;
    dog.running = false;
    if (!goal) return;
    const a = goal.x - dog.x, b = goal.y - dog.y, d = Math.hypot(a, b);
    if (d < 3) return;
    const v = Math.min(d * 5, DOG * this.pace) * dt, x = clamp(dog.x + (a / d) * v, 9, m.w - 9), y = clamp(dog.y + (b / d) * v, m.top + 8, m.low);
    dog.running = true;
    if (Math.abs(a) > 3) dog.face = a > 0 ? 1 : -1;
    if (!this.inHouse(x, dog.y, 4)) dog.x = x;
    if (!this.inHouse(dog.x, y, 4)) dog.y = y;
    this.around(dog, 4);
  }

  /** Nobody walks through a tree. */
  private around(p: { x: number; y: number }, by: number): void {
    for (const o of this.m.things) {
      const x = p.x - o.x, y = p.y - o.y, d = Math.hypot(x, y) || 1, r = o.r + by;
      if (d < r) { p.x = o.x + (x / d) * r; p.y = o.y + (y / d) * r; }
    }
  }

  /** One that is still in the yard. True once it is through the gate. */
  private flee(b: Beast, dt: number): boolean {
    const { m, dog, t } = this, k = KINDS[this.id], loud = this.bark > 0, dx = b.x - dog.x, dy = b.y - dog.y, d = Math.hypot(dx, dy) || 1, fear = k.fear * (loud ? 1.45 : 1), scared = d < fear;
    let ax = 0, ay = 0;
    if (this.id === 'goatshed') {
      // Now and then a goat just stands there, until the dog barks.
      if (loud && scared) b.stubborn = 0;
      else if (b.stubborn > 0) b.stubborn -= dt;
      else if (scared && this.random() < dt * 0.22) b.stubborn = 1.6;
    }
    if (scared && b.stubborn <= 0) {
      const f = ((fear - d) / fear) * k.push * (loud ? 1.45 : 1), turn = this.id === 'coop' ? Math.sin(t * 5 + b.seed * 9) * (loud ? 0.9 : 0.45) : 0;
      const gx = (m.tall ? m.mid : m.fence + 14) - b.x, gy = (m.tall ? m.fence - 14 : m.mid) - b.y, g = Math.hypot(gx, gy) || 1;
      ax += (dx / d) * f - (dy / d) * f * turn + (gx / g) * f * k.sense;
      ay += (dy / d) * f + (dx / d) * f * turn + (gy / g) * f * k.sense;
    }
    let mx = 0, my = 0, n = 0;
    for (const o of this.beasts) {
      if (o === b || o.out) continue;
      const ox = o.x - b.x, oy = (o.y - b.y) * 1.3, q = Math.hypot(ox, oy) || 1;
      if (q < k.apart) { const f = (1 - q / k.apart) * 240; ax -= (ox / q) * f; ay -= (oy / q) * f; }
      mx += o.x; my += o.y; n++;
    }
    if (n && d < fear + 30) { ax += (mx / n - b.x) * k.flock; ay += (my / n - b.y) * k.flock; }
    if (!scared) { ax += Math.cos(t * 0.6 + b.seed * 3) * k.stroll; ay += Math.sin(t * 0.7 + b.seed * 5) * k.stroll; }
    // Nobody likes to stand right at the edge, so there is always room for the dog behind them.
    const { house: h } = m;
    ax += Math.max(0, 24 - b.x) * 12 - Math.max(0, b.x - m.w + 24) * 12;
    ay += Math.max(0, m.top + 20 - b.y) * 12 - Math.max(0, b.y - m.low + 14) * 12;
    if (this.inHouse(b.x, b.y, 14)) { const rx = b.x - h.x - h.w, ry = m.tall ? h.y - b.y : b.y - h.y - h.h; if (rx > ry) ax += 150; else ay += m.tall ? -150 : 150; }
    for (const o of m.things) { const q = Math.hypot(b.x - o.x, b.y - o.y) || 1, r = o.r + 13; if (q < r) { const f = (1 - (q - o.r) / 13) * 190; ax += ((b.x - o.x) / q) * f; ay += ((b.y - o.y) / q) * f; } }
    // The open gate looks good to them.
    const far = -this.past(b), off = this.aside(b);
    if (far < 34 && Math.abs(off) < GATE + 12 && scared) { const to = -off * 5; if (m.tall) { ax += to; ay -= 60; } else { ay += to; ax += 60; } }
    b.vx += (ax - b.vx * k.drag) * dt;
    b.vy += (ay - b.vy * k.drag) * dt;
    const v = Math.hypot(b.vx, b.vy), max = (b.stubborn > 0 ? 5 : loud && scared ? k.hurry : k.speed) * this.pace;
    if (v > max) { b.vx *= max / v; b.vy *= max / v; }
    let x = clamp(b.x + b.vx * dt, 14, m.w - 14), y = clamp(b.y + b.vy * dt, m.top + 12, m.low - 4);
    if (this.inHouse(x, b.y, 5)) { x = b.x; b.vx = 0; }
    if (this.inHouse(x, y, 5)) { y = b.y; b.vy = 0; }
    if (this.past({ x, y }) > -7 && Math.abs(this.aside({ x, y })) > GATE - 4) {
      if (m.tall) { y = Math.max(y, Math.min(b.y, m.fence + 7)); b.vy *= -0.3; } else { x = Math.min(x, Math.max(b.x, m.fence - 7)); b.vx *= -0.3; }
    }
    if (Math.abs(b.vx) > 5) b.face = b.vx > 0 ? 1 : -1;
    b.x = x;
    b.y = y;
    this.around(b, 5);
    return this.past(b) > 8;
  }

  /** Places on the pasture, well spread. */
  private spot(i: number, n: number): { x: number; y: number } {
    const { m } = this, r = (k: number): number => { const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    if (m.tall) { const cols = Math.ceil(n / 2); return { x: 20 + ((i % cols) + 0.5 + (r(1) - 0.5) * 0.5) * ((m.w - 40) / cols), y: m.top + 22 + (i < cols ? 0.25 : 0.75) * Math.max(10, m.fence - m.top - 34) + (r(2) - 0.5) * 6 }; }
    const rows = Math.ceil(n / 2);
    return { x: m.fence + 24 + (i < rows ? 0.28 : 0.76) * Math.max(10, m.w - m.fence - 44) + (r(1) - 0.5) * 10, y: m.top + 22 + ((i % rows) + 0.5 + (r(2) - 0.5) * 0.4) * ((m.low - m.top - 28) / rows) };
  }

  private graze(b: Beast, dt: number): void {
    const to = b.to!, a = to.x - b.x, c = to.y - b.y, d = Math.hypot(a, c), v = d < 2 ? 0 : Math.min(d * 2, KINDS[this.id].speed * 0.7);
    b.vx = d < 2 ? 0 : (a / d) * v;
    b.vy = d < 2 ? 0 : (c / d) * v;
    // Out of the gate first, then to their places.
    if (this.past(b) < 16) { if (this.m.tall) { b.vy = -28; b.vx *= 0.3; } else { b.vx = 28; b.vy *= 0.3; } }
    if (Math.abs(b.vx) > 5) b.face = b.vx > 0 ? 1 : -1;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
}
