import { cursor } from '../art/cursors';
import { clockIcon, itemIcon } from '../art/icons';
import { rect } from '../art/pixel';
import { dress } from '../art/seasons';
import { heldTool } from '../art/tools';
import { BARK, BIRCH, BOULDER, LEAVES, SOFT, TRUNK, drawBirch, drawBough, drawBoulder, drawFoot, drawForest, drawLying, drawStump, drawYoung, type Birch } from '../art/woods';
import type { Game } from '../core/game';
import { BOULDERS, NOTCH, ROW, TREES } from '../core/materials';
import type { Regrow } from '../core/state';
import type { Ui } from '../ui/ui';
import { Bits, clamp, swing, type Place, type View } from './place';

interface Tree {
  /** Points of the notch. */
  cut: number;
  /** The side the notch is on, and so the side it falls to. */
  side: -1 | 1;
  is: 'up' | 'falling' | 'lying';
  angle: number;
  speed: number;
  shake: number;
  /** Trees that take each other down share this counter. */
  chain: { n: number };
  /** Which one of them this is. */
  nth: number;
  /** How far the trunk slides so that all of it lies in sight. */
  slide: number;
  /** Boughs that are still on it. */
  boughs: boolean[];
}

/** Along the trunk, from its foot. */
const BOUGHS = [0.34, 0.5, 0.64, 0.8];
/** Blows in the green count double. The mark goes back and forth in a bit more than a second. */
const GREEN = 0.16, PACE = 1.5;
/** Points that break a boulder. */
const HARD = 4;
const fresh = (): Tree => ({ cut: 0, side: 1, is: 'up', angle: 0, speed: 0, shake: 0, chain: { n: 1 }, nth: 1, slide: 0, boughs: BOUGHS.map(() => true) });

/** The birch wood: notch a tree on the side it should fall to, sweep its boughs off, and plant new ones. */
export class Woods implements Place {
  readonly sizes = [[350, 146], [176, 232]] as const;
  private trees = Array.from({ length: TREES }, fresh);
  private rocks = Array.from({ length: BOULDERS }, (_, i) => ({ points: 0, soft: i % SOFT.length, shake: 0 }));
  private at: { x: number; y: number }[] = [];
  private rockAt: { x: number; y: number }[] = [];
  private gap = 33;
  private back!: HTMLCanvasElement;
  private made = new Map<string, HTMLCanvasElement | Birch>();
  private bits: Bits;
  private t = 0;
  private chop = 0;
  private quake = 0;
  private mouse: { x: number; y: number } | undefined;
  private held = false;
  /** Something was just done here, so nothing else pops up until the pointer moves on. */
  private quiet: { x: number; y: number } | undefined;
  /** The tree with the mark next to it. */
  private aim: number | undefined;
  /** The pickaxe in the middle of a swing. */
  private swung: { x: number; y: number; t: number } | undefined;

  constructor(private view: View, private farm: Game, private ui: Ui) {
    this.bits = new Bits(view);
  }

  /** Two groups next to each other, or one above the other where there is no room. */
  fit(): void {
    const { w, h, top, bottom } = this.view, wide = w >= 330, low = h - bottom, gap = this.gap = Math.min(46, wide ? (w - 44) / 9.3 : (w - 44) / (ROW - 1));
    const room = low - top, grounds = wide ? [low - 32] : [top + 92 + Math.max(0, room - 232) * 0.45, low - 30].map(Math.round);
    this.at = Array.from({ length: TREES }, (_, i) => {
      const row = Math.floor(i / ROW), k = i % ROW, shift = ((i * 7) % 5) - 2;
      return wide ? { x: Math.round(w / 2 + (row ? 0.65 + k : k + 0.35 - ROW) * gap + shift), y: grounds[0] } : { x: Math.round(w / 2 + (k - (ROW - 1) / 2) * gap + shift), y: grounds[row] };
    });
    this.rockAt = this.rocks.map((_, i) => {
      const a = this.at[(i >> 1) * ROW + (i % 2 ? 3 : 1)];
      return { x: Math.round(a.x + (i % 2 ? gap / 2 : -gap / 2)), y: a.y + 25 };
    });
    this.back = drawForest(w, h, grounds);
    this.made.clear();
  }

  // ---- hands

