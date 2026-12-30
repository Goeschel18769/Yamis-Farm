import { AFRAME, drawAnimal } from '../art/animals';
import { COATS } from '../art/coats';
import { cursor } from '../art/cursors';
import { rect, shade } from '../art/pixel';
import { dress } from '../art/seasons';
import {
  BOARD, LOOKS, ROW, STONE_H, UNIT, drawBeam, drawBoard, drawBuilder, drawCrane, drawPiece, drawRaft, drawRafters, drawSite, drawStone, number, pieces, roofY, span, wallH, type Look,
} from '../art/site';
import { drawScaffold } from '../art/buildings';
import { METAL, heldTool, type HeldTool } from '../art/tools';
import { isPenId } from '../core/animals';
import type { BuildingId, SiteJob } from '../core/balance';
import type { Game } from '../core/game';
import type { Guide, Ui } from '../ui/ui';
import { Hoist } from './Hoist';
import { Bits, clamp, wield, type Place, type View } from './place';

interface Stone { n: number; seed: number; /** First unit it lies on, or -1 beside the trench. */ at: number }
interface Nail { x: number; y: number; /** Two, and it is all the way in. */ deep: number }
const GRID = 4;
const pick = (a: number, b: number): number => Math.floor(a + Math.random() * (b - a + 1));

/** Stones that fill the trench exactly, and two more to think about. */
function quarry(units: number): Stone[] {
  const list: number[] = [];
  for (let left = units; left > 0;) { const n = left < 6 ? left : pick(3, 5); if (left - n === 1) continue; list.push(n); left -= n; }
  list.push(pick(2, 3), pick(4, 5));
  return list.map((n, seed) => ({ n, seed, at: -1 })).sort(() => Math.random() - 0.5);
}

/**
 * Building by hand. Stones for the foundation, beams on a rope, boards with nails, a roof from the bottom up,
 * and at last the paint. Every finished step is saved, so anybody can walk away in between.
 */
export class Site implements Place {
  readonly sizes = [[236, 134], [146, 196]] as const;
  private look: Look;
  private jobs: readonly SiteJob[];
  private now: number;
  private back!: HTMLCanvasElement;
  private backKey = '';
  /** Left edge of the wall and its width, and the line it stands on. */
  private x0 = 0;
  private w = 0;
  private ground = 0;
  private low = 0;
  /** Narrow screens get what lies in front of the house in two rows. */
  private narrow = false;

  private stones: Stone[] = [];
  private lifted = 0;
  private beams = 0;
  private slips = 0;
  private hoist: Hoist | undefined;
  private boards = 0;
  private nails: Nail[] = [];
  private drop = 0;
  private hits = { good: 0, all: 0 };
  private roof: boolean[][];
  private wrong = 0;
  private told = 0;
  private coat: Uint8Array;
  private gw: number;
  private gh: number;
  private color: number;
  private spilt = 0;
  private spots: { x: number; y: number }[] = [];

  private bits: Bits;
  private t = 0;
  private hit = 0;
  /** A short rest after a step, so that nobody starts the next one by accident. */
  private pause = 0;
  /** Seconds since everything was done. */
  private over = 0;
  private mouse: { x: number; y: number } | undefined;
  private held = false;

  constructor(private view: View, private farm: Game, private ui: Ui, readonly id: Exclude<BuildingId, 'oak'>) {
    this.look = LOOKS[id];
    this.bits = new Bits(view);
    this.jobs = farm.jobsOf(id);
    this.now = farm.handWork(id)?.next ?? 0;
    this.w = this.look.units * UNIT;
    this.color = farm.state.paint[id] ?? 0;
    this.gw = this.w / GRID;
    this.gh = Math.ceil(wallH(this.look) / GRID);
    this.coat = new Uint8Array(this.gw * this.gh);
    this.roof = this.look.roof.map((_, j) => pieces(this.look, j).map(() => false));
    // Whatever comes before this step is there already.
    const past = (k: SiteJob): boolean => { const at = this.jobs.indexOf(k); return at < 0 ? k === 'stones' || k === 'beams' : at < this.now; };
    this.stones = past('stones') ? [] : quarry(this.look.units);
    if (past('beams')) this.beams = 3;
    // A small job only mends the upper half of the wall.
    this.boards = past('boards') ? this.look.boards : this.jobs.length < 4 ? Math.floor(this.look.boards * 0.4) : 0;
    if (past('roof')) this.roof.forEach((row) => row.fill(true));
    this.begin();
  }

