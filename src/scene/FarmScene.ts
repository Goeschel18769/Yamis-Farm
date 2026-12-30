import * as Phaser from 'phaser';
import { BASE, SPRITE, drawBoard, drawBuilding, drawScaffold, type Building } from '../art/buildings';
import { SMALL, drawSmall } from '../art/animals';
import { BOARD, GROUND, MEADOW, PEN_IDS, PLOT, SITES, TILE, WORLD, plotAt, plotPos, tilePos } from '../art/layout';
import { PLANT_H, PLANT_W, STAGES, drawPlant } from '../art/plants';
import { dress, snowed } from '../art/seasons';
import { MINE_BOX, PIT, PIT_BOX, POND, WOODS, basins, drawPit, drawSignpost, drawSoil, drawWild, drawWildTile, drawWorld, pondSize, viewAt } from '../art/world';
import { ORDERS_AT, PLOT_COUNT, START_PLOT, TILES_PER_PLOT, UPGRADES, type BuildingId } from '../core/balance';
import { isPenId, pen, sizeOf, type PenId } from '../core/animals';
import { STATIONS } from '../core/recipes';
import { crop } from '../core/crops';
import type { Game } from '../core/game';
import { hasBoard } from '../core/orders';
import type { Season } from '../core/seasons';
import { isOrder } from '../core/state';
import { duration, h } from '../ui/dom';
import type { Guide, PitId, Ui } from '../ui/ui';
import { Around } from './Around';
import { Drift } from './Drift';
import { clockText, hourAt, isDark, tintAt } from './daylight';
import { PlotSign } from './PlotSign';
import { spot, crisp, screenSize, setZoom, toScreen, toWorld, zoomOf, type Point } from './screen';

/** Tiles under the open sky. Those in the greenhouse only show inside. */
const OUTSIDE = PLOT_COUNT * TILES_PER_PLOT;
const IDS = Object.keys(SITES) as BuildingId[];

interface Site {
  art: Building;
  open: Building;
  image: Phaser.GameObjects.Image;
  outline: Phaser.GameObjects.Image;
  scaffold: Phaser.GameObjects.Image;
  /** Shows the time left while building, or an arrow when an upgrade can start. */
  badge: HTMLElement;
}

/** A small animal strolling over its pasture. */
interface Walker {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Stands still until then. */
  rest: number;
}

