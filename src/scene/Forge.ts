import { ANVIL, CAST, HEARTH, drawCast, drawHammer, drawHead, drawPiece, drawRing, drawShelf, drawSmithy, drawTripHammer, drawWare, shelfHigh } from '../art/forge';
import { drawBellows, drawFire, drawGauge, drawGlow } from '../art/kiln';
import { rect } from '../art/pixel';
import { METAL } from '../art/tools';
import type { Game } from '../core/game';
import { starsFor, type GearId } from '../core/gear';
import type { Guide, Ui } from '../ui/ui';
import { Bench, type Spot } from './Bench';
import { clamp, type View } from './place';

/** The fire is right between these two. A piece that gets colder than `COLD` does not give way any more. */
const GREEN = [0.6, 0.82] as const, COLD = 0.25;
const HEATS = 0.44, COOLS = 0.12, WARM = 0.2;
/** Strokes for a tool, and for everything else. The ring meets the piece at `MEET`, give or take a bit. */
const STROKES = 7, FEW = 3, MEET = 0.3, NEAR = 0.11;
/** Gold belongs up to the line, but not over the edge. */
const FULL = [0.74, 0.96] as const;
const SPARKS = ['#fff3b8', '#ffd35a', '#ffa02c', '#ea6a1c'], STEAM = ['#ffffff', '#dfe8ec', '#c4d0d6'];

/** The forge: heat it up, strike when the ring closes, and a tool goes into the water at the end. */
export class Forge extends Bench {
  readonly sizes = [[330, 116], [180, 214]] as const;
  readonly ownLight = true;
  readonly indoors = true;
  private back!: HTMLCanvasElement;
  private hearth: Spot = { x: 0, y: 0 };
  private anvil: Spot = { x: 0, y: 0 };
  private tub: Spot = { x: 0, y: 0 };
  private phase: 'heat' | 'strike' | 'pour' | 'quench' | 'steam' = 'heat';
  private key = '';
  private heat = 0.08;
  private held = false;
  private air = 0;
  private slip = false;
  private strokes = 0;
  private good = 0;
  private ring = 1;
  private hit = 0;
  /** The last stroke was a good one, or not. */
  private flash = { good: false, left: 0 };
  private wait = 0;
  /** How far the piece is on its way from the fire to the anvil, or on into the water. */
  private go = 1;
  private full = 0;

  constructor(view: View, farm: Game, ui: Ui) {
    super(view, farm, ui, 'forge');
    this.key = this.what;
  }

  /** The tool that is being made, if it is not something for the yard. */
  private get tool(): { id: GearId; metal: number } | undefined {
    return this.ui.yard.smith;
  }

  private get what(): string {
    return this.tool ? `${this.tool.id}${this.tool.metal}` : this.job.id;
  }

  private get all(): number {
    return this.tool ? STROKES : FEW;
  }

  protected override get some(): boolean {
    return this.phase === 'steam' || (this.tool ? !this.farm.gearBlocker(this.tool.id, this.tool.metal) : super.some);
  }

  protected override get lack(): string {
    return this.tool ? this.farm.gearBlocker(this.tool.id, this.tool.metal) ?? '' : super.lack;
  }

  private begin(): void {
    this.phase = 'heat';
    this.strokes = this.good = this.full = 0;
    this.slip = this.held = false;
    this.ring = 1;
    this.go = 1;
    if (this.tool) this.ui.yard.smithing(0);
  }

  fit(): void {
    const { w, h, top, bottom } = this.view, low = h - bottom, mid = Math.round(w / 2), y = low - 20 - Math.max(0, Math.round((low - top - 214) / 4));
    if (w >= 324) {
      this.hearth = { x: mid - 126, y };
      this.anvil = { x: mid - 48, y };
      this.tub = { x: mid + 6, y };
      this.stack = { x: mid + 48, y };
      this.mill = { x: mid + 116, y };
    } else {
      this.hearth = { x: mid - 52, y };
      this.anvil = { x: mid + 24, y };
      this.tub = { x: mid + 70, y: y + 3 };
      this.stack = { x: mid - 18, y: y - 92 };
      this.mill = { x: mid + 42, y: y - 92 };
    }
    this.back = drawSmithy(w, h, this.mill.y, y, { hearth: this.hearth.x, anvil: this.anvil.x, tub: this.tub.x });
  }

