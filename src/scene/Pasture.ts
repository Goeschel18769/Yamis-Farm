import { AFRAME, MID, drawMid } from '../art/animals';
import { drawDog } from '../art/dog';
import { heartIcon, itemIcon } from '../art/icons';
import { drawFence, drawPasture, drawStableFront, drawThing } from '../art/pasture';
import { canvas, rect } from '../art/pixel';
import { dress, snowed } from '../art/seasons';
import { GRAZERS, herdStars, herdTime, pen, type GrazerId } from '../core/animals';
import { dayAt } from '../core/clock';
import { Flock, GATE, KINDS, meadow, type Beast, type Meadow } from '../core/flock';
import type { Game } from '../core/game';
import type { Animal } from '../core/state';
import type { Ui } from '../ui/ui';
import { Bits, clamp, type Place, type View } from './place';

const SHADOW = 'rgba(20,50,10,.28)', DUST = ['#d9b877', '#e8d0a0', '#c6a263'];
/** Rows for the hedge at the top. */
const HEDGE = 22;
/** Seconds a finger may take for a tap. */
const TAP = 0.25;
const STAR = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.'];

/** A yard and the pasture behind it. The dog runs after the pointer, and everybody else runs away from the dog. */
export class Pasture implements Place {
  readonly sizes = [[350, 146], [176, 232]] as const;
  private m!: Meadow;
  private flock!: Flock;
  private id: GrazerId | undefined;
  private herd: readonly Animal[] = [];
  private day = -1;
  /** How many had to go out when this began. */
  private n = 0;
  private made = new Map<string, HTMLCanvasElement>();
  private bits: Bits;
  private t = 0;
  private idle = 0;
  /** How far everybody has walked, for their legs. */
  private ways = new Map<Beast, number>();
  private mouse: { x: number; y: number } | undefined;
  private press: { x: number; y: number; at: number } | undefined;

  constructor(private view: View, private farm: Game, private ui: Ui) {
    this.bits = new Bits(view);
  }

  fit(): void {
    this.start(this.flock?.waiting ? this.flock.time : 0);
  }

  /** Everybody takes their place: in the yard, or on the pasture if they were out today. */
  private start(time = 0): void {
    const { farm, view } = this, { w, h, top, bottom } = view, id = this.ui.care.herd, day = dayAt(farm.now()), same = id === this.id && day === this.day;
    this.id = id;
    this.day = day;
    this.herd = id ? [...farm.state.pens[id].animals] : [];
    this.m = meadow(w, top + HEDGE, h - bottom - 6, day * 4 + (id ? GRAZERS.indexOf(id) : 0));
    const inside = id ? farm.inside(id) : [];
    this.flock = new Flock(this.m, id ?? 'coop', this.herd.map((a) => !inside.includes(a)));
    if (same && time) this.flock.time = time;
    else this.n = inside.length;
    this.ways.clear();
    this.made.clear();
  }

  /** Another herd was picked, another day has begun, or somebody has moved in or out. */
  private get changed(): boolean {
    const { id, herd, farm } = this, now = id ? farm.state.pens[id].animals : [];
    return this.ui.care.herd !== id || dayAt(farm.now()) !== this.day || now.length !== herd.length || now.some((a, i) => a !== herd[i]);
  }

  // ---- hands

  down(x: number, y: number): void {
    this.press = { x, y, at: this.t };
    this.lead(x, y);
    if (!this.view.touch) this.bark();
  }

  move(x: number, y: number, held: boolean): void {
    this.mouse = { x, y };
    if (!this.view.touch || held) this.lead(x, y);
  }

  /** A short tap calls the dog there and lets it bark. */
  up(): void {
    const { press, mouse } = this;
    this.press = undefined;
    if (this.view.touch && press && mouse && this.t - press.at < TAP && Math.hypot(mouse.x - press.x, mouse.y - press.y) < 6) this.bark();
  }

  out(): void {
    this.mouse = this.press = undefined;
    this.flock.stay();
  }

  private lead(x: number, y: number): void {
    this.flock.lead(x, y);
  }

  private bark(): void {
    const { flock, ui, id } = this, { dog } = flock;
    flock.call();
    this.idle = 0;
    ui.sound.play('bark', 0.15);
    if (id && flock.beasts.some((b) => !b.out && Math.hypot(b.x - dog.x, b.y - dog.y) < 60) && Math.random() < 0.4) ui.sound.voice(id);
  }

