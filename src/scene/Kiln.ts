import { KILN, MOULD, PIPE, bubble, drawBellows, drawBrick, drawFire, drawGauge, drawGlow, drawHeap, drawJar, drawKilnYard, drawMould, drawOven, drawPipe, drawSmoke, drawTable, drawWares, mouldX, waresHigh, type Ware } from '../art/kiln';
import { rect } from '../art/pixel';
import type { Game } from '../core/game';
import type { Guide, Ui } from '../ui/ui';
import { Bench, type Spot } from './Bench';
import { clamp, type View } from './place';

/** Glass takes more heat than bricks do. */
const GREEN: Record<Ware, readonly [low: number, high: number]> = { brick: [0.56, 0.76], glass: [0.7, 0.88] };
/** The bubble is right when it fills the ring, a little less will do. */
const RING = [0.86, 1.1] as const;
/** Pixels of sweeping that fill a mould, and the seconds until the next batch begins. */
const SWEEP = 30, REST = 0.45;
/** Two or three pushes of the bellows bring it from cold to hot. */
const HEATS = 0.42, COOLS = 0.09, WARM = 0.26;

/** The kiln: press clay into moulds and keep the fire in the green, or melt sand and blow glass out of it. */
export class Kiln extends Bench {
  readonly sizes = [[330, 116], [180, 214]] as const;
  private back!: HTMLCanvasElement;
  private backKey = '';
  private heap: Spot = { x: 0, y: 0 };
  private table: Spot = { x: 0, y: 0 };
  private kiln: Spot = { x: 0, y: 0 };
  private phase: 'fill' | 'fire' | 'blow' = 'fill';
  private on: Ware;
  private full = [0, 0, 0, 0];
  private heat = 0.12;
  private size = 0;
  private held = false;
  private air = 0;
  private good = true;
  /** Until the next batch begins, and how far the moulds are on their way into the kiln. */
  private wait = 0;
  private slide = 0;

  constructor(view: View, farm: Game, ui: Ui) {
    super(view, farm, ui, 'kiln');
    this.on = this.ware;
    this.begin();
  }

  private get ware(): Ware {
    return this.job.id === 'glass' ? 'glass' : 'brick';
  }

  private begin(): void {
    this.phase = this.on === 'brick' ? 'fill' : 'fire';
    this.full.fill(0);
    this.size = 0;
    this.slide = 0;
    this.good = true;
    this.held = false;
  }

  /** Everything in one row, or the small oven behind the big one where there is no room. */
  fit(): void {
    const { w, h, top, bottom } = this.view, low = h - bottom, mid = Math.round(w / 2), y = low - 20 - Math.max(0, Math.round((low - top - 214) / 4));
    if (w >= 324) {
      // With more room, the table stands apart from the bellows.
      const apart = Math.min(16, Math.round((w - 324) / 2));
      this.heap = { x: mid - 141 - apart, y };
      this.table = { x: mid - 73 - apart, y };
      this.kiln = { x: mid + 9, y };
      this.stack = { x: mid + 66, y: y + 3 };
      this.mill = { x: mid + 119, y: y - 2 };
    } else {
      this.table = { x: mid - 43, y: y + 6 };
      this.kiln = { x: mid + 42, y: y - 4 };
      this.heap = { x: mid - 66, y: y - 52 };
      this.stack = { x: mid - 16, y: y - 52 };
      this.mill = { x: mid - 4, y: y - 98 };
    }
    this.backKey = '';
  }

  // ---- hands

  protected press(x: number, y: number): void {
    if (this.wait > 0) return;
    this.held = true;
    if (this.phase === 'fill') this.sweep(x, y, 5);
  }

  /** The hand presses clay into every mould that it goes over. */
  private sweep(x: number, y: number, far: number): void {
    const top = this.table.y - MOULD.high - 14;
    if (this.wait > 0 || y < top - 14 || y > this.table.y + 4) return;
    let some = false;
    this.full.forEach((k, i) => {
      if (k >= 1 || Math.abs(x - mouldX(this.table.x, i) - MOULD.w / 2) > MOULD.w / 2 + 2) return;
      this.full[i] = Math.min(1, k + far / SWEEP);
      some = true;
      if (this.full[i] < 1) return;
      this.ui.sound.play('brick', 0.03);
      this.bits.add(6, mouldX(this.table.x, i) + MOULD.w / 2, top + 4, ['#d59a78', '#b87a5c'], { speed: 30, up: 30, time: 0.4 });
    });
    if (some) this.ui.sound.play('mould', 0.1);
    if (this.full.some((k) => k < 1)) return;
    this.farm.learn('mould');
    this.phase = 'fire';
    this.held = false;
    this.wait = 0.35;
    this.slide = 0.01;
  }

