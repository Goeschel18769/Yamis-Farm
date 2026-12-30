import { itemIcon } from '../art/icons';
import { rect } from '../art/pixel';
import { BLOCK, chips, drawBarrier, drawBlock, drawCart, drawCracks, drawGlitter, drawPick, drawQuarry, type Terrace } from '../art/rock';
import { METAL, heldTool } from '../art/tools';
import type { Game } from '../core/game';
import { MINE, QUARRY, ROCKS, type RockId } from '../core/rock';
import type { Ui } from '../ui/ui';
import { Bits, clamp, wield, type Place, type View } from './place';

interface Block {
  /** Its place in the wall this morning. */
  i: number;
  id: RockId;
  /** How high it is above the ground right now. */
  up: number;
  speed: number;
  points: number;
  spot: [number, number];
}

const HALF = QUARRY.cols / 2, HIGH = QUARRY.rows * BLOCK;
/** Room between the two walls, for the way into the mine. */
const GAP = 46;
/** Pixels on the ground in front of the wall. */
const FRONT = 27;
/** Earth, sand and clay are dug with a shovel. */
const SOFT: readonly RockId[] = ['earth', 'sand', 'clay'];
/** Crystal reaches the block above as well. */
const CRYSTAL = 4;
/** Whoever keeps the button down strikes again after a while. */
const FIRST = 0.45, AGAIN = 0.27;
const spot = (): [number, number] => [5 + Math.floor(Math.random() * 11), 5 + Math.floor(Math.random() * 11)];

/** The quarry: whatever is broken out of the wall lets everything above it slide down, and soft blocks break when they land. */
export class Quarry implements Place {
  readonly sizes = [[HALF * BLOCK * 2 + GAP + 4, 140], [HALF * BLOCK + 36, 262]] as const;
  private cols: Block[][] = [];
  private slides: number[] = [];
  private walls: Terrace[] = [];
  private door = { x: 0, y: 0 };
  private back!: HTMLCanvasElement;
  private pics = new Map<number, HTMLCanvasElement>();
  private bits: Bits;
  private t = 0;
  private quake = 0;
  private mouse: { x: number; y: number } | undefined;
  /** Seconds until the next stroke, while the button is held down. */
  private hold = 0;
  private swung: { x: number; y: number; t: number; id: RockId } | undefined;
  private key = '';

  constructor(private view: View, private farm: Game, private ui: Ui) {
    this.bits = new Bits(view);
    farm.renew('quarry');
    this.stack();
  }

  /** Puts everything that is left back into its columns. */
  private stack(): void {
    const { wall } = this.farm;
    this.cols = Array.from({ length: QUARRY.cols }, (_, c) => Array.from({ length: QUARRY.rows }, (_, r) => r * QUARRY.cols + c)
      .filter((i) => wall[i]).map((i, n) => ({ i, id: wall[i]!, up: n * BLOCK, speed: 0, points: 0, spot: spot() })));
    this.slides = this.cols.map(() => 0);
  }

  fit(): void {
    const { w, h, top, bottom } = this.view, low = h - bottom, wide = w >= this.sizes[0][0] - 4, mid = Math.round(w / 2), free = Math.max(0, low - top - (wide ? 140 : 262)), y = low - FRONT - Math.round(free * 0.3);
    if (wide) {
      this.walls = [{ x: mid - GAP / 2 - HALF * BLOCK, y, cols: HALF }, { x: mid + GAP / 2, y, cols: HALF }];
      this.door = { x: mid, y };
    } else {
      const x = Math.max(1, Math.round((w - HALF * BLOCK - 38) / 2));
      this.walls = [{ x, y: y - HIGH - 23 - Math.min(16, Math.round(free * 0.3)), cols: HALF }, { x, y, cols: HALF }];
      this.door = { x: Math.min(w - 18, x + HALF * BLOCK + 20), y };
    }
    this.key = '';
  }

  // ---- hands

  private x(col: number): number {
    return this.walls[col < HALF ? 0 : 1].x + (col % HALF) * BLOCK;
  }
  private y(col: number, b: Block): number {
    return this.walls[col < HALF ? 0 : 1].y - Math.round(b.up) - BLOCK;
  }

  private at(x: number, y: number): { col: number; n: number } | undefined {
    for (let col = 0; col < this.cols.length; col++) {
      const n = x >= this.x(col) && x < this.x(col) + BLOCK ? this.cols[col].findIndex((b) => y >= this.y(col, b) && y < this.y(col, b) + BLOCK) : -1;
      if (n >= 0) return { col, n };
    }
    return undefined;
  }

