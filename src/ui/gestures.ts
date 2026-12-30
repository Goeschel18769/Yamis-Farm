import {
  BOARD, CHURN, GRINDER, HIDE, JAR, MILL, OVEN, PAN, PAN_AT, POT, PRESS, WIND, cutOf, drawBake, drawBeat, drawBoard, drawBrush, drawBubble, drawButter, drawChurn, drawCounter, drawDough, drawFood, drawFrame, drawGrinder, drawHand, drawHook,
  drawKnife, drawLadle, drawMarks, drawMill, drawOvenFront, drawPan, drawPiece, drawPot, drawPreserve, drawPress, drawReady, drawRound, drawSack, drawScraper, drawSmokehouse, drawSpoon, drawStovetop, drawStream, drawTabletop, drawTray, drawWay, jarX,
  piecesOf, type Spot,
} from '../art/cooking';
import { drawGauge } from '../art/kiln';
import type { EffectId } from '../audio/effects';
import { good as goodOf } from '../core/goods';
import type { Recipe, StationId } from '../core/recipes';
import { Bits, clamp, type View } from '../scene/place';

/** Nine ways to cook with your own hands, and three for the workshop. Each is a handful of moves, and nothing can burn. */

const TAU = Math.PI * 2;
/** What is drawn needs this much room, everything around it is only wall. */
export const NEEDS = { w: 112, h: 108 };
const SPARKS = ['#a8f05a', '#ffffff', '#ffd84a'], DUST = ['#8d7a68', '#b9a590'];
/** Seconds without a hand until the game shows once more how it goes. */
const PATIENCE = 4;

export interface Hooks {
  view: View;
  recipe: Recipe;
  /** It was done before, so nobody has to show how. The first time also waits for the first move. */
  known: boolean;
  told: (good: boolean) => void;
  play: (id: EffectId, gap?: number) => void;
}