  private alive(i: number): boolean {
    return this.farm.grownBack(this.farm.state.trees[i]) >= 1;
  }

  /** Whether a notch can be cut into a tree. */
  private stands(i: number): boolean {
    return this.trees[i].is === 'up' && this.alive(i);
  }

  private near(x: number, y: number): number | undefined {
    return this.at.map((p, i) => ({ i, far: Math.abs(p.x - x), up: p.y - y })).filter((k) => this.stands(k.i) && k.far < this.gap * 0.5 + 1 && k.up > -14 && k.up < BIRCH + 6).sort((a, b) => a.far - b.far)[0]?.i;
  }

  private rockIn(x: number, y: number): number | undefined {
    const i = this.rockAt.findIndex((p) => Math.abs(p.x - x) < 17 && y > p.y - 22 && y < p.y + 5);
    return i < 0 ? undefined : i;
  }

  private stumpIn(x: number, y: number): number | undefined {
    const i = this.at.findIndex((p, k) => !this.alive(k) && Math.abs(p.x - x) < 13 && y > p.y - 26 && y < p.y + 8);
    return i < 0 ? undefined : i;
  }

  private mark(): number {
    return swing(this.t * PACE);
  }

  down(x: number, y: number): void {
    this.mouse = { x, y };
    this.held = true;
    if (this.sweep(x, y) || this.onTrunk(x, y)) return;
    const rock = this.rockIn(x, y);
    if (rock !== undefined) return this.hit(rock, x, y);
    const stump = this.stumpIn(x, y);
    if (stump !== undefined) { this.plant(stump); return; }
    const i = this.near(x, y);
    if (i !== undefined) this.strike(i, x);
  }

  move(x: number, y: number, held: boolean): void {
    this.mouse = { x, y };
    if (!this.view.touch) this.aim = this.rockIn(x, y) === undefined && !this.onTrunk(x, y) ? this.near(x, y) : undefined;
    if (!held) return;
    this.sweep(x, y);
    // Sweeping over stumps plants a whole row.
    const stump = this.stumpIn(x, y);
    if (stump !== undefined && !this.onTrunk(x, y)) this.plant(stump);
  }

  up(): void {
    this.held = false;
  }

  out(): void {
    this.held = false;
    this.mouse = undefined;
    if (!this.view.touch) this.aim = undefined;
  }

  /** What lies on the ground comes along. */
  leave(): void {
    this.trees.forEach((k, i) => { if (k.is !== 'up') this.finish(i); });
  }

  private strike(i: number, x: number): void {
    const k = this.trees[i], p = this.at[i], good = Math.abs(this.mark() - 0.5) < GREEN;
    if (!k.cut) k.side = x < p.x ? -1 : 1;
    k.cut += good ? 2 : 1;
    k.shake = 0.25;
    this.chop = 0.16;
    this.aim = i;
    this.ui.sound.play(good ? 'chop-hit' : 'chop');
    this.bits.add(good ? 14 : 5, p.x + k.side * 3, p.y - 19, [BARK.face, BARK.light, '#d8b880'], { speed: 45, up: 40 });
    if (k.cut < NOTCH) return;
    this.farm.learn('fell');
    this.topple(i, { n: 1 });
  }

  private topple(i: number, chain: { n: number }): void {
    const k = this.trees[i];
    Object.assign(k, { is: 'falling', speed: 0.35, chain, nth: chain.n });
    if (this.aim === i) this.aim = undefined;
    this.ui.sound.play('creak', 0.15);
  }

  private land(i: number): void {
    const k = this.trees[i], p = this.at[i], { w, calm } = this.view;
    k.is = 'lying';
    k.angle = Math.PI / 2;
    const from = k.side > 0 ? p.x + 4 : p.x - 4 - TRUNK;
    k.slide = clamp(from, 4, w - 4 - TRUNK) - from;
    this.quake = calm ? 0 : 0.25;
    this.ui.sound.play('timber', 0.05);
    for (let n = 0; n < 8; n++) this.bits.add(3, p.x + k.slide + k.side * (20 + n * 7), p.y - 4, this.leaves, { up: 45, speed: 30, time: 0.9 });
  }