  private still(col: number): boolean {
    return this.cols[col].every((b, n) => b.up === n * BLOCK);
  }

  private onDoor(x: number, y: number): boolean {
    return Math.abs(x - this.door.x) < 20 && y > this.door.y - 42 && y < this.door.y + 3;
  }

  down(x: number, y: number): void {
    this.mouse = { x, y };
    if (this.onDoor(x, y)) return this.ui.enterPit('mine');
    this.hold = FIRST;
    this.strike(x, y);
  }

  move(x: number, y: number, held: boolean): void {
    this.mouse = { x, y };
    if (!held) this.hold = 0;
  }

  up(): void {
    this.hold = 0;
  }

  out(): void {
    this.hold = 0;
    this.mouse = undefined;
  }

  private strike(x: number, y: number): void {
    const hit = this.at(x, y);
    if (!hit || !this.still(hit.col)) return;
    const { farm, ui, view } = this, { col, n } = hit, list = this.cols[col], b = list[n], good = Math.hypot(x - this.x(col) - b.spot[0], y - this.y(col, b) - b.spot[1]) < (view.touch ? 7.5 : 5) * farm.wide('pickaxe');
    const soft = SOFT.includes(b.id), both = farm.metal('pickaxe') >= CRYSTAL ? [b, list[n + 1] ?? list[n - 1]] : [b];
    this.swung = { x, y, t: 0.15, id: b.id };
    ui.sound.play(soft ? 'dig' : 'pickaxe', 0.03);
    if (good) ui.sound.play('spark', 0.03);
    this.bits.add(good ? 13 : 6, x, y, [...chips(b.id), ...(good ? ['#ffffff'] : [])], { speed: 50, up: 42, time: 0.5 });
    this.slides[col] = 0;
    for (const k of both) if (k) { k.points += good ? 2 : 1; k.spot = spot(); }
    this.crush(col);
  }

  /** Takes out every block of a column that has had enough. */
  private crush(col: number): void {
    const list = this.cols[col], gone = list.filter((b) => b.points >= ROCKS[b.id].hits);
    if (!gone.length) return;
    this.cols[col] = list.filter((b) => !gone.includes(b));
    for (const b of gone) {
      const r = this.farm.quarry(b.i, ++this.slides[col]);
      if (!r.ok) continue;
      const x = this.x(col) + BLOCK / 2, y = this.y(col, b) + BLOCK / 2;
      this.bits.add(16, x, y, chips(b.id), { speed: 55, up: 55, time: 0.7, spread: 8 });
      r.got.forEach((m, k) => this.ui.float(x * this.view.zoom, (y - 6 + k * 11) * this.view.zoom, itemIcon(m.id), `+${m.n}`));
    }
    const many = this.slides[col];
    if (many >= 3 && !this.view.calm) this.quake = 0.22;
    if (many >= 4) this.ui.sound.play('timber', 0.3);
  }

  /** What hangs in the air comes down, and the landing counts like a stroke. */
  private fall(col: number, dt: number): void {
    let landed = false;
    this.cols[col].forEach((b, n) => {
      const to = n * BLOCK;
      if (b.up <= to) return;
      b.speed += 620 * dt;
      b.up = this.view.calm ? to : Math.max(to, b.up - b.speed * dt);
      if (b.up > to) return;
      b.speed = 0;
      b.points++;
      landed = true;
    });
    if (!landed) return;
    this.ui.sound.play('brick', 0.05);
    for (const k of [0, 1]) this.bits.add(4, this.x(col) + k * BLOCK, this.walls[col < HALF ? 0 : 1].y - 1, ['#b9a383', '#8d918c'], { speed: 24, up: 14, time: 0.4 });
    this.crush(col);
  }

  // ---- drawing

