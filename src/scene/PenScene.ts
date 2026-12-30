import * as Phaser from 'phaser';
import {
  AFRAME, BODY, HEAD, UDDER, drawAnimal, drawPart, partsOf, scaleOf, type PartBox, type Size,
} from '../art/animals';
import { cursor, paintCursor, type CursorId } from '../art/cursors';
import { bubble, heartIcon, itemIcon } from '../art/icons';
import {
  FOCUS, FOCUS_TALL, PWORLD, TROUGH, drawEgg, drawMound, drawNest, drawPail, drawPenGround, drawTrough, nestPos, setTall, spotOf,
} from '../art/pens';
import { canvas } from '../art/pixel';
import { dress } from '../art/seasons';
import { LOVE, pen, sizeOf, type PenId } from '../core/animals';
import { dayAt } from '../core/clock';
import { crop } from '../core/crops';
import type { Game } from '../core/game';
import type { Animal } from '../core/state';
import { TOUCH, h } from '../ui/dom';
import type { Ui } from '../ui/ui';
import { Drift } from './Drift';
import { spot, frame, screenSize, letGo, toScreen, toWorld, zoomOf, type Point } from './screen';
import { clockText, hourAt, tintAt } from './daylight';

const MAX = 12;
/** One squeeze of the udder, there and back. Let go in the green part. */
const SQUEEZE_MS = 1_300;
const GOOD = 0.6;
/** How far a honeycomb has to be dragged up, in art pixels. */
const DRAW_UP = 13;
/** Going to the trough, eating, and back again. */
const MEAL_MS = 3_200;

/** How far to stroke over an animal until it shines, in widths of it, and how far a click may slip, in art pixels. */
const SHINE = 3.4, SLIP = TOUCH ? 7 : 4;

type Stroke =
  | { kind: 'gather' | 'shear'; last: Point; warned: boolean }
  | { kind: 'brush'; i: number; card: boolean; last: Point; way: number }
  | { kind: 'milk'; i: number; from: number }
  | { kind: 'draw'; i: number; part: number; from: number };
/** What the mouse is over. */
type Target =
  | { kind: 'part'; i: number; part: number }
  | { kind: 'udder' | 'mound' | 'animal' | 'coat'; i: number }
  | { kind: 'stable' };

const within = (p: Point, x: number, y: number, b: PartBox, s = 1, slack = 0): boolean =>
  p.x >= x + b.x * s - slack && p.x < x + (b.x + b.w) * s + slack && p.y >= y + b.y * s - slack && p.y < y + (b.y + b.h) * s + slack;

interface Stall {
  body: Phaser.GameObjects.Image;
  parts: Phaser.GameObjects.Image[];
  shadow: Phaser.GameObjects.Ellipse;
  bubble: Phaser.GameObjects.Image;
  nest: Phaser.GameObjects.Image;
  /** The pail of a cow, or the heap a pig has found. */
  extra: Phaser.GameObjects.Image;
  bees: Phaser.GameObjects.Rectangle[];
  tag: HTMLElement;
}