const near = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);
const mixed = <T>(list: readonly T[]): T[] => list.map((v) => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

/** One piece of work. It draws itself, and tells how every move went. */
export abstract class Work {
  abstract readonly moves: number;
  /** A tool lies under the pointer, so nobody needs to see that as well. */
  readonly tool: boolean = false;
  held = false;
  /** Seconds since somebody did something. */
  idle = 0;
  protected t = 0;
  /** How many moves are over. */
  protected n = 0;
  protected x = 0;
  protected y = 0;
  /** Where the gauge lies. */
  protected low = 0;
  protected back!: HTMLCanvasElement;
  protected readonly bits: Bits;
  protected readonly v: View;
  protected readonly r: Recipe;
  protected readonly pieces: readonly string[];

  constructor(protected on: Hooks) {
    this.v = on.view;
    this.r = on.recipe;
    this.bits = new Bits(on.view);
    this.pieces = piecesOf(on.recipe);
  }

  /** The view has a new size. `foot` stands so many pixels below the middle. */
  protected middle(foot: number): void {
    const { w, h } = this.v, rest = Math.round((h - NEEDS.h) / 2);
    this.x = Math.round(w / 2);
    this.y = rest + foot;
    this.low = rest + 97;
  }
  abstract fit(): void;
  protected abstract paint(dt: number): void;
  /** The hand that shows how it goes. */
  protected abstract hint(): void;

  down(_x: number, _y: number): void { this.held = true; }
  move(_x: number, _y: number, _held: boolean): void { /* most things only care for a click */ }
  up(): void { this.held = false; }
  /** The space bar, or an arrow key that points to a side. */
  key(on: boolean, _side: number): void { if (on) this.down(this.x, this.y); else this.up(); }

  get over(): boolean {
    return this.n >= this.moves;
  }

  draw(dt: number): void {
    const { v } = this;
    this.t += dt;
    this.idle += dt;
    v.c.drawImage(this.back, 0, 0);
    this.paint(dt);
    this.bits.draw(dt);
    if (!this.over && (!this.on.known || this.idle > PATIENCE)) this.hint();
  }

  protected tell(good: boolean, x: number, y: number): void {
    if (this.over) return;
    this.n++;
    this.bits.add(good ? 16 : 6, x, y, good ? SPARKS : DUST, { speed: 46, up: 46, time: 0.6, spread: 5 });
    this.on.told(good);
  }
}

// ---- round and round

/** Turns in a second: too slow, just right and too fast. */
const EVEN = { low: 0.65, high: 1.4, top: 2 };
/** So much of a turn has to be at the right speed. */
const STEADY = 0.6;

/** Follows a hand that goes around in circles. */
class Circle {
  private last: number | undefined;
  /** Turns since the last look. */
  moved = 0;
  constructor(private at: () => Spot & { rx: number; ry: number }) {}

  private angle(x: number, y: number): number | undefined {
    const a = this.at(), dx = (x - a.x) / a.rx, dy = (y - a.y) / a.ry;
    return Math.hypot(dx, dy) < 0.2 ? undefined : Math.atan2(dy, dx);
  }
  grab(x: number, y: number): void { this.last = this.angle(x, y); }
  let(): void { this.last = undefined; }
  follow(x: number, y: number): void {
    const a = this.angle(x, y);
    if (a !== undefined && this.last !== undefined) { const by = a - this.last; this.moved += by / TAU - Math.round(by / TAU); }
    this.last = a;
  }
  take(): number { const by = this.moved; this.moved = 0; return by; }
}

/** A crank wants to be turned at an even speed: the mill, the bone mill, and the spool at the bait bench. */
class Crank extends Work {
  readonly moves = 5;
  private turn = 0.5;
  private speed = 0;
  /** Part of the turn that is under way, and how much of it was at the right speed. */
  private gone = 0;
  private far = 0;
  private fine = 0;
  private dir = 1;
  private keys = false;
  private push = 0;
  private heard = 0;
  private circle = new Circle(() => { const a = this.axis; return { x: a.x, y: a.y, rx: a.rx, ry: (a.rx + a.ry) / 2 }; });

  constructor(on: Hooks, private kind: 'mill' | 'grinder' | 'bench') {
    super(on);
  }

  fit(): void {
    const { w, h } = this.v;
    this.middle({ mill: 40, grinder: 90, bench: 44 }[this.kind]);
    this.back = this.kind === 'mill' ? drawCounter(w, h, this.y - 14, false) : drawCounter(w, h, this.low - 22, true);
  }

  /** The middle of the circle that the grip makes. */
  private get axis(): Spot & { rx: number; ry: number } {
    const { x, y } = this;
    if (this.kind === 'mill') return { x, y: y - 18, rx: MILL.rx * MILL.hand, ry: MILL.ry * MILL.hand };
    return this.kind === 'grinder' ? { x: x + GRINDER.x, y: y + GRINDER.y, rx: GRINDER.r, ry: GRINDER.r } : { x, y, rx: WIND.rx, ry: WIND.ry };
  }

  override down(x: number, y: number): void { super.down(x, y); this.circle.grab(x, y); }
  override move(x: number, y: number, held: boolean): void { if (held) this.circle.follow(x, y); }
  override up(): void { super.up(); this.circle.let(); }
  override key(on: boolean): void { this.keys = on; }

  protected paint(dt: number): void {
    const { x, y, v: { c, w }, r, kind, pieces } = this;
    this.push = clamp(this.push + (this.keys ? 1.6 : -2) * dt, 0, 1.9);
    // Nobody turns a stone faster than that.
    const by = clamp(this.circle.take() + this.push * dt, -3 * dt, 3 * dt);
    this.speed += (Math.abs(by) / Math.max(dt, 0.001) - this.speed) * Math.min(1, dt * 6);
    const even = this.speed >= EVEN.low && this.speed <= EVEN.high;
    if (!this.over) {
      this.turn += by * TAU;
      this.far += Math.abs(by);
      if (even) this.fine += Math.abs(by);
      // It may go either way, but not back and forth.
      this.gone += by * this.dir;
      if (this.gone < 0) { this.gone = -this.gone; this.dir = -this.dir; }
      this.heard += Math.abs(by);
      if (this.heard > 0.25) { this.heard = 0; this.on.play(kind === 'bench' ? 'reel' : 'grind', 0.1); this.crumbs(); }
      if (this.gone >= 1) {
        const a = this.axis, good = this.fine >= this.far * STEADY;
        this.gone -= 1;
        this.far = this.fine = 0;
        this.tell(good, a.x + Math.cos(this.turn) * a.rx, a.y + Math.sin(this.turn) * a.ry);
      }
    }
    const full = clamp((this.n + this.gone) / this.moves);
    if (kind === 'mill') {
      if (w >= 170) { drawSack(c, x - 72, y + 34, pieces[0], 1 - full); drawSack(c, x + 73, y + 34, r.color, full); }
      drawMill(c, x, y, this.turn, pieces, r.color, full);
    } else if (kind === 'grinder') drawGrinder(c, x, y, this.turn, full);
    else drawHook(c, x, y, this.turn, full);
    drawGauge(c, x, this.low, 80, Math.min(1, this.speed / EVEN.top), EVEN.low / EVEN.top, EVEN.high / EVEN.top);
  }

  private crumbs(): void {
    const { x, y, r, kind, bits } = this, a = Math.random() * TAU;
    if (kind === 'mill') bits.add(5, x + Math.cos(a) * 41, y + 10 + Math.sin(a) * 26, [r.color, '#ffffff'], { speed: 14, up: 8, time: 0.4 });
    else if (kind === 'grinder') bits.add(4, x - 34, y - 32, ['#f0e9d8', '#ffffff'], { speed: 8, up: 4, time: 0.6 });
  }

  protected hint(): void {
    const { axis: a, v: { c, calm }, turn } = this, k = turn + (calm ? 0 : clamp(((this.t % 1.9) - 0.3) / 1.2) * TAU);
    if (this.held) return;
    drawRound(c, a.x, a.y, a.rx, a.ry, turn);
    drawHand(c, a.x + Math.cos(k) * a.rx, a.y + Math.sin(k) * a.ry, 'grab', true);
  }
}

// ---- strokes

/** How far from the middle of the ring a stroke may end. */
const RING = 7.5;

/** Pull along the arrow and let go in the ring: dough, trays and hides. */
abstract class Strokes extends Work {
  /** Seen from the middle of the thing. */
  protected from: Spot = { x: 0, y: 0 };
  protected to: Spot = { x: 0, y: 0 };
  protected pull: Spot = { x: 0, y: 0 };
  private start: Spot | undefined;
  private keys = false;
  /** Until the next arrow is there. */
  protected rest = 0;

  /** Where the next arrow goes. */
  protected abstract aim(): void;
  protected abstract stroked(good: boolean, hand: Spot): void;
  protected get strokes(): boolean { return !this.over; }

  protected get hand(): Spot { return { x: this.from.x + this.pull.x, y: this.from.y + this.pull.y }; }

  override down(x: number, y: number): void {
    if (!this.strokes || this.rest > 0) return;
    super.down(x, y);
    this.start = { x, y };
    this.pull = { x: 0, y: 0 };
  }
  override move(x: number, y: number, held: boolean): void {
    if (!held || !this.start) return;
    const dx = x - this.start.x, dy = y - this.start.y, k = Math.min(1, 58 / Math.max(1, Math.hypot(dx, dy)));
    this.pull = { x: dx * k, y: dy * k };
  }
  override up(): void {
    super.up();
    if (!this.start && !this.keys) return;
    this.start = undefined;
    this.keys = false;
    if (Math.hypot(this.pull.x, this.pull.y) < 8) return;
    const { hand } = this, good = near(hand, this.to) <= RING;
    this.rest = 0.24;
    this.stroked(good, hand);
    this.tell(good, this.x + hand.x, this.y + hand.y);
    if (this.strokes) this.aim();
  }
  /** Any key pulls along the arrow. What counts is when it is let go. */
  override key(on: boolean): void {
    if (!on) return this.up();
    if (!this.strokes || this.rest > 0 || this.start) return;
    this.keys = true;
    this.pull = { x: 0, y: 0 };
  }

  protected step(dt: number): void {
    this.rest = Math.max(0, this.rest - dt);
    if (this.keys) {
      const long = near(this.from, this.to), far = Math.min(58, Math.hypot(this.pull.x, this.pull.y) + dt * 52);
      this.pull = { x: ((this.to.x - this.from.x) / long) * far, y: ((this.to.y - this.from.y) / long) * far };
    } else if (!this.start) { const k = Math.max(0, 1 - dt * 14); this.pull = { x: this.pull.x * k, y: this.pull.y * k }; }
  }

  protected way(): void {
    const { x, y, from, to } = this;
    if (this.strokes && this.rest <= 0) drawWay(this.v.c, { x: x + from.x, y: y + from.y }, { x: x + to.x, y: y + to.y }, this.v.calm ? 0 : this.t, (this.start !== undefined || this.keys) && near(this.hand, to) <= RING);
  }

  protected hint(): void {
    if (!this.strokes || this.rest > 0 || this.start) return;
    const k = this.v.calm ? 0 : clamp((this.t % 1.7) / 1.1 - 0.12);
    drawHand(this.v.c, this.x + this.from.x + (this.to.x - this.from.x) * k, this.y + this.from.y + (this.to.y - this.from.y) * k, 'grab', k > 0 && k < 1);
  }
}

/** Scrape a hide until it is leather, in three rows from both sides. */
class Scrape extends Strokes {
  readonly moves = 6;
  private bands: { a: Spot; b: Spot }[] = [];
  private order = mixed([[-15, -1], [-15, 1], [1, -1], [1, 1], [16, -1], [16, 1]] as const);

  fit(): void {
    this.middle(51);
    this.back = drawCounter(this.v.w, this.v.h, this.low + 1, true);
    if (!this.n) this.aim();
  }
  protected aim(): void {
    const [y, side] = this.order[this.n], out = { x: side * (HIDE.w - 5), y }, mid = { x: side * -2, y };
    [this.from, this.to] = Math.random() < 0.5 ? [out, mid] : [mid, out];
  }
  protected stroked(good: boolean, hand: Spot): void {
    // The hide only gives way along the arrow.
    this.bands.push({ a: this.from, b: good ? this.to : { x: hand.x, y: this.from.y } });
    this.on.play('rasp', 0.1);
  }
  protected paint(dt: number): void {
    const { x, y, v: { c }, from, hand, r } = this;
    this.step(dt);
    const now = !this.over && this.pull.x !== 0 && this.rest <= 0 ? [...this.bands, { a: from, b: { x: hand.x, y: from.y } }] : this.bands;
    drawFrame(c, x, y, goodOf(r.needs[0].id).color, goodOf('leather').color, now);
    if (this.over) return;
    this.way();
    if (this.rest <= 0) drawScraper(c, x + hand.x, y + hand.y, true);
    if (this.held && Math.random() < 0.3) this.bits.add(1, x + hand.x, y + hand.y, ['#fff4e0', '#d8c4a0'], { speed: 20, up: 20 });
  }
}

/** Seconds from raw to dark, and when it is golden. */
const BAKE = { time: 3.6, low: 0.56, high: 0.76 };

/** Knead the dough, or oil what is on the tray. Then take it out of the oven when it is golden. */
class Oven extends Strokes {
  readonly moves = 5;
  private dough = this.r.shape === 'loaf' || this.r.shape === 'pie';
  /** The filling of a pie does not colour the dough. */
  private paste = this.r.shape === 'pie' && !this.r.id.endsWith('cake') ? '#e2b45e' : this.r.color;
  private front!: HTMLCanvasElement;
  private order = mixed([0, 1, 2, 3, 4, 5, 6, 7]);
  /** Seconds since the last stroke, and since it is out again. */
  private inside = 0;
  private baked = 0;
  private out = 0;

  fit(): void {
    const { w, h } = this.v;
    this.middle(54);
    this.front = drawCounter(w, h, this.low - 19, false);
    this.back = this.inside > 0.5 ? this.front : drawTabletop(w, h);
    if (!this.n) this.aim();
  }
  protected override get strokes(): boolean { return this.n < this.moves - 1; }
  protected aim(): void {
    if (this.dough) {
      const a = (this.order[this.n] * TAU) / 8;
      [this.from, this.to] = [{ x: 0, y: 0 }, { x: Math.cos(a) * 41, y: Math.sin(a) * 35 }];
    } else {
      const y = [-15, 0, 15, 0][this.n], side = this.order[this.n] % 2 ? 1 : -1;
      [this.from, this.to] = [{ x: -24 * side, y }, { x: 20 * side, y }];
    }
  }
  protected stroked(): void { this.on.play(this.dough ? 'knead' : 'brush', 0.1); }

  override down(x: number, y: number): void {
    if (this.strokes) return super.down(x, y);
    if (this.over || this.baked < 0.06) return;
    this.take();
  }
  override key(on: boolean): void { if (this.strokes) super.key(on); else if (on) this.down(0, 0); }

  private take(): void {
    const good = this.baked >= BAKE.low && this.baked <= BAKE.high;
    this.out = 0.001;
    this.on.play('steam', 0.4);
    this.tell(good, this.x, this.low - 26);
  }

  protected paint(dt: number): void {
    const { x, y, v: { c }, r, pieces, hand } = this;
    this.step(dt);
    if (!this.strokes) this.inside += dt;
    if (this.inside > 0.5 && this.back !== this.front) { this.back = this.front; c.drawImage(this.back, 0, 0); }
    if (this.back !== this.front) {
      const k = this.n / (this.moves - 1);
      if (this.dough) drawDough(c, x, y, this.pull, this.paste, k);
      else drawTray(c, x, y, pieces, k);
      this.way();
      if (!this.dough && this.strokes && this.rest <= 0) drawBrush(c, x + hand.x, y + hand.y);
      return;
    }
    if (!this.over && this.inside > 0.8) {
      this.baked += dt / BAKE.time;
      // The first time it waits until somebody takes it out.
      if (!this.on.known) this.baked = Math.min(this.baked, (BAKE.low + BAKE.high) / 2);
      if (this.baked >= 1) this.take();
    }
    if (this.out) this.out += dt;
    const foot = this.low - 4, deep = clamp((this.inside - 0.5) / 0.3), away = clamp(this.out / 0.3);
    drawOvenFront(c, x, foot, this.t);
    drawBake(c, x, Math.round(foot + OVEN.y + (1 - deep + away) * 16), r, this.baked, pieces);
    if (this.out && Math.random() < 0.4) this.bits.add(1, x, foot - 18, ['#ffffff', '#e8eef0'], { speed: 12, up: 26, g: -30, time: 1, spread: 14 });
    drawGauge(c, x, this.low, 80, this.baked, BAKE.low, BAKE.high);
  }

  protected override hint(): void {
    if (this.strokes) super.hint();
    else if (this.baked >= BAKE.low) drawHand(this.v.c, this.x + 4, this.low - 28, 'hand', this.v.calm || this.t % 0.7 < 0.35);
  }
}

// ---- pot

/** Seconds between two bubbles, seconds until one boils over, and how close the spoon has to come. */
const STIR = { gap: 0.95, life: 1.45, reach: 10, round: 25 };

/** Bring the spoon to every bubble before it boils over. */
class Stir extends Work {
  readonly moves = 7;
  override readonly tool = true;
  private spoon: Spot = { x: 14, y: -10 };
  private spots: { x: number; y: number; k: number }[] = [];
  private made = 0;
  private wait = 0.8;
  private side = 0;
  private spin = 0;
  private drift = 0.25;

  fit(): void {
    this.middle(54);
    this.back = drawStovetop(this.v.w, this.v.h, this.x, this.y, POT.r + 5);
  }

  override down(x: number, y: number): void { super.down(x, y); this.go(x, y); }
  override move(x: number, y: number, held: boolean): void { if (held || !this.v.touch) this.go(x, y); }
  /** A finger would cover the spoon, so that goes ahead of it. */
  private go(x: number, y: number): void { this.put({ x: x - this.x, y: y - this.y - (this.v.touch ? 8 : 0) }); }
  private put(to: Spot): void {
    const far = Math.hypot(to.x, to.y), k = Math.min(1, (POT.r - 8) / Math.max(1, far)), was = Math.atan2(this.spoon.y, this.spoon.x);
    this.spoon = { x: to.x * k, y: to.y * k };
    const by = Math.atan2(this.spoon.y, this.spoon.x) - was;
    if (far > 8) this.drift = clamp(this.drift + (by - Math.round(by / TAU) * TAU) * 0.5, -2.4, 2.4);
  }
  override key(on: boolean, side: number): void { this.side = on ? side || 1 : 0; }

  private bubble(): void {
    // Never where the spoon is already.
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * TAU, p = { x: Math.cos(a) * STIR.round, y: Math.sin(a) * STIR.round, k: 0 };
      if (near(p, this.spoon) < 24 || this.spots.some((s) => near(s, p) < 24)) continue;
      this.spots.push(p);
      break;
    }
    this.made++;
    this.wait = STIR.gap;
    this.on.play('bubble', 0.05);
  }

  protected paint(dt: number): void {
    const { x, y, v: { c }, r } = this;
    if (this.side) { const a = Math.atan2(this.spoon.y, this.spoon.x) + this.side * dt * 4.6; this.put({ x: Math.cos(a) * STIR.round, y: Math.sin(a) * STIR.round }); }
    this.drift += (Math.sign(this.drift) * 0.25 - this.drift) * Math.min(1, dt * 1.5);
    this.spin += this.drift * dt;
    // The first one ever waits as long as it takes.
    const first = !this.on.known && !this.n;
    this.wait -= dt;
    if (this.wait <= 0 && this.made < this.moves && this.spots.length < (first ? 1 : 2)) this.bubble();
    drawPot(c, x, y, r.color, this.pieces, this.spin);
    for (const s of [...this.spots]) {
      s.k += dt / STIR.life;
      if (first) s.k = Math.min(s.k, 0.55);
      const hit = near(s, this.spoon) <= STIR.reach;
      if (hit || s.k >= 1) {
        this.spots.splice(this.spots.indexOf(s), 1);
        this.bits.add(8, x + s.x, y + s.y, [r.color, '#ffffff'], { speed: 34, up: hit ? 20 : 50, time: 0.5 });
        this.on.play(hit ? 'stir' : 'steam', 0.05);
        this.tell(hit, x + s.x, y + s.y);
      } else drawBubble(c, x + s.x, y + s.y, s.k, r.color);
    }
    drawSpoon(c, Math.round(x + this.spoon.x), Math.round(y + this.spoon.y));
  }

  protected hint(): void {
    const [s] = this.spots, { spoon } = this;
    if (!s || (this.held && this.idle < 1)) return;
    const k = this.v.calm ? 1 : clamp((this.t % 1.5) / 0.9);
    drawHand(this.v.c, this.x + spoon.x + (s.x - spoon.x) * k, this.y + spoon.y + (s.y - spoon.y) * k + (this.v.touch ? 8 : 0), 'grab', true);
  }
}