  // ---- hands

  protected press(): void {
    if (this.wait > 0) return;
    const { phase } = this;
    if (phase === 'heat' || phase === 'pour') this.held = true;
    else if (phase === 'strike') this.strike();
    else if (phase === 'quench') { this.go = 0; this.phase = 'steam'; this.ui.sound.play('grab'); }
  }

  move(x: number, y: number): void {
    this.mouse = { x, y };
  }

  up(): void {
    if (!this.held) return;
    this.held = false;
    if (this.phase === 'heat' && this.heat >= GREEN[0]) this.hot(this.heat <= GREEN[1]);
    else if (this.phase === 'pour' && this.full >= FULL[0]) this.poured(this.full <= FULL[1]);
  }

  out(): void {
    this.up();
    this.mouse = undefined;
  }

  leave(): void {
    this.ui.yard.smith = undefined;
  }

  private mark(x: number, y: number, good: boolean): void {
    this.flash = { good, left: 0.3 };
    this.bits.add(good ? 18 : 7, x, y, SPARKS, { speed: 80, up: 70, time: 0.6, spread: 6 });
  }

  /** Out of the fire and onto the anvil. */
  private hot(good: boolean): void {
    this.held = false;
    if (!good) this.slip = true;
    this.farm.learn('fire');
    this.ui.sound.play(good ? 'hit' : 'dull');
    if (good) this.bits.add(12, this.hearth.x, this.hearth.y - HEARTH.high - 6, ['#a8f05a', '#ffffff', '#ffd84a'], { speed: 40, up: 40 });
    this.phase = !this.tool && this.job.id === 'gold-bar' ? 'pour' : 'strike';
    this.go = 0;
    this.wait = 0.4;
    this.ring = this.tool ? 1 : 0.8;
    if (this.tool) this.ui.yard.smithing(1);
  }

  private strike(): void {
    const { x, y } = this.anvil, good = Math.abs(this.ring - MEET) < NEAR * this.farm.wide('hammer') && this.heat > COLD;
    this.hit = 0.16;
    this.wait = this.tool ? 0.32 : 0.24;
    this.ring = this.tool ? 1 : 0.8;
    this.strokes++;
    if (good) this.good++;
    this.ui.sound.play(good ? 'clang' : 'dull', 0.02);
    this.mark(x, y - ANVIL - 3, good);
    if (this.strokes < this.all) return;
    this.farm.learn('hammer');
    if (this.tool) { this.phase = 'quench'; this.wait = 0.45; this.ui.yard.smithing(2); return; }
    const { id } = this.job, { c } = this.view;
    this.finish(!this.slip && this.good >= FEW - 1, x, y - ANVIL - 4, (a, b) => drawWare(c, a, b + 6, id));
    this.again();
  }

  private poured(good: boolean): void {
    this.held = false;
    const { x, y } = this.anvil, { c } = this.view;
    this.farm.learn('pour');
    this.ui.sound.play(good ? 'hit' : 'dull');
    this.mark(x, y - ANVIL - CAST.h, good);
    this.finish(good && !this.slip, x, y - ANVIL - 8, (a, b) => drawWare(c, a, b + 6, 'gold-bar'));
    this.again();
  }

  /** The fire keeps some of its heat for the next one. */
  private again(): void {
    this.heat = 0.3;
    this.begin();
    this.wait = 0.4;
  }

  /** A tool is cold again, and finished. */
  private cooled(): void {
    const { tool } = this;
    if (!tool) return this.again();
    const stars = starsFor(this.good, STROKES, this.slip), r = this.farm.forgeGear(tool.id, tool.metal, stars);
    this.farm.learn('quench');
    if (r.ok) this.ui.yard.forged(tool.id, tool.metal, stars, r.better);
    else this.ui.toast(r.reason);
    this.ui.yard.smith = undefined;
    this.again();
  }

