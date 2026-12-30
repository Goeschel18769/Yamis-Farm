import { findImage, gemIcon, itemIcon, lanternIcon } from '../art/icons';
import { canvas, rect } from '../art/pixel';
import {
  BLOCK, SKY, chips, drawBarrier, drawBlock, drawCage, drawCracks, drawDepth, drawGlitter, drawHole, drawHollow, drawLake, drawLamp, drawLimit, drawMine, drawPick, drawPithead, drawPulley, drawShaft, drawStop,
} from '../art/rock';
import { METAL, heldTool } from '../art/tools';
import type { Game } from '../core/game';
import { FIND_GEMS, HOLLOW, LAKE, MID, MINE, ROCKS, STOP, around, inCave, metres, mineOf, mineRows, rowLevel, stopRow, type RockId } from '../core/rock';
import { TOUCH } from '../ui/dom';
import type { Guide, Ui } from '../ui/ui';
import { newTrip, type Trip } from '../ui/yard';
import { hourAt, tintAt } from './daylight';
import { Bits, clamp, wield, type Place, type View } from './place';

const { cols: COLS, rows: ROWS } = MINE;
/** Colour of what nobody can see. */
const NIGHT = '#120d0a';
/** The light goes this many blocks into the rock, drawn in squares of so many pixels. */
const SIGHT = 3.4, GRAIN = 4;
/** What still glints in the dark. */
const GLINT: Partial<Record<RockId, string>> = { coal: '#7a7a88', copper: '#ffb888', iron: '#f6e2d6', gold: '#fff3b0', crystal: '#dcfffa', fossil: '#efe2c2', chest: '#ffd84a' };
/** One more column of rock on both sides, so that the last tunnel has a wall. */
const PAD = 1;
const CRYSTAL = 4;
const FIRST = 0.45, AGAIN = 0.27;
/** Nails of a platform, seen from the left edge of the shaft. */
const NAILS = [2, 7, 12, 17];
const spot = (): [number, number] => [5 + Math.floor(Math.random() * 11), 5 + Math.floor(Math.random() * 11)];
const rowOf = (i: number): number => Math.floor(i / COLS);

/** The mine: dig away from the shaft, as long as the lamp burns. Then everything comes up into the daylight. */
export class Mine implements Place {
  readonly sizes = TOUCH ? [[270, 130], [172, 200]] as const : [[COLS * BLOCK, 160], [172, 200]] as const;
  readonly ownLight = true;
  readonly indoors = true;
  private trip!: Trip;
  private bits: Bits;
  private t = 0;
  private quake = 0;
  private cam = { x: 0, y: -SKY };
  /** What the picture turns to: the middle of a block, in pixels of the mine. */
  private look = { x: 0, y: 0 };
  /** Points that blocks have taken already. */
  private points = new Map<number, number>();
  private spots = new Map<number, [number, number]>();
  private lamp = { x: 0, y: 0, at: MID };
  private paper = canvas((COLS + PAD * 2) * BLOCK, (ROWS + PAD) * BLOCK);
  private seen: { key: string; open: Uint8Array } | undefined;
  private head: { key: string; el: HTMLCanvasElement } | undefined;
  private mouse: { x: number; y: number } | undefined;
  private hold = 0;
  private drag: { x: number; y: number; cx: number; cy: number } | undefined;
  private swung: { x: number; y: number; t: number } | undefined;
  /** Nails in the platform that is being built. */
  private nails = 0;

  constructor(private view: View, private farm: Game, private ui: Ui) {
    this.bits = new Bits(view);
    this.start(farm.state.mine.lifts);
  }

  /** Down again with a full lamp, to the bottom of a lift or down the first ladder. */
  private start(stop: number): void {
    this.farm.renew('mine');
    this.trip = this.ui.yard.trip = newTrip((k) => this.go(k));
    this.points.clear();
    this.spots.clear();
    this.nails = 0;
    this.go(stop, true);
    this.ui.updatePenBar();
  }

  /** The lift goes to one of its stops, and the picture with it. */
  private go(stop: number, now = false): void {
    const row = stop ? stopRow(stop) : 1, at = row * COLS + MID;
    this.trip.stop = stop;
    this.lamp.at = at;
    this.see(at);
    if (now || this.view.calm) { this.cam = this.wanted(); this.lamp.x = this.look.x; this.lamp.y = this.look.y; }
  }

  private see(i: number): void {
    this.look = { x: (i % COLS + 0.5) * BLOCK, y: (rowOf(i) + 0.5) * BLOCK };
  }