// ---- skillet

/** Seconds until the first piece is brown, from one to the next, and how long each waits before it turns over by itself. */
const FRY = { first: 1.6, gap: 0.92, late: 1, early: 0.14 };

/** Turn every piece when its edge is brown. */
class Flip extends Work {
  readonly moves = PAN_AT.length;
  private clock = 0;
  private list = mixed(PAN_AT.map((_, i) => i)).map((k) => ({ ready: FRY.first + k * FRY.gap + Math.random() * 0.2, flip: 0, turned: false }));

  fit(): void {
    this.middle(50);
    this.back = drawStovetop(this.v.w, this.v.h, this.x, this.y, PAN.r + 2);
    drawPan(this.back.getContext('2d')!, this.x, this.y);
  }

  private turn(i: number): void {
    const p = this.list[i], at = PAN_AT[i], late = this.clock - p.ready;
    p.turned = true;
    p.flip = 0.001;
    this.on.play('flip', 0.03);
    this.tell(late >= -FRY.early && late < FRY.late, this.x + at.x, this.y + at.y);
  }

  override down(x: number, y: number): void {
    super.down(x, y);
    const all = PAN_AT.map((p, i) => ({ i, far: Math.hypot(x - this.x - p.x, y - this.y - p.y) })).filter(({ i, far }) => !this.list[i].turned && far < PAN.piece + 4).sort((a, b) => a.far - b.far);
    if (all.length) this.turn(all[0].i);
  }
  /** A key turns the one that has been waiting for longest. */
  override key(on: boolean): void {
    const next = this.next;
    if (on && next >= 0) this.turn(next);
  }
  private get next(): number {
    return this.list.reduce((best, p, i) => (!p.turned && (best < 0 || p.ready < this.list[best].ready) ? i : best), -1);
  }