  // ---- drawing

  protected get high(): number {
    return shelfHigh(this.kept, this.job.id);
  }

  private step(dt: number): void {
    this.wait = Math.max(0, this.wait - dt);
    this.hit = Math.max(0, this.hit - dt);
    this.flash.left = Math.max(0, this.flash.left - dt);
    this.go = Math.min(1, this.go + dt * 3.4);
    const { phase, hearth, tub } = this, pumps = phase === 'heat' && this.held && this.wait <= 0;
    if (phase === 'heat') this.heat = clamp(this.heat + (pumps ? HEATS : this.heat > WARM ? -COOLS : 0) * dt, 0.05);
    else if (phase === 'strike') this.heat = Math.max(0.1, this.heat - 0.03 * dt);
    if (pumps) {
      const was = this.air;
      this.air += dt * 2.4;
      if (Math.floor(this.air) !== Math.floor(was)) { this.ui.sound.play('bellows', 0.2); this.bits.add(6, hearth.x, hearth.y - HEARTH.high - 4, ['#ffd35a', '#ff8a1c'], { speed: 26, up: 50, g: -30, time: 0.9, spread: 16 }); }
      if (this.heat >= 0.985) this.hot(false);
    } else this.air = 0;
    if (phase === 'strike' && this.wait <= 0) {
      this.ring -= dt * (this.tool ? 0.95 + this.strokes * 0.07 : 1.1);
      if (this.ring < 0.06) this.ring = 1;
    }
    if (phase === 'pour' && this.held && this.wait <= 0) {
      this.full += dt * (0.4 + this.full * 0.5);
      this.ui.sound.play('pour', 0.2);
      if (this.full > 1.18) this.poured(false);
    }
    if (phase !== 'steam' || this.go < 1) return;
    // The piece is in the water.
    if (this.heat > 0.02) { this.heat = 0; this.wait = 1; this.ui.sound.play('steam'); }
    if (!this.view.calm || Math.random() < 0.3) this.bits.add(2, tub.x, tub.y - 24, STEAM, { speed: 16, up: 40, g: -40, time: 1.1, spread: 10 });
    if (this.wait <= 0) this.cooled();
  }

  protected paint(dt: number): void {
    const { view, hearth, anvil, tub, stack, mill, t } = this, { c } = view;
    if (this.what !== this.key) { this.key = this.what; this.begin(); this.wait = 0.2; }
    this.step(dt);
    const { phase, tool, alone } = this, coals = hearth.y - HEARTH.high, fire = phase === 'heat' ? this.heat : 0.3;
    c.drawImage(this.back, 0, 0);
    drawFire(c, hearth.x, coals - 1, 48, fire, t);
    drawGlow(c, hearth.x, coals - 6, 58, fire);
    drawTripHammer(c, mill.x, mill.y, alone?.left ?? 0, this.turn, t);
    drawShelf(c, stack.x, stack.y, tool ? 0 : this.kept, this.job.id);
    drawBellows(c, hearth.x - 4, hearth.y - 5, this.held && phase === 'heat' ? Math.abs(Math.sin(this.air * Math.PI)) : 0);
    if (!this.some) return;
    // the piece itself, in the fire, on the anvil, or on its way
    const ax = anvil.x, ay = anvil.y - ANVIL - 4, k = this.go;
    if (phase === 'heat') { this.piece(hearth.x, coals - 4, this.heat); rect(c, hearth.x + 14, coals - 4, 24, 2, '#8d969f'); }
    else if (phase === 'pour') drawCast(c, ax, anvil.y - ANVIL, this.full, this.held && this.wait <= 0 ? 1 : 0.2, 0.9, FULL);
    else if (phase === 'steam') { if (k < 1) this.piece(ax + (tub.x - ax) * k, ay - Math.sin(k * Math.PI) * 26 + k * 10, this.heat); }
    else this.piece(hearth.x + (ax - hearth.x) * k, coals - 4 + (ay - coals + 4) * k - Math.sin(k * Math.PI) * 18, this.heat);
    if (phase === 'strike' && k >= 1) this.drawBlow(ax, ay);
    if (phase === 'steam' && k >= 1) for (const [r, a] of [[14, 0.2], [22, 0.12]]) { c.fillStyle = `rgba(235,242,246,${a})`; c.beginPath(); c.arc(tub.x, tub.y - 30, r, 0, 7); c.fill(); }
  }

