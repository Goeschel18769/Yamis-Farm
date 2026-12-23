import * as Phaser from 'phaser';
import { cursor } from '../art/cursors';
import { SWIMMER, drawSwimmer } from '../art/fish';
import { bubble, itemIcon } from '../art/icons';
import { dress } from '../art/seasons';
import { BASIN, TFOCUS, TWORLD, basinPos, drawTankGround } from '../art/tanks';
import { MAX_TANKS, TANK, fish } from '../core/fish';
import type { Game } from '../core/game';
import type { Tank } from '../core/state';
import type { Ui } from '../ui/ui';
import { Drift } from './Drift';
import { clockText, hourAt, tintAt } from './daylight';

type Point = { x: number; y: number };
const PER_TANK = TANK.stock + TANK.gives;

/** The fish ponds: stock them, feed them, and sweep the net through them. */
export class TankScene extends Phaser.Scene {
  private ground!: Phaser.GameObjects.Image;
  private drift!: Drift;
  private light!: Phaser.GameObjects.Rectangle;
  private edge!: Phaser.GameObjects.Rectangle;
  /** The two old ones come first, then the young ones. */
  private swimmers: Phaser.GameObjects.Image[][] = [];
  private bubbles: Phaser.GameObjects.Image[] = [];
  private mouse: Point | undefined;
  private sweep: { last: Point; warned: boolean } | undefined;
  /** Young ones already in the net: a bit for each. */
  private taken = new WeakMap<Tank, number>();
  private over: number | undefined;
  /** Dropping other fish into a pond that is taken has to be done twice. */
  private sure: { i: number; id: string } | undefined;
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private farm: Game, private ui: Ui) {
    super('tanks');
  }

  create(): void {
    this.ground = this.add.image(0, 0, '__DEFAULT').setOrigin(0);
    this.edge = this.add.rectangle(0, 0, BASIN.w + 6, BASIN.h + 6).setStrokeStyle(2, 0xffe88a).setDepth(5).setVisible(false);
    for (let i = 0; i < MAX_TANKS; i++) {
      this.swimmers.push(Array.from({ length: PER_TANK }, () => this.add.image(0, 0, '__DEFAULT').setDepth(3).setVisible(false)));
      this.bubbles.push(this.add.image(0, 0, '__DEFAULT').setDepth(20).setVisible(false));
    }
    this.drift = new Drift(this, 99, this.calm);
    this.light = this.add.rectangle(0, 0, TWORLD.w, TWORLD.h, 0xffffff).setOrigin(0).setDepth(100).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.scale.on('resize', () => this.fit());
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.mouse = { x: p.x, y: p.y };
      if (p.rightButtonDown() || p.middleButtonDown() || this.ui.busy) return;
      const at = this.toWorld(p.x, p.y), i = this.tankAt(at);
      if (i !== undefined && this.farm.tankStatus(i) === 'empty') this.ui.toast(`Drag ${TANK.stock} of one kind of fish in here`);
      this.sweep = { last: at, warned: false };
      this.catchAt(at);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.mouse = { x: p.x, y: p.y };
      if (!this.sweep) return;
      if (!p.isDown) { this.sweep = undefined; return; }
      const at = this.toWorld(p.x, p.y), from = this.sweep.last, steps = Math.max(1, Math.ceil(Math.hypot(at.x - from.x, at.y - from.y) / 4));
      for (let k = 1; k <= steps; k++) this.catchAt({ x: from.x + ((at.x - from.x) * k) / steps, y: from.y + ((at.y - from.y) * k) / steps });
      if (this.sweep) this.sweep.last = at;
    });
    this.input.on('pointerup', () => { this.sweep = undefined; });
    this.input.on('gameout', () => { this.mouse = undefined; });
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => { if (!this.ui.busy && e.key === 'Escape') this.ui.leave(); });
    this.events.on('sleep', () => {
      this.sweep = this.mouse = this.over = this.sure = undefined;
      this.ui.hideTip();
      this.ui.guide();
    });
    this.events.on('wake', () => this.arrive());
    this.arrive();
  }

  private arrive(): void {
    this.ui.onDrag = (x, y, what, drop) => this.drag(x, y, what, drop);
    this.fit();
  }

  private fit(): void {
    const cam = this.cameras.main;
    cam.setZoom(Phaser.Math.Clamp(Math.floor(Math.min(this.scale.width / TFOCUS.w, (this.scale.height - 170) / TFOCUS.h)), 2, 10));
    cam.centerOn(TFOCUS.x + TFOCUS.w / 2, TFOCUS.y + TFOCUS.h / 2 + 22 / cam.zoom);
  }

  private toWorld(x: number, y: number): Point {
    const v = this.cameras.main.worldView, z = this.cameras.main.zoom;
    return { x: v.x + x / z, y: v.y + y / z };
  }

  private toScreen(x: number, y: number): Point {
    const v = this.cameras.main.worldView, z = this.cameras.main.zoom;
    return { x: (x - v.x) * z, y: (y - v.y) * z };
  }

  private tankAt(p: Point): number | undefined {
    const n = this.farm.tankCount;
    for (let i = 0; i < n; i++) { const c = basinPos(i, n); if (Math.abs(p.x - c.x) < BASIN.w / 2 + 6 && Math.abs(p.y - c.y) < BASIN.h / 2 + 6) return i; }
    return undefined;
  }

  // ---- hands

  /** `x` below zero means the keyboard did it: corn feeds everyone, fish go into the first empty pond. */
  private drag(x: number, y: number, what: string, drop: boolean): void {
    if (!this.scene.isActive()) return;
    const { farm, ui } = this;
    const at = x < 0 ? Array.from({ length: farm.tankCount }, (_, i) => i).find((i) => what === TANK.feed.id || farm.tankStatus(i) === 'empty') : this.tankAt(this.toWorld(x, y));
    this.over = drop ? undefined : at;
    if (!drop) return;
    if (at === undefined) return x < 0 ? ui.toast('No empty pond') : undefined;
    const c = basinPos(at, farm.tankCount);
    if (what === TANK.feed.id) {
      const r = farm.feedTanks();
      if (!r.ok) return ui.toast(r.reason);
      for (let i = 0; i < farm.tankCount; i++) if (farm.state.tanks[i]?.from === farm.now()) { const p = basinPos(i, farm.tankCount); this.burst(p.x, p.y, ['#ffd84a', '#ffffff']); }
      return this.burst(c.x, c.y, ['#ffd84a', '#ffffff']);
    }
    const old = farm.state.tanks[at];
    if (old && old.fish !== what && (this.sure?.i !== at || this.sure.id !== what)) {
      this.sure = { i: at, id: what };
      return ui.toast(`${fish(old.fish).name} already live here. Drop again to set them free.`);
    }
    this.sure = undefined;
    const r = farm.stockTank(at, what);
    if (!r.ok) return ui.toast(r.reason);
    this.burst(c.x, c.y, ['#ffffff', '#bfe8f2']);
  }

  private left(i: number): number[] {
    const t = this.farm.state.tanks[i];
    if (!t || this.farm.tankStatus(i) !== 'ready') return [];
    return Array.from({ length: TANK.gives }, (_, k) => k).filter((k) => !((this.taken.get(t) ?? 0) & (1 << k)));
  }

  private catchAt(p: Point): void {
    const { farm, ui } = this;
    for (let i = 0; i < farm.tankCount; i++) for (const k of this.left(i)) {
      const f = this.swimmers[i][TANK.stock + k];
      if (Math.abs(f.x - p.x) > 12 || Math.abs(f.y - p.y) > 8) continue;
      const t = farm.state.tanks[i]!;
      if (this.left(i).length === 1) {
        const r = farm.net(i);
        if (!r.ok) {
          if (this.sweep && !this.sweep.warned) { this.sweep.warned = true; ui.toast(r.reason); }
          return;
        }
        this.taken.delete(t);
        const at = this.toScreen(f.x, f.y - 8);
        ui.float(at.x, at.y, itemIcon(r.id), `+${r.n}`);
      } else this.taken.set(t, (this.taken.get(t) ?? 0) | (1 << k));
      this.burst(f.x, f.y, ['#ffffff', '#bfe8f2']);
    }
  }

  private burst(x: number, y: number, colors: string[]): void {
    if (this.calm.matches) return;
    for (let k = 0; k < 10; k++) {
      const bit = this.add.rectangle(x, y, k % 3 ? 1 : 2, k % 2 ? 1 : 2, Phaser.Display.Color.HexStringToColor(colors[k % colors.length]).color).setDepth(30);
      this.tweens.add({ targets: bit, x: x + Phaser.Math.Between(-22, 22), y: y + Phaser.Math.Between(-12, 12), alpha: 0.2, duration: 480, ease: 'Quad.out', onComplete: () => bit.destroy() });
    }
  }

  // ---- drawing

  update(time: number): void {
    const { farm, ui } = this, n = farm.tankCount;
    if (!n) {
      ui.leave(); // another save was loaded
      return;
    }
    const key = `tank-ground-${n}-${farm.season ?? 'x'}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, dress(drawTankGround(n), farm.season));
    this.ground.setTexture(key);
    this.drift.update(time, farm.season);
    this.edge.setVisible(this.over !== undefined);
    if (this.over !== undefined) { const c = basinPos(this.over, n); this.edge.setPosition(c.x, c.y); }
    this.swimmers.forEach((list, i) => this.drawTank(i, list, i < n ? farm.state.tanks[i] : null, time));

    const hour = hourAt(farm.now());
    ui.setClock(clockText(hour));
    this.light.setFillStyle(tintAt(hour));

    const { mouse } = this, at = mouse && !ui.busy ? this.tankAt(this.toWorld(mouse.x, mouse.y)) : undefined;
    if (mouse && at !== undefined && !this.sweep) ui.showTankTip(mouse.x, mouse.y, at);
    else ui.hideTip();
    this.game.canvas.style.cursor = this.sweep || (at !== undefined && farm.tankStatus(at) === 'ready') ? cursor('net') : 'default';
    this.drawGuide(n);
  }

  private drawTank(i: number, list: Phaser.GameObjects.Image[], t: Tank | null, time: number): void {
    const b = this.bubbles[i].setVisible(false);
    if (!t) return void list.forEach((f) => f.setVisible(false));
    const c = basinPos(i, this.farm.tankCount), left = this.left(i), still = this.calm.matches, status = this.farm.tankStatus(i);
    list.forEach((f, k) => {
      const young = k >= TANK.stock;
      f.setVisible(!young || left.includes(k - TANK.stock));
      const T = (still ? 0 : time / (young ? 1500 : 2300)) + k * 2.4 + i * 1.7;
      const x = c.x + Math.sin(T) * (BASIN.w / 2 - 20) * (young ? 0.9 : 0.75), y = c.y + 2 + Math.sin(T * 1.7 + k) * (BASIN.h / 2 - 12);
      const key = `swim-${t.fish}-${still ? 0 : Math.floor(time / 140 + k) % 4}`;
      if (!this.textures.exists(key)) this.textures.addCanvas(key, drawSwimmer(t.fish, +key.at(-1)!));
      f.setTexture(key).setSize(SWIMMER.w, SWIMMER.h).setPosition(Math.round(x), Math.round(y)).setFlipX(Math.cos(T) > 0).setScale(young ? 0.7 : 1);
    });
    if (status !== 'hungry') return;
    const key = 'tank-bubble';
    if (!this.textures.exists(key)) this.textures.addCanvas(key, bubble(TANK.feed.id));
    b.setTexture(key).setPosition(c.x, c.y - 8 + (still ? 0 : Math.round(Math.sin(time / 420 + i)))).setVisible(true);
  }

  private drawGuide(n: number): void {
    const { farm, ui } = this, { learned, tanks } = farm.state;
    if (ui.busy || this.sweep) return ui.guide();
    const to = (i: number): Point => { const c = basinPos(i, n); return this.toScreen(c.x, c.y); };
    const drag = (from: Point, i: number): void => { const b = to(i); ui.guide({ kind: 'sow', ...from, via: { x: (from.x + b.x) / 2, y: (from.y + b.y) / 2 }, to: b }); };
    const list = tanks.slice(0, n), first = ui.barPoint('fish'), corn = ui.barPoint('feed');
    const ready = list.findIndex((_, i) => this.left(i).length > 0);
    if (!learned.includes('net') && ready >= 0) {
      const a = to(ready);
      return ui.guide({ kind: 'sow', x: a.x - 90, y: a.y, via: a, to: { x: a.x + 90, y: a.y + 10 } });
    }
    if (!learned.includes('stock') && first && list.includes(null)) return drag(first, list.indexOf(null));
    const hungry = list.findIndex((_, i) => farm.tankStatus(i) === 'hungry');
    if (!learned.includes('net') && corn && hungry >= 0) return drag(corn, hungry);
    ui.guide();
  }
}
