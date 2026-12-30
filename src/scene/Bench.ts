import { cursor } from '../art/cursors';
import { itemIcon } from '../art/icons';
import type { Game } from '../core/game';
import { craft, material, type BenchId, type Craft, type MaterialId } from '../core/materials';
import type { Guide, Ui } from '../ui/ui';
import { Bits, clamp, type Place, type View } from './place';

export interface Spot { x: number; y: number }
interface Flying { x: number; y: number; t: number; paint: (x: number, y: number) => void }

/** A bench in the workshop. The work is done by hand, or by a hen in a wheel, who only takes longer for it. */
export abstract class Bench implements Place {
  abstract readonly sizes: Place['sizes'];
  /** Where the wheel stands, and what it drives. */
  protected mill: Spot = { x: 0, y: 0 };
  /** Where finished things are kept. */
  protected stack: Spot = { x: 0, y: 0 };
  protected bits: Bits;
  protected mouse: Spot | undefined;
  protected t = 0;
  protected turn = 0;
  private flying: Flying[] = [];
  private seen: { id: MaterialId; left: number } | undefined;

  constructor(protected view: View, protected farm: Game, protected ui: Ui, protected id: BenchId) {
    this.bits = new Bits(view);
    this.count();
  }

  abstract fit(): void;
  /** The work by hand begins at this point. */
  protected abstract press(x: number, y: number): void;
  protected abstract paint(dt: number): void;
  /** How high the pile of finished things is, seen from its foot. */
  protected abstract get high(): number;
  protected abstract hint(): Guide | undefined;
  abstract move(x: number, y: number, held: boolean): void;
  abstract out(): void;
  abstract get cursor(): string;

  // ---- what there is to do

  /** What is made by hand here. */
  protected get job(): Craft {
    return craft(this.ui.yard.pickOf(this.id))!;
  }

  /** Whether there is enough for one more, in the yard or on the bench. */
  protected get some(): boolean {
    const { id } = this.job;
    return this.farm.batches(id) + this.farm.queued(id) > 0;
  }

  protected get lack(): string {
    const { yard } = this.farm.state, short = this.job.needs.find((m) => yard[m.id] < m.n) ?? this.job.needs[0];
    return `Not enough ${material(short.id).name}`;
  }

  /** Things of the kind that is in the works, without those that are still in the air. */
  protected get kept(): number {
    return Math.max(0, this.farm.state.yard[this.job.id] - this.flying.length);
  }

  // ---- hands

  protected onMill(x: number, y: number): boolean {
    return Math.abs(x - this.mill.x - 3) < 48 && y > this.mill.y - 42 && y < this.mill.y + 5;
  }

  down(x: number, y: number): void {
    this.mouse = { x, y };
    if (this.onMill(x, y)) {
      const { id } = this.job, r = this.farm.load(id, this.farm.batches(id));
      if (!r.ok) this.ui.toast(r.reason);
      this.count();
      return;
    }
    if (this.some) this.press(x, y);
    else this.ui.toast(this.lack);
  }

  /** One batch is done by hand. `clean` leaves the coal for the next one. */
  protected finish(clean: boolean, x: number, y: number, paint: (x: number, y: number) => void, n = this.job.n): boolean {
    const r = this.farm.make(this.job.id, clean);
    if (!r.ok) { this.ui.toast(r.reason); return false; }
    this.count();
    for (let i = 0; i < n; i++) this.flying.push({ x: x + 6 - i * 12, y: y + i * 4, t: -i * 0.07, paint });
    this.float(x, y - 10, this.job.id, r.n);
    if (r.coal) this.float(x + 14, y - 24, 'coal', r.coal);
    return true;
  }

  protected float(x: number, y: number, id: MaterialId, n: number): void {
    this.ui.float(x * this.view.zoom, y * this.view.zoom, itemIcon(id), `+${n}`);
  }

  private count(): void {
    const { queue } = this.farm.state.bench[this.id];
    this.seen = queue.length ? { id: queue[0].id, left: queue.reduce((n, k) => n + k.n, 0) } : undefined;
  }

  // ---- drawing

  draw(dt: number): void {
    const { farm, seen, mill, stack } = this;
    this.t += dt;
    const { queue } = farm.state.bench[this.id], left = queue.reduce((n, k) => n + k.n, 0);
    if (left && !this.view.calm) this.turn += dt * 2;
    // The hen has finished some of it.
    if (seen && left < seen.left) this.float(mill.x + 20, mill.y - 34, seen.id, (craft(seen.id)?.n ?? 1) * (seen.left - left));
    this.count();
    this.paint(dt);
    for (const f of this.flying) {
      f.t += dt * 3;
      const k = clamp(f.t), to = stack.y - this.high;
      f.paint(Math.round(f.x + (stack.x - f.x) * k), Math.round(f.y + (to - f.y) * k - Math.sin(k * Math.PI) * 22));
    }
    if (this.flying.some((f) => f.t >= 1)) this.ui.sound.play('place', 0.05);
    this.flying = this.flying.filter((f) => f.t < 1);
    this.bits.draw(dt);
  }

  /** What stands on the bench that works alone, and how far it is with it. */
  protected get alone(): { id: MaterialId; left: number; part: number } | undefined {
    const work = this.farm.benchWork(this.id);
    return work && { id: work.id, left: this.seen?.left ?? work.n, part: work.part };
  }

  marks(): void {
    const { farm, ui, mouse, alone } = this, { zoom } = this.view, { counts } = farm.state;
    const over = mouse && !ui.busy && !this.busy && this.onMill(mouse.x, mouse.y) ? mouse : undefined;
    if (over && alone) ui.showTimeTip(over.x * zoom, over.y * zoom, itemIcon(alone.id), alone.part, farm.benchLeft(this.id));
    else if (over) ui.showNameTip(over.x * zoom, over.y * zoom, farm.batches(this.job.id) ? 'Works alone' : this.lack);
    else ui.hideTip();
    if (ui.busy || this.busy || !this.some) return ui.guide();
    const next = this.hint();
    if (next) return ui.guide(next);
    // Once it was done by hand, the wheel is worth a look.
    const done = { saw: counts.sawn, kiln: counts.fired, forge: counts.forged }[this.id];
    ui.guide(!alone && done < 12 && this.id === 'saw' && farm.batches(this.job.id) > 2 ? { kind: 'tap', x: (this.mill.x + 20) * zoom, y: (this.mill.y - 16) * zoom } : undefined);
  }

  /** Somebody has their hands full. */
  protected get busy(): boolean {
    return false;
  }

  /** What the pointer looks like, next to the work itself. */
  protected pointer(held: boolean): string {
    const { mouse } = this;
    if (held) return cursor('grab');
    if (!mouse) return 'default';
    return this.onMill(mouse.x, mouse.y) ? 'pointer' : this.some ? cursor('hand') : 'default';
  }
}