  private piece(x: number, y: number, heat: number): void {
    const { c } = this.view, { tool } = this, k = this.strokes / this.all;
    if (tool) drawHead(c, Math.round(x), Math.round(y), tool.id, k, heat, METAL[tool.metal]);
    else drawPiece(c, Math.round(x), Math.round(y), this.job.id === 'nails' ? 'nails' : 'fittings', k, heat);
  }

  private drawBlow(x: number, y: number): void {
    const { c, calm } = this.view, near = Math.abs(this.ring - MEET) < NEAR * this.farm.wide('hammer');
    drawRing(c, x, y, 30 * MEET, this.flash.left ? (this.flash.good ? '#a8f05a' : '#e2512f') : '#fff4d6');
    if (this.wait <= 0) drawRing(c, x, y, 30 * this.ring, near ? '#a8f05a' : '#ffc52e');
    const k = this.hit ? 1 - this.hit / 0.16 : 0;
    drawHammer(c, x + 1, Math.round(y - (this.hit ? 22 - k * 10 : 38 + (calm ? 0 : Math.sin(this.t * 3) * 2))), METAL[this.farm.metal('hammer')]);
  }

  override marks(): void {
    const { hearth, tub, phase, some, view } = this, { c } = view;
    if (some && phase === 'heat') drawGauge(c, hearth.x, hearth.y + 5, 60, this.heat, ...GREEN);
    if (phase === 'quench' && this.wait <= 0) { const y = tub.y - 42 + (view.calm ? 0 : Math.round(Math.sin(this.t * 5) * 2)); for (let i = 0; i < 6; i++) { rect(c, tub.x - 7 + i, y + i, 15 - i * 2, 1, i ? '#fff4d6' : '#2b190f'); } }
    // One dot for every stroke, green for the good ones.
    if (phase === 'strike') { const n = this.all, x = this.anvil.x - Math.round(n * 2.5), y = this.anvil.y - 7; for (let i = 0; i < n; i++) { rect(c, x + i * 5 - 1, y - 1, 5, 5, '#1d120c'); rect(c, x + i * 5, y, 3, 3, i < this.good ? '#a8f05a' : i < this.strokes ? '#e2512f' : '#6b4226'); } }
    super.marks();
  }

  protected hint(): Guide | undefined {
    const { hearth, anvil, tub, phase } = this, { zoom } = this.view, { learned } = this.farm.state;
    if (this.wait > 0) return undefined;
    if (phase === 'heat' && !learned.includes('fire')) return { kind: 'hold', x: hearth.x * zoom, y: (hearth.y - 10) * zoom };
    if (phase === 'strike' && !learned.includes('hammer') && Math.abs(this.ring - MEET) < 0.2) return { kind: 'tap', x: anvil.x * zoom, y: (anvil.y - ANVIL) * zoom };
    if (phase === 'pour' && !learned.includes('pour')) return { kind: 'hold', x: (anvil.x + 24) * zoom, y: (anvil.y - ANVIL - 14) * zoom };
    if (phase === 'quench' && !learned.includes('quench')) return { kind: 'tap', x: tub.x * zoom, y: (tub.y - 14) * zoom };
    return undefined;
  }

  protected override get busy(): boolean {
    return this.held || this.phase === 'strike';
  }

  get cursor(): string {
    return this.pointer(this.held);
  }
}
