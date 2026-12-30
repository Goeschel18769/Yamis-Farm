import * as Phaser from 'phaser';
import {
  CPLOT, CTILE, FRAME, GLASS, SOIL_LINE, closePlotPos, closeTilePos, drawCloseMeadow, drawBoneDust, drawCloseSoil, drawCloseWild, drawCloseup, drawGlassRoom,
  spotsOf, type Layer,
} from '../art/closeup';
import { cursor, type CursorId } from '../art/cursors';
import { clockIcon, cropIcon, itemIcon } from '../art/icons';
import { PUMP, drawDrop, drawPump, drawRichSoil, drawWeed, drawWetSoil, drawWildGround, drawWildThing } from '../art/land';
import { dress } from '../art/seasons';
import { GIANT_PIC, drawGiant } from '../art/surprise';
import { METAL, drawCan, heldTool, type HeldTool } from '../art/tools';
import { GLASS_PLOTS, PLOT_COLS, PLOT_COUNT, PLOT_ROWS, TILES_PER_PLOT, TILE_COUNT, isGlassPlot } from '../core/balance';
import { crop, growMs, type Crop } from '../core/crops';
import type { Game, Harvest } from '../core/game';
import type { GearId } from '../core/gear';
import { HARVEST, type SweepTool } from '../core/harvest';
import { WATER, WILD, type WildKind } from '../core/materials';
import { SEASONS, type Season } from '../core/seasons';
import { ownsPlot } from '../core/state';
import { TOUCH, duration, h } from '../ui/dom';
import type { Ui } from '../ui/ui';
import { Crow } from './Crow';
import { Drift } from './Drift';
import { clockText, hourAt, tintAt } from './daylight';
import { PlotSign } from './PlotSign';
import { spot, frame, letGo, toScreen, toWorld, zoomOf, type Point } from './screen';

const MAX_PARTS = Math.max(...Object.values(HARVEST).map((r) => r.parts));
/** How far beside a part still counts, in art pixels. */
const FAT = TOUCH ? 3 : 1;
/** How far a root has to be dragged up, in art pixels. */
const PULL = 11;
const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] } as const;
type Dir = keyof typeof DIRS;

/** What clears new land. Bushes are torn out by sweeping over them. */
const CLEARS: Record<WildKind, (HeldTool & GearId) | undefined> = { stump: 'axe', rock: 'pickaxe', bush: undefined };
const PULP = ['#ffd23a', '#f07a1c', '#fff0b8'];
const CHIPS: Record<WildKind, string[]> = { stump: ['#f0d2a0', '#8a5a35', '#c99560'], rock: ['#dfe3dc', '#8f948d', '#b4b9b1'], bush: ['#8fce4e', '#3f822f', '#e8452a'] };
/** How far to sweep through a bush before it gives way, in art pixels. */
const TEAR = 9;

type Stroke =
  | { kind: 'sow'; last: Point; warned: boolean }
  | { kind: 'tend'; last: Point; warned: boolean }
  | { kind: 'tear'; last: Point; way: number }
  | { kind: 'sweep'; tool: SweepTool; last: Point; warned: boolean }
  | { kind: 'pull'; tile: number; part: number; from: number }
  | { kind: 'walk'; start: Point };

