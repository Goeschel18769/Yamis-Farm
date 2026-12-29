import { cursor } from '../art/cursors';
import { itemIcon } from '../art/icons';
import { rect } from '../art/pixel';
import { BLADE, HORSE, LOG, drawHorse, drawLog, drawMill, drawPile, drawSaw, drawStack, drawWorkshop } from '../art/workshop';
import type { Game } from '../core/game';
import { TOOLS } from '../core/harvest';
import { SAW_MS } from '../core/materials';
import type { Ui } from '../ui/ui';
import { Bits, clamp, type Place, type View } from './place';

/** How far the saw goes to each side, and what a log takes. A long stroke counts two, a short one counts one. */
const PULL = 20, HARD = 8;
/** Where the saw lies when it is not pulled. */
const REST = 40;
const DUST = ['#f0d2a0', '#e0b27a', '#fff0d0'];

/** The workshop: pull the saw through the log and two planks fall off. The other saw does it alone, only slower. */
export class Workshop implements Place {
  readonly sizes = [[320, 112], [180, 214]] as const;
  private back!: HTMLCanvasElement;
  private backKey = '';
  /** Where things stand: the log, both piles and the saw that works alone. */
  private horse = { x: 0, y: 0 };
  private pile = { x: 0, y: 0 };
  private stack = { x: 0, y: 0 };
  private mill = { x: 0, y: 0 };
  private bits: Bits;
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
  private flying: { x: number; y: number; t: number }[] = [];
  private sawn = 0;
  private turn = 0;
  private seen: number;
  private mouse: { x: number; y: number } | undefined;

  constructor(private view: View, private farm: Game, private ui: Ui) {
    this.bits = new Bits(view);
    this.seen = farm.state.saw.logs;
  }