  /** Somebody is on the pasture. */
  private passed(b: Beast): void {
    const { farm, ui, flock, view } = this, id = this.id!, r = farm.graze(id, this.herd[flock.beasts.indexOf(b)]);
    if (!r.ok) return;
    ui.float(b.x * view.zoom, (b.y - 20) * view.zoom, r.loved ? heartIcon() : itemIcon(pen(id).feed!.id), 'Fed');
    if (flock.waiting) return;
    ui.sound.voice(id);
    const { stars, compost } = farm.brought(id, this.n, flock.time);
    ui.care.brought(id, stars, compost);
  }

  // ---- drawing

  private pic(key: string, paint: () => HTMLCanvasElement): HTMLCanvasElement {
    let el = this.made.get(key);
    if (!el) this.made.set(key, el = paint());
    return el;
  }

  draw(dt: number): void {
    const { view, farm, ui } = this, { c, h, w } = view, { season } = farm;
    if (!farm.state.dog) return ui.leave();
    if (this.changed) this.start();
    this.t += dt;
    const { m, flock, id } = this, { tall } = m, winter = season === 3, look = `${season ?? ''}`;
    // The dog waits while something else is open.
    if (!ui.busy) for (const b of flock.step(dt)) this.passed(b);
    this.idle = flock.dog.running || flock.bark ? 0 : this.idle + dt;
    c.drawImage(this.pic(`ground${look}`, () => dress(drawPasture(h, m, this.day), season)), 0, 0);
    const shut = !flock.waiting, fence = this.pic(`fence${shut}${look}`, () => { const { el, ctx } = canvas(w, h); drawFence(ctx, h, m, shut); return winter && tall ? snowed(el, m.fence - 1) : el; });
    if (!tall) c.drawImage(fence, 0, 0);
    // Whoever stands further down is in front.
    const list: { y: number; draw: () => void }[] = m.things.map((o, i) => ({ y: o.y + 5, draw: () => { const el = this.pic(`thing${i}${look}`, () => dress(drawThing(o.kind, this.day + i), season)); c.drawImage(winter && o.kind !== 'bush' ? this.pic(`snow${i}`, () => snowed(el, 26)) : el, o.x - 16, o.y - 20); } }));
    if (id) list.push({ y: m.house.y + m.house.h, draw: () => { const color = farm.state.paint[id] ?? 0, el = this.pic(`house${color}${look}`, () => (winter ? snowed(drawStableFront(id, color), 30) : drawStableFront(id, color))); c.drawImage(el, m.house.x - 4, m.house.y + m.house.h - el.height + 2); } });
    if (tall) list.push({ y: m.fence, draw: () => c.drawImage(fence, 0, 0) });
    flock.beasts.forEach((b, i) => list.push({ y: b.y, draw: () => this.drawBeast(b, i, dt, fence) }));
    list.push({ y: flock.dog.y, draw: () => this.drawDog(dt, fence) });
    for (const k of list.sort((a, b) => a.y - b.y)) k.draw();
    this.bits.draw(dt);
  }

  /** Puts a picture that looks to the left on its feet, and what stands in front of it over it again. */
  private stand(el: HTMLCanvasElement, x: number, y: number, ox: number, oy: number, right: boolean, fence: HTMLCanvasElement): void {
    const { c } = this.view, { m } = this;
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (right) c.scale(-1, 1);
    c.drawImage(el, -ox, -oy);
    c.restore();
    if (m.tall || Math.abs(x - m.fence) > 24) return;
    const a = Math.max(0, Math.round(y) + 1), n = Math.min(16, fence.height - a);
    if (n > 0) c.drawImage(fence, m.fence - 3, a, 9, n, m.fence - 3, a, 9, n);
  }

  private drawBeast(b: Beast, i: number, dt: number, fence: HTMLCanvasElement): void {
    const { c, calm } = this.view, { farm } = this, id = this.id!, a = this.herd[i], v = Math.hypot(b.vx, b.vy), way = (this.ways.get(b) ?? 0) + (this.ui.busy ? 0 : v * dt), young = !farm.isGrown(id, a);
    this.ways.set(b, way);
    const step = v > 4 ? Math.round(Math.sin(way / (id === 'coop' ? 2.4 : 3.6))) : 0, head = b.out && v < 3 && Math.sin(this.t * 0.45 + b.seed * 4) > -0.5 ? 14 : 0;
    const el = this.pic(`${id}${a.look}${young}${step}${head}`, () => drawMid(id, a.look, young, step, head)), r = id === 'coop' ? 5 : young ? 7 : 10;
    rect(c, b.x - r, b.y - 1, r * 2, 2, SHADOW);
    this.stand(el, b.x, b.y, MID.x, MID.base, b.face > 0, fence);
    if (!calm && v > KINDS[id].speed * 0.9 && Math.random() < dt * 5) this.bits.add(1, b.x, b.y, DUST, { speed: 12, up: 10, g: 20, time: 0.4 });
  }