  protected paint(dt: number): void {
    const { v: { c }, r, clock } = this, { next } = this;
    this.clock += dt;
    // The first one ever stays just right until it is turned.
    if (!this.on.known && !this.n) this.clock = Math.min(this.clock, FRY.first + 0.2);
    if (next >= 0 && clock > this.list[next].ready + FRY.late) this.turn(next);
    this.on.play('sizzle', 0.5);
    // Whatever is in the air comes last.
    const order = this.list.map((p, i) => ({ p, i })).sort((a, b) => a.p.flip % 1 - (b.p.flip % 1));
    for (const { p, i } of order) {
      if (p.flip && p.flip < 1) p.flip = Math.min(1, p.flip + dt * 3);
      const at = PAN_AT[i], late = clock - p.ready, x = this.x + at.x, y = this.y + at.y, up = p.flip % 1;
      drawPiece(c, x, y, r.color, late < 0 ? clock / p.ready : 1 + (late / FRY.late) * 0.5, p.flip > 0.5, up);
      if (!p.turned && late >= -FRY.early) drawReady(c, x, y, this.v.calm ? 0 : this.t);
      if (!p.turned && Math.random() < dt * 1.6) this.bits.add(1, x, y, ['#ffffff', '#e8eef0'], { speed: 6, up: 14, g: -20, time: 0.7, spread: 6 });
    }
  }