  private get job(): SiteJob | undefined {
    return this.over ? undefined : this.jobs[this.now];
  }

  fit(): void {
    const { w, h, top, bottom } = this.view, narrow = this.narrow = w < 200, extra = Math.max(0, h - bottom - top - (narrow ? 196 : 134));
    this.low = h - bottom - Math.round(extra * 0.3);
    this.ground = this.low - (narrow ? 61 : 37);
    this.x0 = Math.round(w / 2 - this.w / 2);
    this.backKey = '';
    if (this.job === 'boards') this.nails.forEach((n, k) => { n.x = this.x0 + this.nailAt[k]; n.y = this.boardY(this.boards) + 4; });
  }

  private get top(): number {
    return this.ground - wallH(this.look);
  }
  private boardY(j: number): number {
    return this.ground - (j + 1) * BOARD;
  }

  // ---- one step after the other

  /** Gets everything ready for the step that comes now. */
  private begin(): void {
    if (this.job === 'beams') this.nextBeam();
    if (this.job === 'boards') this.nextBoard();
  }

  private next(clean: number): void {
    const { farm, id, job } = this;
    if (!job) return;
    farm.learn(job);
    if (job === 'paint') farm.paint(id, this.color);
    this.now++;
    this.pause = 0.45;
    const r = farm.craft(id, clean);
    if (r.ok && r.built) return this.finish();
    if (!r.ok) return this.finish();
    this.begin();
  }

  /** The building stands, whoever did the rest. */
  private finish(): void {
    this.over = 0.01;
    this.stones = [];
    this.beams = 3;
    this.boards = this.look.boards;
    this.nails = [];
    this.hoist = undefined;
    this.roof.forEach((row) => row.fill(true));
    this.coat.fill(1);
    this.ui.sound.play('built');
    const mid = this.x0 + this.w / 2;
    for (let k = 0; k < 3; k++) this.bits.add(22, mid + (k - 1) * this.w * 0.4, this.top - 20, ['#ffd84a', '#f07a1c', '#7cc444', '#5a93c4', '#e59ab0', '#ffffff'], { speed: 70, up: 90, time: 1.4, spread: 12 });
  }

  // ---- stones

  private get used(): number {
    return this.stones.reduce((s, k) => s + (k.at >= 0 ? k.n : 0), 0);
  }

  /** Those beside the trench, below it. */
  private get tray(): { k: Stone; x: number; y: number }[] {
    const rest = this.stones.filter((k) => k.at < 0), half = this.narrow && rest.length > 2 ? Math.ceil(rest.length / 2) : rest.length;
    return [rest.slice(0, half), rest.slice(half)].flatMap((row, j, all) => {
      let x = Math.round(this.view.w / 2 - row.reduce((s, k) => s + k.n * UNIT + 7, -7) / 2);
      const y = this.low - (all[1].length ? 44 - j * 24 : 20);
      return row.map((k) => { const at = { k, x, y }; x += k.n * UNIT + 7; return at; });
    });
  }

  private lay(k: Stone): void {
    if (this.used + k.n > this.look.units) return this.ui.sound.play('dull');
    k.at = this.used;
    this.ui.sound.play('brick');
    this.bits.add(8, this.x0 + (k.at + k.n / 2) * UNIT, this.ground + 4, ['#8a5a38', '#b8935f'], { speed: 40, up: 30 });
    if (this.used === this.look.units) this.next(1 - Math.min(3, this.lifted) * 0.25);
  }

  /** Takes one out again. Those behind it move up. */
  private lift(k: Stone): void {
    const from = k.at;
    k.at = -1;
    this.lifted++;
    for (const o of this.stones) if (o.at > from) o.at -= k.n;
    this.ui.sound.play('pick');
  }

  // ---- beams

  private nextBeam(): void {
    this.hoist = new Hoist((wallH(this.look) * (this.beams + 1)) / 3 - 3, 24 + this.beams * 8, this.view.touch ? 4 : 3, (id) => this.ui.sound.play(id, 0.03));
  }

  private setBeam(): void {
    this.slips += this.hoist!.misses;
    this.beams++;
    this.ui.sound.play('place');
    this.bits.add(10, this.x0 + this.w / 2, this.ground - this.hoist!.goal, ['#dba970', '#fff4d6'], { speed: 60, up: 25, spread: this.w / 3 });
    if (this.beams < 3) return this.nextBeam();
    this.hoist = undefined;
    this.next(Math.max(0, 1 - this.slips / 4));
  }