/** Standing in the field: six big tiles, worked by hand. */
export class FieldScene extends Phaser.Scene {
  plot = 0;
  private soil: Phaser.GameObjects.Image[] = [];
  /** Bone meal on the ground. */
  private dust: Phaser.GameObjects.Image[] = [];
  /** Water and good soil on a tile, and what stands in the way: weeds, stumps, rocks and bushes. */
  private wet: Phaser.GameObjects.Image[] = [];
  private things: Phaser.GameObjects.Image[] = [];
  private drops: Phaser.GameObjects.Image[] = [];
  private pumps: Phaser.GameObjects.Image[] = [];
  private can!: Phaser.GameObjects.Image;
  private stream!: Phaser.GameObjects.Rectangle;
  /** Since when the pump fills the can, and how much was left in it. */
  private filling: { at: number; from: number } | undefined;
  private pouring = 0;
  private wild!: Phaser.GameObjects.Image;
  private meadow!: Phaser.GameObjects.Image;
  private glass!: Phaser.GameObjects.Image;
  private look = '';
  private season: Season | undefined;
  private drift!: Drift;
  private crow!: Crow;
  private giants: Phaser.GameObjects.Image[] = [];
  private bodies: Phaser.GameObjects.Image[] = [];
  private parts: Phaser.GameObjects.Image[][] = [];
  private hover!: Phaser.GameObjects.Rectangle;
  private light!: Phaser.GameObjects.Rectangle;
  private sign: PlotSign;
  private arrows: Record<Dir, HTMLButtonElement>;
  private stroke: Stroke | undefined;
  private mouse: Point | undefined;
  /** Clicks a part already took, for plants that need several. */
  private hits = new Map<string, number>();
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private farm: Game, private ui: Ui, private overlay: HTMLElement) {
    super('field');
    this.sign = new PlotSign(farm, ui, overlay);
    const arrow = (dir: Dir, label: string): HTMLButtonElement =>
      h('button', { className: `arrow ${dir}`, onclick: () => this.walk(dir), aria: { label } });
    this.arrows = { left: arrow('left', 'Field to the left'), right: arrow('right', 'Field to the right'), up: arrow('up', 'Field above'), down: arrow('down', 'Field below') };
  }

  create(data: { plot: number }): void {
    this.textures.addCanvas('c-bed', drawCloseSoil('#4d2e18'));
    this.textures.addCanvas('c-dust', drawBoneDust());
    this.textures.addCanvas('c-wet', drawWetSoil());
    this.textures.addCanvas('c-rich', drawRichSoil());
    this.textures.addCanvas('c-drop', drawDrop());
    for (const k of [0, 1]) this.textures.addCanvas(`c-weed${k}`, drawWeed(k));
    for (const k of [0, 1]) this.textures.addCanvas(`c-pump${k}`, drawPump(k > 0));
    this.meadow = this.add.image(0, 0, '__DEFAULT').setOrigin(0);
    this.glass = this.add.image(GLASS.x, GLASS.y, '__DEFAULT').setOrigin(0);
    this.wild = this.add.image(0, 0, '__DEFAULT').setOrigin(0);
    this.drift = new Drift(this, 8900, this.calm);
    for (let i = 0; i < TILE_COUNT; i++) {
      const { x, y } = closeTilePos(i);
      this.soil.push(this.add.image(x - 1, y - 1, 'c-bed').setOrigin(0));
      this.dust.push(this.add.image(x - 1, y - 1, 'c-dust').setOrigin(0).setVisible(false));
      this.wet.push(this.add.image(x - 1, y - 1, 'c-wet').setOrigin(0).setVisible(false));
      const layer = (depth: number): Phaser.GameObjects.Image =>
        this.add.image(x - FRAME.x, y - FRAME.y, '__DEFAULT').setOrigin(0).setDepth(10 + y + depth).setVisible(false);
      this.bodies.push(layer(0));
      this.parts.push(Array.from({ length: MAX_PARTS }, (_, k) => layer(0.1 + k * 0.01)));
      this.things.push(layer(0.2));
    }
    for (let i = 0; i < TILES_PER_PLOT; i++) this.drops.push(this.add.image(0, 0, 'c-drop').setOrigin(0).setDepth(7000).setVisible(false));
    for (let i = 0; i < TILE_COUNT / TILES_PER_PLOT; i++) this.pumps.push(this.add.image(0, 0, 'c-pump0').setOrigin(PUMP.x / PUMP.w, PUMP.y / PUMP.h).setVisible(false));
    this.crow = new Crow(this, this.farm, this.ui, this.calm, (i) => { const { x, y } = closeTilePos(i); return { x: x + 20, y: y + CTILE + 1 }; });
    this.can = this.add.image(0, 0, this.canTexture(0)).setOrigin(0).setVisible(false);
    this.stream = this.add.rectangle(0, 0, 2, 10, 0xa9e2ea).setOrigin(0).setVisible(false);
    this.hover = this.add.rectangle(0, 0, CTILE, CTILE).setOrigin(0).setStrokeStyle(1, 0xfff4d6).setDepth(9).setVisible(false);
    this.light = this.add.rectangle(0, 0, 2000, GLASS.y + GLASS.h, 0xffffff).setOrigin(0).setDepth(9000).setBlendMode(Phaser.BlendModes.MULTIPLY);

    this.scale.on('resize', () => this.fit());
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.on('gameout', () => { this.mouse = undefined; });
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (this.ui.busy || e.ctrlKey || e.metaKey || e.altKey) return;
      const dir = ({ ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' } as Record<string, Dir>)[e.key];
      if (dir) this.walk(dir);
      else if (e.key === 'Escape') this.ui.leave();
    });
    // Seeds can also be dragged out of the bar and over the field.
    this.ui.onSeedDrag = (x, y) => this.dragSeed(x, y);

    this.events.on('sleep', () => {
      this.sign.clear();
      Object.values(this.arrows).forEach((a) => a.remove());
      this.stroke = this.mouse = undefined;
      this.ui.hideTip();
      this.ui.guide();
    });
    this.events.on('wake', (_: unknown, d: { plot: number }) => this.arrive(d.plot));
    this.arrive(data.plot);
  }

  private arrive(plot: number): void {
    this.plot = plot;
    this.overlay.append(...Object.values(this.arrows));
    this.fit();
  }

  // ---- camera

  private get box(): { x: number; y: number; w: number; h: number } {
    const { x, y } = closePlotPos(this.plot);
    // Plants grow upwards. On a narrow screen the neighbours only just show.
    return { x: x + CPLOT.w / 2 - this.wide / 2, y: y + CPLOT.h / 2 - 5 - 49, w: this.wide, h: 98 };
  }

  private get wide(): number {
    return window.innerWidth < 520 ? 118 : 150;
  }

  private get target(): Point {
    const { x, y, w, h } = this.box, { top, bottom } = this.ui.space;
    return { x: x + w / 2, y: y + h / 2 + (bottom - top) / 2 / zoomOf(this.cameras.main) };
  }

  private fit(): void {
    frame(this.cameras.main, this.box, this.ui.space);
  }

  private neighbour(dir: Dir): number | undefined {
    const [dx, dy] = DIRS[dir];
    // The greenhouse is a room of its own, two beds wide.
    const inside = isGlassPlot(this.plot), first = inside ? PLOT_COUNT : 0, cols = inside ? 2 : PLOT_COLS, rows = inside ? GLASS_PLOTS / 2 : PLOT_ROWS;
    const x = ((this.plot - first) % cols) + dx, y = Math.floor((this.plot - first) / cols) + dy;
    const p = first + y * cols + x;
    return x >= 0 && x < cols && y >= 0 && y < rows && ownsPlot(this.farm.state, p) ? p : undefined;
  }

  private walk(dir: Dir): void {
    const p = this.neighbour(dir);
    if (p === undefined) return;
    this.plot = p;
    this.stroke = undefined;
    this.cameras.main.pan(this.target.x, this.target.y, this.calm.matches ? 1 : 260, 'Sine.easeInOut', true);
  }

  private toWorld(x: number, y: number): Point {
    return toWorld(this.cameras.main, x, y);
  }

  private toScreen(x: number, y: number): Point {
    return toScreen(this.cameras.main, x, y);
  }

  // ---- finding things under the mouse

  private tilesInReach(): number[] {
    return Array.from({ length: TILES_PER_PLOT }, (_, k) => this.plot * TILES_PER_PLOT + k);
  }

  private tileAt(p: Point): number | undefined {
    return this.tilesInReach().find((i) => {
      const { x, y } = closeTilePos(i);
      return p.x >= x - 2 && p.x < x + CTILE + 2 && p.y >= y - 4 && p.y < y + CTILE + 4;
    });
  }

  /** Where the pump of a plot stands: in the gap on the right, or below the plot when the screen is too narrow. */
  private pumpAt(plot: number): Point {
    const { x, y } = closePlotPos(plot);
    return window.innerWidth / 2 / zoomOf(this.cameras.main) >= CPLOT.w / 2 + 30 ? { x: x + CPLOT.w + 19, y: y + 58 } : { x: x + CPLOT.w - 13, y: y + CPLOT.h + 30 };
  }

  private onPump(p: Point): boolean {
    return this.pumps.some((_, k) => {
      if (!ownsPlot(this.farm.state, k)) return false;
      const { x, y } = this.pumpAt(k);
      return p.x >= x - 21 && p.x < x + 13 && p.y >= y - 35 && p.y < y + 4;
    });
  }

  private left(i: number): { crop: Crop; parts: number[] } | undefined {
    const t = this.farm.state.tiles[i];
    if (!t || !this.farm.isRipe(i) || this.farm.giantAt(i)) return undefined;
    const c = crop(t.crop);
    return { crop: c, parts: Array.from({ length: HARVEST[c.plant].parts }, (_, k) => k).filter((k) => !((t.picked ?? 0) & (1 << k))) };
  }

  /** The ripe part at a point. Front plants win, because tall ones overlap the row behind. */
  private partAt(p: Point): { tile: number; part: number } | undefined {
    for (const tile of this.tilesInReach().reverse()) {
      const ripe = this.left(tile);
      if (!ripe) continue;
      const { x, y } = closeTilePos(tile);
      const spots = spotsOf(ripe.crop);
      // A finger covers more than one part. The one below its middle counts.
      const mid = (k: number): number => Math.hypot(p.x - x - spots[k].x - spots[k].w / 2, p.y - y - spots[k].y - spots[k].h / 2);
      const order = TOUCH ? [...ripe.parts].sort((a, b) => mid(b) - mid(a)) : ripe.parts;
      const part = order.findLast((k) => {
        const s = spots[k];
        return p.x >= x + s.x - FAT && p.x < x + s.x + s.w + FAT && p.y >= y + s.y - 1 && p.y < y + s.y + s.h + FAT;
      });
      if (part !== undefined) return { tile, part };
    }
    return undefined;
  }

  private toolFor(c: Crop): SweepTool | undefined {
    if (this.farm.hasTool('golden')) return 'golden';
    const { tool } = HARVEST[c.plant];
    return this.farm.hasTool(tool) ? tool : undefined;
  }

  // ---- mouse

  private onDown(p: Phaser.Input.Pointer): void {
    this.mouse = spot(p);
    if (p.rightButtonDown() || p.middleButtonDown()) return;
    const at = this.toWorld(spot(p).x, spot(p).y);
    const tile = this.tileAt(at);
    const t = tile === undefined ? null : this.farm.state.tiles[tile];
    const thing = tile === undefined ? null : this.farm.state.wild[tile];

    if (this.crow.on(at, this.plot)) return this.grab(at);
    const giant = this.giantOn(at);
    if (giant) return this.open(giant);
    if (tile !== undefined && thing) {
      if (thing === 'bush') this.stroke = { kind: 'tear', last: at, way: 0 };
      return this.hack(tile, thing);
    }
    if (this.ui.tool.type === 'shovel' && tile !== undefined) {
      if (t) {
        this.burst(tile, 0, ['#5fae3c', '#7a4b2c']);
        this.farm.uproot(tile);
      }
      return;
    }
    const hit = this.partAt(at);
    if (hit) {
      const c = crop(this.farm.state.tiles[hit.tile]!.crop);
      const tool = this.toolFor(c);
      if (tool) {
        this.stroke = { kind: 'sweep', tool, last: at, warned: false };
        this.sweepAt(at);
      } else if (HARVEST[c.plant].action === 'pull') {
        this.stroke = { kind: 'pull', ...hit, from: at.y };
        this.ui.sound.play('grab');
      } else this.strike(hit.tile, hit.part, c);
    } else if (tile !== undefined && (this.ui.tool.type === 'meal' ? t && !t.meal : !t)) {
      this.stroke = { kind: 'sow', last: at, warned: false };
      this.sowAt(at);
    } else if (tile !== undefined) {
      this.stroke = { kind: 'tend', last: at, warned: false };
      this.tendAt(at);
    } else if (this.onPump(at)) {
      // The can comes right along, so it can go from the pump over the plants in one go.
      this.stroke = { kind: 'tend', last: at, warned: false };
      this.fill();
    } else this.stroke = { kind: 'walk', start: spot(p) };
  }

  private onMove(p: Phaser.Input.Pointer): void {
    this.mouse = spot(p);
    const s = this.stroke;
    if (!s) return;
    if (!p.isDown) { this.stroke = undefined; return; }
    const at = this.toWorld(spot(p).x, spot(p).y);
    if (s.kind === 'pull') {
      if (s.from - at.y >= PULL) {
        this.stroke = undefined;
        this.take(s.tile, s.part);
      }
    } else if (s.kind === 'tear') {
      s.way += Math.hypot(at.x - s.last.x, at.y - s.last.y);
      s.last = at;
      const tile = this.tileAt(at);
      if (s.way < TEAR || tile === undefined || this.farm.state.wild[tile] !== 'bush') return;
      s.way = 0;
      this.hack(tile, 'bush');
    } else if (s.kind !== 'walk') this.along(s, at);
  }

  private onUp(p: Phaser.Input.Pointer): void {
    letGo(this, p, this.mouse, () => this.mouse, () => { this.mouse = undefined; });
    const s = this.stroke;
    this.stroke = undefined;
    if (s?.kind !== 'walk') return;
    const dx = spot(p).x - s.start.x, dy = spot(p).y - s.start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 60) return;
    this.walk(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'right' : 'left') : dy < 0 ? 'down' : 'up');
  }

  /** Visits every point on the way, so fast strokes leave no gaps. */
  private along(s: Extract<Stroke, { warned: boolean }>, to: Point): void {
    const from = s.last;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3));
    for (let k = 1; k <= steps; k++) {
      const at = { x: from.x + ((to.x - from.x) * k) / steps, y: from.y + ((to.y - from.y) * k) / steps };
      if (s.kind === 'sow') this.sowAt(at);
      else if (s.kind === 'tend') this.tendAt(at);
      else this.sweepAt(at);
    }
    if (s.kind === 'sweep') this.trail(from, to, s.tool);
    s.last = to;
  }

  private dragSeed(x: number, y: number): void {
    if (!this.scene.isActive()) return;
    const at = this.toWorld(x, y);
    if (this.stroke?.kind !== 'sow') this.stroke = { kind: 'sow', last: at, warned: false };
    this.along(this.stroke, at);
  }

  // ---- actions

  private warn(reason: string): void {
    const s = this.stroke;
    if (s && 'warned' in s) {
      if (s.warned) return;
      s.warned = true;
    }
    this.ui.toast(reason);
  }

  private sowAt(at: Point): void {
    const tile = this.tileAt(at);
    if (tile !== undefined && this.ui.tool.type === 'meal') {
      const t = this.farm.state.tiles[tile];
      if (!t || t.meal || this.farm.isRipe(tile)) return;
      const colors = this.farm.fertilizer.id === 'compost' ? ['#43281a', '#7a4b2c', '#8fce4e'] : ['#fff4e0', '#e8dfca'], r = this.farm.fertilize(tile);
      if (r.ok) this.burst(tile, 0, colors, 10);
      else this.warn(r.reason);
      return;
    }
    if (tile === undefined || this.farm.state.tiles[tile] || this.ui.tool.type !== 'seed') return;
    if (this.ui.drill) {
      const r = this.farm.sowPlot(this.plot, this.ui.tool.id);
      if (!r.ok) return this.warn(r.reason);
      for (const i of r.tiles) this.burst(i, 0, ['#8a5733', '#5f3a20'], 8);
      return;
    }
    const r = this.farm.sow(tile, this.ui.tool.id);
    if (r.ok) {
      this.burst(tile, 0, ['#8a5733', '#5f3a20'], 5);
      if (r.rests) this.warn(`It bears fruit in ${SEASONS[crop(this.ui.tool.id).seasons[0]].toLowerCase()}`);
    }
    else this.warn(r.reason);
  }

  /** Looks after what grows: weeds go first, then whoever is thirsty gets water. */
  private tendAt(at: Point): void {
    const tile = this.tileAt(at), { farm } = this;
    if (tile === undefined) return;
    const { x, y } = closeTilePos(tile), top = this.toScreen(x + CTILE / 2, y);
    if (farm.hasWeed(tile)) {
      farm.weed(tile);
      this.splash(x + CTILE / 2, y + CTILE - 6, ['#ffd23a', '#8fae2e', '#7a4b2c'], 10);
      this.ui.float(top.x, top.y, itemIcon('compost'), '+1');
      return;
    }
    if (!farm.isThirsty(tile)) return;
    for (const i of farm.waterFrom(tile)) {
      if (!farm.isThirsty(i)) continue;
      const { x, y } = closeTilePos(i), at = this.toScreen(x + CTILE / 2, y), saved = growMs(crop(farm.state.tiles[i]!.crop)) * WATER.saves * (1 + farm.more('can'));
      if (!farm.water(i).ok) return this.warn('The can is empty. Fill it at the pump.');
      this.pouring = this.time.now + 240;
      this.splash(x + CTILE / 2, y + CTILE - 12, ['#a9e2ea', '#5db6d3', '#ffffff'], 14);
      this.ui.float(at.x, at.y, clockIcon(), `-${duration(saved)}`);
    }
  }

  private canTexture(level: number): string {
    const metal = this.farm.metal('can'), key = `c-can${metal}-${level}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawCan(level, metal));
    return key;
  }

  private fill(): void {
    const from = this.farm.state.can, r = this.farm.fillCan();
    if (r.ok) this.filling = { at: this.time.now, from };
  }

  /** One swing of a tool, standing at a point. */
  private swing(tool: HeldTool & GearId, x: number, y: number): void {
    if (this.calm.matches) return;
    const metal = this.farm.metal(tool), held = heldTool(tool, METAL[metal]), look = `c-${tool}${metal}`;
    if (!this.textures.exists(look)) this.textures.addCanvas(look, held.el);
    const img = this.add.image(x, y, look).setOrigin((held.x + 0.5) / held.el.width, 1).setDepth(8002).setRotation(0.75);
    this.tweens.add({ targets: img, rotation: -0.55, duration: 85, ease: 'Quad.in', onComplete: () => this.tweens.add({ targets: img, rotation: 0.1, alpha: 0, delay: 70, duration: 130, onComplete: () => img.destroy() }) });
  }

  /** Where a giant pumpkin stands: over four tiles. */
  private giantSpot(tiles: readonly number[]): Point {
    const { x, y } = closeTilePos(tiles[0]);
    return { x: x + CTILE + CPLOT.tileGapX / 2, y: y + CTILE * 2 + CPLOT.tileGapY - 3 };
  }

  /** The tiles of a giant pumpkin at a point. It is round, and covers the gaps between them as well. */
  private giantOn(p: Point): readonly number[] | undefined {
    const [a, , b] = this.tilesInReach(), giant = this.farm.giantAt(a) ?? this.farm.giantAt(b);
    if (!giant) return undefined;
    const { x, y } = this.giantSpot(giant.tiles);
    return ((p.x - x) / 34) ** 2 + ((p.y - y + 26) / 30) ** 2 < 1 ? giant.tiles : undefined;
  }

  /** A stroke of the axe. The last one opens the pumpkin. */
  private open(tiles: readonly number[]): void {
    const { farm, ui } = this, key = `giant${tiles[0]}`, n = (this.hits.get(key) ?? 0) + 1, { x, y } = this.giantSpot(tiles), last = n >= farm.giantHits;
    this.swing('axe', x + 27, y - 12);
    this.splash(x + 7, y - 36, PULP, last ? 30 : 10);
    if (!last) {
      this.hits.set(key, n);
      ui.sound.play('thud');
      const img = this.giants[Math.floor(tiles[0] / TILES_PER_PLOT)];
      if (img && !this.calm.matches) this.tweens.add({ targets: img, scaleX: { from: 1.03, to: 1 }, scaleY: { from: 0.97, to: 1 }, duration: 110 });
      return;
    }
    const r = farm.openGiant(tiles[0]);
    if (!r.ok) return ui.toast(r.reason);
    this.hits.delete(key);
    for (const i of tiles) this.burst(i, 0, ['#5fae3c', ...PULP], 10);
    const top = this.toScreen(x, y - 50);
    ui.float(top.x, top.y, cropIcon(crop('pumpkin')), `+${r.amount}`);
    ui.showGiant(r.kg, r.record);
  }

  /** Reaches for the crow. */
  private grab(at: Point): void {
    const r = this.crow.grab();
    if (!r) return;
    this.splash(at.x, at.y, ['#3a3946', '#5c5b6c', '#23222b'], 12);
    const top = this.toScreen(at.x, at.y - 14);
    this.ui.float(top.x, top.y, r.gems ? this.ui.gem : itemIcon('feathers'), `+${r.gems || r.feathers}`);
  }

  /** A swing at something that stands on new land. The last one clears it away. */
  private hack(tile: number, kind: WildKind): void {
    const key = `wild${tile}`, n = (this.hits.get(key) ?? 0) + 1, { x, y } = closeTilePos(tile), tool = CLEARS[kind];
    if (tool) this.swing(tool, x + CTILE - 1, y + CTILE + 1);
    const last = n >= WILD[kind].hits;
    this.splash(x + CTILE / 2, y + CTILE - 12, CHIPS[kind], last ? 18 : 8);
    if (!last) {
      this.hits.set(key, n);
      this.ui.sound.play(kind === 'rock' ? 'pickaxe' : kind === 'stump' ? 'chop-hit' : 'cut');
      const img = this.things[tile], at = x - FRAME.x;
      if (!this.calm.matches) this.tweens.add({ targets: img, x: { from: at + 1, to: at }, duration: 50, repeat: 2 });
      return;
    }
    this.hits.delete(key);
    const r = this.farm.clear(tile);
    if (!r.ok) return;
    const top = this.toScreen(x + CTILE / 2, y);
    this.ui.float(top.x, top.y, itemIcon(r.id), `+${r.n}`);
  }

  private sweepAt(at: Point): void {
    const s = this.stroke;
    if (s?.kind !== 'sweep') return;
    if (s.tool === 'golden') {
      const tile = this.tileAt(at) ?? this.partAt(at)?.tile;
      const ripe = tile === undefined ? undefined : this.left(tile);
      if (tile === undefined || !ripe) return;
      for (const k of ripe.parts) this.burst(tile, k, [ripe.crop.color, '#5fae3c'], 4);
      this.ui.sound.play('cut');
      const r = this.farm.harvest(tile);
      if (r.ok) this.celebrate(tile, r);
      else this.warn(r.reason);
      return;
    }
    const hit = this.partAt(at);
    if (hit && HARVEST[crop(this.farm.state.tiles[hit.tile]!.crop).plant].tool === s.tool) this.take(hit.tile, hit.part);
  }

  /** One click by hand. Some plants need more than one. */
  private strike(tile: number, part: number, c: Crop): void {
    const key = `${tile}-${part}-${this.farm.state.tiles[tile]!.at}`;
    const n = (this.hits.get(key) ?? 0) + 1;
    if (n < HARVEST[c.plant].hits) {
      this.hits.set(key, n);
      this.ui.sound.play('chop-hit');
      this.burst(tile, part, ['#d9f5a0', c.color], 4);
      const img = this.parts[tile][part];
      this.tweens.add({ targets: img, x: img.x + 1, duration: 45, yoyo: true, repeat: 1 });
      return;
    }
    this.hits.delete(key);
    this.take(tile, part);
  }

  private take(tile: number, part: number): void {
    const c = crop(this.farm.state.tiles[tile]!.crop);
    const r = this.farm.pick(tile, part);
    if (!r.ok) return this.warn(r.reason);
    this.burst(tile, part, [c.color, '#5fae3c', c.color]);
    if (r.harvest) this.celebrate(tile, r.harvest);
  }

  private celebrate(tile: number, r: Harvest): void {
    const { x, y } = closeTilePos(tile);
    const at = this.toScreen(x + CTILE / 2, y);
    this.ui.float(at.x, at.y, cropIcon(r.crop), `+${r.amount}`);
  }

  /** Small bits flying off a part. */
  private burst(tile: number, part: number, colors: string[], n = 9): void {
    const { x, y } = closeTilePos(tile);
    const t = this.farm.state.tiles[tile];
    const s = t ? spotsOf(crop(t.crop))[part] : undefined;
    this.splash(x + (s ? s.x + s.w / 2 : CTILE / 2), y + (s ? s.y + s.h / 2 : CTILE - 8), colors, n);
  }

  private splash(cx: number, cy: number, colors: string[], n: number): void {
    if (this.calm.matches) return;
    for (let k = 0; k < n; k++) {
      const bit = this.add.rectangle(cx, cy, k % 3 ? 1 : 2, 1, Phaser.Display.Color.HexStringToColor(colors[k % colors.length]).color).setDepth(8000);
      this.tweens.add({ targets: bit, x: cx + Phaser.Math.Between(-16, 16), duration: 420, ease: 'Quad.out' });
      this.tweens.add({ targets: bit, y: cy - Phaser.Math.Between(4, 14), duration: 170, ease: 'Quad.out', onComplete: () => this.tweens.add({ targets: bit, y: cy + 14, alpha: 0, duration: 280, ease: 'Quad.in', onComplete: () => bit.destroy() }) });
    }
  }

  private trail(a: Point, b: Point, tool: SweepTool): void {
    if (this.calm.matches) return;
    const line = this.add.rectangle(b.x, b.y, Math.max(4, Math.hypot(b.x - a.x, b.y - a.y)), tool === 'golden' ? 4 : 2, tool === 'golden' ? 0xffe066 : 0xffffff, 0.8)
      .setOrigin(1, 0.5).setRotation(Math.atan2(b.y - a.y, b.x - a.x)).setDepth(8001);
    this.tweens.add({ targets: line, alpha: 0, scaleY: 0, duration: 180, onComplete: () => line.destroy() });
  }

  // ---- drawing

  /** Trees outside wear the colours of the season, everything else always looks the same. */
  private texture(c: Crop, layer: Layer, sway: number, outside = false): string {
    const season = outside && c.plant === 'tree' && typeof layer === 'string' && this.season! >= 2 ? this.season : undefined;
    const key = `c-${c.id}-${layer}-${sway}${season ?? ''}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, dress(drawCloseup(c, layer, sway), season));
    return key;
  }

  /** Meadow, soil and greenhouse, drawn again when the season or the greenhouse changes. */
  private dressGround(): void {
    const beds = this.farm.state.buildings.greenhouse, { season } = this.farm;
    const look = `${season ?? 'x'}-${beds}`;
    if (look === this.look) return;
    this.season = season;
    const fresh = (image: Phaser.GameObjects.Image, key: string, paint: () => HTMLCanvasElement): void => {
      const old = image.texture.key;
      if (old === key) return;
      this.textures.addCanvas(key, paint());
      image.setTexture(key);
      if (old.startsWith('c-')) this.textures.remove(old);
    };
    fresh(this.meadow, `c-meadow-${season ?? 'x'}`, () => dress(drawCloseMeadow(), season));
    fresh(this.glass, `c-glass-${look}`, () => drawGlassRoom(beds, season));
    this.look = look;
  }

  /** The ground of a tile outside: soil, or tall grass where nobody has cleared it yet. */
  private ground(i: number, kind: WildKind | null): string {
    if (isGlassPlot(Math.floor(i / TILES_PER_PLOT))) return 'c-bed';
    const key = kind ? `c-grass${i % 3}-${this.season ?? 'x'}` : `c-soil-${this.season ?? 'x'}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, dress(kind ? drawWildGround(i % 3) : drawCloseSoil(), this.season));
    return key;
  }

  private thing(i: number, kind: WildKind): string {
    const n = this.hits.get(`wild${i}`) ?? 0, key = `c-${kind}${i % 2}-${n}-${this.season ?? 'x'}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, dress(drawWildThing(kind, n, i % 2), this.season));
    return key;
  }

  update(time: number, delta: number): void {
    if (!ownsPlot(this.farm.state, this.plot)) {
      this.ui.leave(); // another save was loaded
      return;
    }
    this.dressGround();
    const inside = isGlassPlot(this.plot);
    if (inside) this.drift.update(time, undefined);
    else this.drift.update(time, this.season, this.farm.weather);
    this.drawPlants(time);
    this.drawGiants();
    this.crow.update(this.ui.busy ? 0 : delta);
    this.drawWater(time);
    const next = this.farm.nextPlot;
    this.wild.setVisible(next !== undefined && !inside);
    if (next === undefined || inside) this.sign.clear();
    else {
      const { x, y } = closePlotPos(next);
      const v = (next * 5) % 3, key = `c-wild${v}-${this.season ?? 'x'}`;
      if (!this.textures.exists(key)) this.textures.addCanvas(key, dress(drawCloseWild(v), this.season));
      this.wild.setTexture(key).setPosition(x, y);
      this.sign.update(this.toScreen(x + CPLOT.w / 2, y + CPLOT.h / 2));
    }
    for (const dir of Object.keys(this.arrows) as Dir[]) this.arrows[dir].hidden = this.neighbour(dir) === undefined;
    this.drawHover();
    this.drawGuide();
    const hour = hourAt(this.farm.now());
    this.ui.setClock(clockText(hour));
    this.light.setFillStyle(tintAt(hour));
  }

  private drawPlants(time: number): void {
    const { state } = this.farm;
    const view = this.cameras.main.worldView;
    const pull = this.stroke?.kind === 'pull' ? this.stroke : undefined;
    const lifted = pull && this.mouse ? Phaser.Math.Clamp(Math.round(pull.from - this.toWorld(this.mouse.x, this.mouse.y).y), 0, PULL) : 0;
    const target = this.mouse && !this.stroke && this.ui.tool.type !== 'shovel' ? this.partAt(this.toWorld(this.mouse.x, this.mouse.y)) : undefined;

    for (let i = 0; i < TILE_COUNT; i++) {
      const pos = closeTilePos(i);
      const near = pos.x < view.right + 10 && pos.x + CTILE > view.x - 10 && pos.y < view.bottom + 40 && pos.y + CTILE > view.y - 10;
      const owned = near && this.farm.ownsTile(i);
      const t = owned ? state.tiles[i] : null, kind = owned ? state.wild[i] : null;
      this.soil[i].setVisible(owned).setTint(t?.meal ? 0xffe9b8 : 0xffffff);
      if (owned) this.soil[i].setTexture(this.ground(i, kind));
      this.dust[i].setVisible(t?.meal === true);
      // Water dries up when the plant gets to its next phase.
      const watered = !!t && this.farm.progress(t) < 1 && !!((t.wet ?? 0) & (1 << this.farm.phase(t)));
      this.wet[i].setVisible(watered || t?.rich === true || (owned && !t && state.rich.includes(i))).setTexture(watered ? 'c-wet' : 'c-rich');
      const weed = owned && this.farm.hasWeed(i), swept = kind && this.mouse && !this.stroke && this.tileAt(this.toWorld(this.mouse.x, this.mouse.y)) === i;
      this.things[i].setVisible(weed || !!kind).setTint(swept ? 0xffffff : 0xf4f0ea);
      if (weed || kind) this.things[i].setTexture(kind ? this.thing(i, kind) : `c-weed${this.calm.matches ? 0 : Math.sin(time / 600 + i) > 0.4 ? 1 : 0}`).setY(pos.y - FRAME.y - (swept ? 1 : 0));
      const body = this.bodies[i], giant = !!t && this.farm.giantAt(i) !== undefined;
      body.setVisible(t !== null && !giant);
      if (!t || giant) {
        for (const p of this.parts[i]) p.setVisible(false);
        continue;
      }
      const c = crop(t.crop);
      const rule = HARVEST[c.plant];
      const progress = this.farm.progress(t);
      const ripe = progress >= 1;
      const sway = this.calm.matches ? 0 : Math.sin(time / 700 + pos.x * 0.05 + pos.y * 0.03) > 0.3 ? 1 : 0;
      const layer: Layer = ripe ? 'base' : t.regrow || progress >= 0.7 ? 'grown' : progress >= 0.3 ? 'young' : 'sprout';
      const inSoil = FRAME.y + SOIL_LINE + 1;
      body.setTexture(this.texture(c, layer, ripe ? 0 : sway, !isGlassPlot(Math.floor(i / TILES_PER_PLOT))));
      // Bulbs and roots stay hidden in the ground until they are pulled out.
      body.setCrop(0, 0, FRAME.w, rule.action === 'pull' && !ripe && layer !== 'sprout' ? inSoil + 2 : FRAME.h);
      const left = ripe ? this.left(i)!.parts : [];
      this.parts[i].forEach((img, k) => {
        img.setVisible(left.includes(k));
        if (!img.visible) return;
        const hot = target?.tile === i && target.part === k;
        const up = pull?.tile === i && pull.part === k ? lifted : hot ? 1 : 0;
        img.setTexture(this.texture(c, k, sway));
        img.y = pos.y - FRAME.y - up;
        img.setCrop(0, 0, FRAME.w, rule.action === 'pull' ? inSoil + up : FRAME.h);
        img.setTint(hot ? 0xffffff : 0xf4f0ea);
      });
    }
  }

  /** One picture for every plot is enough: there is no room for two of them. */
  private drawGiants(): void {
    const view = this.cameras.main.worldView, { farm } = this;
    for (let p = 0; p < TILE_COUNT / TILES_PER_PLOT; p++) {
      const pos = closePlotPos(p), near = pos.x < view.right && pos.x + CPLOT.w > view.x && pos.y < view.bottom + 20 && pos.y + CPLOT.h > view.y;
      const giant = near ? farm.giantAt(p * TILES_PER_PLOT) ?? farm.giantAt(p * TILES_PER_PLOT + 2) : undefined;
      if (!giant) { this.giants[p]?.setVisible(false); continue; }
      const n = this.hits.get(`giant${giant.tiles[0]}`) ?? 0, key = `c-giant${n}-${farm.giantHits}`, { x, y } = this.giantSpot(giant.tiles);
      if (!this.textures.exists(key)) this.textures.addCanvas(key, drawGiant(n / farm.giantHits));
      (this.giants[p] ??= this.add.image(0, 0, key).setOrigin(GIANT_PIC.x / GIANT_PIC.w, GIANT_PIC.base / GIANT_PIC.h)).setTexture(key).setPosition(x, y).setDepth(10 + closeTilePos(giant.tiles[3]).y).setVisible(true);
    }
  }

  /** The pumps, the can and a drop above everyone who is thirsty. */
  private drawWater(time: number): void {
    const { farm } = this, view = this.cameras.main.worldView, still = this.calm.matches;
    const thirsty = this.tilesInReach().filter((i) => farm.isThirsty(i));
    this.drops.forEach((d, k) => {
      const i = this.plot * TILES_PER_PLOT + k, { x, y } = closeTilePos(i);
      d.setVisible(thirsty.includes(i) && farm.state.can > 0).setPosition(x + 12, y - 11 + (still ? 0 : Math.round(Math.sin(time / 260 + k) * 1.3)));
    });
    const since = this.filling ? time - this.filling.at : 1e9, busy = since < 700;
    if (!busy) this.filling = undefined;
    this.pumps.forEach((p, k) => {
      const at = this.pumpAt(k);
      p.setVisible(ownsPlot(farm.state, k) && at.x > view.x - 30 && at.x < view.right + 30 && at.y > view.y && at.y < view.bottom + 40)
        .setPosition(at.x, at.y).setDepth(10 + at.y).setTexture(k === this.plot && busy && Math.floor(since / 120) % 2 ? 'c-pump1' : 'c-pump0');
    });
    // The can stands below the spout, or goes where the hand goes.
    const rest = this.pumpAt(this.plot), held = this.stroke?.kind === 'tend' && this.mouse && !busy ? this.toWorld(this.mouse.x, this.mouse.y) : undefined;
    // A better can holds more, but its window has six rows as well.
    const part = farm.state.can / farm.canHolds, level = this.filling ? Math.min(part, this.filling.from / farm.canHolds + since / 600) : part;
    this.can.setVisible(true).setTexture(this.canTexture(Math.ceil(Math.min(1, level) * WATER.can)));
    if (held) this.can.setPosition(Math.round(held.x) - 2, Math.round(held.y) - (TOUCH ? 20 : 8)).setDepth(8100).setRotation(this.pouring > time ? -0.42 : 0);
    else this.can.setPosition(rest.x - 19, rest.y - 17).setDepth(11 + rest.y).setRotation(0);
    this.stream.setVisible(busy).setPosition(rest.x - 5, rest.y - 16).setDepth(12 + rest.y).setSize(2, 6);
    // An empty can points to the pump.
    if (thirsty.length && !farm.state.can && !held) this.drops[0].setVisible(true).setPosition(rest.x - 11, rest.y - 34 + (still ? 0 : Math.round(Math.sin(time / 160) * 2.5)));
  }

  private drawHover(): void {
    const { mouse, farm, ui } = this;
    this.hover.setVisible(false);
    const show = (id: CursorId | 'default'): void => { this.game.canvas.style.cursor = id === 'default' ? 'default' : cursor(id); };
    if (!mouse || ui.busy) {
      ui.hideTip();
      return show('default');
    }
    if (this.stroke) {
      ui.hideTip();
      if (this.stroke.kind === 'sweep') show(this.stroke.tool);
      else if (this.stroke.kind === 'pull' || this.stroke.kind === 'walk' || this.stroke.kind === 'tear') show('grab');
      else if (this.stroke.kind === 'tend') this.game.canvas.style.cursor = 'none';
      return;
    }
    const at = this.toWorld(mouse.x, mouse.y);
    const tile = this.tileAt(at);
    const hit = this.partAt(at);
    const t = tile === undefined ? null : farm.state.tiles[tile];
    const thing = tile === undefined ? null : farm.state.wild[tile];
    const drill = ui.drill && tile !== undefined && !t && !thing;
    if (this.crow.on(at, this.plot)) {
      ui.hideTip();
      return show('hand');
    }
    const giant = this.giantOn(at);
    if (giant) {
      // The name would only be in the way once the axe is in it.
      if (TOUCH || this.hits.has(`giant${giant[0]}`)) ui.hideTip();
      else ui.showNameTip(mouse.x, mouse.y, 'Giant pumpkin');
      return show('axe');
    }
    if (tile !== undefined) {
      // The seed drill marks the whole field it is going to sow.
      const { x, y } = drill ? closePlotPos(this.plot) : closeTilePos(tile);
      this.hover.setPosition(x, y).setSize(drill ? CPLOT.w : CTILE, drill ? CPLOT.h : CTILE).setVisible(true);
    }
    if (t && farm.progress(t) < 1) ui.showPlantTip(mouse.x, mouse.y, t);
    else ui.hideTip();
    if (thing) return show(CLEARS[thing] === 'axe' ? 'axe' : CLEARS[thing] ? 'pickaxe' : 'grab');
    if (ui.tool.type === 'shovel' && tile !== undefined) return show('shovel');
    if (hit) {
      const c = crop(farm.state.tiles[hit.tile]!.crop);
      return show(this.toolFor(c) ?? (HARVEST[c.plant].action === 'pull' ? 'grab' : 'hand'));
    }
    if (ui.tool.type === 'meal' && t && !t.meal && farm.progress(t) < 1) return show('hand');
    if (tile !== undefined && farm.hasWeed(tile)) return show('grab');
    if (tile !== undefined ? farm.isThirsty(tile) : this.onPump(at)) return show('can');
    if (ui.tool.type === 'meal') return show('default');
    show(drill ? 'drill' : tile !== undefined && !t ? 'hand' : 'default');
  }

  /** A hand shows how to sow, how to look after plants and new land, and every new harvest gesture once. */
  private drawGuide(): void {
    const { farm, ui } = this;
    if (ui.busy || this.stroke) return ui.guide();
    const tiles = this.tilesInReach();
    if (!farm.state.stats.sown && ui.tool.type === 'seed') {
      const a = closeTilePos(tiles[0]), b = closeTilePos(tiles[2]);
      const from = ui.seedPoint(), mid = this.toScreen(a.x + CTILE / 2, a.y + CTILE / 2), to = this.toScreen(b.x + CTILE / 2, b.y + CTILE / 2);
      return ui.guide(from && { kind: 'sow', ...from, via: mid, to });
    }
    for (const tile of tiles) {
      const ripe = this.left(tile);
      if (!ripe) continue;
      const { action } = HARVEST[ripe.crop.plant];
      if (farm.state.learned.includes(action) || this.toolFor(ripe.crop)) continue;
      const { x, y } = closeTilePos(tile), s = spotsOf(ripe.crop)[ripe.parts[0]];
      const at = this.toScreen(x + s.x + s.w / 2, y + s.y + s.h / 2);
      return ui.guide(action === 'pull' ? { kind: 'pull', ...at, to: { x: at.x, y: at.y - PULL * zoomOf(this.cameras.main) } } : { kind: 'tap', ...at });
    }
    const { learned, can } = farm.state, giant = learned.includes('giant') ? undefined : farm.giantAt(tiles[0]) ?? farm.giantAt(tiles[2]), crow = learned.includes('crow') ? undefined : this.crow.spot(this.plot);
    if (giant) { const { x, y } = this.giantSpot(giant.tiles); return ui.guide({ kind: 'tap', ...this.toScreen(x + 6, y - 26) }); }
    // Only while it does not look.
    if (crow) return ui.guide(crow.off ? { kind: 'tap', ...this.toScreen(crow.x, crow.y) } : undefined);
    const middle = (tile: number): Point => { const { x, y } = closeTilePos(tile); return this.toScreen(x + CTILE / 2, y + CTILE / 2); };
    const weed = tiles.find((i) => farm.hasWeed(i)), thirsty = tiles.filter((i) => farm.isThirsty(i)), thing = tiles.find((i) => farm.state.wild[i]);
    if (weed !== undefined && !learned.includes('weed')) return ui.guide({ kind: 'tap', ...middle(weed) });
    const pump = this.pumpAt(this.plot), spout = this.toScreen(pump.x - 5, pump.y - 10);
    if (thirsty.length && !can && !learned.includes('fill')) return ui.guide({ kind: 'tap', ...spout });
    if (thirsty.length && can && !learned.includes('water')) return ui.guide({ kind: 'sow', ...spout, via: middle(thirsty.at(-1)!), to: middle(thirsty[0]) });
    if (thing !== undefined && !learned.includes('clear')) return ui.guide(farm.state.wild[thing] === 'bush' ? { kind: 'pull', ...middle(thing), to: { x: middle(thing).x, y: middle(thing).y - TEAR * 2 * zoomOf(this.cameras.main) } } : { kind: 'tap', ...middle(thing) });
    ui.guide();
  }
}