  private get leaves(): readonly string[] {
    return this.farm.season === 2 ? ['#ffe27a', '#f2c23e', '#cf9428'] : this.farm.season === 3 ? ['#ffffff', '#e2edf4'] : LEAVES;
  }

  /** Middle of a bough of a lying tree. */
  private bough(i: number, n: number): { x: number; y: number } {
    const k = this.trees[i], p = this.at[i];
    return { x: p.x + k.slide + k.side * (4 + BOUGHS[n] * TRUNK), y: p.y - 5 - this.pile(k) + (n % 2 ? 6 : -8) };
  }

  /** Trees that fell together lie on top of each other. */
  private pile(k: Tree): number {
    return Math.min(3, k.nth - 1) * 3;
  }

  /** Takes the boughs under the pointer off. */
  private sweep(x: number, y: number): boolean {
    let some = false;
    this.trees.forEach((k, i) => {
      if (k.is !== 'lying') return;
      k.boughs.forEach((on, n) => {
        const b = this.bough(i, n);
        if (!on || Math.abs(b.x - x) > 9 || Math.abs(b.y - y) > 12) return;
        k.boughs[n] = false;
        some = true;
        this.bits.add(9, b.x, b.y, this.leaves, { up: 50, speed: 50 });
        this.ui.sound.play('cut', 0.02);
      });
      if (!k.boughs.some(Boolean)) this.finish(i);
    });
    return some;
  }

  private onTrunk(x: number, y: number): boolean {
    return this.trees.some((k, i) => { const p = this.at[i], a = p.x + k.slide + k.side * 4, b = a + k.side * TRUNK; return k.is === 'lying' && x > Math.min(a, b) - 4 && x < Math.max(a, b) + 4 && y > p.y - 26 && y < p.y + 8; });
  }

  private finish(i: number): void {
    const k = this.trees[i], p = this.at[i], r = this.farm.fell(i, k.chain.n);
    this.trees[i] = fresh();
    if (r.ok) this.float(p.x + k.slide + k.side * 36, p.y - 16, itemIcon('log'), `+${r.logs}`);
  }

  private plant(i: number): void {
    if (!this.farm.replant(i).ok) return;
    const p = this.at[i];
    this.quiet = this.mouse;
    this.bits.add(8, p.x + 8, p.y - 1, ['#7a4b2c', '#8fce4e', '#5a3420'], { speed: 25, up: 30 });
  }

  private hit(i: number, x: number, y: number): void {
    const k = this.rocks[i], p = this.rockAt[i];
    if (this.farm.grownBack(this.farm.state.boulders[i]) < 1) return;
    const [a, b] = SOFT[k.soft], good = Math.hypot(p.x + a - x, p.y + b - y) < (this.view.touch ? 8 : 5);
    k.points += good ? 2 : 1;
    k.shake = 0.18;
    k.soft = (k.soft + 1 + Math.floor(Math.random() * (SOFT.length - 1))) % SOFT.length;
    this.swung = { x, y, t: 0.16 };
    this.bits.add(good ? 14 : 6, x, y, good ? ['#ffe88a', '#ffffff', '#b4b9b1'] : ['#dfe3dc', '#8f948d'], { speed: 55, up: 45, time: 0.45 });
    if (k.points < HARD) return this.ui.sound.play('pickaxe');
    k.points = 0;
    const r = this.farm.crack(i);
    if (!r.ok) return;
    this.quiet = this.mouse;
    this.quake = this.view.calm ? 0 : 0.15;
    this.bits.add(26, p.x, p.y - 9, ['#dfe3dc', '#b4b9b1', '#8f948d', '#5f645d'], { speed: 60, up: 55, time: 0.8, spread: 10 });
    this.float(p.x, p.y - 20, itemIcon('stone'), `+${r.stones}`);
  }

  private float(x: number, y: number, img: string, text: string): void {
    this.ui.float(x * this.view.zoom, y * this.view.zoom, img, text);
  }

  // ---- drawing

  /** A picture in the colours of the season, painted once. */
  private pic(key: string, paint: () => HTMLCanvasElement): HTMLCanvasElement {
    const { season } = this.farm, full = `${key} ${season ?? ''}`;
    let el = this.made.get(full) as HTMLCanvasElement | undefined;
    if (!el) this.made.set(full, el = dress(paint(), season));
    return el;
  }