  protected hint(): void {
    const { next } = this;
    if (next < 0 || this.clock < this.list[next].ready - FRY.early) return;
    drawHand(this.v.c, this.x + PAN_AT[next].x + 2, this.y + PAN_AT[next].y - 1, 'hand', this.v.calm || this.t % 0.6 < 0.3);
  }
}

// ---- cutting board

/** Cut along the lines, in any order. */
class Slice extends Work {
  readonly moves = 6;
  override readonly tool = true;
  private what = cutOf(this.r);
  private marks = Array.from({ length: 6 }, (_, i) => Math.round((i - 2.5) * 12 + (Math.random() - 0.5) * 6));
  private cuts: number[] = [];
  private knife = -BOARD.half - 5;
  private side = 0;
  private chop = 0;

  fit(): void {
    this.middle(48);
    this.back = drawTabletop(this.v.w, this.v.h);
    drawBoard(this.back.getContext('2d')!, this.x, this.y);
  }

  private cut(): void {
    if (this.over || this.chop > 0.05) return;
    const at = clamp(this.knife, -BOARD.half + 2, BOARD.half - 2), mark = this.marks.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a)), good = Math.abs(mark - at) <= (this.v.touch ? 2.7 : 1.9);
    this.marks.splice(this.marks.indexOf(mark), 1);
    this.cuts.push(good ? mark : at);
    this.chop = 0.16;
    this.on.play('slice', 0.03);
    this.tell(good, this.x + at, this.y - BOARD.high - 4);
  }
  override down(x: number, y: number): void {
    super.down(x, y);
    this.knife = x - this.x;
    if (!this.v.touch) this.cut();
  }
  override move(x: number, _y: number, held: boolean): void { if (held || !this.v.touch) this.knife = x - this.x; }
  /** A finger first looks for the line and cuts when it is lifted. */
  override up(): void { if (this.held && this.v.touch) this.cut(); super.up(); }
  override key(on: boolean, side: number): void {
    if (side) this.side = on ? side : 0;
    else if (on) this.cut();
  }

  protected paint(dt: number): void {
    const { x, y, v: { c } } = this;
    this.chop = Math.max(0, this.chop - dt);
    this.knife = clamp(this.knife + this.side * dt * 42, -BOARD.half - 8, BOARD.half + 8);
    drawFood(c, x, y, this.what, this.cuts);
    drawMarks(c, x, y, this.marks);
    drawKnife(c, Math.round(x + this.knife), y, this.chop > 0 ? 1 : 0);
  }

  protected hint(): void {
    const mark = Math.min(...this.marks);
    if (!this.held) drawHand(this.v.c, this.x + mark, this.y + 12, 'hand', this.v.calm || this.t % 0.8 < 0.4);
  }
}