  move(x: number, y: number, held: boolean): void {
    const from = this.mouse;
    this.mouse = { x, y };
    if (held && this.held && this.phase === 'fill' && this.some && from) this.sweep(x, y, Math.min(14, Math.hypot(x - from.x, y - from.y)));
  }

  up(): void {
    if (!this.held) return;
    this.held = false;
    const [low, high] = GREEN[this.on];
    if (this.phase === 'fire' && this.heat >= low) this.fired(this.heat <= high);
    else if (this.phase === 'blow' && this.size >= RING[0]) this.done(this.size <= RING[1]);
  }

  out(): void {
    this.up();
    this.mouse = undefined;
  }

  /** The fire was hot enough. Bricks are finished with that, glass still wants to be blown. */
  private fired(good: boolean): void {
    this.held = false;
    this.good = good;
    this.farm.learn('fire');
    this.mark(this.kiln.x, this.kiln.y - KILN.high - 2, good);
    if (this.on === 'brick') return this.done(true);
    this.phase = 'blow';
    this.wait = 0.3;
    this.ui.sound.play('grab');
  }

  /** A bright sign where something went well. */
  private mark(x: number, y: number, good: boolean): void {
    if (!good) return this.ui.sound.play('dull');
    this.ui.sound.play('hit');
    this.bits.add(12, x, y, ['#a8f05a', '#ffffff', '#ffd84a'], { speed: 40, up: 40, time: 0.6, spread: 5 });
  }

  private done(good: boolean): void {
    const { on, table, kiln } = this, x = on === 'brick' ? kiln.x : table.x + PIPE.tip + 12, y = on === 'brick' ? kiln.y - 16 : table.y - PIPE.high - 4, { c } = this.view;
    if (on === 'glass') { this.farm.learn('blow'); this.mark(x, y, good); }
    this.finish(this.good && good, x, y, on === 'brick' ? (a, b) => drawBrick(c, a - 6, b) : (a, b) => drawJar(c, a, b + 6));
    this.heat = Math.min(this.heat, GREEN[on][0]) * 0.6;
    this.begin();
    this.wait = REST;
  }

  // ---- drawing

  protected get high(): number {
    return waresHigh(this.kept, this.on);
  }

  private step(dt: number): void {
    this.wait = Math.max(0, this.wait - dt);
    if (this.slide) this.slide = Math.min(1, this.slide + dt * 3.2);
    const { phase } = this, pumps = phase === 'fire' && this.held && this.wait <= 0;
    this.heat = clamp(this.heat + (pumps ? HEATS : phase === 'fire' && this.heat > WARM ? -COOLS : 0) * dt);
    if (pumps) {
      const was = this.air;
      this.air += dt * 2.4;
      if (Math.floor(this.air) !== Math.floor(was)) { this.ui.sound.play('bellows', 0.2); this.bits.add(5, this.kiln.x, this.kiln.y - 10, ['#ffd35a', '#ff8a1c'], { speed: 26, up: 50, g: -30, time: 0.8, spread: 12 }); }
      // Nobody has to look at it burning up.
      if (this.heat >= 0.985) this.fired(false);
    } else this.air = 0;
    if (phase === 'blow' && this.held && this.wait <= 0) {
      this.size += dt * (0.55 + this.size * 0.55);
      this.ui.sound.play('blow', 0.24);
      if (this.size > 1.36) this.done(false);
    }
  }