  fit(): void {
    this.cam = this.wanted();
    this.head = undefined;
  }

  /** Where the upper left corner should be. A window that is wide enough shows the whole mine. */
  private wanted(): { x: number; y: number } {
    const { w, h, top, bottom } = this.view, all = COLS * BLOCK, middle = top + (h - bottom - top) * 0.48;
    return { x: w >= all ? (all - w) / 2 : clamp(this.look.x - w / 2, -6, all - w + 6), y: clamp(this.look.y - middle, -SKY - top, Math.max(-SKY - top, ROWS * BLOCK - (h - bottom) + 12)) };
  }

  // ---- hands

  private get left(): number {
    return Math.round(this.cam.x);
  }
  private get high(): number {
    return Math.round(this.cam.y);
  }

  private at(x: number, y: number): number | undefined {
    const a = Math.floor((x + this.left) / BLOCK), b = Math.floor((y + this.high) / BLOCK);
    return a >= 0 && a < COLS && b >= 0 && b < ROWS ? b * COLS + a : undefined;
  }

  /** A block that somebody could stand in front of. */
  private near(i: number | undefined): i is number {
    const open = this.farm.openings;
    return i !== undefined && !open[i] && around(i).some((k) => open[k] === 2);
  }

  /** The place for the next platform, once somebody has dug down there. */
  private get site(): number | undefined {
    const next = this.farm.nextLift, at = next && next.row * COLS + MID;
    return at !== undefined && this.farm.openings[at] === 2 ? at : undefined;
  }

  down(x: number, y: number): void {
    this.mouse = { x, y };
    if (this.trip.over) return this.done();
    const i = this.at(x, y);
    if (i !== undefined && i === this.site) return this.nail(x, y);
    if (this.near(i)) { this.hold = FIRST; this.strike(i, x, y); return; }
    if (i !== undefined && this.farm.openings[i] === 2 && inCave(LAKE, i)) return this.ui.enterWater('cave');
    this.drag = { x, y, cx: this.cam.x, cy: this.cam.y };
  }

  move(x: number, y: number, held: boolean): void {
    this.mouse = { x, y };
    if (!held) { this.hold = 0; this.drag = undefined; }
    if (!this.drag) return;
    const { w, h, top, bottom } = this.view, middle = top + (h - bottom - top) * 0.48;
    this.look = { x: this.drag.cx + this.drag.x - x + w / 2, y: this.drag.cy + this.drag.y - y + middle };
    this.settle();
    this.cam = this.wanted();
  }

  /** Keeps the look inside of what the picture can show, so that it turns back at once. */
  private settle(): void {
    const { w, h, top, bottom } = this.view, middle = top + (h - bottom - top) * 0.48, c = this.wanted();
    this.look = { x: w >= COLS * BLOCK ? this.look.x : c.x + w / 2, y: c.y + middle };
  }

  scroll(by: number): void {
    this.look.y += by;
    this.settle();
  }

  up(): void {
    this.hold = 0;
    this.drag = undefined;
  }

  out(): void {
    this.up();
    this.mouse = undefined;
  }

  leave(): void {
    this.ui.yard.trip = undefined;
  }

  private spotOf(i: number): [number, number] {
    let s = this.spots.get(i);
    if (!s) this.spots.set(i, s = spot());
    return s;
  }

  private strike(i: number, x: number, y: number): void {
    const { farm, ui, view, trip } = this, id = mineOf(farm.state.mine.day)[i], zone = Math.floor(rowOf(i) / MINE.zone), reason = farm.mineBlocker(i);
    this.swung = { x, y, t: 0.15 };
    if (reason) {
      this.hold = 0;
      ui.toast(reason, 'info', true);
      ui.sound.play('dull');
      return this.bits.add(5, x, y, ['#ffe88a', '#ffffff'], { speed: 70, up: 40, time: 0.3 });
    }
    const [a, b] = this.spotOf(i), good = Math.hypot(x + this.left - (i % COLS) * BLOCK - a, y + this.high - rowOf(i) * BLOCK - b) < (view.touch ? 7.5 : 5) * farm.wide('pickaxe'), n = good ? 2 : 1;
    trip.lamp--;
    ui.sound.play('pickaxe', 0.03);
    if (good) ui.sound.play('spark', 0.03);
    if (!view.calm) this.quake = 0.07;
    this.bits.add(good ? 13 : 6, x, y, [...chips(id, zone), ...(good ? ['#ffffff'] : [])], { speed: 50, up: 40, time: 0.5 });
    this.spots.set(i, spot());
    this.points.set(i, (this.points.get(i) ?? 0) + n);
    const from = around(i).find((k) => farm.openings[k] === 2)!, next = this.behind(from, i);
    this.lamp.at = from;
    if (farm.metal('pickaxe') >= CRYSTAL && next !== undefined && !farm.openings[next]) this.points.set(next, (this.points.get(next) ?? 0) + n);
    if (this.breaks(i) && next !== undefined && this.near(next)) this.breaks(next);
    if (trip.lamp <= 0) this.finish();
    else if (trip.lamp === 8) ui.toast('The lamp burns low', 'info', true);
    ui.updatePenBar();
  }