  /** Before there is a shed, the saw stands in the open under its awning. */
  get indoors(): boolean {
    return this.farm.state.buildings.toolshed > 0;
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

  private get logs(): number {
    return this.farm.state.yard.log + this.farm.state.saw.logs;
  }

  private onMill(x: number, y: number): boolean {
    return Math.abs(x - this.mill.x - 3) < 48 && y > this.mill.y - 42 && y < this.mill.y + 5;
  }

  down(x: number, y: number): void {
    this.mouse = { x, y };
    if (this.onMill(x, y)) {
      const r = this.farm.loadSaw(this.farm.state.yard.log);
      if (!r.ok) this.ui.toast(r.reason);
      return;
    }
    if (!this.logs) return this.ui.toast('No logs left');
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
    if (this.wait <= 0 && this.logs) this.bits.add(1, this.horse.x + dir * (LOG.w / 2 + 1), this.horse.y - HORSE - LOG.h + 3 + this.deep, DUST, { speed: 14, up: 8, time: 0.5 });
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
    if (far < 8 || this.wait > 0 || !this.logs) return;
    if (long) this.lit = { side: Math.sign(this.off), left: 0.25 };
    this.points += long ? 2 : 1;
    const { x } = this.horse, y = this.horse.y - HORSE - LOG.h + 4;
    this.bits.add(long ? 7 : 3, x + Math.sign(this.off || 1) * (LOG.w / 2), y + this.deep, DUST, { speed: 22, up: 14, time: 0.6 });
    if (this.points < HARD) return;
    const r = this.farm.sawLog();
    this.points = 0;
    if (!r.ok) return;
    this.seen = this.farm.state.saw.logs;
    this.wait = 0.34;
    this.sawn++;
    this.bits.add(16, x, y + 8, DUST, { speed: 50, up: 30, spread: 26 });
    for (let i = 0; i < r.planks; i++) this.flying.push({ x: x + 6 - i * 12, y: y + 3 + i * 5, t: -i * 0.07 });
    this.float(x, y - 6, r.planks);
  }

  private float(x: number, y: number, n: number): void {
    this.ui.float(x * this.view.zoom, y * this.view.zoom, itemIcon('plank'), `+${n}`);
  }

  // ---- drawing

  draw(dt: number): void {
    const { view, farm, horse, pile, stack, mill } = this, { c, w, h } = view, { yard, saw, buildings } = farm.state;
    const key = `${farm.season ?? ''}${buildings.toolshed}`;
    if (key !== this.backKey) {
      this.backKey = key;
      this.back = drawWorkshop(w, h, mill.y, horse.y, buildings.toolshed, TOOLS.filter((t) => farm.hasTool(t.id)).map((t) => t.id), farm.season);
    }
    c.drawImage(this.back, 0, 0);
    this.wait = Math.max(0, this.wait - dt);
    this.lit.left = Math.max(0, this.lit.left - dt);
    if (saw.logs && !view.calm) this.turn += dt * 2;
    // The running saw has cut one on its own.
    if (saw.logs < this.seen) this.float(mill.x + 20, mill.y - 34, 2 * (this.seen - saw.logs));
    this.seen = saw.logs;
    drawMill(c, mill.x, mill.y, saw.logs, saw.logs ? ((farm.now() - saw.from) % SAW_MS) / SAW_MS : 0, this.turn);
    // One of the logs lies on the horse. Planks in the air are not on the stack yet.
    const some = this.logs > 0;
    drawPile(c, pile.x, pile.y, Math.max(0, yard.log - 1));
    drawStack(c, stack.x, stack.y, Math.max(0, yard.plank - this.flying.length));
    drawHorse(c, horse.x, horse.y);
    this.drawSawing(some, dt);
    for (const f of this.flying) {
      f.t += dt * 3;
      const k = clamp(f.t), to = stack.y - 6 - Math.min(11, Math.ceil(yard.plank / 2)) * 4;
      const x = f.x - 19 + (stack.x - f.x) * k, y = f.y + (to - f.y) * k - Math.sin(k * Math.PI) * 22;
      rect(c, x, y, 38, 4, '#f0d2a0');
      rect(c, x, y, 38, 1, '#fff0d0');
      rect(c, x, y + 3, 38, 1, '#a8804e');
    }
    if (this.flying.some((f) => f.t >= 1)) this.ui.sound.play('place', 0.05);
    this.flying = this.flying.filter((f) => f.t < 1);
    this.bits.draw(dt);
  }

  private drawSawing(some: boolean, dt: number): void {
    const { c } = this.view, { x, y } = this.horse, top = y - HORSE - LOG.h + 4;
    this.deep += ((this.points / HARD) * (LOG.h - 2) - this.deep) * Math.min(1, dt * 22);
    if (!this.grab) this.off += (0 - this.off) * Math.min(1, dt * 6);
    // Without a log the saw lies across the horse.
    const lift = some ? (this.wait > 0 ? 7 : 0) : -LOG.h + 2, left = x - REST + Math.round(this.off);
    c.drawImage(drawSaw(), left, Math.round(top - BLADE.h + 2 + this.deep - lift));
    if (!some) return;
    // The next log rolls in from the pile.
    const k = this.wait > 0 ? clamp(1 - this.wait / 0.2) : 1, from = this.pile;
    if (this.wait > 0.2) return;
    const at = { x: from.x + (x - from.x) * k, y: from.y - 30 + (top - from.y + 30) * k - Math.sin(k * Math.PI) * 10 };
    c.drawImage(drawLog(this.sawn % 5), Math.round(at.x - LOG.w / 2), Math.round(at.y));
    if (k === 1 && this.deep > 0.5) rect(c, x - LOG.w / 2 + 1, top, LOG.w - 2, 1, '#6b5a40');
  }

  marks(): void {
    const { view, farm, ui, horse, mill, mouse } = this, { c, zoom } = view, { learned, saw, yard, counts } = farm.state;
    // How far the handle has to go for a long stroke.
    if (this.logs) for (const side of [-1, 1]) {
      const x = horse.x - REST + BLADE.w + 15 + side * PULL, y = horse.y - HORSE - LOG.h - 17, on = this.lit.left > 0 && this.lit.side === side;
      for (let i = 0; i < 4; i++) rect(c, x - 3 + i, y + i, 7 - i * 2, 1, on ? '#ffd84a' : this.grab ? '#fff4d6' : 'rgba(255,244,214,.55)');
    }
    const over = mouse && this.onMill(mouse.x, mouse.y);
    if (over && !ui.busy && !this.grab && saw.logs) ui.showTimeTip(mouse.x * zoom, mouse.y * zoom, itemIcon('plank'), 1 - farm.sawLeft / (saw.logs * SAW_MS), farm.sawLeft);
    else if (over && !ui.busy && !this.grab) ui.showNameTip(mouse.x * zoom, mouse.y * zoom, yard.log ? 'Saws alone' : 'No logs left');
    else ui.hideTip();
    if (ui.busy || this.grab || !this.logs) return ui.guide();
    const y = (horse.y - HORSE - 4) * zoom;
    if (!learned.includes('saw')) return ui.guide({ kind: 'sow', x: (horse.x - PULL) * zoom, y, via: { x: (horse.x + PULL) * zoom, y }, to: { x: (horse.x - PULL) * zoom, y } });
    if (!saw.logs && yard.log > 2 && counts.sawn < 12) return ui.guide({ kind: 'tap', x: (mill.x + 20) * zoom, y: (mill.y - 16) * zoom });
    ui.guide();
  }

  get cursor(): string {
    const { mouse } = this;
    if (this.grab) return cursor('grab');
    if (!mouse) return 'default';
    return this.onMill(mouse.x, mouse.y) ? 'pointer' : this.logs ? cursor('hand') : 'default';
  }
}
