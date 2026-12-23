import * as Phaser from 'phaser';
import {
  CPLOT, CTILE, FRAME, GLASS, SOIL_LINE, closePlotPos, closeTilePos, drawCloseMeadow, drawBoneDust, drawCloseSoil, drawCloseWild, drawCloseup, drawGlassRoom,
  spotsOf, type Layer,
} from '../art/closeup';
import { cursor, type CursorId } from '../art/cursors';
import { cropIcon } from '../art/icons';
import { dress } from '../art/seasons';
import { GLASS_PLOTS, PLOT_COLS, PLOT_COUNT, PLOT_ROWS, TILES_PER_PLOT, TILE_COUNT, isGlassPlot } from '../core/balance';
import { crop, type Crop } from '../core/crops';
import type { Game, Harvest } from '../core/game';
import { HARVEST, type SweepTool } from '../core/harvest';
import { SEASONS, type Season } from '../core/seasons';
import { ownsPlot } from '../core/state';
import { TOUCH, h } from '../ui/dom';
import type { Ui } from '../ui/ui';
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

type Stroke =
  | { kind: 'sow'; last: Point; warned: boolean }
  | { kind: 'sweep'; tool: SweepTool; last: Point; warned: boolean }
  | { kind: 'pull'; tile: number; part: number; from: number }
  | { kind: 'walk'; start: Point };

/** Standing in the field: six big tiles, worked by hand. */
export class FieldScene extends Phaser.Scene {
  plot = 0;
  private soil: Phaser.GameObjects.Image[] = [];
  /** Bone meal on the ground. */
  private dust: Phaser.GameObjects.Image[] = [];
  private wild!: Phaser.GameObjects.Image;
  private meadow!: Phaser.GameObjects.Image;
  private glass!: Phaser.GameObjects.Image;
  private look = '';
  private season: Season | undefined;
  private drift!: Drift;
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
    this.meadow = this.add.image(0, 0, '__DEFAULT').setOrigin(0);
    this.glass = this.add.image(GLASS.x, GLASS.y, '__DEFAULT').setOrigin(0);
    this.wild = this.add.image(0, 0, '__DEFAULT').setOrigin(0);
    this.drift = new Drift(this, 8900, this.calm);
    for (let i = 0; i < TILE_COUNT; i++) {
      const { x, y } = closeTilePos(i);
      this.soil.push(this.add.image(x - 1, y - 1, 'c-bed').setOrigin(0));
      this.dust.push(this.add.image(x - 1, y - 1, 'c-dust').setOrigin(0).setVisible(false));
      const layer = (depth: number): Phaser.GameObjects.Image =>
        this.add.image(x - FRAME.x, y - FRAME.y, '__DEFAULT').setOrigin(0).setDepth(10 + y + depth).setVisible(false);
      this.bodies.push(layer(0));
      this.parts.push(Array.from({ length: MAX_PARTS }, (_, k) => layer(0.1 + k * 0.01)));
    }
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

  private left(i: number): { crop: Crop; parts: number[] } | undefined {
    const t = this.farm.state.tiles[i];
    if (!t || !this.farm.isRipe(i)) return undefined;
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
    } else if (tile !== undefined && (this.ui.tool.type === 'meal' ? t : !t)) {
      this.stroke = { kind: 'sow', last: at, warned: false };
      this.sowAt(at);
    } else if (tile === undefined) this.stroke = { kind: 'walk', start: spot(p) };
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
  private along(s: Extract<Stroke, { last: Point }>, to: Point): void {
    const from = s.last;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3));
    for (let k = 1; k <= steps; k++) {
      const at = { x: from.x + ((to.x - from.x) * k) / steps, y: from.y + ((to.y - from.y) * k) / steps };
      if (s.kind === 'sow') this.sowAt(at);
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
      const r = this.farm.fertilize(tile);
      if (r.ok) this.burst(tile, 0, ['#fff4e0', '#e8dfca'], 10);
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
    if (this.calm.matches) return;
    const { x, y } = closeTilePos(tile);
    const t = this.farm.state.tiles[tile];
    const s = t ? spotsOf(crop(t.crop))[part] : undefined;
    const cx = x + (s ? s.x + s.w / 2 : CTILE / 2), cy = y + (s ? s.y + s.h / 2 : CTILE - 8);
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
    const soil = `c-soil-${season ?? 'x'}`;
    if (!this.textures.exists(soil)) this.textures.addCanvas(soil, dress(drawCloseSoil(), season));
    this.soil.forEach((s, i) => { if (!isGlassPlot(Math.floor(i / TILES_PER_PLOT))) s.setTexture(soil); });
    this.look = look;
  }

  update(time: number): void {
    if (!ownsPlot(this.farm.state, this.plot)) {
      this.ui.leave(); // another save was loaded
      return;
    }
    this.dressGround();
    const inside = isGlassPlot(this.plot);
    this.drift.update(time, inside ? undefined : this.season);
    this.drawPlants(time);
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
      this.soil[i].setVisible(owned).setTint(owned && state.tiles[i]?.meal ? 0xffe9b8 : 0xffffff);
      this.dust[i].setVisible(owned && state.tiles[i]?.meal === true);
      const t = owned ? state.tiles[i] : null;
      const body = this.bodies[i];
      body.setVisible(t !== null);
      if (!t) {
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
      else if (this.stroke.kind === 'pull' || this.stroke.kind === 'walk') show('grab');
      return;
    }
    const at = this.toWorld(mouse.x, mouse.y);
    const tile = this.tileAt(at);
    const hit = this.partAt(at);
    const t = tile === undefined ? null : farm.state.tiles[tile];
    const drill = ui.drill && tile !== undefined && !t;
    if (tile !== undefined) {
      // The seed drill marks the whole field it is going to sow.
      const { x, y } = drill ? closePlotPos(this.plot) : closeTilePos(tile);
      this.hover.setPosition(x, y).setSize(drill ? CPLOT.w : CTILE, drill ? CPLOT.h : CTILE).setVisible(true);
    }
    if (t && farm.progress(t) < 1) ui.showPlantTip(mouse.x, mouse.y, crop(t.crop), farm.progress(t), farm.msLeft(t), farm.isResting(t));
    else ui.hideTip();
    if (ui.tool.type === 'shovel' && tile !== undefined) return show('shovel');
    if (hit) {
      const c = crop(farm.state.tiles[hit.tile]!.crop);
      return show(this.toolFor(c) ?? (HARVEST[c.plant].action === 'pull' ? 'grab' : 'hand'));
    }
    if (ui.tool.type === 'meal') return show(t && !t.meal && farm.progress(t) < 1 ? 'hand' : 'default');
    show(drill ? 'drill' : tile !== undefined && !t ? 'hand' : 'default');
  }

  /** A hand shows how to sow, and every new harvest gesture once. */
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
    ui.guide();
  }
}