  /** The block on the far side of another one, seen from where the lamp hangs. */
  private behind(from: number, i: number): number | undefined {
    return around(i).find((k) => k - i === i - from);
  }

  private breaks(i: number): boolean {
    const { farm, ui, trip } = this, day = farm.state.mine.day, id = mineOf(day)[i], zone = Math.floor(rowOf(i) / MINE.zone);
    if ((this.points.get(i) ?? 0) < ROCKS[id].hits || farm.mineBlocker(i)) return false;
    const r = farm.mine(i);
    if (!r.ok) return false;
    const x = (i % COLS + 0.5) * BLOCK - this.left, y = (rowOf(i) + 0.5) * BLOCK - this.high, z = this.view.zoom;
    this.points.delete(i);
    this.lamp.at = i;
    this.see(i);
    trip.depth = Math.max(trip.depth, metres(rowOf(i)));
    this.bits.add(16, x, y, chips(id, zone), { speed: 60, up: 55, time: 0.7, spread: 8 });
    r.got.forEach((m, k) => {
      trip.got.set(m.id, (trip.got.get(m.id) ?? 0) + m.n);
      ui.float(x * z, (y - 6 + k * 11) * z, itemIcon(m.id), `+${m.n}`);
    });
    if (r.oil) { trip.lamp += r.oil; trip.full = Math.max(trip.full, trip.lamp); ui.float((x - 16) * z, (y + 8) * z, lanternIcon(), `+${r.oil}`); }
    if (r.find) {
      trip.finds.push(r.find);
      ui.float((x + 18) * z, (y - 20) * z, r.find.first ? gemIcon() : findImage(r.find.id), r.find.first ? `+${FIND_GEMS}` : '');
      ui.yard.found(r.find.id, r.find.first);
    }
    if (r.lake) { this.look = { x: (LAKE.col + LAKE.cols / 2) * BLOCK, y: (LAKE.row + LAKE.rows / 2) * BLOCK }; ui.toast('A lake deep below the ground! Something jumps in there.', 'good', true); ui.sound.play('rare'); }
    return true;
  }

  /** Four nails, and the lift goes down to the next platform. */
  private nail(x: number, y: number): void {
    const { farm, ui } = this, reason = farm.liftBlocker(), next = farm.nextLift!;
    this.swung = { x, y, t: 0.15 };
    if (reason) return ui.toast(reason);
    this.nails++;
    ui.sound.play('nail');
    this.bits.add(6, x, y, ['#ffd84a', '#c99560'], { speed: 40, up: 30, time: 0.35 });
    if (this.nails < NAILS.length) return;
    this.nails = 0;
    const r = farm.buildLift();
    if (!r.ok) return ui.toast(r.reason);
    this.trip.stop = r.lifts;
    this.lamp.at = next.row * COLS + MID;
    ui.toast(`The lift goes down to ${metres(next.row)} m now. The next trip starts there.`, 'good', true);
    this.bits.add(24, x, y, ['#ffd84a', '#fff4d6', '#c99560'], { speed: 60, up: 60, time: 0.8, spread: 10 });
    ui.updatePenBar();
  }

  /** The light goes out, and it is time to look at what there is in the basket. */
  private finish(): void {
    this.trip.over = true;
    this.hold = 0;
    this.ui.sound.play('dim');
    window.setTimeout(() => { if (this.ui.yard.trip === this.trip) this.done(); }, this.view.calm ? 200 : 900);
  }

  private done(): void {
    if (!this.ui.busy) this.ui.yard.tripOver((stop) => this.start(stop));
  }

  // ---- the picture of the rock