  private birch(key: string, paint: () => Birch): Birch {
    const { season } = this.farm, full = `${key} ${season ?? ''}`;
    let b = this.made.get(full) as Birch | undefined;
    if (!b) { const raw = paint(); this.made.set(full, b = { ...raw, el: dress(raw.el, season) }); }
    return b;
  }

  draw(dt: number): void {
    const { view } = this, { c } = view;
    this.t += dt;
    this.chop = Math.max(0, this.chop - dt);
    this.quake = Math.max(0, this.quake - dt);
    c.save();
    if (this.quake) c.translate(Math.round(Math.sin(this.t * 90) * this.quake * 6), Math.round(Math.cos(this.t * 70) * this.quake * 4));
    c.drawImage(this.pic('back', () => this.back), 0, 0);
    // One group after the other, so that whatever falls stays in front of its own ground.
    for (let row = 0; row * ROW < TREES; row++) {
      const list = Array.from({ length: ROW }, (_, k) => row * ROW + k);
      for (const i of list) this.drawGone(i);
      for (const i of list) if (this.trees[i].is === 'up' && this.alive(i)) this.drawUp(i, dt);
      for (const i of list) if (this.trees[i].is === 'lying') this.drawLies(i, dt);
      for (const i of list) if (this.trees[i].is === 'falling') this.fall(i, dt);
      for (const k of [row * 2, row * 2 + 1]) this.drawRock(k, dt);
    }
    this.bits.draw(dt);
    c.restore();
    if (view.touch && this.aim === undefined) this.aim = this.next();
    if (this.aim !== undefined && !this.stands(this.aim)) this.aim = undefined;
  }

  /** On a phone there is always a mark to look at, next to the tree that comes next. */
  private next(): number | undefined {
    if (this.trees.some((k) => k.is !== 'up')) return undefined;
    const list = this.trees.map((_, i) => i).filter((i) => this.stands(i));
    return list.find((i) => this.trees[i].cut > 0) ?? list[0];
  }

  private drawGone(i: number): void {
    const { c } = this.view, r = this.farm.state.trees[i], p = this.at[i], back = this.farm.grownBack(r);
    if (this.trees[i].is !== 'up') return drawStump(c, p.x, p.y);
    if (back >= 1) return;
    drawStump(c, p.x, p.y);
    // Without a sapling there is nothing to see for a while.
    if (!r!.planted && back < 0.15) return;
    const b = this.birch(`young${Math.min(3, Math.floor(back * 4))}`, () => drawYoung(Math.min(3, Math.floor(back * 4))));
    c.drawImage(b.el, p.x + 9 - b.x, p.y - b.y);
  }

  private drawUp(i: number, dt: number): void {
    const { c, calm } = this.view, k = this.trees[i], p = this.at[i], b = this.birch(`birch${i}`, () => drawBirch(i + 3));
    k.shake = Math.max(0, k.shake - dt);
    drawFoot(c, p.x + 1, p.y, 15);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(calm ? 0 : Math.sin(this.t * 1.1 + p.x) * 0.006 + Math.sin(this.t * 60) * k.shake * 0.06);
    c.drawImage(b.el, -b.x, -b.y);
    c.restore();
    if (!k.cut) return;
    const n = Math.min(4, k.cut + 1);
    for (let j = -n; j <= n; j++) rect(c, k.side > 0 ? p.x + 3 - (n - Math.abs(j)) : p.x - 3, p.y - 19 + j, n - Math.abs(j) + 1, 1, BARK.face);
    rect(c, k.side > 0 ? p.x + 2 - n : p.x + n - 3, p.y - 19, 2, 1, BARK.dark);
  }

  private fall(i: number, dt: number): void {
    const { c } = this.view, k = this.trees[i], p = this.at[i], b = this.birch(`birch${i}`, () => drawBirch(i + 3));
    k.speed += Math.sin(k.angle + 0.12) * 5.2 * dt;
    k.angle += k.speed * dt;
    // The next tree of the group goes down as well, if somebody has cut half through it.
    const next = i + k.side, there = Math.floor(next / ROW) === Math.floor(i / ROW) && next >= 0 && this.stands(next);
    if (there && this.trees[next].cut >= NOTCH / 2 && Math.sin(k.angle) * BIRCH > Math.abs(this.at[next].x - p.x) - 6) {
      this.trees[next].side = k.side;
      k.chain.n++;
      this.topple(next, k.chain);
    }
    c.save();
    c.translate(p.x, p.y - 6);
    c.rotate(Math.min(Math.PI / 2, k.angle) * k.side);
    c.drawImage(b.el, -b.x, -b.y);
    c.restore();
    if (k.angle >= Math.PI / 2) this.land(i);
  }