// ---- churn

/** Seconds from beat to beat, before the first one, and how much too early or too late still counts. */
const BEAT = { gap: 0.62, lead: 1.5, win: 0.13, speed: 46 };

/** Push down whenever a drop is in the green. */
class Beat extends Work {
  readonly moves = 8;
  private clock = 0;
  private beats = Array.from({ length: 8 }, (_, i) => ({ at: BEAT.lead + i * BEAT.gap, state: 'open' as 'open' | 'good' | 'bad' }));
  private began = this.on.known;
  private pushed = 0;
  private stick = 0;
  private butter = 0;

  fit(): void {
    this.middle(90);
    this.back = drawCounter(this.v.w, this.v.h, this.low - 22, false);
  }

  override down(x: number, y: number): void {
    super.down(x, y);
    this.pushed = 0.14;
    this.on.play('plunge', 0.05);
    this.bits.add(3, this.x, this.y - 55, ['#ffffff', '#f7f1e6'], { speed: 24, up: 34 });
    if (!this.began) { this.began = true; this.clock = BEAT.lead - BEAT.gap * 2; }
    const open = this.beats.filter((b) => b.state === 'open').sort((a, b) => Math.abs(a.at - this.clock) - Math.abs(b.at - this.clock))[0], off = open && Math.abs(open.at - this.clock);
    if (!open || off > BEAT.gap / 2) return;
    this.judge(open, off <= BEAT.win);
  }

  private judge(b: { state: 'open' | 'good' | 'bad' }, good: boolean): void {
    b.state = good ? 'good' : 'bad';
    this.butter += +good;
    this.tell(good, this.x - 28, this.low + 5);
  }

  protected paint(dt: number): void {
    const { x, y, v: { c }, r } = this, was = this.clock;
    if (this.began) this.clock += dt;
    for (const b of this.beats) {
      if (was < b.at && this.clock >= b.at) this.on.play('tick', 0.05);
      if (b.state === 'open' && this.clock > b.at + BEAT.win + 0.04) this.judge(b, false);
    }
    this.pushed = Math.max(0, this.pushed - dt);
    this.stick += ((this.held || this.pushed ? 1 : 0) - this.stick) * Math.min(1, dt * 20);
    drawChurn(c, x, y, this.stick);
    drawButter(c, x + 41, y - 2, this.butter, r.color);
    drawBeat(c, x, this.low - 2, this.beats.map((b) => ({ t: b.at - this.clock, state: b.state })), 100, BEAT.win, BEAT.speed);
  }

  protected hint(): void {
    const soon = this.beats.some((b) => Math.abs(b.at - this.clock) < BEAT.win), { calm } = this.v;
    drawHand(this.v.c, this.x + 6, this.y + CHURN.up + this.stick * CHURN.way, 'hand', this.began ? soon : calm || this.t % 0.9 < 0.4);
  }
}