  private drawDog(dt: number, fence: HTMLCanvasElement): void {
    const { c, calm } = this.view, { flock, farm, t } = this, { dog, hop } = flock, loud = flock.bark > 0.12, sit = this.idle > 2.5, puppy = farm.isPup, { collar } = farm.state.dog!;
    const step = dog.running ? Math.round(Math.sin(t * 17)) : 0, wag = calm || dog.running ? 0 : Math.round(Math.sin(t * 8)), x = dog.x, y = dog.y;
    const el = this.pic(`dog${collar}${step}${loud}${sit}${wag}${puppy}`, () => drawDog(collar, { step, bark: loud, sit, wag, puppy }, puppy ? 0.62 : 0.5));
    rect(c, x - 9, y - 1, 18, 2, SHADOW);
    this.stand(el, x, y - hop * 9, AFRAME.x, AFRAME.base, dog.face > 0, fence);
    if (!calm && dog.running && Math.random() < dt * 9) this.bits.add(1, x - dog.face * 6, y, DUST, { speed: 14, up: 12, g: 20, time: 0.4 });
    if (!flock.bark) return;
    // How far it can be heard, for a moment.
    const part = calm ? 1 : 1 - flock.bark / 0.4, r = (this.id ? KINDS[this.id].fear : 40) * 1.45 * Math.sqrt(part), n = 26;
    c.globalAlpha = calm ? 0.5 : 0.7 * (1 - part);
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; rect(c, x + Math.cos(a) * r, y - 4 + Math.sin(a) * r * 0.8, 2, 1, '#fff4d6'); }
    c.globalAlpha = 1;
    if (loud) for (const up of [3, 0, -3]) rect(c, x + dog.face * 17 - 1, y - 15 - up, 3, 1, '#fff4d6');
  }

  marks(): void {
    const { c, touch } = this.view, { m, flock, id, mouse } = this;
    if (id && flock.waiting) {
      // The stars that are still in it, next to the gate, and how long the next one stays.
      const n = this.n, limit = herdTime(id, n), stars = herdStars(id, n, flock.time), left = stars === 3 ? 1 - flock.time / limit : stars === 2 ? 2 - flock.time / limit : 0;
      const x = clamp(m.tall ? m.mid : m.fence + 2, 18, this.view.w - 18), up = (m.tall ? m.fence : m.mid - GATE) - 34, y = up < m.top - 6 ? m.mid + GATE + 12 : up;
      rect(c, x - 16, y - 2, 33, 14, '#2b190f');
      for (let k = 0; k < 3; k++) STAR.forEach((row, j) => [...row].forEach((s, i) => { if (s === '#') rect(c, x - 13 + k * 10 + i, y + j, 1, 1, k < stars ? '#ffd84a' : '#6b4a34'); }));
      rect(c, x - 13, y + 8, 27, 2, '#6b4a34');
      rect(c, x - 13, y + 8, Math.round(27 * clamp(left)), 2, stars === 3 ? '#8fce4e' : '#f0b52a');
    }
    if (mouse && !touch && !this.ui.busy) {
      // A paw where the dog should go.
      const { x, y } = mouse;
      for (const [a, b, w, h] of [[-4, -3, 2, 2], [-1, -5, 2, 2], [2, -3, 2, 2], [-2, -1, 4, 2], [-3, 1, 6, 2]]) { rect(c, x + a, y + b + 1, w, h, 'rgba(20,50,10,.35)'); rect(c, x + a, y + b, w, h, '#fff4d6'); }
    }
    this.guide();
  }

  /** From behind whoever is furthest away, to the gate. */
  private guide(): void {
    const { ui, farm, flock, m, view: { zoom, w } } = this, left = flock.beasts.filter((b) => !b.out);
    if (ui.busy || !left.length || farm.state.learned.includes('herd') || flock.time > 1.2) return ui.guide();
    const gate = m.tall ? { x: m.mid, y: m.fence } : { x: m.fence, y: m.mid }, far = (b: Beast): number => Math.hypot(b.x - gate.x, b.y - gate.y), last = left.reduce((a, b) => (far(b) > far(a) ? b : a)), d = far(last) || 1;
    const x = clamp(last.x + ((last.x - gate.x) / d) * 26, 8, w - 8), y = clamp(last.y + ((last.y - gate.y) / d) * 26, m.top + 6, m.low);
    ui.guide({ kind: 'sow', x: x * zoom, y: y * zoom, via: { x: last.x * zoom, y: last.y * zoom }, to: { x: gate.x * zoom, y: gate.y * zoom } });
  }

  get cursor(): string {
    return this.mouse && !this.view.touch ? 'none' : 'default';
  }
}