/** Standing in a pen: feed, gather, milk, shear, all by hand. */
export class PenScene extends Phaser.Scene {
  id: PenId = 'coop';
  private ground!: Phaser.GameObjects.Image;
  private drift!: Drift;
  private tall = false;
  private trough!: Phaser.GameObjects.Image;
  private light!: Phaser.GameObjects.Rectangle;
  private gauge!: Phaser.GameObjects.Graphics;
  private stalls: Stall[] = [];
  private stroke: Stroke | undefined;
  private mouse: Point | undefined;
  /** Parts already taken from an animal: a bit for each. */
  private taken = new WeakMap<Animal, number>();
  /** How much an animal was brushed so far, from 0 to 1. */
  private shine = new WeakMap<Animal, number>();
  private brush!: Phaser.GameObjects.Image;
  private meal: { from: number; color: string; eaters: Animal[] } | undefined;
  /** A crop is being dragged over the pen. */
  private feeding = 0;
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private farm: Game, private ui: Ui, private overlay: HTMLElement) {
    super('pen');
  }

  create(data: { id: PenId }): void {
    this.ground = this.add.image(0, 0, '__DEFAULT').setOrigin(0);
    this.textures.addCanvas('pen-nest', drawNest());
    this.textures.addCanvas('pen-egg', drawEgg());
    for (const k of [0, 1, 2]) this.textures.addCanvas(`pen-mound${k}`, drawMound(k));
    for (const k of [0, 1]) this.textures.addCanvas(`pen-pail${k}`, drawPail(k));
    const none = (): Phaser.GameObjects.Image => this.add.image(0, 0, '__DEFAULT').setOrigin(0).setVisible(false);
    for (let i = 0; i < MAX; i++) {
      const bees = Array.from({ length: i < 5 ? 6 : 0 }, (_, k) => this.add.rectangle(0, 0, 2, 2, k % 2 ? 0xffd84a : 0x2b190f).setDepth(3000).setVisible(false));
      this.stalls.push({
        shadow: this.add.ellipse(0, 0, 40, 9, 0x143208, 0.26).setVisible(false), nest: none(), body: none(), parts: Array.from({ length: 6 }, none),
        extra: none(), bubble: none(), bees, tag: h('div', { className: 'tag' }),
      });
    }
    this.trough = this.add.image(TROUGH.x, TROUGH.y + TROUGH.h / 2 + 5, '__DEFAULT').setOrigin(0.5, 1).setDepth(TROUGH.y);
    this.gauge = this.add.graphics().setDepth(8100);
    const held = canvas(12, 12);
    paintCursor(held.ctx, 'brush', 0, 0);
    this.textures.addCanvas('pen-brush', held.el);
    this.brush = this.add.image(0, 0, 'pen-brush').setOrigin(0.5, 0.75).setDepth(8000).setVisible(false);
    this.drift = new Drift(this, 8900, this.calm);
    this.light = this.add.rectangle(0, 0, PWORLD.w, PWORLD.h, 0xffffff).setOrigin(0).setDepth(9000).setBlendMode(Phaser.BlendModes.MULTIPLY);

    this.scale.on('resize', () => this.fit());
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.onUp();
      letGo(this, p, this.mouse, () => this.mouse, () => { this.mouse = undefined; });
    });
    this.input.on('gameout', () => { this.mouse = undefined; });
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (!this.ui.busy && e.key === 'Escape') this.ui.leave();
    });
    this.events.on('sleep', () => {
      this.stalls.forEach((s) => s.tag.remove());
      this.stroke = this.mouse = this.meal = undefined;
      this.ui.hideTip();
      this.ui.guide();
    });
    this.events.on('wake', (_: unknown, d: { id: PenId }) => this.arrive(d.id));
    this.arrive(data.id);
  }

  private arrive(id: PenId): void {
    this.id = id;
    this.meal = undefined;
    this.ui.onDrag = (x, y, food, drop) => this.dragFeed(x, y, food, drop);
    this.fit();
  }

  private fit(): void {
    const { w, h } = screenSize(), { top, bottom } = this.ui.space, size = (f: typeof FOCUS): number => Math.min(w / f.w, (h - top - bottom) / f.h);
    this.tall = size(FOCUS_TALL) > size(FOCUS);
    setTall(this.tall);
    this.trough.setY(TROUGH.y + TROUGH.h / 2 + 5).setDepth(TROUGH.y);
    frame(this.cameras.main, this.tall ? FOCUS_TALL : FOCUS, this.ui.space, 10);
  }

  private toWorld(x: number, y: number): Point {
    return toWorld(this.cameras.main, x, y);
  }

  private toScreen(x: number, y: number): Point {
    return toScreen(this.cameras.main, x, y);
  }

  // ---- finding things under the mouse

  private get herd(): Animal[] {
    return this.farm.state.pens[this.id].animals;
  }

  private size(a: Animal): Size {
    return sizeOf(pen(this.id), a.meals);
  }

  /** Parts of the product that can still be taken. */
  private left(i: number): number[] {
    const a = this.herd[i];
    if (!a || this.farm.status(a) !== 'ready') return [];
    return Array.from({ length: pen(this.id).parts }, (_, k) => k).filter((k) => !((this.taken.get(a) ?? 0) & (1 << k)));
  }

  /** Where an animal stands right now. While eating it walks to the trough and back. */
  private place(i: number): Point & { eating: boolean } {
    const home = spotOf(this.id, i), a = this.herd[i];
    const k = this.meal && a ? this.meal.eaters.indexOf(a) : -1;
    if (!this.meal || k < 0) return { ...home, eating: false };
    const t = (performance.now() - this.meal.from) / MEAL_MS;
    const n = this.meal.eaters.length;
    const there = { x: TROUGH.x + 14 + (k - (n - 1) / 2) * Math.min(34, 100 / n), y: TROUGH.y - 6 - (k % 2) };
    const go = Phaser.Math.Clamp(Math.min(t / 0.2, (1 - t) / 0.2), 0, 1);
    return { x: home.x + (there.x - home.x) * go, y: home.y + (there.y - home.y) * go, eating: go === 1 };
  }

  private eggPos(i: number, k: number): Point {
    const n = nestPos(i);
    return { x: n.x + 3 + k * 7, y: n.y + 6 };
  }

  private moundPos(i: number): Point {
    const s = spotOf(this.id, i);
    return { x: s.x + 27, y: s.y - 9 };
  }

  private targetAt(p: Point): Target | undefined {
    const { herd, id } = this;
    for (let i = herd.length - 1; i >= 0; i--) {
      const left = this.left(i), { x, y } = this.place(i), s = scaleOf(this.size(herd[i]));
      if (id === 'coop') {
        const part = left.find((k) => { const e = this.eggPos(i, k); return within(p, e.x, e.y, { x: 0, y: 0, w: 7, h: 8 }, 1, TOUCH ? 4 : 1); });
        if (part !== undefined) return { kind: 'part', i, part };
      } else if (id === 'pigpen') {
        const m = this.moundPos(i);
        if (left.length && within(p, m.x, m.y, { x: 0, y: 0, w: 22, h: 14 }, 1, TOUCH ? 5 : 2)) return { kind: 'mound', i };
      } else if (left.length && pen(id).action === 'milk') {
        if (within(p, x, y, UDDER, s, TOUCH ? 6 : 0)) return { kind: 'udder', i };
      } else if (left.length) {
        const part = left.findLast((k) => within(p, x, y, partsOf(id)[k], s, TOUCH ? 1.5 : 0));
        if (part !== undefined) return { kind: 'part', i, part };
      }
      if (within(p, x, y, left.length && id !== 'coop' && id !== 'pigpen' ? HEAD[id] : BODY[id], s)) return { kind: 'animal', i };
      // There is room for the brush next to the udder.
      if (left.length && pen(id).action === 'milk' && within(p, x, y, BODY[id], s)) return { kind: 'coat', i };
    }
    return id !== 'hives' && p.y < (this.tall ? 106 : 134) && p.y > 34 && p.x > 150 && p.x < 490 ? { kind: 'stable' } : undefined;
  }

  // ---- mouse

  private onDown(p: Phaser.Input.Pointer): void {
    this.mouse = spot(p);
    if (p.rightButtonDown() || p.middleButtonDown()) return;
    const at = this.toWorld(spot(p).x, spot(p).y), t = this.targetAt(at);
    const { action } = pen(this.id);
    if (t?.kind === 'stable') this.ui.openPen(this.id);
    else if (t?.kind === 'coat' || (t?.kind === 'animal' && pen(this.id).feed)) this.stroke = { kind: 'brush', i: t.i, card: t.kind === 'animal', last: at, way: 0 };
    else if (t?.kind === 'animal') this.ui.openAnimal(this.id, this.herd[t.i]);
    else if (t?.kind === 'udder') this.stroke = { kind: 'milk', i: t.i, from: performance.now() };
    else if (t?.kind === 'mound') this.takePart(t.i, this.left(t.i)[0]);
    else if (t?.kind === 'part' && action === 'draw') this.stroke = { kind: 'draw', i: t.i, part: t.part, from: at.y };
    else if (action === 'gather' || action === 'shear') {
      this.stroke = { kind: action, last: at, warned: false };
      this.sweepAt(at);
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    this.mouse = spot(p);
    const s = this.stroke;
    if (!s) return;
    if (!p.isDown) return this.onUp();
    const at = this.toWorld(spot(p).x, spot(p).y);
    if (s.kind === 'draw') {
      if (s.from - at.y < DRAW_UP) return;
      this.stroke = undefined;
      this.takePart(s.i, s.part);
    } else if (s.kind !== 'milk') {
      // every point on the way, so fast strokes leave no gaps
      const from = s.last, far = Math.hypot(at.x - from.x, at.y - from.y), steps = Math.max(1, Math.ceil(far / 3));
      if (s.kind === 'brush') s.way += far;
      for (let k = 1; k <= steps; k++) {
        const p = { x: from.x + ((at.x - from.x) * k) / steps, y: from.y + ((at.y - from.y) * k) / steps };
        if (s.kind !== 'brush') this.sweepAt(p);
        else if (s.way > SLIP) this.brushAt(p, far / steps);
      }
      s.last = at;
    }
  }

  private onUp(): void {
    const s = this.stroke;
    this.stroke = undefined;
    // A click without a stroke wants to know more.
    if (s?.kind === 'brush' && s.card && s.way <= SLIP && this.herd[s.i]) return this.ui.openAnimal(this.id, this.herd[s.i]);
    if (s?.kind !== 'milk') return;
    const part = this.left(s.i)[0];
    if (part !== undefined && this.squeeze(s.from) >= GOOD) this.takePart(s.i, part);
  }

  /** How full the hand is, from 0 to 1 and back again. */
  private squeeze(from: number): number {
    const t = ((performance.now() - from) / SQUEEZE_MS) % 1;
    return t < 0.5 ? t * 2 : 2 - t * 2;
  }

  private sweepAt(p: Point): void {
    const t = this.targetAt(p);
    if (t?.kind === 'part') this.takePart(t.i, t.part);
  }

  /** Strokes over the coat of whoever stands there. Once a farm day that makes it shine. */
  private brushAt(p: Point, far: number): void {
    const { herd, id, farm } = this, i = herd.findLastIndex((a, k) => { const { x, y } = this.place(k); return within(p, x, y, BODY[id], scaleOf(this.size(a)), 2); }), a = herd[i];
    if (!a) return;
    this.ui.sound.play('bristle', 0.17);
    const k = scaleOf(this.size(a)), { x, y } = this.place(i), body = BODY[id];
    if (Math.random() < far / 9) this.fluff(p.x, p.y);
    if (!farm.isRuffled(id, a)) return;
    const now = (this.shine.get(a) ?? 0) + far / (body.w * k * SHINE);
    this.shine.set(a, now);
    if (now < 1) return;
    this.shine.delete(a);
    const r = farm.groom(id, a);
    if (!r.ok) return;
    const top = this.toScreen(x + (body.x + body.w / 2) * k, y + body.y * k);
    this.ui.float(top.x, top.y, heartIcon(r.loved ? 1 : 2), r.loved ? `+${LOVE * 100}%` : 'Shiny');
    this.burst(x + (body.x + body.w / 2) * k, y + (body.y + body.h * 0.4) * k, ['#ffffff', '#ffe066', '#ff9a86']);
  }

  /** A hair or two. */
  private fluff(x: number, y: number): void {
    if (this.calm.matches) return;
    const bit = this.add.rectangle(x, y, 2, 1, 0xfff4e0).setDepth(3500).setAlpha(0.9);
    this.tweens.add({ targets: bit, x: x + Phaser.Math.Between(-12, 12), y: y - Phaser.Math.Between(6, 14), alpha: 0, duration: 520, ease: 'Quad.out', onComplete: () => bit.destroy() });
  }

  /** Takes one part. The last one brings the whole product into the barn. */
  private takePart(i: number, part: number): void {
    const a = this.herd[i], last = this.left(i).length === 1;
    const { x, y } = this.partCenter(i, part);
    if (last) {
      const r = this.farm.gather(this.id, i);
      if (!r.ok) {
        const s = this.stroke;
        if (s && 'warned' in s) { if (s.warned) return; s.warned = true; }
        return this.ui.toast(r.reason);
      }
      this.taken.delete(a);
      const at = this.toScreen(x, y - 6);
      this.ui.float(at.x, at.y, itemIcon(r.id), `+${r.n}`);
    } else this.taken.set(a, (this.taken.get(a) ?? 0) | (1 << part));
    this.ui.sound.play(({ coop: 'part', cowbarn: 'squirt', goatshed: 'squirt', fold: 'snip', pigpen: 'dig', hives: 'part' } as const)[this.id]);
    const colors: Record<PenId, string[]> = { coop: ['#fff4e0', '#f0cb6a'], cowbarn: ['#ffffff'], goatshed: ['#ffffff'], fold: ['#f6efdf', '#e2d3b4'], pigpen: ['#83593a', '#6b4a30'], hives: ['#f0a81f', '#ffe08a'] };
    this.burst(x, y, colors[this.id]);
  }

  private partCenter(i: number, part: number): Point {
    if (this.id === 'coop') { const e = this.eggPos(i, part); return { x: e.x + 3, y: e.y + 4 }; }
    if (this.id === 'pigpen') { const m = this.moundPos(i); return { x: m.x + 11, y: m.y + 6 }; }
    const { x, y } = this.place(i), s = scaleOf(this.size(this.herd[i]));
    const b = partsOf(this.id)[part] ?? { ...UDDER, y: UDDER.y + 8 };
    return { x: x + (b.x + b.w / 2) * s, y: y + (b.y + b.h / 2) * s };
  }

  private burst(x: number, y: number, colors: string[]): void {
    if (this.calm.matches) return;
    for (let k = 0; k < 9; k++) {
      const bit = this.add.rectangle(x, y, k % 3 ? 1 : 2, k % 2 ? 1 : 2, Phaser.Display.Color.HexStringToColor(colors[k % colors.length]).color).setDepth(3500);
      this.tweens.add({ targets: bit, x: x + Phaser.Math.Between(-14, 14), duration: 420, ease: 'Quad.out' });
      this.tweens.add({ targets: bit, y: y + Phaser.Math.Between(4, 14), alpha: 0, duration: 420, ease: 'Quad.in', onComplete: () => bit.destroy() });
    }
  }

  private dragFeed(x: number, y: number, food: string, drop: boolean): void {
    if (!this.scene.isActive()) return;
    // Below zero: the keyboard did it.
    const at = x < 0 ? TROUGH : this.toWorld(x, y);
    const over = Math.abs(at.x - TROUGH.x) < TROUGH.w / 2 + 14 && Math.abs(at.y - TROUGH.y) < 26;
    this.feeding = over && !drop ? performance.now() : 0;
    if (!drop || !over) return;
    const hungry = this.herd.filter((a) => this.farm.status(a) === 'hungry');
    const r = this.farm.feed(this.id, food);
    if (!r.ok) return this.ui.toast(r.reason);
    this.meal = { from: performance.now(), color: crop(food).color, eaters: hungry.slice(0, r.fed) };
    this.burst(TROUGH.x, TROUGH.y - 6, [crop(food).color, '#fff4e0']);
    if (r.fed < hungry.length) this.ui.toast(`${hungry.length - r.fed} still hungry`);
  }

  // ---- drawing

  private animalTexture(a: Animal, size: Size, head: number, ready: boolean): string {
    const key = `an-${this.id}-${size}-${a.look}-${head}-${ready}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawAnimal(this.id, { size, look: a.look, head, ready }));
    return key;
  }

  update(time: number): void {
    if (!this.farm.state.buildings[this.id]) {
      this.ui.leave(); // another save was loaded
      return;
    }
    if (this.meal && performance.now() - this.meal.from > MEAL_MS) this.meal = undefined;
    const key = `pen-${this.tall ? 'tall-' : ''}${this.id}-${this.farm.season ?? 'x'}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, dress(drawPenGround(this.id), this.farm.season));
    this.ground.setTexture(key);
    this.drift.update(time, this.farm.season, this.farm.weather);
    this.drawHerd(time);
    this.drawTrough(time);
    this.drawGauge();
    this.drawShine(time);
    this.drawHover();
    this.drawGuide();
    const hour = hourAt(this.farm.now());
    this.ui.setClock(clockText(hour));
    this.light.setFillStyle(tintAt(hour));
  }

  private drawHerd(time: number): void {
    const { herd, farm, id } = this;
    const p = pen(id), still = this.calm.matches;
    const target = this.mouse && !this.stroke && !this.ui.busy ? this.targetAt(this.toWorld(this.mouse.x, this.mouse.y)) : undefined;
    this.stalls.forEach((s, i) => {
      const a = herd[i];
      const show = (img: { setVisible(v: boolean): unknown }, on: boolean): boolean => { img.setVisible(on); return on; };
      if (show(s.nest, id === 'coop' && i < farm.places(id))) s.nest.setTexture('pen-nest').setPosition(nestPos(i).x, nestPos(i).y).setDepth(2);
      show(s.body, !!a);
      show(s.shadow, !!a);
      s.bees.forEach((b, k) => {
        if (!show(b, id === 'hives' && !!a && !still)) return;
        const home = spotOf(id, i), t = time / 500 + k * 1.9 + i;
        b.setPosition(Math.round(home.x + Math.sin(t * 0.9 + k) * (12 + k * 3)), Math.round(home.y - 28 + Math.cos(t * 1.3 + k * 2) * (10 + k * 2)));
      });
      if (!a) {
        for (const o of [s.extra, s.bubble, ...s.parts]) o.setVisible(false);
        s.tag.remove();
        return;
      }
      const status = farm.status(a), left = this.left(i), size = this.size(a), k = scaleOf(size);
      const at = this.place(i);
      const x = Math.round(at.x), y = Math.round(at.y);
      const hot = target && 'i' in target && target.i === i ? target : undefined;
      // Busy ones graze now and then. The rest only breathe.
      const phase = Math.sin(time / 1900 + i * 2.1);
      const head = still || id === 'hives' ? 0 : at.eating ? 7 + (Math.floor(time / 180) % 2) : status === 'busy' && phase > 0.55 ? 6 + (Math.floor(time / 300) % 2) : phase > 0 ? 1 : 0;
      const full = status === 'ready' && left.length > 0;
      s.body.setTexture(this.animalTexture(a, size, head, full)).setPosition(x - AFRAME.x, y - AFRAME.base - (hot?.kind === 'animal' ? 1 : 0)).setDepth(y);
      const w = BODY[id].w * k;
      s.shadow.setPosition(x - (id === 'hives' ? 0 : 2), y).setSize(w * 0.9, 7).setDepth(1);
      // wool and honeycombs, eggs in the nest
      const boxes = partsOf(id);
      s.parts.forEach((img, n) => {
        if (id === 'coop') {
          if (!show(img, left.includes(n))) return;
          const e = this.eggPos(i, n), up = hot?.kind === 'part' && hot.part === n ? 1 : 0;
          img.setTexture('pen-egg').setPosition(e.x, e.y - up).setDepth(3);
          return;
        }
        if (!show(img, !!boxes[n] && left.includes(n))) return;
        const key = `ap-${id}-${n}-${size}-${a.look}`;
        if (!this.textures.exists(key)) this.textures.addCanvas(key, drawPart(id, n, size, a.look));
        const lift = this.stroke?.kind === 'draw' && this.stroke.i === i && this.stroke.part === n && this.mouse
          ? Phaser.Math.Clamp(Math.round(this.stroke.from - this.toWorld(this.mouse.x, this.mouse.y).y), 0, DRAW_UP) : hot?.kind === 'part' && hot.part === n ? 1 : 0;
        img.setTexture(key).setPosition(x - AFRAME.x, y - AFRAME.base - lift).setDepth(y + (id === 'hives' ? -0.1 : 0.1));
      });
      if (show(s.extra, full && (p.action === 'milk' || p.action === 'dig'))) {
        const got = p.parts - left.length;
        if (p.action === 'milk') s.extra.setTexture(`pen-pail${+(got > 0)}`).setPosition(x + 3, y - 7).setDepth(y + 0.2);
        else {
          const m = this.moundPos(i);
          s.extra.setTexture(`pen-mound${Math.min(2, got)}`).setPosition(m.x, m.y - (hot?.kind === 'mound' ? 1 : 0)).setDepth(y + 0.2);
        }
      }
      const feed = p.feed && status === 'hungry';
      if (show(s.bubble, !!feed)) {
        const key = `pen-bubble-${id}`;
        if (!this.textures.exists(key)) this.textures.addCanvas(key, bubble(farm.feedsOf(p)[0]));
        const bob = still ? 0 : Math.round(Math.sin(time / 420 + i) * 1);
        s.bubble.setTexture(key).setPosition(Math.round(x + (HEAD[id].x + HEAD[id].w / 2) * k) - 6, Math.round(y + HEAD[id].y * k) - 20 + bob).setDepth(2500);
      }
      if (a.name) {
        if (!s.tag.isConnected) this.overlay.append(s.tag);
        if (s.tag.textContent !== a.name) s.tag.textContent = a.name;
        const c = this.toScreen(at.x, at.y + 2);
        s.tag.style.transform = `translate(${Math.round(c.x)}px, ${Math.round(c.y)}px) translate(-50%, 0)`;
      } else s.tag.remove();
    });
  }

  private drawTrough(time: number): void {
    this.trough.setVisible(this.id !== 'hives');
    const color = this.meal && performance.now() - this.meal.from < MEAL_MS * 0.8 ? this.meal.color : undefined;
    const key = `trough-${color ?? ''}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawTrough(color));
    this.trough.setTexture(key).setTint(this.feeding ? 0xfff0b0 : 0xffffff);
    this.trough.setScale(1, this.feeding && !this.calm.matches ? 1 + Math.abs(Math.sin(time / 120)) * 0.08 : 1);
  }

  /** The hand at the udder: let go while it is in the green part. */
  private drawGauge(): void {
    const g = this.gauge.clear(), s = this.stroke;
    if (s?.kind !== 'milk' || !this.left(s.i).length) return;
    const { x, y } = this.place(s.i), v = this.squeeze(s.from);
    const X = Math.round(x) + 27, Y = Math.round(y) - 32, H = 30;
    g.fillStyle(0x3a2314).fillRect(X - 1, Y - 1, 8, H + 2);
    g.fillStyle(0xdcbf8b).fillRect(X, Y, 6, H);
    g.fillStyle(0x74b544).fillRect(X, Y, 6, H * (1 - GOOD));
    const top = Math.round(Y + H * (1 - v));
    g.fillStyle(v >= GOOD ? 0xffffff : 0xfff4e0).fillRect(X + 1, top, 4, Y + H - top);
    g.fillStyle(0x3a2314).fillRect(X - 2, top - 1, 10, 2);
  }

  /** The brush below a finger, how far it is, and a glint now and then on everybody who was brushed today. */
  private drawShine(time: number): void {
    const g = this.gauge, { id, herd, farm, stroke, mouse } = this, brushing = stroke?.kind === 'brush' && stroke.way > SLIP, today = dayAt(farm.now());
    this.brush.setVisible(brushing && TOUCH && mouse !== undefined);
    if (this.brush.visible) {
      const at = this.toWorld(mouse!.x, mouse!.y), z = zoomOf(this.cameras.main);
      this.brush.setScale(Math.max(1, Math.round(34 / (12 * z)))).setPosition(at.x, at.y - 24 / z);
    }
    herd.forEach((a, i) => {
      const k = scaleOf(this.size(a)), b = BODY[id], { x, y } = this.place(i), part = this.shine.get(a) ?? 0;
      if (brushing && part > 0) {
        // over its back, next to what it thinks of
        const X = Math.round(x + Math.max((b.x + b.w) * k - 28, (HEAD[id].x + HEAD[id].w / 2) * k + 11)), Y = Math.round(y + b.y * k) - 7;
        g.fillStyle(0x3a2314).fillRect(X - 1, Y - 1, 30, 5).fillStyle(0xdcbf8b).fillRect(X, Y, 28, 3).fillStyle(0xe0402f).fillRect(X, Y, Math.round(28 * part), 3);
      }
      if (a.groomed !== today) return;
      // Another place every time.
      const slot = Math.floor(time / 700 + i * 1.7), t = this.calm.matches ? 0.5 : (time / 700 + i * 1.7) % 1, r = (n: number): number => { const v = Math.sin(slot * 12.9898 + i * 4.1 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
      if (!this.calm.matches && r(1) > 0.45) return;
      const X = Math.round(x + (b.x + b.w * (0.2 + 0.6 * r(2))) * k), Y = Math.round(y + (b.y + b.h * (0.2 + 0.35 * r(3))) * k), n = t > 0.25 && t < 0.75 ? 2 : 1;
      g.fillStyle(0xffffff).fillRect(X - n, Y, n * 2 + 1, 1).fillRect(X, Y - n, 1, n * 2 + 1);
    });
  }

  private drawHover(): void {
    const { mouse, ui } = this;
    const show = (c: CursorId | 'default'): void => { this.game.canvas.style.cursor = c === 'default' ? 'default' : cursor(c); };
    if (!mouse || ui.busy) {
      ui.hideTip();
      return show('default');
    }
    if (this.stroke) {
      ui.hideTip();
      return show(this.stroke.kind === 'shear' ? 'shears' : this.stroke.kind === 'gather' ? 'hand' : this.stroke.kind === 'brush' ? 'brush' : 'grab');
    }
    const t = this.targetAt(this.toWorld(mouse.x, mouse.y));
    if (t && 'i' in t && (t.kind === 'animal' || t.kind === 'coat')) ui.showAnimalTip(mouse.x, mouse.y, this.id, this.herd[t.i]);
    else ui.hideTip();
    const { action } = pen(this.id);
    show(!t ? 'default' : (t.kind === 'animal' || t.kind === 'coat') && this.farm.isRuffled(this.id, this.herd[t.i]) ? 'brush' : t.kind === 'udder' ? 'grab' : t.kind === 'mound' ? 'shovel' : t.kind === 'part' ? (action === 'shear' ? 'shears' : action === 'draw' ? 'grab' : 'hand') : 'hand');
  }

  /** A hand shows how to feed, and every new gesture once. */
  private drawGuide(): void {
    const { farm, ui, herd, id } = this;
    if (ui.busy || this.stroke || this.meal) return ui.guide();
    if (!herd.length) {
      const at = ui.barPoint('animal');
      return ui.guide(at && farm.state.coins >= farm.animalPrice(id) ? { kind: 'tap', ...at } : undefined);
    }
    const { learned } = farm.state, { action } = pen(id);
    const i = herd.findIndex((_, k) => this.left(k).length > 0);
    if (i >= 0 && !learned.includes(action)) {
      const c = this.partCenter(i, this.left(i)[0]), at = this.toScreen(c.x, c.y), z = zoomOf(this.cameras.main);
      if (action === 'draw') return ui.guide({ kind: 'pull', ...at, to: { x: at.x, y: at.y - DRAW_UP * z } });
      if (action === 'shear') return ui.guide({ kind: 'sow', ...at, via: { x: at.x + 14 * z, y: at.y }, to: { x: at.x + 26 * z, y: at.y + 8 * z } });
      return ui.guide({ kind: action === 'milk' ? 'hold' : 'tap', ...at });
    }
    const from = ui.barPoint('feed');
    if (from && !learned.includes('feed') && herd.some((a) => farm.status(a) === 'hungry')) {
      const to = this.toScreen(TROUGH.x, TROUGH.y);
      return ui.guide({ kind: 'sow', ...from, via: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, to });
    }
    // The brush comes last, when there is nothing else to do.
    const ruffled = learned.includes('brush') || !learned.includes(action) || i >= 0 ? -1 : herd.findIndex((a) => farm.isRuffled(id, a));
    if (ruffled >= 0) {
      const { x, y } = this.place(ruffled), b = BODY[id], k = scaleOf(this.size(herd[ruffled])), side = (part: number): Point => this.toScreen(x + (b.x + b.w * part) * k, y + (b.y + b.h * 0.45) * k);
      return ui.guide({ kind: 'sow', ...side(0.2), via: side(0.85), to: side(0.2) });
    }
    ui.guide();
  }
}