// ---- cheese press

/** How far one turn of the wheel goes on the gauge, how fast it runs on by itself, and how wide the green is. */
const SCREW = { turn: 0.42, slow: 6, wide: 0.17 };

/** Turn the wheel up to the mark. It runs on a little after it is let go. */
class Screw extends Work {
  readonly moves = 4;
  private turn = -0.7;
  private at = 0;
  private from = 0.5;
  private speed = 0;
  private keys = false;
  private rest = 0;
  private heard = 0;
  private circle = new Circle(() => ({ x: this.x, y: this.y + PRESS.y, rx: PRESS.r, ry: PRESS.r }));

  constructor(on: Hooks) {
    super(on);
    this.aim();
  }
  fit(): void {
    this.middle(90);
    this.back = drawCounter(this.v.w, this.v.h, this.low - 22, false);
  }
  private aim(): void { this.from = 0.42 + Math.random() * 0.3; }

  override down(x: number, y: number): void { super.down(x, y); this.circle.grab(x, y); }
  override move(x: number, y: number, held: boolean): void { if (held) this.circle.follow(x, y); }
  override up(): void { super.up(); this.circle.let(); }
  override key(on: boolean): void { this.keys = on; }

  protected paint(dt: number): void {
    const { x, y, v: { c }, r } = this, holds = this.held || this.keys;
    this.rest = Math.max(0, this.rest - dt);
    // It only goes one way.
    const by = clamp(this.circle.take(), 0, 2.4 * dt);
    if (this.held) this.speed += (by / Math.max(dt, 0.001) - this.speed) * Math.min(1, dt * 12);
    else if (this.keys) this.speed = Math.min(0.9, this.speed + dt * 2);
    else this.speed *= Math.exp(-SCREW.slow * dt);
    if (!this.over && this.rest <= 0) {
      const go = this.held ? by : this.speed * dt;
      this.turn += go * TAU;
      this.at += go * SCREW.turn;
      this.heard += go;
      if (this.heard > 0.16) { this.heard = 0; this.on.play('screw', 0.08); }
      if (this.at >= 1 || (!holds && this.speed < 0.04 && this.at >= this.from)) {
        const good = this.at <= this.from + SCREW.wide;
        this.on.play('squeeze', 0.1);
        for (const s of [-1, 1]) this.bits.add(6, x + s * 24, y - 16, ['#ffffff', '#f7f1e6'], { speed: 22, up: 12 });
        this.tell(good, x, this.low);
        this.at = this.over ? this.at : 0;
        this.speed = 0;
        this.rest = 0.35;
        this.aim();
      }
    }
    drawPress(c, x, y, this.turn, clamp((this.n + (this.over ? 0 : this.at)) / this.moves), r.color);
    if (!this.over) drawGauge(c, x, this.low, 90, this.at, this.from, this.from + SCREW.wide);
  }

  protected hint(): void {
    if (this.held || this.at >= this.from) return;
    const k = this.turn + (this.v.calm ? 0 : clamp(((this.t % 1.9) - 0.3) / 1.2) * TAU), y = this.y + PRESS.y;
    drawRound(this.v.c, this.x, y, PRESS.r, PRESS.r, this.turn);
    drawHand(this.v.c, this.x + Math.cos(k) * PRESS.r, y + Math.sin(k) * PRESS.r, 'grab', true);
  }
}

// ---- smoker

/** How fast the needle rises and falls, how wide the green is, and what part of a second has to be spent in it. */
const AIR = { up: 0.95, down: 0.75, wide: 0.26, part: 0.6 };

/** Hold to give it air, and keep the needle in the green while that wanders about. */
class Air extends Work {
  readonly moves = 6;
  private needle = 0.4;
  private speed = 0;
  private clock = -1;
  private fine = 0;
  private off = Math.random() * 6;
  private raw = goodOf(this.r.needs.find((k) => k.id !== 'rosemary')!.id).color;
  private puffs = 0;

  fit(): void {
    this.middle(92);
    this.back = drawCounter(this.v.w, this.v.h, this.low - 20, false);
  }

  private get green(): number {
    const t = Math.max(0, this.clock);
    return clamp(0.5 + Math.sin(t * 0.85 + this.off) * 0.2 + Math.sin(t * 1.9 + this.off * 2) * 0.08, 0.2, 0.8) - AIR.wide / 2;
  }

  protected paint(dt: number): void {
    const { x, y, v: { c }, r } = this, { green } = this, went = this.on.known || this.n > 0 || this.clock > -1 || this.held;
    this.speed += ((this.held ? AIR.up : -AIR.down) - this.speed) * Math.min(1, dt * 7);
    if (went || this.needle > 0.3) this.needle = clamp(this.needle + this.speed * dt);
    if ((this.needle === 0 && this.speed < 0) || (this.needle === 1 && this.speed > 0)) this.speed = 0;
    if (went && !this.over) {
      const was = this.clock;
      this.clock += dt;
      if (this.clock > 0 && this.needle >= green && this.needle <= green + AIR.wide) this.fine += dt;
      if (this.clock > 0 && Math.floor(this.clock) > Math.floor(Math.max(0, was))) {
        this.tell(this.fine >= AIR.part, x - 45 + this.needle * 90, this.low);
        this.fine = 0;
      }
    }
    if (this.held) {
      this.on.play('bellows', 0.45);
      this.puffs += dt;
      if (this.puffs > 0.12) { this.puffs = 0; this.bits.add(2, x, y - 10, ['#ffd35a', '#ff8a1c'], { speed: 26, up: 46, g: -30, time: 0.7, spread: 22 }); }
    }
    drawSmokehouse(c, x, y, r, this.raw, clamp((this.n + Math.max(0, this.clock % 1)) / this.moves), this.needle, this.t);
    drawGauge(c, x, this.low, 90, this.needle, green, green + AIR.wide);
  }