/** The farm from above. Only a preview: click a place to step inside. */
export class FarmScene extends Phaser.Scene {
  private plants: Phaser.GameObjects.Image[] = [];
  private soil: Phaser.GameObjects.Image[] = [];
  private wild!: Phaser.GameObjects.Image;
  private ground!: Phaser.GameObjects.Image;
  private groundKey = '';
  private sites = {} as Record<BuildingId, Site>;
  private board!: Phaser.GameObjects.Image;
  private signpost!: Phaser.GameObjects.Image;
  private pit!: Phaser.GameObjects.Image;
  private boardBadge = h('div', { className: 'badge site' });
  private drift!: Drift;
  private around!: Around;
  private season: Season | undefined;
  private badges: (HTMLElement | undefined)[] = [];
  private walkers = {} as Record<PenId, Walker[]>;
  private bees: Phaser.GameObjects.Rectangle[] = [];
  private sign: PlotSign;
  private hover!: Phaser.GameObjects.Rectangle;
  private light!: Phaser.GameObjects.Rectangle;
  private glow: Phaser.GameObjects.Rectangle[] = [];
  private waves: Phaser.GameObjects.Rectangle[] = [];
  private smoke: Phaser.GameObjects.Rectangle[] = [];
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>;
  private pan: { x: number; y: number; moved: boolean } | undefined;
  /** Two fingers: how far apart they are, and their middle. */
  private pinch: { far: number; mid: Point } | undefined;
  /** The farm glides on for a moment after a swipe, in CSS pixels per second. */
  private glide: Point = { x: 0, y: 0 };
  private mouse: Point | undefined;
  /** The zoom the player chose. Until then the farm picks one that fits. */
  private zoom: number | undefined;
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private farm: Game, private ui: Ui, private overlay: HTMLElement) {
    super('farm');
    this.sign = new PlotSign(farm, ui, overlay);
  }

  create(): void {
    this.ground = this.add.image(0, 0, '__DEFAULT').setOrigin(0);
    this.wild = this.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(1);
    for (let i = 0; i < OUTSIDE; i++) {
      const { x, y } = tilePos(i);
      this.soil.push(this.add.image(x, y, '__DEFAULT').setOrigin(0).setDepth(1));
      this.plants.push(this.add.image(x + TILE / 2, y + TILE, '__DEFAULT').setOrigin(0.5, 1).setDepth(10 + y).setVisible(false));
    }
    for (const id of IDS) {
      const at = (depth: number): Phaser.GameObjects.Image => this.add.image(SITES[id].x - SPRITE.w / 2, SITES[id].y - BASE, '__DEFAULT').setOrigin(0).setDepth(depth).setVisible(false);
      this.sites[id] = { art: undefined!, open: undefined!, image: at(6), outline: at(5), scaffold: at(7), badge: h('div', { className: 'badge site' }) };
    }
    this.board = this.add.image(BOARD.x - 17, BOARD.y - 35, '__DEFAULT').setOrigin(0).setDepth(6).setVisible(false);
    this.signpost = this.add.image(WOODS.x - 14, WOODS.y - 28, '__DEFAULT').setOrigin(0).setDepth(6).setVisible(false);
    this.pit = this.add.image(PIT.x - 52, PIT.y - 56, '__DEFAULT').setOrigin(0).setDepth(4).setVisible(false);
    this.drift = new Drift(this, 940, this.calm);
    this.around = new Around(this, this.farm, this.ui, this.calm);
    for (const id of PEN_IDS) this.walkers[id] = [];
    for (let i = 0; i < 14; i++) this.bees.push(this.add.rectangle(0, 0, 1, 1, i % 3 ? 0xffd84a : 0x2b190f).setDepth(8).setVisible(false));
    this.hover = this.add.rectangle(0, 0, PLOT.w, PLOT.h).setOrigin(0).setStrokeStyle(1, 0xfff4d6).setDepth(8).setVisible(false);
    for (let i = 0; i < 22; i++) this.waves.push(this.add.rectangle(0, 0, 3 + (i % 4) * 2, 1, [0x7fcbe0, 0xa9e2ea, 0x2a76a3][i % 3]).setOrigin(0).setDepth(1));
    for (let i = 0; i < 10; i++) this.smoke.push(this.add.rectangle(0, 0, 3, 3, 0xe8e4df).setDepth(900));
    this.light = this.add.rectangle(0, 0, WORLD.w, WORLD.h, 0xffffff).setOrigin(0).setDepth(950).setBlendMode(Phaser.BlendModes.MULTIPLY);

    this.rebuild();
    this.fit();
    this.scale.on('resize', () => this.fit());
    this.cameras.main.centerOn(this.farm.level < 2 ? SITES.oak.x : 344, GROUND + (this.farm.level < 2 ? 12 : 40));

    this.keys = this.input.keyboard!.addKeys({ up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', w: 'W', a: 'A', s: 'S', d: 'D' }, false) as typeof this.keys;
    this.input.addPointer(1);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.mouse = spot(p);
      this.glide = { x: 0, y: 0 };
      // A second finger zooms. Nothing opens after that.
      if (this.fingers.length > 1) this.pinch = this.spread();
      else this.pan = { ...spot(p), moved: false };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.on('gameout', () => { this.mouse = undefined; });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.onWheel(p, dy));
    this.events.on('sleep', () => {
      this.sign.clear();
      this.badges.forEach((b) => b?.remove());
      for (const id of IDS) this.sites[id].badge.remove();
      this.boardBadge.remove();
      this.around.clear();
      this.badges = [];
      this.pan = this.pinch = this.mouse = undefined;
      this.glide = { x: 0, y: 0 };
      this.ui.hideTip();
      this.ui.guide();
    });
  }

  /** Draws land and buildings again when a level has changed. */
  private rebuild(): void {
    const { season, level: farmLevel } = this.farm, { buildings, paint } = this.farm.state;
    const key = `world-${season ?? 'x'}-${IDS.map((id) => `${buildings[id]}.${paint[id] ?? 0}`).join('-')}`;
    if (key === this.groundKey) return;
    const old = this.groundKey;
    this.season = season;
    this.textures.addCanvas(key, drawWorld(farmLevel, buildings, season));
    this.ground.setTexture(key);
    if (old) this.textures.remove(old);
    this.groundKey = key;
    this.glow.forEach((g) => g.destroy());
    this.glow = [];
    for (const id of IDS) {
      const s = this.sites[id], level = buildings[id];
      s.art = drawBuilding(id, level, false, paint[id]);
      s.open = drawBuilding(id, level, true, paint[id]);
      for (const w of s.art.windows) this.glow.push(this.add.rectangle(SITES[id].x + w.x, SITES[id].y + w.y, w.w, w.h, 0xffd873, 0.85).setOrigin(0).setDepth(951));
      const { box } = s.art;
      const frame = `scaffold-${box.w}-${box.h}`;
      if (!this.textures.exists(frame)) this.textures.addCanvas(frame, drawScaffold(box.w, box.h));
      s.scaffold.setTexture(frame).setPosition(SITES[id].x + box.x - 4, SITES[id].y + box.y - 2);
    }
    const pond = pondSize(this.farm.level);
    const rnd = new Phaser.Math.RandomDataGenerator(['pond']);
    this.waves.forEach((w, i) => {
      w.setVisible(pond !== undefined && i < pond.rx / 2);
      if (!pond) return;
      const a = rnd.frac() * 6.3, d = Math.sqrt(rnd.frac()) * 0.72;
      w.setPosition(Math.round(POND.x + Math.cos(a) * d * pond.rx - 3), Math.round(POND.y + Math.sin(a) * d * pond.ry)).setData('t', rnd.frac() * 6);
    });
    const view = viewAt(this.farm.level);
    this.cameras.main.setBounds(view.x, view.y, view.w, view.h);
    this.fit();
  }

  /** A piece of the ground in the colours of the season. */
  private dressed(name: string, paint: () => HTMLCanvasElement): string {
    const key = `${name}-${this.season ?? 'x'}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, dress(paint(), this.season));
    return key;
  }

  private texture(id: BuildingId, kind: 'art' | 'open' | 'line'): string {
    const winter = this.season === 3, s = this.sites[id];
    // Only the oak has leaves to turn.
    const look = id === 'oak' && this.season === 2 ? 'autumn' : winter && kind !== 'line' ? 'winter' : '';
    const key = `${id}-${this.farm.state.buildings[id]}.${this.farm.state.paint[id] ?? 0}-${kind}${look}`;
    if (this.textures.exists(key)) return key;
    let el = kind === 'line' ? s.open.outline : s[kind].el;
    if (look && kind !== 'line' && id === 'oak') el = dress(el, this.season);
    this.textures.addCanvas(key, look === 'winter' ? snowed(el, BASE) : el);
    return key;
  }

  // ---- camera

  /** The land always fills the window. */
  private get minZoom(): number {
    const view = viewAt(this.farm.level), { w, h } = screenSize();
    return crisp(Math.max(w / view.w, h / view.h), Math.ceil);
  }

  private get homeZoom(): number {
    // With the first pasture and the order board the farm gets wider, so the camera steps back once.
    const wide = this.farm.level >= 2, { w, h } = screenSize();
    if (Math.min(w, h) < 520) return Math.max(this.minZoom, crisp(Math.min(1.5, h / 230)));
    return Math.max(this.minZoom, 2, Math.round(Math.min(w / (wide ? 560 : 420), h / (wide ? 320 : 250))));
  }

  /** Whole dots for every pixel keep the picture sharp. */
  private fit(): void {
    if (this.zoom !== undefined) this.zoom = Phaser.Math.Clamp(this.zoom, this.minZoom, this.homeZoom + 3);
    setZoom(this.cameras.main, this.zoom ?? this.homeZoom);
  }

  /** Changes the zoom and keeps one point of the farm where it is on the screen. */
  private zoomTo(zoom: number, x: number, y: number, to = { x, y }): void {
    const cam = this.cameras.main;
    cam.preRender();
    const before = this.toWorld(x, y);
    this.zoom = zoom;
    this.fit();
    cam.preRender();
    const after = this.toWorld(to.x, to.y);
    cam.setScroll(cam.scrollX + before.x - after.x, cam.scrollY + before.y - after.y);
  }

  private onWheel(p: Phaser.Input.Pointer, dy: number): void {
    if (!dy) return;
    const now = zoomOf(this.cameras.main);
    this.zoomTo(dy < 0 ? Math.floor(now + 1) : Math.ceil(now - 1), spot(p).x, spot(p).y);
  }

  private get fingers(): Phaser.Input.Pointer[] {
    return [this.input.pointer1, this.input.pointer2].filter((p) => p?.isDown);
  }

  private spread(): { far: number; mid: Point } {
    const [a, b] = this.fingers.map(spot);
    return { far: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }

  private toWorld(x: number, y: number): Point {
    return toWorld(this.cameras.main, x, y);
  }

  private toScreen(x: number, y: number): Point {
    return toScreen(this.cameras.main, x, y);
  }

  // ---- mouse

  /** Most places show up once the farm level allows to build there. The saw is there before the shed. */
  private isOpen(id: BuildingId): boolean {
    return this.farm.state.buildings[id] > 0 || this.farm.level >= UPGRADES[id][0].farm || (id === 'toolshed' && this.farm.hasWoods);
  }

  /** The street into the woods, with its sign. */
  private onWoods(x: number, y: number): boolean {
    return this.farm.hasWoods && x < WOODS.x + 20 && y > WOODS.y - 38 && y < WOODS.y + 24;
  }

  /** The hill behind the barn, or the door in it. */
  private pitAt(x: number, y: number): PitId | undefined {
    const inside = (b: typeof PIT_BOX): boolean => x >= PIT.x + b.x && x < PIT.x + b.x + b.w && y >= PIT.y + b.y && y < PIT.y + b.y + b.h;
    return !this.farm.hasQuarry || !inside(PIT_BOX) ? undefined : this.farm.hasMine && inside(MINE_BOX) ? 'mine' : 'quarry';
  }

  private onBoard(x: number, y: number): boolean {
    return hasBoard(this.farm.level) && x >= BOARD.x - 16 && x < BOARD.x + 15 && y >= BOARD.y - 33 && y < BOARD.y + 1;
  }

  private siteAt(x: number, y: number): BuildingId | undefined {
    return IDS.find((id) => {
      const { box } = this.sites[id].art;
      const a = x - SITES[id].x, b = y - SITES[id].y;
      // A pen includes its pasture.
      if (isPenId(id) && this.farm.state.buildings[id] && a >= MEADOW.x && a < MEADOW.x + MEADOW.w && b >= 0 && b < MEADOW.h) return true;
      // The jetty is reached by the whole pond, and by the fish ponds next to it.
      if (id === 'jetty' && this.isOpen(id) && this.onPond(x, y)) return true;
      return this.isOpen(id) && a >= box.x && a < box.x + box.w && b >= box.y && b < box.y + box.h;
    });
  }

  private onPond(x: number, y: number): boolean {
    const size = pondSize(this.farm.level);
    if (size && ((x - POND.x) / size.rx) ** 2 + ((y - POND.y) / size.ry) ** 2 < 1.1) return true;
    return basins(this.farm.tankCount).some(([a, b]) => x >= a && x < a + 18 && y >= b && y < b + 10);
  }

  private onMove(p: Phaser.Input.Pointer): void {
    this.mouse = spot(p);
    if (this.pinch) {
      if (this.fingers.length < 2) return;
      const now = this.spread(), { far, mid } = this.pinch;
      this.zoomTo(zoomOf(this.cameras.main) * (now.far / far), mid.x, mid.y, now.mid);
      this.pinch = now;
      return;
    }
    if (!this.pan) return;
    if (!p.isDown) { this.pan = undefined; return; }
    const { x, y } = spot(p), dx = x - this.pan.x, dy = y - this.pan.y;
    if (!this.pan.moved && Math.hypot(dx, dy) < (p.wasTouch ? 10 : 5)) return;
    const cam = this.cameras.main, z = zoomOf(cam), ms = Math.max(8, p.event.timeStamp - this.panned);
    this.panned = p.event.timeStamp;
    if (this.pan.moved && p.wasTouch) this.glide = { x: Phaser.Math.Linear(this.glide.x, (dx / ms) * 1000, 0.5), y: Phaser.Math.Linear(this.glide.y, (dy / ms) * 1000, 0.5) };
    cam.setScroll(cam.scrollX - dx / z, cam.scrollY - dy / z);
    this.pan = { x, y, moved: true };
  }

  private panned = 0;

  private onUp(p: Phaser.Input.Pointer): void {
    const clicked = this.pan && !this.pan.moved && !this.pinch;
    // A finger that is gone points at nothing.
    if (p.wasTouch) this.mouse = undefined;
    // Holding still at the end stops the farm.
    if (p.event.timeStamp - this.panned > 80) this.glide = { x: 0, y: 0 };
    if (this.pinch) {
      // Back to a sharp zoom once the last finger is up.
      if (!this.fingers.length) {
        const { mid } = this.pinch;
        this.pinch = undefined;
        this.zoomTo(crisp(zoomOf(this.cameras.main), Math.round), mid.x, mid.y);
      }
      this.pan = undefined;
      this.glide = { x: 0, y: 0 };
      return;
    }
    this.pan = undefined;
    if (!clicked) return;
    const { x, y } = this.toWorld(spot(p).x, spot(p).y);
    const site = this.siteAt(x, y), pit = this.pitAt(x, y), thing = this.around.thingAt(x, y);
    const plot = plotAt(x, y);
    if (thing) this.around.open(thing, (a, b) => this.toScreen(a, b));
    else if (this.onBoard(x, y)) this.ui.openOrders();
    else if (this.onWoods(x, y)) this.ui.enterWoods();
    else if (site) this.ui.openBuilding(site);
    else if (pit) this.ui.enterPit(pit);
    else if (plot !== undefined && this.farm.state.plots[plot]) this.ui.enterField(plot);
    else if (plot !== undefined && plot === this.farm.nextPlot) this.ui.buyLand();
  }

  // ---- drawing

  private plantTexture(id: string, stage: number): string {
    const key = `${id}-${stage}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawPlant(crop(id), stage));
    return key;
  }

  update(time: number, delta: number): void {
    this.rebuild();
    this.moveCamera(delta);
    this.drawField(time);
    const next = this.farm.nextPlot;
    this.sign.update(next === undefined ? undefined : this.plotCenter(next));
    this.drawAnimals(time, delta);
    this.drawBadges();
    this.drawHover(time, delta);
    this.drawGuide();
    this.drawAmbience(time);
    this.drift.update(time, this.season, this.farm.weather);
  }

  private plotCenter(p: number): { x: number; y: number } {
    const { x, y } = plotPos(p);
    return this.toScreen(x + PLOT.w / 2, y + PLOT.h / 2);
  }

  private moveCamera(delta: number): void {
    const cam = this.cameras.main;
    if (!this.ui.busy) {
      const k = this.keys;
      const dx = +(k.right.isDown || k.d.isDown) - +(k.left.isDown || k.a.isDown);
      const dy = +(k.down.isDown || k.s.isDown) - +(k.up.isDown || k.w.isDown);
      if (dx || dy) cam.setScroll(cam.scrollX + dx * delta * 0.2, cam.scrollY + dy * delta * 0.2);
    }
    const { glide } = this, slow = Math.exp(-delta / 260);
    if (!this.pan && !this.calm.matches && Math.hypot(glide.x, glide.y) > 12) {
      cam.setScroll(cam.scrollX - (glide.x * delta) / 1000 / zoomOf(cam), cam.scrollY - (glide.y * delta) / 1000 / zoomOf(cam));
      this.glide = { x: glide.x * slow, y: glide.y * slow };
    }
    // Phaser only clamps while drawing. Store the clamped value, so panning back reacts at once.
    cam.scrollX = cam.clampX(cam.scrollX);
    cam.scrollY = cam.clampY(cam.scrollY);
  }

  private drawField(time: number): void {
    const { state, nextPlot } = this.farm;
    this.wild.setVisible(nextPlot !== undefined);
    if (nextPlot !== undefined) this.wild.setTexture(this.dressed(`wild${(nextPlot * 5) % 3}`, () => drawWild((nextPlot * 5) % 3))).setSize(PLOT.w, PLOT.h).setPosition(plotPos(nextPlot).x, plotPos(nextPlot).y);
    for (let i = 0; i < OUTSIDE; i++) {
      const kind = state.wild[i], v = i % 3;
      this.soil[i].setVisible(this.farm.ownsTile(i)).setTexture(kind ? this.dressed(`${kind}${v}`, () => drawWildTile(kind, v)) : this.dressed('soil', drawSoil));
      const t = state.tiles[i], img = this.plants[i];
      img.setVisible(t !== null && !this.farm.giantAt(i));
      if (!t) continue;
      const progress = this.farm.progress(t);
      const stage = progress >= 1 ? STAGES - 1 : t.regrow ? 2 : Math.floor(progress * (STAGES - 1));
      const key = this.plantTexture(t.crop, stage);
      if (img.texture.key !== key) img.setTexture(key).setSize(PLANT_W, PLANT_H);
      // Ripe plants bounce a little so they stand out.
      img.setScale(1, stage === STAGES - 1 && !this.calm.matches ? 1 + Math.max(0, Math.sin(time / 260 + i * 0.7)) * 0.07 : 1);
    }
  }

  /** The herds stroll about: a few steps, a rest, a few steps. */
  private drawAnimals(time: number, delta: number): void {
    for (const id of PEN_IDS) {
      const { animals } = this.farm.state.pens[id], list = this.walkers[id];
      const left = SITES[id].x + MEADOW.x + 9, top = SITES[id].y + 8, w = MEADOW.w - 18, h = MEADOW.h - 16;
      const spot = (): { x: number; y: number } => ({ x: left + Math.random() * w, y: top + Math.random() * h });
      const count = id === 'hives' ? 0 : animals.length;
      while (list.length > count) list.pop()!.img.destroy();
      while (list.length < count) {
        const { x, y } = spot();
        list.push({ img: this.add.image(x, y, '__DEFAULT').setOrigin(0.5, 1), x, y, tx: x, ty: y, rest: time + Math.random() * 6000 });
      }
      list.forEach((a, i) => {
        const dx = a.tx - a.x, dy = a.ty - a.y, far = Math.hypot(dx, dy), step = (delta / 1000) * (id === 'coop' ? 11 : 7);
        const walking = far > 0.5 && !this.calm.matches;
        if (walking) {
          a.x += (dx / far) * Math.min(step, far);
          a.y += (dy / far) * Math.min(step, far);
          a.rest = time + 1500 + Math.random() * 7000;
        } else if (time > a.rest) {
          const to = spot();
          a.tx = to.x;
          a.ty = to.y;
        }
        const animal = animals[i], young = sizeOf(pen(id), animal.meals) === 'young';
        const key = `small-${id}-${animal.look}-${young}-${walking ? Math.floor(time / 200 + i) % 2 : 0}`;
        if (!this.textures.exists(key)) this.textures.addCanvas(key, drawSmall(id, animal.look, young, +key.at(-1)!));
        a.img.setTexture(key).setSize(SMALL.w, SMALL.h).setOrigin(0.5, 1).setPosition(Math.round(a.x), Math.round(a.y)).setDepth(7 + (a.y - SITES[id].y) / 100);
        if (walking) a.img.setFlipX(dx > 0);
      });
    }
    const bees = this.farm.state.pens.hives.animals.length;
    this.bees.forEach((b, i) => {
      b.setVisible(bees > 0 && i < bees * 3 && !this.calm.matches);
      const t = time / 900 + i * 2.3;
      b.setPosition(Math.round(SITES.hives.x + Math.sin(t) * 26 + Math.sin(t * 2.7) * 6), Math.round(SITES.hives.y + 8 + Math.cos(t * 1.4) * 12));
    });
  }

  private tilesOf(plot: number): number[] {
    return Array.from({ length: TILES_PER_PLOT }, (_, k) => plot * TILES_PER_PLOT + k);
  }

  private place(el: HTMLElement, x: number, y: number, up = 70): void {
    if (!el.isConnected) this.overlay.append(el);
    const at = this.toScreen(x, y);
    el.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -${up}%)`;
  }

  private drawBadges(): void {
    for (let p = 0; p < PLOT_COUNT; p++) {
      const ripe = this.farm.state.plots[p] ? this.tilesOf(p).filter((i) => this.farm.isRipe(i)).length : 0;
      if (!ripe) {
        this.badges[p]?.remove();
        this.badges[p] = undefined;
        continue;
      }
      const badge = (this.badges[p] ??= h('div', { className: 'badge' }));
      const text = `${ripe} ripe`;
      if (badge.textContent !== text) badge.textContent = text;
      const { x, y } = plotPos(p);
      this.place(badge, x + PLOT.w / 2, y + PLOT.h);
    }
    for (const id of IDS) {
      const { badge, art } = this.sites[id];
      const build = this.farm.buildOf(id);
      const herd = isPenId(id) ? this.farm.state.pens[id].animals : [];
      const tanks = id === 'jetty' ? this.farm.state.tanks.slice(0, this.farm.tankCount).map((_, i) => this.farm.tankStatus(i)).filter((s) => s !== 'empty') : [];
      const water = id === 'jetty' ? tanks.filter((s) => s === 'ready').length + this.farm.state.traps.filter((t) => t.done <= this.farm.now()).length : 0;
      const beds = id === 'greenhouse' ? this.farm.state.tiles.filter((_, i) => i >= OUTSIDE && this.farm.isRipe(i)).length : 0;
      const dishes = build ? 0 : water + beds + herd.filter((a) => this.farm.status(a) === 'ready').length
        + STATIONS.filter((s) => s.at === id).reduce((n, s) => n + this.farm.state.kitchen[s.id].jobs.filter((j) => j.done <= this.farm.now()).length, 0);
      const hungry = !build && !dishes && ((herd.length > 0 && herd.every((a) => this.farm.status(a) === 'hungry')) || (tanks.length > 0 && tanks.every((s) => s === 'hungry')));
      const full = !build && (id === 'silo' || id === 'barn') && this.farm.isFull(id);
      const ready = !build && !dishes && !hungry && !full && this.isOpen(id) && this.farm.blocker(id) === undefined;
      if (!build && !ready && !dishes && !hungry && !full) {
        badge.remove();
        continue;
      }
      const text = build ? duration(Math.max(0, build.done - this.farm.now())) : dishes ? `${dishes} ${beds ? 'ripe' : 'ready'}` : full ? 'Full' : hungry ? 'Hungry' : '';
      if (badge.textContent !== text) badge.textContent = text;
      badge.classList.toggle('ready', ready);
      this.place(badge, SITES[id].x, SITES[id].y + art.box.y - (ready ? 3 : 1), 100);
    }
  }

  /** The notes on the board, and how many orders can be delivered. */
  private drawBoard(hot: boolean): void {
    const { farm } = this, open = hasBoard(farm.level);
    this.board.setVisible(open);
    const ready = open ? farm.ordersReady : 0, presents = open ? farm.state.presents : 0;
    if (!open) return this.boardBadge.remove();
    const notes = Math.min(ORDERS_AT.at(-1)!, farm.state.orders.filter(isOrder).length);
    const key = `board-${notes}-${hot}-${this.season === 3}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, this.season === 3 ? snowed(drawBoard(notes, hot), 33) : drawBoard(notes, hot));
    this.board.setTexture(key).setY(BOARD.y - 35 - (hot && !this.calm.matches ? 2 : 0));
    if (!ready && !presents) return this.boardBadge.remove();
    const text = presents ? 'Present' : `${ready} ready`;
    if (this.boardBadge.textContent !== text) this.boardBadge.textContent = text;
    this.place(this.boardBadge, BOARD.x - 1, BOARD.y - 35, 100);
  }

  private signTexture(hot: boolean): string {
    const key = `signpost-${hot}-${this.season === 3}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, this.season === 3 ? snowed(drawSignpost(hot), 26) : drawSignpost(hot));
    return key;
  }

  private pitTexture(hot: PitId | undefined): string {
    const mine = this.farm.hasMine, key = this.dressed(`pit-${mine}-${hot ?? ''}`, () => drawPit(mine, hot));
    if (this.season !== 3) return key;
    if (!this.textures.exists(`${key}-snow`)) this.textures.addCanvas(`${key}-snow`, snowed(this.textures.get(key).getSourceImage() as HTMLCanvasElement, 56));
    return `${key}-snow`;
  }

  private drawHover(time: number, delta: number): void {
    const { mouse, farm, ui } = this;
    const idle = !mouse || ui.busy || this.pinch !== undefined || this.pan?.moved;
    const at = mouse && this.toWorld(mouse.x, mouse.y);
    const thing = idle || !at ? undefined : this.around.thingAt(at.x, at.y);
    this.around.update(time, delta, thing, (el, x, y, up) => this.place(el, x, y, up));
    const board = !idle && !thing && at !== undefined && this.onBoard(at.x, at.y);
    this.drawBoard(board);
    const woods = !idle && !thing && !board && at !== undefined && this.onWoods(at.x, at.y);
    this.signpost.setVisible(farm.hasWoods).setY(WOODS.y - 28 - (woods && !this.calm.matches ? 2 : 0));
    if (farm.hasWoods) this.signpost.setTexture(this.signTexture(woods));
    const site = idle || !at || thing || board || woods ? undefined : this.siteAt(at.x, at.y), pit = idle || !at || thing || site ? undefined : this.pitAt(at.x, at.y);
    this.pit.setVisible(farm.hasQuarry);
    if (farm.hasQuarry) this.pit.setTexture(this.pitTexture(pit));
    for (const id of IDS) {
      const s = this.sites[id], open = this.isOpen(id), hot = id === site;
      const up = hot && !this.calm.matches ? 2 : 0;
      // The awning swings, doors stay open.
      const swing = id !== 'market' || this.calm.matches || Math.floor(time / 260) % 2 === 0;
      s.image.setVisible(open).setY(SITES[id].y - BASE - up);
      s.outline.setVisible(open && hot).setY(SITES[id].y - BASE - up);
      s.scaffold.setVisible(farm.buildOf(id) !== undefined);
      if (!open) continue;
      s.image.setTexture(this.texture(id, hot && swing ? 'open' : 'art'));
      if (hot) s.outline.setTexture(this.texture(id, 'line'));
    }

    this.hover.setVisible(false);
    if (idle || !at) {
      ui.hideTip();
      this.game.canvas.style.cursor = this.pan?.moved ? 'grabbing' : 'default';
      return;
    }
    const plot = plotAt(at.x, at.y);
    let cursor = 'pointer';
    if (thing) ui.showNameTip(mouse.x, mouse.y, this.around.name(thing));
    else if (board) ui.showNameTip(mouse.x, mouse.y, 'Orders');
    else if (woods) { const n = farm.lying; ui.showNameTip(mouse.x, mouse.y, n ? `Woods, ${n} ${n > 1 ? 'things' : 'thing'} to pick up` : 'Woods'); }
    else if (site) ui.showBuildingTip(mouse.x, mouse.y, site);
    else if (pit) ui.showNameTip(mouse.x, mouse.y, pit === 'mine' ? 'Mine' : 'Quarry');
    else if (plot !== undefined && (farm.state.plots[plot] || plot === farm.nextPlot)) {
      const pos = plotPos(plot);
      this.hover.setPosition(pos.x, pos.y).setVisible(true);
      if (farm.state.plots[plot]) ui.showPlotTip(mouse.x, mouse.y, this.tilesOf(plot));
      else ui.hideTip();
    } else {
      ui.hideTip();
      cursor = 'grab';
    }
    this.game.canvas.style.cursor = cursor;
  }

  /** A hand shows the first steps, without words. */
  private drawGuide(): void {
    const { stats } = this.farm.state;
    const { farm, ui } = this;
    if (ui.busy || this.pan) return ui.guide();
    const ripe = farm.state.tiles.findIndex((_, i) => farm.isRipe(i));
    const roof = (id: BuildingId): Guide => this.showWay(this.toScreen(SITES[id].x, SITES[id].y + this.sites[id].art.box.y / 2));
    if (!stats.sown) ui.guide(this.showWay(this.plotCenter(START_PLOT)));
    else if (!stats.harvested) ui.guide(ripe < 0 ? undefined : this.showWay(this.plotCenter(Math.floor(ripe / TILES_PER_PLOT))));
    else if (!stats.earned) ui.guide(farm.stored('silo') > 12 ? roof('market') : undefined);
    else if (!stats.cooked) ui.guide(farm.amount('wheat') > 1 ? roof('farmhouse') : undefined);
    else if (farm.level === 1 && farm.blocker('oak') === undefined) ui.guide(roof('oak'));
    else if (farm.hasWoods && !farm.state.counts.felled) ui.guide(this.showWay(this.toScreen(WOODS.x, WOODS.y - 14)));
    else if (farm.puppy) ui.guide(this.showWay(this.toScreen(this.around.spot('dog').x, this.around.spot('dog').y)));
    else if (farm.hasQuarry && !farm.state.counts.dug) ui.guide(this.showWay(this.toScreen(PIT.x - 20, PIT.y - 22)));
    else if (farm.hasMine && !farm.state.mine.depth) ui.guide(this.showWay(this.toScreen(PIT.x + MINE_BOX.x + MINE_BOX.w / 2, PIT.y - 10)));
    else ui.guide();
  }

  /** Points at a place, or shows which way to push the farm until it comes into sight. */
  private showWay(at: Point): Guide {
    const { w, h } = screenSize(), { top } = this.ui.space;
    const dx = Phaser.Math.Clamp(at.x, 12, w - 40) - at.x, dy = Phaser.Math.Clamp(at.y, top, h - 50) - at.y, far = Math.hypot(dx, dy);
    if (far < 1) return { kind: 'tap', ...at };
    const k = Math.min(w, h) * 0.2 / far, x = w / 2, y = h * 0.6;
    return { kind: 'pull', x: x - dx * k, y: y - dy * k, to: { x: x + dx * k, y: y + dy * k } };
  }

  private drawAmbience(time: number): void {
    const hour = hourAt(this.farm.now());
    this.ui.setClock(clockText(hour));
    this.light.setFillStyle(tintAt(hour));
    for (const g of this.glow) g.setVisible(isDark(hour));
    if (this.calm.matches) return this.smoke.forEach((s) => s.setVisible(false));
    for (const w of this.waves) w.setAlpha(0.45 + 0.45 * Math.sin(time / 900 + ((w.getData('t') as number | undefined) ?? 0)));
    // The farmhouse always smokes, the workshop only while there is a fire in it.
    const fire = this.farm.benchLeft('kiln') + this.farm.benchLeft('forge') > 0;
    this.smoke.forEach((s, i) => {
      const t = (time / 4200 + (i % 5) / 5) % 1, id = i < 5 ? 'farmhouse' : 'toolshed', { chimney } = this.sites[id].art;
      s.setVisible(chimney !== undefined && (i < 5 || fire));
      if (chimney) s.setPosition(SITES[id].x + chimney.x + Math.round(Math.sin(t * 5 + i) * 3 + t * 8), GROUND + chimney.y - Math.round(t * 26)).setAlpha(0.75 * (1 - t)).setScale(1 + t);
    });
  }
}