  private drawLies(i: number, dt: number): void {
    const { c } = this.view, k = this.trees[i], p = this.at[i], y = p.y - 6 - this.pile(k);
    // It comes to rest after a moment.
    k.angle += dt;
    const slide = k.slide * Math.min(1, (k.angle - Math.PI / 2) * 5), x = p.x + slide;
    if (k.nth === 1) rect(c, k.side > 0 ? x + 2 : x - TRUNK - 2, p.y, TRUNK, 2, 'rgba(20,40,10,.3)');
    c.save();
    c.translate(Math.round(x + k.side * 4), y);
    c.scale(k.side, 1);
    c.drawImage(this.pic('lying', drawLying), 0, 0);
    c.restore();
    k.boughs.forEach((on, n) => {
      if (!on) return;
      const b = this.bough(i, n), el = this.pic(`bough${n}`, () => drawBough(n));
      c.save();
      c.translate(Math.round(b.x + slide - k.slide), n % 2 ? y + 3 : y + 2);
      c.scale(k.side, n % 2 ? -0.75 : 1);
      c.drawImage(el, -9, -17);
      c.restore();
    });
  }

  private drawRock(i: number, dt: number): void {
    const { c, calm } = this.view, k = this.rocks[i], p = this.rockAt[i], back = this.farm.grownBack(this.farm.state.boulders[i]);
    k.shake = Math.max(0, k.shake - dt);
    const stage = back >= 1 ? 1 : Math.floor(back * 3) / 3, el = this.pic(`rock${i}-${k.points}-${stage}`, () => drawBoulder(k.points, i, stage));
    c.drawImage(el, p.x - BOULDER.x + Math.round(Math.sin(this.t * 80) * k.shake * 8), p.y - BOULDER.y);
    if (back < 1) return;
    const [a, b] = SOFT[k.soft], on = calm || Math.sin(this.t * 5 + i) > -0.3;
    if (!on) return;
    rect(c, p.x + a - 2, p.y + b, 5, 1, '#fffbe0');
    rect(c, p.x + a, p.y + b - 2, 1, 5, '#fffbe0');
    rect(c, p.x + a, p.y + b, 1, 1, '#ffd84a');
  }

  marks(dt: number): void {
    const { c, w, touch } = this.view, { mouse, aim } = this;
    if (aim !== undefined) {
      const k = this.trees[aim], p = this.at[aim], side = k.cut ? k.side : !mouse || mouse.x >= p.x ? 1 : -1, bx = clamp(p.x + side * 17, 13, w - 14), y = p.y - 40;
      // The mark goes over red, yellow and green. Below it are the points the tree has taken.
      rect(c, bx - 12, y - 1, 25, 6, '#2b190f');
      rect(c, bx - 11, y, 23, 4, '#d8574a');
      rect(c, bx - 7, y, 15, 4, '#f0b52a');
      rect(c, bx - 3, y, 7, 4, '#6fc04a');
      rect(c, bx - 11 + Math.round(this.mark() * 22), y - 2, 1, 8, '#ffffff');
      for (let i = 0; i < NOTCH; i++) { rect(c, bx - 8 + i * 5, y - 7, 3, 3, '#2b190f'); if (i < k.cut) rect(c, bx - 8 + i * 5, y - 7, 3, 3, '#ffd84a'); }
      // Where it will fall.
      for (let i = 0; i < 3; i++) { const a = p.x + side * (12 + i * 5 + (this.view.calm ? 0 : (this.t * 8) % 5)); for (let j = 0; j < 3; j++) { rect(c, a + side * j, p.y + 6 - (2 - j), 1, 1, '#fff4d6'); rect(c, a + side * j, p.y + 6 + (2 - j), 1, 1, '#fff4d6'); } }
      if (!touch || this.chop) this.tool('axe', p.x + side * 21, p.y - 2, this.chop ? -0.75 : 0.25, side);
    }
    if (this.swung) {
      this.swung.t -= dt;
      this.tool('pickaxe', this.swung.x + 12, this.swung.y + 16, this.swung.t > 0.06 ? 0.2 : -0.5, 1);
      if (this.swung.t <= 0) this.swung = undefined;
    } else if (mouse && !touch && this.rockIn(mouse.x, mouse.y) !== undefined && this.farm.grownBack(this.farm.state.boulders[this.rockIn(mouse.x, mouse.y)!]) >= 1) this.tool('pickaxe', mouse.x + 12, mouse.y + 16, 0.35, 1);
    this.tip();
    this.guide();
  }