  draw(dt: number): void {
    const { farm, view, bits } = this, { c, w, h } = view, { season } = farm, key = `${season}${farm.hasMine}`;
    this.t += dt;
    if (this.key !== key) { this.key = key; this.back = drawQuarry(w, h, this.walls, QUARRY.rows, this.door, season); }
    if (this.hold > 0) {
      this.hold -= dt;
      if (this.hold <= 0 && this.mouse) { this.hold = AGAIN; this.strike(this.mouse.x, this.mouse.y); }
    }
    // With an empty wall it is worth waiting for the morning.
    if (this.cols.every((k) => !k.length) && farm.renew('quarry')) { this.pics.clear(); this.stack(); }
    this.quake = Math.max(0, this.quake - dt);
    c.save();
    if (this.quake) c.translate(Math.round(Math.sin(this.t * 90) * this.quake * 6), Math.round(Math.cos(this.t * 75) * this.quake * 5));
    c.drawImage(this.back, 0, 0);
    this.cols.forEach((list, col) => {
      this.fall(col, dt);
      const x = this.x(col);
      list.forEach((b) => {
        const y = this.y(col, b);
        c.drawImage(this.picture(b), x, y);
        if (b.points) drawCracks(c, x, y, b.points, b.i);
        // a dark line where it leans on its neighbours
        rect(c, x, y + BLOCK - 1, BLOCK, 1, 'rgba(30,18,8,.28)');
        rect(c, x + BLOCK - 1, y, 1, BLOCK, 'rgba(30,18,8,.2)');
      });
    });
    c.restore();
    const full = 1 - this.cols.reduce((n, k) => n + k.length, 0) / (QUARRY.cols * QUARRY.rows), cart = this.walls.length && this.walls[0].y === this.walls[1].y ? this.door.x - 15 : this.walls[1].x + 40;
    drawCart(c, cart, this.door.y + 21, full);
    if (!farm.hasMine) drawBarrier(c, this.door.x, this.door.y - 17, MINE.level);
    bits.draw(dt);
  }

  private picture(b: Block): HTMLCanvasElement {
    let el = this.pics.get(b.i);
    if (!el) {
      el = document.createElement('canvas');
      el.width = el.height = BLOCK;
      drawBlock(el.getContext('2d')!, 0, 0, b.id, b.i * 3 + (this.farm.state.quarry.day % 89));
      this.pics.set(b.i, el);
    }
    return el;
  }

  marks(dt: number): void {
    const { mouse, ui, view, farm } = this, { c, touch } = view, over = mouse && !ui.busy ? this.at(mouse.x, mouse.y) : undefined;
    this.cols.forEach((list, col) => {
      if (!this.still(col)) return;
      for (const b of list) if (this.shines(col, b)) drawGlitter(c, this.x(col) + b.spot[0], this.y(col, b) + b.spot[1], this.t, b.i);
    });
    if (over && !touch) drawPick(c, this.x(over.col), this.y(over.col, this.cols[over.col][over.n]));
    if (this.swung) {
      this.swung.t -= dt;
      this.tool(this.swung.id, this.swung.x, this.swung.y, this.swung.t > 0.06 ? 0.15 : -0.55);
      if (this.swung.t <= 0) this.swung = undefined;
    } else if (over && mouse && !touch) this.tool(this.cols[over.col][over.n].id, mouse.x, mouse.y, 0.3);
    if (mouse && !ui.busy && !touch && this.onDoor(mouse.x, mouse.y)) ui.showNameTip(mouse.x * view.zoom, mouse.y * view.zoom, farm.hasMine ? 'Mine' : `Mine, farm level ${MINE.level}`);
    else ui.hideTip();
    ui.guide(ui.busy || this.swung || farm.state.learned.includes('quarry') ? undefined : this.hint());
  }

  /** Only a part of them glitters at a time. Whatever has a crack does. */
  private shines(col: number, b: Block): boolean {
    const { mouse, view } = this;
    if (b.points || view.calm) return true;
    if (mouse && !view.touch && Math.hypot(mouse.x - this.x(col) - BLOCK / 2, mouse.y - this.y(col, b) - BLOCK / 2) < BLOCK * 1.6) return true;
    return Math.sin(this.t * 0.9 + b.i * 2.4) > 0.1;
  }

  private tool(id: RockId, x: number, y: number, turn: number): void {
    const kind = SOFT.includes(id) ? 'shovel' : 'pickaxe';
    wield(this.view.c, heldTool(kind, METAL[this.farm.metal('pickaxe')]), x + 12, y + 16, turn);
  }

  /** The block to begin with: one good stroke, and half the column comes down. */
  private hint(): { kind: 'tap'; x: number; y: number } | undefined {
    const soft = (list: Block[]): number => list.slice(1).filter((b) => SOFT.includes(b.id)).length;
    const col = this.cols.map((_, i) => i).filter((i) => this.cols[i].length && this.still(i)).sort((a, b) => soft(this.cols[b]) - soft(this.cols[a]))[0];
    if (col === undefined) return undefined;
    const b = this.cols[col][0], { zoom, w } = this.view;
    return { kind: 'tap', x: clamp(this.x(col) + b.spot[0], 0, w) * zoom, y: (this.y(col, b) + b.spot[1]) * zoom };
  }

  get cursor(): string {
    const { mouse } = this;
    if (!mouse) return 'default';
    if (this.onDoor(mouse.x, mouse.y)) return 'pointer';
    return this.at(mouse.x, mouse.y) ? 'none' : 'default';
  }
}
