import { rect } from '../art/pixel';
import { BLADE, HORSE, LOG, drawHorse, drawLog, drawMill, drawPile, drawSaw, drawStack, drawTimber, drawWorkshop, type Timber } from '../art/workshop';
import type { Game } from '../core/game';
import { TOOLS } from '../core/harvest';
import type { Guide, Ui } from '../ui/ui';
import { Bench, type Spot } from './Bench';
import { clamp, type View } from './place';

/** How far the saw goes to each side, and what a log takes. A long stroke counts two, a short one counts one. Oak is harder than birch. */
const PULL = 20, HARD: Record<Timber, number> = { log: 8, hardwood: 12 };
/** Where the saw lies when it is not pulled. */
const REST = 40;
const DUST: Record<Timber, readonly string[]> = { log: ['#f0d2a0', '#e0b27a', '#fff0d0'], hardwood: ['#d9a668', '#b98049', '#ecc890'] };

/** The saw: pull it through the log and two planks fall off, or a beam where the log is old oak. */
export class Saw extends Bench {
  readonly sizes = [[320, 112], [180, 214]] as const;
  private back!: HTMLCanvasElement;
  private backKey = '';
  /** Where the log lies, and where the others wait. */
  private horse: Spot = { x: 0, y: 0 };
  private pile: Spot = { x: 0, y: 0 };
  private off = 0;
  private dir = 0;
  /** Where this stroke began, and whether it could be heard already. */
  private from = 0;
  private heard = false;
  /** The last long stroke lights up its end. */
  private lit = { side: 0, left: 0 };
  private grab: { x: number; off: number } | undefined;
  private points = 0;
  private deep = 0;
  /** Until the next log lies there. */
  private wait = 0;
  private sawn = 0;
  private on: Timber;

  constructor(view: View, farm: Game, ui: Ui) {
    super(view, farm, ui, 'saw');
    this.on = this.timber;
  }

  /** Before there is a shed, the saw stands in the open under its awning. */
  get indoors(): boolean {
    return this.farm.state.buildings.toolshed > 0;
  }

  private get timber(): Timber {
    return this.job.id === 'beam' ? 'hardwood' : 'log';
  }

  /** Everything in one row, or the running saw behind the horse where there is no room. */
  fit(): void {
    const { w, h, top, bottom } = this.view, low = h - bottom, mid = Math.round(w / 2), y = low - 20 - Math.max(0, Math.round((low - top - 214) / 4));
    if (w >= 310) {
      this.horse = { x: mid - 48, y };
      this.pile = { x: mid - 128, y };
      this.stack = { x: mid + 36, y };
      this.mill = { x: mid + 108, y };
    } else {
      this.horse = { x: mid, y };
      this.pile = { x: Math.max(24, mid - 72), y: y - 12 };
      this.stack = { x: Math.min(w - 23, mid + 72), y: y - 12 };
      this.mill = { x: mid - 4, y: y - 88 };
    }
    this.backKey = '';
  }

  protected press(x: number): void {
    this.grab = { x, off: this.off };
    this.from = this.off;
    this.dir = 0;
  }

  move(x: number, y: number, held: boolean): void {
    this.mouse = { x, y };
    if (!held) this.grab = undefined;
    if (!this.grab) return;
    const want = this.grab.off + x - this.grab.x, off = clamp(want, -PULL, PULL), dir = Math.sign(off - this.off);
    // Past the end nothing moves on, so the way back begins at once.
    this.grab.x += want - off;
    if (!dir) return;
    if (this.dir && dir !== this.dir) this.stroke();
    this.dir = dir;
    if (this.wait <= 0 && this.some) this.bits.add(1, this.horse.x + dir * (LOG.w / 2 + 1), this.horse.y - HORSE - LOG.h + 3 + this.deep, DUST[this.on], { speed: 14, up: 8, time: 0.5 });
    this.off = off;
    if (!this.heard && Math.abs(off - this.from) > 7) { this.heard = true; if (this.wait <= 0) this.ui.sound.play('rasp', 0.07); }
    if (Math.abs(off) === PULL) this.stroke();
  }

  up(): void {
    if (this.grab) this.stroke();
    this.grab = undefined;
  }

  out(): void {
    this.grab = undefined;
    this.mouse = undefined;
  }

  /** One way of the saw is done. */
  private stroke(): void {
    const far = Math.abs(this.off - this.from), long = far > PULL * 1.6;
    this.from = this.off;
    this.heard = false;
    if (far < 8 || this.wait > 0 || !this.some) return;
    if (long) this.lit = { side: Math.sign(this.off), left: 0.25 };
    this.points += long ? 2 : 1;
    const { x } = this.horse, y = this.horse.y - HORSE - LOG.h + 4, { on } = this;
    this.bits.add(long ? 7 : 3, x + Math.sign(this.off || 1) * (LOG.w / 2), y + this.deep, DUST[on], { speed: 22, up: 14, time: 0.6 });
    if (this.points < HARD[on]) return;
    this.points = 0;
    if (!this.finish(false, x, y + 3, (a, b) => drawTimber(this.view.c, a - 19, b, on))) return;
    this.wait = 0.34;
    this.sawn++;
    this.bits.add(16, x, y + 8, DUST[on], { speed: 50, up: 30, spread: 26 });
  }