  /** Something in the hand, with the end of its handle at (x, y). It strikes to the left, or to the right with `flip` below zero. */
  private tool(id: 'axe' | 'pickaxe', x: number, y: number, turn: number, flip: number): void {
    const { c } = this.view, t = heldTool(id);
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(flip < 0 ? -1 : 1, 1);
    c.rotate(turn);
    c.drawImage(t.el, -t.x, -t.y);
    c.restore();
  }

  /** How long a tree or a boulder needs until it is back. */
  private tip(): void {
    const { mouse, ui, farm } = this, { zoom } = this.view;
    const rock = mouse && this.rockIn(mouse.x, mouse.y), stump = mouse && rock === undefined && !this.onTrunk(mouse.x, mouse.y) ? this.stumpIn(mouse.x, mouse.y) : undefined;
    const r: Regrow | null | undefined = rock !== undefined ? farm.state.boulders[rock] : stump !== undefined ? farm.state.trees[stump] : undefined;
    if (!mouse || mouse === this.quiet || ui.busy || this.held || !r || farm.grownBack(r) >= 1) return ui.hideTip();
    ui.showTimeTip(mouse.x * zoom, mouse.y * zoom, clockIcon(), farm.grownBack(r), r.done - farm.now());
  }

  private guide(): void {
    const { ui, farm, view } = this, { learned } = farm.state, z = view.zoom;
    if (ui.busy || this.held || this.chop || this.swung) return ui.guide();
    const lying = this.trees.findIndex((k) => k.is === 'lying');
    if (lying >= 0 && !learned.includes('trim')) {
      const a = this.bough(lying, 0), b = this.bough(lying, BOUGHS.length - 1);
      return ui.guide({ kind: 'sow', x: a.x * z, y: a.y * z, via: { x: ((a.x + b.x) / 2) * z, y: a.y * z }, to: { x: b.x * z, y: a.y * z } });
    }
    const first = this.next();
    if (first !== undefined && !learned.includes('fell')) return ui.guide({ kind: 'tap', x: (this.at[first].x + 5) * z, y: (this.at[first].y - 16) * z });
    const bare = this.at.findIndex((_, i) => this.trees[i].is === 'up' && !this.alive(i) && !farm.state.trees[i]?.planted);
    if (bare >= 0 && learned.includes('trim') && !learned.includes('replant')) return ui.guide({ kind: 'tap', x: this.at[bare].x * z, y: (this.at[bare].y - 5) * z });
    const rock = this.rocks.findIndex((_, i) => farm.grownBack(farm.state.boulders[i]) >= 1);
    if (rock >= 0 && learned.includes('replant') && !learned.includes('crack')) { const [a, b] = SOFT[this.rocks[rock].soft]; return ui.guide({ kind: 'tap', x: (this.rockAt[rock].x + a) * z, y: (this.rockAt[rock].y + b) * z }); }
    ui.guide();
  }

  get cursor(): string {
    const { mouse } = this;
    if (!mouse) return 'default';
    if (this.held && this.trees.some((k) => k.is === 'lying')) return cursor('axe');
    if (this.onTrunk(mouse.x, mouse.y)) return cursor('axe');
    const rock = this.rockIn(mouse.x, mouse.y);
    if (rock !== undefined && this.farm.grownBack(this.farm.state.boulders[rock]) >= 1) return 'none';
    const stump = this.stumpIn(mouse.x, mouse.y);
    if (stump !== undefined && !this.farm.state.trees[stump]?.planted) return cursor('hand');
    return this.aim !== undefined ? 'pointer' : 'default';
  }
}