  // ---- boards

  private nailAt = [0, 0];

  /** With an iron hammer one nail holds a board. */
  private nextBoard(): void {
    this.drop = 1;
    this.nailAt = this.farm.metal('hammer') > 1 ? [pick(this.w * 0.25, this.w * 0.75)] : [pick(8, 26), this.w - pick(8, 26)];
    this.nails = this.nailAt.map((x) => ({ x: this.x0 + x, y: this.boardY(this.boards) + 4, deep: 0 }));
  }

  private strike(x: number, y: number): void {
    this.hit = 0.14;
    const near = this.nails.filter((k) => k.deep < 2).map((k) => ({ k, far: Math.hypot(k.x - x, k.y - y) })).sort((a, b) => a.far - b.far)[0], { touch } = this.view;
    // Copper forgives more than old iron.
    const wide = (this.farm.metal('hammer') ? 1.4 : 1) * this.farm.wide('hammer');
    if (!near || near.far > (touch ? 16 : 11) * wide) return this.ui.sound.play('dull');
    const good = near.far < (touch ? 7 : 3.5) * wide, { k } = near;
    if (!k.deep) { this.hits.all++; if (good) this.hits.good++; }
    k.deep = good ? 2 : k.deep + 1;
    this.ui.sound.play('nail', 0.02);
    this.bits.add(good ? 9 : 3, k.x, k.y, good ? ['#ffd84a', '#ffffff', '#dba970'] : ['#dba970', '#b98049'], { speed: 40, up: 30, time: 0.35 });
    if (this.nails.some((n) => n.deep < 2)) return;
    if (++this.boards < this.look.boards) return this.nextBoard();
    this.nails = [];
    this.next(this.hits.good / this.hits.all);
  }

  // ---- roof

  private canLay(j: number, i: number): boolean {
    if (!j) return true;
    const [a, b] = this.piece(j, i);
    return this.roof[j - 1].every((on, k) => { const [p, q] = this.piece(j - 1, k); return on || q <= a + 0.5 || p >= b - 0.5; });
  }

  /** Where a piece goes, counted among those that can be seen. */
  private piece(j: number, i: number): [number, number] {
    const [a, b] = span(this.look, j, pieces(this.look, j)[i]), mid = this.x0 + this.w / 2;
    return [mid + a, mid + b];
  }

  /** A gold hammer also nails down the pieces next to the one below it. */
  private tile(x: number, y: number): void {
    this.roof.forEach((row, j) => row.forEach((on, i) => {
      const [a, b] = this.piece(j, i), top = roofY(this.look, this.ground, j);
      if (on || x < a - 3 || x > b + 3 || y < top - 2 || y > top + ROW + 2) return;
      if (!this.canLay(j, i)) {
        // It would rain in: the row below comes first.
        if (this.t - this.told > 1.2) { this.told = this.t; this.wrong++; this.ui.sound.play('dull'); }
        return;
      }
      this.ui.sound.play('shingle', 0.03);
      for (const k of this.farm.metal('hammer') > 2 ? [i, i - 1, i + 1] : [i]) {
        if (row[k] !== false || !this.canLay(j, k)) continue;
        row[k] = true;
        this.bits.add(2, this.piece(j, k)[0] + 6, top + 4, [this.look.tiles[0], shade(this.look.tiles[0], 0.7)], { speed: 20, up: 25, time: 0.4 });
      }
    }));
    if (this.roof.every((row) => row.every(Boolean))) this.next(Math.max(0, 1 - this.wrong / 5));
  }

  // ---- paint

  private swatch(k: number): { x: number; y: number } {
    const row = this.narrow ? 4 : COATS.length, each = this.narrow ? 26 : 20;
    return { x: Math.round(this.view.w / 2 - (row * each) / 2 + (each - 16) / 2 + (k % row) * each), y: this.low - (this.narrow ? 43 - Math.floor(k / row) * 23 : 20) };
  }
  /** Those who point here choose a colour, all others paint. */
  private get shelf(): number {
    return this.swatch(0).y - 3;
  }