  protected paint(dt: number): void {
    const { view, farm, heap, table, stack, kiln, mill, t } = this, { c, w, h } = view, { yard } = farm.state;
    if (this.ware !== this.on) { this.on = this.ware; this.begin(); this.wait = 0.2; }
    this.step(dt);
    const { on, phase, alone } = this, wide = mill.y > kiln.y - 20, key = `${farm.season ?? ''}`;
    if (key !== this.backKey) { this.backKey = key; this.back = drawKilnYard(w, h, wide ? kiln.y : mill.y, kiln.y, kiln.x, farm.season); }
    c.drawImage(this.back, 0, 0);
    drawOven(c, mill.x, mill.y, alone?.left ?? 0, this.turn, t, alone?.id === 'glass' ? 'glass' : 'brick');
    if (alone && !view.calm) drawSmoke(c, mill.x + 31, mill.y - 44, t, 1);
    drawHeap(c, heap.x, heap.y, yard[on === 'brick' ? 'clay' : 'sand'], on);
    drawWares(c, stack.x, stack.y, this.kept, on);
    // the fire in the big one
    drawFire(c, kiln.x, kiln.y - KILN.fire, KILN.mouth * 2 - 4, this.heat, t);
    drawGlow(c, kiln.x, kiln.y - 14, 34, this.heat);
    if (!view.calm) drawSmoke(c, kiln.x + 15, kiln.y - KILN.high - 14, t + 0.5, this.heat);
    if (on === 'brick') this.drawMoulds();
    else drawPipe(c, table.x, table.y, this.size, !this.some ? 0 : phase === 'blow' ? 0.9 : 0, t);
    drawBellows(c, kiln.x - 38, kiln.y + 9, this.held && phase === 'fire' ? Math.abs(Math.sin(this.air * Math.PI)) : 0);
  }

  private drawMoulds(): void {
    const { c } = this.view, { table, kiln, slide } = this, top = table.y - MOULD.high - 7;
    drawTable(c, table.x, table.y);
    if (!this.some && !slide) return;
    this.full.forEach((k, i) => {
      const x = mouldX(table.x, i), go = clamp(slide * 1.6 - (3 - i) * 0.2);
      if (go >= 1) return;
      drawMould(c, Math.round(x + (kiln.x - 8 - x) * go), Math.round(top + (kiln.y - 16 - top) * go - Math.sin(go * Math.PI) * 14), k);
    });
  }

  override marks(): void {
    const { kiln, table, on, phase, some } = this, { c } = this.view;
    if (some && phase === 'fire') drawGauge(c, kiln.x, kiln.y + 5, 56, this.heat, ...GREEN[on]);
    if (some && phase === 'blow') {
      const x = table.x + PIPE.tip - 2, y = table.y - PIPE.high + 1, near = this.size >= RING[0] && this.size <= RING[1], r = bubble(1) + 1;
      for (let a = 0; a < 44; a++) if (a % 4 < 3) rect(c, x + r + Math.cos((a / 44) * 6.283) * r, y + Math.sin((a / 44) * 6.283) * r, 1, 1, near ? '#a8f05a' : '#fff4d6');
    }
    // Moulds that are still to be filled.
    if (some && phase === 'fill' && this.wait <= 0) this.full.forEach((k, i) => {
      const x = mouldX(table.x, i) + MOULD.w / 2, y = table.y - MOULD.high - 15 + (this.view.calm ? 0 : Math.round(Math.sin(this.t * 4)));
      if (k < 1) for (let j = 0; j < 4; j++) rect(c, x - 4 + j, y + j, 8 - j * 2, 1, '#ffd84a');
    });
    super.marks();
  }

  protected hint(): Guide | undefined {
    const { table, kiln, phase } = this, { zoom } = this.view, { learned } = this.farm.state, y = (table.y - MOULD.high - 1) * zoom;
    if (this.wait > 0) return undefined;
    if (phase === 'fill' && !learned.includes('mould')) return { kind: 'sow', x: (table.x - 36) * zoom, y, via: { x: (table.x + 36) * zoom, y }, to: { x: (table.x - 36) * zoom, y } };
    if (phase === 'fire' && !learned.includes('fire')) return { kind: 'hold', x: (kiln.x - 38) * zoom, y: (kiln.y + 2) * zoom };
    if (phase === 'blow' && !learned.includes('blow')) return { kind: 'hold', x: (table.x + PIPE.tip + 10) * zoom, y: (table.y - PIPE.high + 6) * zoom };
    return undefined;
  }

  protected override get busy(): boolean {
    return this.held;
  }

  get cursor(): string {
    return this.pointer(this.held);
  }
}