  /** How dark it is somewhere, from 0 to 1. Every open place gives light. */
  private dark(x: number, y: number, open: readonly number[]): number {
    let best = SIGHT + 1;
    for (const i of open) {
      const a = i % COLS, b = rowOf(i), dx = Math.max(a - x, 0, x - a - 1), dy = Math.max(b - y, 0, y - b - 1);
      if (dx < best && dy < best) best = Math.min(best, Math.hypot(dx, dy));
    }
    return best < 0.12 ? 0 : Math.min(1, ((best - 0.12) / SIGHT) ** 0.85);
  }

  /** Paints a part of the mine again: rock, holes, ladders, and the dark over all of it. */
  private paint(x0: number, y0: number, x1: number, y1: number, open: Uint8Array): void {
    const { ctx: c } = this.paper, T = BLOCK, day = this.farm.state.mine.day, rock = drawMine(day), { lifts } = this.farm.state.mine, lit: number[] = [];
    open.forEach((k, i) => { if (k === 2) lit.push(i); });
    for (let y = Math.max(0, y0); y <= Math.min(ROWS, y1); y++) for (let x = Math.max(-PAD, x0); x <= Math.min(COLS - 1 + PAD, x1); x++) {
      const px = (x + PAD) * T, py = y * T, i = y * COLS + x, inside = x >= 0 && x < COLS && y < ROWS;
      const close = lit.filter((k) => Math.abs((k % COLS) - x) <= SIGHT + 1 && Math.abs(rowOf(k) - y) <= SIGHT + 1);
      if (!close.length) { rect(c, px, py, T, T, NIGHT); continue; }
      if (inside && open[i]) {
        const to = (k: number): boolean => k < 0 || k >= open.length || !open[k];
        drawHole(c, px, py, i, [x === 0 || to(i - 1), x === COLS - 1 || to(i + 1), y > 0 && to(i - COLS), to(i + COLS)]);
        if (x === MID && this.shaft(open, y)) { drawShaft(c, px, py, y, y < lifts * STOP); if (y < lifts * STOP && (y + 1) % STOP === 0) drawStop(c, px, py); }
      } else if (inside) c.drawImage(rock, x * T, y * T, T, T, px, py, T, T);
      else drawBlock(c, px, py, 'stone', x + 70 + y * 3, Math.min(4, Math.floor(y / MINE.zone)));
      if (inside && open[i] === 2) continue;
      for (let b = 0; b < T; b += GRAIN) for (let a = 0; a < T; a += GRAIN) {
        const k = Math.round(this.dark(x + (a + GRAIN / 2) / T, y + (b + GRAIN / 2) / T, close) * 9) / 9;
        if (!k) continue;
        c.globalAlpha = k;
        rect(c, px + a, py + b, GRAIN, GRAIN, NIGHT);
        c.globalAlpha = 1;
      }
    }
  }

  /** The ladder goes down as far as the shaft is open. */
  private shaft(open: Uint8Array, row: number): boolean {
    for (let y = 0; y <= row; y++) if (open[y * COLS + MID] !== 2) return false;
    return row < 2 || row < this.farm.state.mine.lifts * STOP || !inCave(HOLLOW, row * COLS + MID);
  }

  /** Only what has changed is painted again. */
  private update(): void {
    const { day, lifts } = this.farm.state.mine, open = this.farm.openings, key = `${day} ${lifts}`, was = this.seen;
    if (was?.open === open && was.key === key) return;
    this.seen = { key, open };
    const fresh: number[] = [];
    if (was?.key === key) for (let i = 0; i < open.length; i++) if (open[i] !== was.open[i]) fresh.push(i);
    if (!was || was.key !== key || !fresh.length) return this.paint(-PAD, 0, COLS, ROWS, open);
    const xs = fresh.map((i) => i % COLS), ys = fresh.map(rowOf), far = Math.ceil(SIGHT) + 1;
    this.paint(Math.min(...xs) - far, Math.min(...ys) - far, Math.max(...xs) + far, Math.max(...ys) + far, open);
  }

  // ---- drawing