  private brush(x: number, y: number): void {
    const R = this.view.touch ? 10 : 8, { x0, top, gw, gh, coat } = this;
    let some = false;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (!coat[j * gw + i] && Math.hypot(x0 + i * GRID + 2 - x, top + j * GRID + 2 - y) < R) { coat[j * gw + i] = 1; some = true; }
    if (some) this.ui.sound.play('brush', 0.1);
    // Paint beside the wall ends up in the grass.
    else if ((x < x0 - 7 || x > x0 + this.w + 7 || y > this.ground + 5) && this.spots.length < 60) { this.spilt++; this.spots.push({ x: x + pick(-3, 3), y: Math.max(this.ground + 2, y + pick(-2, 4)) }); }
    if (coat.reduce((s, k) => s + k, 0) < gw * gh * 0.97) return;
    coat.fill(1);
    this.next(Math.max(0, 1 - this.spilt / 40));
  }

  // ---- hands

  down(x: number, y: number): void {
    this.mouse = { x, y };
    this.held = true;
    if (this.over) { if (this.over > 1.2) this.ui.leave(); return; }
    if (this.pause > 0) return;
    const { job } = this;
    if (job === 'stones') {
      const s = this.tray.find((k) => x >= k.x - 3 && x < k.x + k.k.n * UNIT + 3 && y >= k.y - 6 && y < k.y + STONE_H + 7);
      if (s) return this.lay(s.k);
      const laid = this.stones.find((k) => k.at >= 0 && x >= this.x0 + k.at * UNIT && x < this.x0 + (k.at + k.n) * UNIT && Math.abs(y - this.ground - 5) < 10);
      if (laid) this.lift(laid);
    } else if (job === 'beams') this.hoist?.pull();
    else if (job === 'boards') { if (this.drop < 0.3) this.strike(x, y); } else if (job === 'roof') this.tile(x, y);
    else if (job === 'paint') {
      const k = COATS.findIndex((_, i) => { const s = this.swatch(i); return x >= s.x - 3 && x < s.x + 19 && y >= s.y - 3 && y < s.y + 20; });
      if (k < 0) return y < this.shelf ? this.brush(x, y) : undefined;
      this.color = k;
      this.ui.sound.play('tap');
    }
  }

  move(x: number, y: number, held: boolean): void {
    this.mouse = { x, y };
    if (!held || !this.held || this.pause > 0) return;
    if (this.job === 'roof') this.tile(x, y);
    else if (this.job === 'paint' && y < this.shelf) this.brush(x, y);
  }

  up(): void {
    this.held = false;
    if (this.hoist?.release()) this.setBeam();
  }

  out(): void {
    this.up();
    this.mouse = undefined;
  }

  // ---- drawing

  draw(dt: number): void {
    const { view, farm, look, id } = this, { c, w, h } = view;
    this.t += dt;
    this.hit = Math.max(0, this.hit - dt);
    this.drop = Math.max(0, this.drop - dt * 5);
    this.pause = Math.max(0, this.pause - dt);
    // The builders were faster.
    if (!this.over && !farm.handWork(id)) this.finish();
    if (this.over && (this.over += dt) > 5.5) return this.ui.leave();
    this.hoist?.step(dt);

    const { season } = farm, water = id === 'jetty', key = `${season ?? ''}`;
    if (key !== this.backKey) { this.backKey = key; this.back = dress(drawSite(w, h, this.ground, this.w / 2, water), season); }
    c.drawImage(this.back, 0, 0);
    // At the water, whatever is needed lies on a raft.
    if (water && !this.over) drawRaft(c, Math.round(w / 2), this.ground + STONE_H + 6, this.low + 3, this.narrow ? 68 : 92);
    for (const s of this.spots) rect(c, s.x, s.y, 2, 1, COATS[this.color] || look.wall);
    const roofed = this.roof.every((row) => row.every(Boolean)), walled = this.boards === look.boards;
    if (!this.over && this.job !== 'paint') { const high = wallH(look) + (look.gap ?? 0) + 8, s = this.scaffold(this.w + 14, high); c.drawImage(s, this.x0 - 11, this.ground - high - 2); }
    this.drawGround();
    this.drawFrame(walled);
    this.drawWall(walled);
    this.drawRoof(walled, roofed);
    if (this.over) this.drawMoving();
    else for (const k of [0, 1]) {
      // The crane needs its place, too.
      const x = Math.round(this.x0 + (k ? this.w + (this.hoist ? 38 : 23) : -20));
      if (x < w - 4) drawBuilder(c, x, this.ground + (water ? -7 : 6), k, k ? -1 : 1, !view.calm && Math.floor(this.t * 2.6 + k * 1.3) % 3 === 0);
    }
    if (this.hoist) drawCrane(c, this.x0 + this.w + 8, this.ground + 1, this.top - 17, this.x0 + this.w / 2, this.ground - this.hoist.up - 6);
    this.bits.draw(dt);
  }