  // ---- drawing

  protected get high(): number {
    const { kept } = this;
    return this.on === 'log' ? 6 + Math.min(11, Math.ceil(kept / 2)) * 4 : 4 + Math.min(5, Math.ceil(kept / 2)) * 9;
  }

  protected paint(dt: number): void {
    const { view, farm, horse, pile, stack, mill, alone } = this, { c, w, h } = view, { yard, buildings } = farm.state;
    // Another kind of wood lies on the horse now.
    if (this.timber !== this.on) { this.on = this.timber; this.points = 0; this.deep = 0; this.wait = 0.34; }
    const key = `${farm.season ?? ''}${buildings.toolshed}`;
    if (key !== this.backKey) {
      this.backKey = key;
      this.back = drawWorkshop(w, h, mill.y, horse.y, buildings.toolshed, TOOLS.filter((t) => farm.hasTool(t.id)).map((t) => t.id), farm.season);
    }
    c.drawImage(this.back, 0, 0);
    this.wait = Math.max(0, this.wait - dt);
    this.lit.left = Math.max(0, this.lit.left - dt);
    drawMill(c, mill.x, mill.y, alone?.left ?? 0, alone?.part ?? 0, this.turn, alone?.id === 'beam' ? 'hardwood' : 'log');
    // One of the logs lies on the horse. Planks in the air are not on the stack yet.
    drawPile(c, pile.x, pile.y, Math.max(0, yard[this.on] - 1), this.on);
    drawStack(c, stack.x, stack.y, this.kept, this.on);
    drawHorse(c, horse.x, horse.y);
    this.drawSawing(dt);
  }

  private drawSawing(dt: number): void {
    const { some, on } = this, { c } = this.view, { x, y } = this.horse, top = y - HORSE - LOG.h + 4;
    this.deep += ((this.points / HARD[on]) * (LOG.h - 2) - this.deep) * Math.min(1, dt * 22);
    if (!this.grab) this.off += (0 - this.off) * Math.min(1, dt * 6);
    // Without a log the saw lies across the horse.
    const lift = some ? (this.wait > 0 ? 7 : 0) : -LOG.h + 2, left = x - REST + Math.round(this.off);
    c.drawImage(drawSaw(), left, Math.round(top - BLADE.h + 2 + this.deep - lift));
    if (!some) return;
    // The next log rolls in from the pile.
    const k = this.wait > 0 ? clamp(1 - this.wait / 0.2) : 1, from = this.pile;
    if (this.wait > 0.2) return;
    const at = { x: from.x + (x - from.x) * k, y: from.y - 30 + (top - from.y + 30) * k - Math.sin(k * Math.PI) * 10 };
    c.drawImage(this.log(), Math.round(at.x - LOG.w / 2), Math.round(at.y));
    if (k === 1 && this.deep > 0.5) rect(c, x - LOG.w / 2 + 1, top, LOG.w - 2, 1, '#6b5a40');
  }

  private logs = new Map<string, HTMLCanvasElement>();
  private log(): HTMLCanvasElement {
    const seed = this.sawn % 5, key = `${this.on}${seed}`;
    let el = this.logs.get(key);
    if (!el) this.logs.set(key, el = drawLog(seed, this.on));
    return el;
  }

  override marks(): void {
    const { horse } = this, { c } = this.view;
    // How far the handle has to go for a long stroke.
    if (this.some) for (const side of [-1, 1]) {
      const x = horse.x - REST + BLADE.w + 15 + side * PULL, y = horse.y - HORSE - LOG.h - 17, on = this.lit.left > 0 && this.lit.side === side;
      for (let i = 0; i < 4; i++) rect(c, x - 3 + i, y + i, 7 - i * 2, 1, on ? '#ffd84a' : this.grab ? '#fff4d6' : 'rgba(255,244,214,.55)');
    }
    super.marks();
  }

  protected hint(): Guide | undefined {
    const { horse } = this, { zoom } = this.view, y = (horse.y - HORSE - 4) * zoom;
    return this.farm.state.learned.includes('saw') ? undefined : { kind: 'sow', x: (horse.x - PULL) * zoom, y, via: { x: (horse.x + PULL) * zoom, y }, to: { x: (horse.x - PULL) * zoom, y } };
  }

  protected override get busy(): boolean {
    return !!this.grab;
  }

  get cursor(): string {
    return this.pointer(!!this.grab);
  }
}