  draw(dt: number): void {
    const { view, farm, trip, lamp } = this, { c, w, h, calm } = view, { lifts, day } = farm.state.mine;
    this.t += dt;
    this.quake = Math.max(0, this.quake - dt);
    if (this.hold > 0) {
      this.hold -= dt;
      const i = this.mouse && this.at(this.mouse.x, this.mouse.y);
      if (this.hold <= 0 && this.mouse && !trip.over && !this.ui.busy) { this.hold = AGAIN; if (this.near(i)) this.strike(i, this.mouse.x, this.mouse.y); }
    }
    const to = this.wanted(), k = calm || this.drag ? 1 : Math.min(1, dt * 5);
    this.cam.x += (to.x - this.cam.x) * k;
    this.cam.y += (to.y - this.cam.y) * k;
    this.update();
    const left = this.left, high = this.high, open = farm.openings, rock = mineOf(day), T = BLOCK, sx = MID * T - left;
    rect(c, 0, 0, w, h, NIGHT);
    c.save();
    if (this.quake) c.translate(Math.round(Math.sin(this.t * 120)), 0);
    if (high < 0) this.drawSky(-high, sx);
    c.drawImage(this.paper.el, -PAD * T - left, -high);
    for (const [cave, paint] of [[LAKE, drawLake], [HOLLOW, drawHollow]] as const) {
      const y = cave.row * T - high;
      if (open[cave.row * COLS + cave.col] === 2 && y < h && y + cave.rows * T > 0) paint(c, cave.col * T - left, y, calm ? 1 : this.t);
    }
    const rows = mineRows(farm.level);
    for (let y = Math.max(0, Math.floor(high / T)); y <= Math.min(ROWS - 1, Math.floor((high + h) / T)); y++) for (let x = Math.max(0, Math.floor(left / T)); x <= Math.min(COLS - 1, Math.floor((left + w) / T)); x++) {
      const i = y * COLS + x, px = x * T - left, py = y * T - high;
      if (open[i]) continue;
      const taken = this.points.get(i), glint = GLINT[rock[i]];
      if (this.near(i)) {
        if (taken) drawCracks(c, px, py, taken, i);
        if (y < rows && this.shines(i, px, py)) { const [a, b] = this.spotOf(i); drawGlitter(c, px + a, py + b, this.t, i); }
      } else if (glint && !calm && Math.sin(this.t * 1.7 + x * 5 + y * 3) > 0.93) { rect(c, px + 9, py + 8, 1, 3, glint); rect(c, px + 8, py + 9, 3, 1, glint); }
    }
    if (lifts) drawCage(c, sx, (trip.stop ? stopRow(trip.stop) + 1 : 0) * T - high - (trip.stop ? 2 : 0));
    this.drawSite(sx, high);
    if (rows < ROWS && rows * T - high < h) this.drawEnd(rows, left, high);
    this.drawLight(dt, left, high);
    c.restore();
    this.bits.draw(dt);
    // how deep it is, at the edge of the picture where nobody is digging
    const edge = lamp.x - left > w * 0.72;
    for (let row = STOP - 1; row < ROWS; row += STOP) { const y = (row + 1) * T - high - 6; if (y > view.top + 6 && y < h - view.bottom - 6) drawDepth(c, edge ? 2 : w - (row > 48 ? 27 : 23), y, row); }
  }

  /** The light of the day, as far as it gets. */
  private drawSky(y: number, sx: number): void {
    const { view, farm } = this, { c, w } = view, key = `${w} ${sx} ${farm.season}`, tall = SKY + view.top + 40;
    if (this.head?.key !== key) this.head = { key, el: drawPithead(w, tall, sx, farm.season) };
    c.drawImage(this.head.el, 0, y - tall);
    drawPulley(c, sx + BLOCK / 2, y - 30, view.calm ? 0 : this.cam.y * 0.08);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = `#${tintAt(hourAt(farm.now())).toString(16).padStart(6, '0')}`;
    c.fillRect(0, 0, w, y);
    c.globalCompositeOperation = 'source-over';
  }

  /** Not all of them glitter at once, only those around the lamp and the pointer. */
  private shines(i: number, px: number, py: number): boolean {
    const { mouse, lamp } = this;
    if (this.points.get(i)) return true;
    if (mouse && !this.view.touch && Math.hypot(mouse.x - px - 10, mouse.y - py - 10) < BLOCK * 1.7) return true;
    return Math.hypot((i % COLS) - (lamp.at % COLS), rowOf(i) - rowOf(lamp.at)) < 3.2;
  }