  private frames = new Map<number, HTMLCanvasElement>();
  private scaffold(w: number, h: number): HTMLCanvasElement {
    let el = this.frames.get(h);
    if (!el) this.frames.set(h, el = drawScaffold(w, h));
    return el;
  }

  private drawGround(): void {
    const { c } = this.view, { x0, w, ground, look } = this;
    if (this.id !== 'jetty') { rect(c, x0 - 1, ground - 1, w + 2, STONE_H + 2, '#5d3a22'); rect(c, x0, ground, w, STONE_H, '#4a2c1a'); }
    if (this.job === 'stones') for (let i = 0; i < look.units; i++) rect(c, x0 + i * UNIT, ground, 1, STONE_H, '#6b4830');
    // An old foundation looks the same every time.
    if (this.stones.length) for (const k of this.stones) { if (k.at >= 0) drawStone(c, x0 + k.at * UNIT, ground, k.n, k.seed); } else for (let at = 0, i = 0; at < look.units; i++) { const n = Math.min([3, 4, 2, 3][i % 4], look.units - at); drawStone(c, x0 + at * UNIT, ground, n, n + i); at += n; }
  }

  private drawFrame(walled: boolean): void {
    const { c } = this.view, { x0, w, ground, look, hoist } = this;
    if (walled && !look.gap) return;
    const up = this.job !== 'stones', top = look.gap ? roofY(look, ground, 0) + 4 : this.top - 2;
    if (up) for (const x of [x0 + 2, x0 + w - 6]) { rect(c, x, top, 4, ground - top, '#8a5a35'); rect(c, x, top, 1, ground - top, '#a8713f'); rect(c, x + 3, top, 1, ground - top, '#6b4226'); }
    if (up && !walled) for (let k = 0; k < this.beams; k++) drawBeam(c, x0 - 2, ground - Math.round((wallH(look) * (k + 1)) / 3) , w + 4);
    if (!hoist) return;
    // Where the next beam belongs.
    const y = ground - Math.round(hoist.goal) - 3;
    for (let x = 0; x < w + 4; x += 6) { rect(c, x0 - 2 + x, y, 3, 1, hoist.near ? '#a8f05a' : '#fff4d6'); rect(c, x0 - 2 + x, y + 5, 3, 1, hoist.near ? '#a8f05a' : '#fff4d6'); }
    drawBeam(c, x0 - 2, ground - Math.round(hoist.up) - 3, w + 4);
  }

  private get paint(): string {
    return COATS[this.color] || this.look.wall;
  }

  private drawWall(walled: boolean): void {
    const { c } = this.view, { x0, w, look, job } = this, raw = look.glass ? look.wall : '#dba970';
    const n = this.boards + (job === 'boards' ? 1 : 0), old = job === 'boards' || job === 'roof' || job === 'paint';
    for (let j = 0; j < n; j++) {
      const mine = j === this.boards, y = this.boardY(j) - Math.round(mine ? this.drop * 22 : 0);
      drawBoard(c, x0, y, w, old ? (look.glass ? raw : j % 2 ? raw : '#d0a064') : this.paint, j, look.glass);
      if (job === 'boards' && !mine) for (const x of [x0 + 14 + ((j * 5) % 9), x0 + w - 16 - ((j * 7) % 9)]) rect(c, x, y + 4, 2, 2, '#7a5a3a');
    }
    if (!walled) return;
    if (job === 'paint') this.drawPaint();
    look.front(c, x0, this.top, w, wallH(look), this.over > 0.3, this.paint);
  }