  protected hint(): void {
    const { green, needle } = this, press = needle < green + AIR.wide * 0.45;
    if (!this.held || this.idle > PATIENCE) drawHand(this.v.c, this.x + 34, this.y - 20, 'hand', press);
  }
}

// ---- jars

/** How much runs into a jar in a second, how far off the line may be, and the least that comes out of the ladle. */
const POUR = { speed: 0.58, off: 0.075, least: 0.1 };

/** Hold to pour, and let go at the line. */
class Fill extends Work {
  readonly moves = JAR.n;
  private jars = Array.from({ length: JAR.n }, () => ({ full: 0, mark: 0.52 + Math.random() * 0.36, lid: 0, good: undefined as boolean | undefined }));
  private ladle = 0;
  private pours = 0;
  private rest = 0.3;

  fit(): void {
    this.middle(88);
    this.back = drawCounter(this.v.w, this.v.h, this.low - 27, false);
  }

  override down(x: number, y: number): void {
    if (this.over || this.rest > 0) return;
    super.down(x, y);
    this.pours = POUR.least;
  }

  protected paint(dt: number): void {
    const { x, y, v: { c }, r, jars } = this, i = Math.min(this.n, JAR.n - 1), jar = jars[i];
    this.rest = Math.max(0, this.rest - dt);
    this.pours = this.held ? Math.max(this.pours, 0.03) : this.pours;
    const flows = this.pours > 0 && !this.over && jar.good === undefined;
    if (flows) {
      jar.full += POUR.speed * dt;
      this.on.play('pour', 0.16);
      if (!this.held) this.pours -= dt;
      else this.pours = Math.max(0.03, this.pours - dt);
    }
    // A drop too little can still be poured after it.
    if (!this.over && jar.good === undefined && (jar.full >= 1 || (!this.held && this.pours <= 0 && jar.full >= jar.mark - POUR.off))) {
      jar.good = jar.full <= jar.mark + POUR.off;
      this.held = false;
      this.pours = 0;
      this.rest = 0.3;
      if (jar.full >= 1) this.bits.add(8, jarX(x, i), y - JAR.h, [r.color], { speed: 30, up: 24 });
      this.tell(jar.good, jarX(x, i), y - JAR.h + 2);
    }
    this.ladle += (jarX(0, Math.min(this.n, JAR.n - 1)) + 12 - this.ladle) * Math.min(1, dt * 12);
    const at = Math.round(x + this.ladle), top = y - JAR.h - 28;
    if (flows) drawStream(c, at - 11, top + 3, y - 3 - jar.full * (JAR.h - 5), r.color, this.t);
    jars.forEach((k, j) => {
      if (k.good !== undefined && k.lid < 1) { const was = k.lid; k.lid = Math.min(1, k.lid + dt * 3.4); if (k.lid === 1 && was < 1) this.on.play('lid', 0.05); }
      drawPreserve(c, jarX(x, j), y, r.color, k.full, k.mark, k.lid, j === this.n, k.good);
    });
    if (flows) drawStream(c, at - 11, top + 3, y - JAR.h, r.color, this.t);
    if (!this.over) drawLadle(c, at, top, r.color, flows);
  }

  protected hint(): void {
    const jar = this.jars[Math.min(this.n, JAR.n - 1)];
    if (this.rest <= 0 && (!this.held || !this.on.known)) drawHand(this.v.c, this.x + this.ladle + 4, this.y - JAR.h - 22, 'hand', jar.full < jar.mark - 0.04);
  }
}

// ---- which station has which

/** What to do at a station, in a few words. */
export const HOW: Record<StationId, string> = {
  mill: 'Turn the stone at an even speed', oven: 'Work along the arrows, then take it out when it is golden', pot: 'Stir every bubble before it boils over', board: 'Cut along the lines', churn: 'Push down when a drop is in the green',
  press: 'Turn the wheel up to the green and let go', skillet: 'Turn each piece when its edge is brown', jar: 'Hold to pour, let go at the line', smoker: 'Hold to give it air, keep the needle in the green',
  tannery: 'Scrape along the arrows', grinder: 'Turn the crank at an even speed', bench: 'Wind the thread at an even speed',
};

export function workAt(id: StationId, on: Hooks): Work {
  switch (id) {
    case 'mill': case 'grinder': case 'bench': return new Crank(on, id);
    case 'tannery': return new Scrape(on);
    case 'oven': return new Oven(on);
    case 'pot': return new Stir(on);
    case 'skillet': return new Flip(on);
    case 'board': return new Slice(on);
    case 'churn': return new Beat(on);
    case 'press': return new Screw(on);
    case 'smoker': return new Air(on);
    case 'jar': return new Fill(on);
  }
}