  /** Boards that wait for four nails. */
  private drawSite(sx: number, high: number): void {
    const { site } = this, { c, calm } = this.view;
    if (site === undefined) return;
    const y = (rowOf(site) + 1) * BLOCK - high, up = calm ? 0 : Math.round(Math.sin(this.t * 4));
    rect(c, sx, y - 4, BLOCK, 4, '#2b190f');
    rect(c, sx, y - 4, BLOCK, 3, '#c99560');
    rect(c, sx, y - 4, BLOCK, 1, '#f0d2a0');
    NAILS.forEach((x, n) => { const deep = n < this.nails; rect(c, sx + x - 1, y - (deep ? 5 : 9), 3, 2, '#e2e9ec'); if (!deep) rect(c, sx + x, y - 7, 1, 3, '#aab4bd'); });
    if (!this.farm.liftBlocker()) for (let j = 0; j < 4; j++) rect(c, sx + 6 + j, y - 17 + j + up, 8 - j * 2, 1, '#ffd84a');
  }

  /** Down here it only goes on with a better farm. */
  private drawEnd(row: number, left: number, high: number): void {
    const { c } = this.view, y = row * BLOCK - high, open = this.farm.openings;
    const lit = (x: number): boolean => x >= 0 && x < COLS && open[(row - 1) * COLS + x] === 2;
    for (let x = 0; x < COLS; x++) if (lit(x) || lit(x - 1) || lit(x + 1)) drawLimit(c, x * BLOCK - left, y, BLOCK);
    for (let x = 0; x < COLS; x++) if (lit(x) && (!lit(x - 1) || x % 5 === 2)) drawBarrier(c, (x + 0.5) * BLOCK - left, y + 12, rowLevel(row));
  }

  private drawLight(dt: number, left: number, high: number): void {
    const { lamp, trip, view } = this, x = (lamp.at % COLS + 0.5) * BLOCK, y = (rowOf(lamp.at) + 0.5) * BLOCK - 1, k = view.calm ? 1 : Math.min(1, dt * 9);
    lamp.x += (x - lamp.x) * k;
    lamp.y += (y - lamp.y) * k;
    drawLamp(view.c, Math.round(lamp.x) - left, Math.round(lamp.y) - high, trip.lamp / trip.full, this.t, view.calm);
  }

  marks(dt: number): void {
    const { mouse, ui, view, farm, trip } = this, { c, touch, zoom } = view, over = mouse && !ui.busy && !this.drag ? this.at(mouse.x, mouse.y) : undefined;
    const reach = this.near(over), site = over !== undefined && over === this.site, reason = reach && mouse && !touch ? farm.mineBlocker(over) : undefined;
    if (reach && !touch && !trip.over) drawPick(c, (over % COLS) * BLOCK - this.left, rowOf(over) * BLOCK - this.high, reason ? '#ff9a7a' : undefined);
    const hand = heldTool(site ? 'hammer' : 'pickaxe', METAL[farm.metal(site ? 'hammer' : 'pickaxe')]);
    if (this.swung) {
      this.swung.t -= dt;
      wield(c, hand, this.swung.x + 12, this.swung.y + 16, this.swung.t > 0.06 ? 0.15 : -0.55);
      if (this.swung.t <= 0) this.swung = undefined;
    } else if ((reach || site) && mouse && !touch && !trip.over) wield(c, hand, mouse.x + 12, mouse.y + 16, 0.3);
    if (reason && mouse) ui.showNameTip(mouse.x * zoom, mouse.y * zoom, reason);
    else if (over !== undefined && mouse && !touch && farm.openings[over] === 2 && inCave(LAKE, over)) ui.showNameTip(mouse.x * zoom, mouse.y * zoom, 'Cave Lake');
    else ui.hideTip();
    ui.guide(ui.busy || this.swung || trip.over ? undefined : this.hint());
  }

  private hint(): Guide | undefined {
    const { farm, view: { zoom } } = this, { learned } = farm.state, { site } = this;
    const p = (i: number, [a, b]: readonly [number, number]): Guide => ({ kind: 'tap', x: ((i % COLS) * BLOCK + a - this.left) * zoom, y: (rowOf(i) * BLOCK + b - this.high) * zoom });
    if (!learned.includes('mine')) { const i = COLS + MID + 1; return this.near(i) ? p(i, this.spotOf(i)) : undefined; }
    return site !== undefined && !learned.includes('lift') && !farm.liftBlocker() ? p(site, [10, 14]) : undefined;
  }

  get cursor(): string {
    const { mouse } = this, i = mouse && this.at(mouse.x, mouse.y);
    if (this.drag) return 'grabbing';
    if (!mouse) return 'default';
    if (this.trip.over) return 'pointer';
    if (this.near(i) || (i !== undefined && i === this.site)) return 'none';
    return i !== undefined && this.farm.openings[i] === 2 && inCave(LAKE, i) ? 'pointer' : 'grab';
  }
}