  /** The wet part of the wall, square by square. */
  private drawPaint(): void {
    const { c } = this.view, { x0, top, gw, gh, look, paint } = this, high = wallH(look), light = shade(paint, 1.06), dark = shade(paint, 0.66);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      if (!this.coat[j * gw + i]) continue;
      for (let k = 0; k < Math.min(GRID, high - j * GRID); k++) {
        const q = (j * GRID + k) % BOARD;
        if (look.glass) { if (!q) rect(c, x0 + i * GRID, top + j * GRID + k, GRID, 1, paint); else if (!((i * GRID) % 16)) rect(c, x0 + i * GRID, top + j * GRID + k, 2, 1, paint); } else rect(c, x0 + i * GRID, top + j * GRID + k, GRID, 1, q === 0 ? light : q === BOARD - 1 ? dark : paint);
      }
    }
  }

  private drawRoof(walled: boolean, roofed: boolean): void {
    const { c } = this.view, { look, ground, job, over } = this, mid = this.x0 + this.w / 2;
    if (!walled) return;
    if (!roofed) look.roof.forEach((half, j) => drawRafters(c, half, mid, roofY(look, ground, j)));
    // An awning and the frame of the glass get the paint as well.
    const wet = over || (job === 'paint' && this.coat.some(Boolean)) ? this.paint : '', cloth = look.gap ? (this.color && wet) || look.tiles[0] : wet || look.wall;
    for (let j = this.roof.length - 1; j >= 0; j--) this.roof[j].forEach((on, i) => {
      const [a, b] = this.piece(j, i), y = roofY(look, ground, j), x = Math.round(a);
      if (on) return drawPiece(c, look, x, y, Math.round(b) - x, j, pieces(look, j)[i], look.gap || look.glass ? cloth : undefined);
      if (job !== 'roof' || !this.canLay(j, i)) return;
      c.fillStyle = `rgba(255,244,214,${0.3 + 0.14 * Math.sin(this.t * 5 + i)})`;
      c.fillRect(x, y, Math.round(b) - x - 1, ROW - 1);
    });
    if (!roofed || look.gap || look.glass) return;
    const half = look.roof.at(-1)! + 2, y = roofY(look, ground, look.roof.length - 1) - 2, col = shade(look.tiles[0], 0.74);
    rect(c, mid - half, y, half * 2, 4, col);
    rect(c, mid - half, y, half * 2, 1, shade(look.tiles[0], 1.1));
    if (this.id !== 'farmhouse') return;
    const x = mid + 22;
    rect(c, x, y - 9, 11, 14, '#9a8f8a'); rect(c, x + 8, y - 9, 3, 14, '#7d736e'); rect(c, x - 2, y - 11, 15, 3, '#c4bab4');
    if (over && !this.view.calm) for (let i = 0; i < 4; i++) { const k = (over * 0.4 + i / 4) % 1; c.fillStyle = `rgba(240,236,230,${0.8 * (1 - k)})`; c.fillRect(Math.round(x + 3 + Math.sin(k * 5 + i) * 3 + k * 8), Math.round(y - 14 - k * 30), 4 + Math.round(k * 3), 4 + Math.round(k * 3)); }
  }

  /** The first ones move in. */
  private drawMoving(): void {
    const { c, calm } = this.view, { id, over, ground } = this, mid = this.x0 + this.w / 2;
    if (id === 'hives') { for (let i = 0; i < 18; i++) { const t = this.t * 1.2 + i * 2.1, k = Math.min(1, over / 1.5); rect(c, mid + Math.sin(t) * (20 + i * 3) * k, this.top + 14 + Math.cos(t * 1.7) * 22 * k, 2, 1, i % 3 ? '#ffd84a' : '#2b190f'); } return; }
    if (!isPenId(id)) return;
    [-0.62, 0.7, -0.24].forEach((goal, k) => {
      const at = clamp((over - 0.5 - k * 0.6) / 1.8);
      if (!at) return;
      const x = mid + goal * this.w * at, walk = at < 1 && !calm, y = ground + STONE_H + 3 + k * 4;
      rect(c, x - 14, y - 1, 28, 2, 'rgba(20,50,10,.28)');
      c.save();
      c.translate(Math.round(x), y - (walk ? Math.floor(over * 8) % 2 : 0));
      c.scale(goal < 0 ? 1 : -1, 1);
      c.drawImage(this.animal(k, !walk && Math.floor(over * 1.5 + k) % 3 === 0), -AFRAME.x, -AFRAME.base);
      c.restore();
    });
  }

  private herd = new Map<string, HTMLCanvasElement>();
  private animal(look: number, eats: boolean): HTMLCanvasElement {
    const key = `${look}${eats}`;
    let el = this.herd.get(key);
    if (!el && isPenId(this.id)) this.herd.set(key, el = drawAnimal(this.id, { size: 'half', look, head: eats ? 4 : 0, ready: false }));
    return el!;
  }

  marks(): void {
    const { view, ui, job, mouse, x0, ground, look } = this, { c, touch, calm } = view;
    if (job === 'stones') {
      const left = look.units - this.used;
      for (const { k, x, y } of this.tray) { rect(c, x, y + 12, k.n * UNIT - 1, 2, 'rgba(20,50,10,.35)'); drawStone(c, x, y, k.n, k.seed); number(c, k.n, x + (k.n * UNIT) / 2 - 1, y + 5, '#fff4d6'); }
      if (left) number(c, left, x0 + ((this.used + look.units) / 2) * UNIT, ground + 5, '#ffc52e');
    }
    if (job === 'boards' && this.drop < 0.2) for (const n of this.nails) {
      if (n.deep >= 2) { rect(c, n.x - 1, n.y - 1, 2, 2, '#6d766f'); continue; }
      const q = 5 + (calm ? 0 : Math.round(1 + Math.sin(this.t * 6 + n.x))), light = n.deep ? '#ffd84a' : '#ffffff';
      for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) rect(c, n.x + i * q - (i ? 1 : 2), n.y + j * q - (j ? 1 : 2), i ? 2 : 4, j ? 2 : 4, light);
      rect(c, n.x - 2, n.y - 2, 4, 4, '#3a2314');
      rect(c, n.x - 1, n.y - 1, 2, 2, '#e8eef2');
    }
    if (job === 'paint') COATS.forEach((p, i) => {
      const s = this.swatch(i), col = p || look.wall;
      rect(c, s.x - 1, s.y - 1, 18, 18, i === this.color ? '#ffffff' : '#3a2314');
      rect(c, s.x, s.y, 16, 16, '#3a2314');
      rect(c, s.x + 1, s.y + 1, 14, 14, col);
      rect(c, s.x + 1, s.y + 1, 14, 2, shade(col, 1.1));
      rect(c, s.x + 1, s.y + 13, 14, 2, shade(col, 0.8));
      // The first one keeps the wall as it was, so it shows boards.
      if (!i) for (const j of [5, 10]) rect(c, s.x + 1, s.y + j, 14, 1, shade(col, 0.72));
    });
    if (mouse && this.pause <= 0) {
      if (job === 'boards' && (!touch || this.hit)) this.tool('hammer', mouse.x + 18, mouse.y + 17, this.hit ? -0.6 : 0.14, METAL[this.farm.metal('hammer')]);
      if (job === 'paint' && mouse.y < this.shelf && (!touch || this.held)) this.tool('brush', mouse.x + 3, mouse.y + 21, -0.14, this.paint);
    }
    ui.guide(ui.busy || this.held || this.hit || this.pause > 0 ? undefined : this.hint());
  }

  private tool(id: HeldTool, x: number, y: number, turn: number, color?: string): void {
    wield(this.view.c, heldTool(id, color), x, y, turn);
  }

  /** The hand shows every kind of step until it was done once. */
  private hint(): Guide | undefined {
    const { job, x0, w, ground } = this, z = this.view.zoom, mid = x0 + w / 2;
    if (!job || this.farm.state.learned.includes(job)) return undefined;
    const p = (x: number, y: number): { x: number; y: number } => ({ x: x * z, y: y * z });
    if (job === 'stones') { const s = this.tray.find((k) => this.used + k.k.n <= this.look.units); return s && { kind: 'tap', ...p(s.x + (s.k.n * UNIT) / 2, s.y + 6) }; }
    if (job === 'beams') return { kind: 'hold', ...p(mid, ground - 2) };
    if (job === 'boards') { const n = this.nails.find((k) => k.deep < 2); return this.drop < 0.2 && n ? { kind: 'tap', ...p(n.x, n.y) } : undefined; }
    if (job === 'roof') { const y = roofY(this.look, ground, 0) + 4; return { kind: 'sow', ...p(mid - this.look.roof[0] + 4, y), via: p(mid, y), to: p(mid + this.look.roof[0] - 4, y) }; }
    if (job === 'paint') return { kind: 'sow', ...p(x0 + 8, this.top + 10), via: p(mid, this.top + 24), to: p(x0 + w - 8, this.top + 10) };
    return undefined;
  }

  get cursor(): string {
    const { job, mouse } = this;
    if (!mouse || !job) return this.over ? 'pointer' : 'default';
    if (job === 'boards') return 'none';
    if (job === 'paint') return mouse.y < this.shelf ? 'none' : 'pointer';
    return job === 'beams' && this.held ? cursor('grab') : cursor('hand');
  }
}
