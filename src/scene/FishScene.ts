import * as Phaser from 'phaser';
import { cursor } from '../art/cursors';
import { FISH_PIC, SWIMMER, drawFish, drawSwimmer } from '../art/fish';
import { itemIcon } from '../art/icons';
import { shade } from '../art/pixel';
import { dress } from '../art/seasons';
import { METAL } from '../art/tools';
import { FAR_Y, HORIZON, JETTY_Y, NEAR_Y, VIEW, drawBuoy, drawFloat, drawHands, drawOrb, drawView } from '../art/water';
import { CLOUD, drawCloud } from '../art/weather';
import { Fight, biteMs, fish, isWaterId, type WaterId } from '../core/fish';
import type { Game } from '../core/game';
import type { Trap } from '../core/state';
import type { Ui } from '../ui/ui';
import { Drift } from './Drift';
import { spot, crisp, screenSize, setZoom, toScreen, toWorld, zoomOf, type Point } from './screen';
import { clockText, hourAt, tintAt } from './daylight';

/** Swinging the rod: once to full power and back. */
const SWING = 1.5;
const FLIGHT = 0.55;
/** Seconds to click once the float dives. */
const DIVE = 1.2;
/** The hand at the rod, and the reel. */
const GRIP = { x: 316, y: 234 };
const SKY = 600;
const MIN_X = 100, MAX_X = 380;
const GAUGE = { x: 356, y: 128, w: 10, h: 84 };
/** What a rod of this metal can do: cast over the marks, keep the line loose for longer, and show what is biting. */
const COPPER = 1, IRON = 2, GOLD = 3;
/** The bubble with the fish in it. */
const BUBBLE = { w: FISH_PIC.w + 8, h: FISH_PIC.h + 6 };

type State =
  | { is: 'idle' }
  | { is: 'swing'; t: number }
  | { is: 'fly'; t: number; from: Point; far: number }
  | { is: 'wait'; t: number; bite: number; far: number; nibble: number }
  | { is: 'dive'; t: number; id: string; grams: number }
  | { is: 'fight'; t: number; id: string; grams: number; fight: Fight; from: Point }
  | { is: 'landed'; t: number };

/** Standing on the jetty: cast, wait for the float to dive, and wind the fish in. */
export class FishScene extends Phaser.Scene {
  private id: WaterId = 'pond';
  private view!: Phaser.GameObjects.Image;
  private drift!: Drift;
  private orb!: Phaser.GameObjects.Image;
  private stars: Phaser.GameObjects.Rectangle[] = [];
  private clouds: Phaser.GameObjects.Image[] = [];
  private glints: Phaser.GameObjects.Rectangle[] = [];
  private shadows: Phaser.GameObjects.Image[] = [];
  private buoys: Phaser.GameObjects.Image[] = [];
  private float!: Phaser.GameObjects.Image;
  /** What is biting, for whoever has a rod that tells. */
  private guest!: Phaser.GameObjects.Image;
  private hands!: Phaser.GameObjects.Image;
  /** Everything on the water that moves with every frame, and the rod in front of it. */
  private under!: Phaser.GameObjects.Graphics;
  private rod!: Phaser.GameObjects.Graphics;
  private gauge!: Phaser.GameObjects.Graphics;
  /** More sky above the picture, for tall windows. */
  private sky!: Phaser.GameObjects.Rectangle;
  private light!: Phaser.GameObjects.Rectangle;
  private dark!: Phaser.GameObjects.Rectangle;
  private now: State = { is: 'idle' };
  /** Where the float is. */
  private at: Point = { x: 240, y: 160 };
  private holding = false;
  private mouse: Point | undefined;
  private dragging: Point | undefined;
  private time0 = 0;
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private farm: Game, private ui: Ui) {
    super('fish');
  }

  create(data: { id: WaterId }): void {
    this.view = this.add.image(0, 0, '__DEFAULT').setOrigin(0);
    this.textures.addCanvas('sun', drawOrb(false));
    this.textures.addCanvas('moon', drawOrb(true));
    this.textures.addCanvas('float', drawFloat());
    this.textures.addCanvas('rod-hands', drawHands());
    for (const k of [0, 1]) this.textures.addCanvas(`buoy${k}`, drawBuoy(k === 1));
    // Dark ones in the daylight, and a faint shine below ground.
    for (const [name, color] of [['shadow', '#0d3346'], ['shine', '#8ff0e6']]) for (let k = 0; k < 4; k++) {
      const el = drawSwimmer('carp', k), c = el.getContext('2d')!;
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = color;
      c.fillRect(0, 0, SWIMMER.w, SWIMMER.h);
      this.textures.addCanvas(`fish-${name}${k}`, el);
    }
    const rnd = new Phaser.Math.RandomDataGenerator(['water']);
    for (let i = 0; i < 46; i++) {
      const y = HORIZON + 4 + rnd.frac() ** 1.4 * (JETTY_Y - HORIZON - 8), w = 3 + (y - HORIZON) / 9;
      this.glints.push(this.add.rectangle(rnd.frac() * VIEW.w, Math.round(y), Math.round(w), 1, 0xffffff).setOrigin(0).setDepth(2).setData('t', rnd.frac() * 7));
    }
    for (let i = 0; i < 4; i++) this.shadows.push(this.add.image(0, 0, 'fish-shadow0').setDepth(1).setAlpha(0.3));
    this.under = this.add.graphics().setDepth(3);
    for (let i = 0; i < 8; i++) this.buoys.push(this.add.image(0, 0, 'buoy0').setOrigin(0.5, 0.85).setVisible(false));
    this.drift = new Drift(this, 499, this.calm);
    this.sky = this.add.rectangle(0, -SKY, VIEW.w, SKY + 1, 0x8fcfee).setOrigin(0);
    this.light = this.add.rectangle(0, -SKY, VIEW.w, SKY + VIEW.h, 0xffffff).setOrigin(0).setDepth(500).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.dark = this.add.rectangle(0, -SKY, VIEW.w, SKY + VIEW.h, 0x0b1638).setOrigin(0).setDepth(501);
    for (let i = 0; i < 140; i++) this.stars.push(this.add.rectangle(Math.round(rnd.frac() * VIEW.w), Math.round(i < 60 ? rnd.frac() * 66 : -rnd.frac() * 130), 1, 1, i % 4 ? 0xffffff : 0xffe9a0).setOrigin(0).setDepth(502).setData('t', rnd.frac() * 7));
    this.orb = this.add.image(0, 0, 'sun').setDepth(503);
    for (const dark of [true, false]) for (let k = 0; k < 3; k++) this.textures.addCanvas(`cloud${k}${dark}`, drawCloud(k, dark));
    for (let i = 0; i < 27; i++) this.clouds.push(this.add.image(0, 0, 'cloud0true').setOrigin(0).setDepth(0.5).setVisible(false));
    this.float = this.add.image(0, 0, 'float').setOrigin(0.5, 0.75).setDepth(600);
    this.rod = this.add.graphics().setDepth(610);
    this.hands = this.add.image(GRIP.x - 14, GRIP.y - 18, 'rod-hands').setOrigin(0).setDepth(611);
    this.gauge = this.add.graphics().setDepth(620);
    this.guest = this.add.image(0, 0, 'float').setDepth(621).setVisible(false);

    this.scale.on('resize', () => this.fit());
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.mouse = spot(p);
      if (!p.rightButtonDown() && !p.middleButtonDown()) this.press();
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.mouse = spot(p);
      if (this.holding && !p.isDown) this.release();
    });
    this.input.on('pointerup', () => this.release());
    this.input.on('pointerupoutside', () => this.release());
    this.input.on('gameout', () => { this.mouse = undefined; });
    this.game.events.on('blur', () => this.release());
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (this.ui.busy) return;
      if (e.key === 'Escape') this.ui.leave();
      else if (e.key === ' ' && !e.repeat && !(e.target as HTMLElement).closest('button')) { this.mouse = undefined; this.press(); }
    });
    this.input.keyboard!.on('keyup', (e: KeyboardEvent) => { if (e.key === ' ') this.release(); });
    this.events.on('sleep', () => {
      this.now = { is: 'idle' };
      this.holding = false;
      this.mouse = this.dragging = undefined;
      this.ui.hideTip();
      this.ui.guide();
      this.ui.clearCatch();
    });
    this.events.on('wake', (_: unknown, d: { id: WaterId }) => this.arrive(d.id));
    this.arrive(data.id);
  }

  /** Also called while the scene is open, when the signpost leads to another water. */
  arrive(id: WaterId): void {
    this.id = id;
    this.now = { is: 'idle' };
    this.holding = false;
    this.ui.clearCatch();
    this.ui.onDrag = (x, y, what, drop) => this.dragTrap(x, y, what, drop);
    this.shadows.forEach((s, i) => s.setPosition(110 + i * 80, 134 + ((i * 23) % 60)).setData('dir', i % 2 ? 1 : -1));
    this.fit();
  }

  /** The picture covers the whole window, with the jetty at the bottom. A tall window sees more sky. */
  private fit(): void {
    const cam = this.cameras.main, { w, h } = screenSize();
    setZoom(cam, crisp(Math.max(w / VIEW.w, Math.min(h / VIEW.h, w / 215)), Math.ceil));
    cam.centerOn(VIEW.w / 2 + (w < h ? 14 : 0), VIEW.h - h / zoomOf(cam) / 2);
  }

  /** How far traps and casts go to both sides. A narrow window shows only the middle, so everything moves in there. */
  private get reach(): { from: number; to: number } {
    const cam = this.cameras.main, w = screenSize().w / zoomOf(cam) / 2, mid = VIEW.w / 2 + (screenSize().w < screenSize().h ? 14 : 0);
    return { from: Math.max(MIN_X, mid - w + 16), to: Math.min(MAX_X, mid + w - 16) };
  }

  private toWorld(x: number, y: number): Point {
    return toWorld(this.cameras.main, x, y);
  }

  private toScreen(x: number, y: number): Point {
    return toScreen(this.cameras.main, x, y);
  }

  // ---- traps

  private trapPos(t: { x: number; y: number }): Point {
    const { from, to } = this.reach;
    return { x: from + t.x * (to - from), y: FAR_Y + 12 + t.y * (NEAR_Y - FAR_Y - 6) };
  }

  private get traps(): Trap[] {
    return this.farm.state.traps.filter((t) => t.water === this.id);
  }

  private trapAt(p: Point): Trap | undefined {
    return this.traps.findLast((t) => { const b = this.trapPos(t); return Math.abs(p.x - b.x) < 11 && p.y > b.y - 23 && p.y < b.y + 6; });
  }

  /** `x` below zero means the keyboard did it: the trap goes to a free spot. */
  private dragTrap(x: number, y: number, what: string, drop: boolean): void {
    if (what !== 'trap' || !this.scene.isActive()) return;
    const n = this.farm.state.traps.length;
    const p = x < 0 ? { x: 130 + ((n * 67) % 220), y: 150 + ((n * 23) % 30) } : this.toWorld(x, y);
    const wet = p.y > HORIZON + 4 && p.y < JETTY_Y - 6;
    this.dragging = drop || !wet ? undefined : p;
    if (!drop || !wet) return;
    const part = (v: number, a: number, b: number): number => Phaser.Math.Clamp((v - a) / (b - a), 0, 1);
    const r = this.farm.setTrap(this.id, part(p.x, this.reach.from, this.reach.to), part(p.y, FAR_Y + 12, NEAR_Y + 6));
    if (!r.ok) return this.ui.toast(r.reason);
    const at = this.trapPos(r.trap);
    this.splash(at.x, at.y, 12);
  }

  private pull(t: Trap): void {
    const at = this.trapPos(t), r = this.farm.pullTrap(t);
    if (!r.ok) return this.ui.toast(r.reason);
    this.splash(at.x, at.y, 14);
    const s = this.toScreen(at.x, at.y - 14);
    r.got.forEach((g, i) => this.ui.float(s.x, s.y - i * 34, itemIcon(g.id), `+${g.n}`));
  }

  // ---- the rod

  private press(): void {
    if (this.ui.busy) return;
    this.ui.clearCatch();
    const p = this.mouse && this.toWorld(this.mouse.x, this.mouse.y);
    const s = this.now;
    if (s.is === 'idle') {
      const trap = p && this.trapAt(p);
      if (trap) return this.pull(trap);
      if (this.farm.room('barn') < 1) return this.ui.toast('Your barn is full');
      this.holding = true;
      this.now = { is: 'swing', t: 0 };
    } else if (s.is === 'wait') {
      // Clicked too early, or tired of waiting.
      this.splash(this.at.x, this.at.y, 5);
      this.now = { is: 'idle' };
    } else if (s.is === 'dive') {
      this.farm.learn('strike');
      this.holding = true;
      this.splash(this.at.x, this.at.y, 14);
      this.ui.sound.play('strike');
      this.now = { is: 'fight', t: 0, id: s.id, grams: s.grams, fight: new Fight(fish(s.id).power, Math.random, { wide: this.farm.wide('rod'), tight: this.metal >= IRON ? 0.75 : 1 }), from: { ...this.at } };
    } else if (s.is === 'fight') this.holding = true;
  }

  private release(): void {
    this.holding = false;
    const s = this.now;
    if (s.is !== 'swing') return;
    const far = this.power(s.t);
    this.at = this.target(far);
    this.now = { is: 'fly', t: 0, from: this.tip(), far };
    this.ui.sound.play('swing');
    this.farm.learn('cast');
  }

  private power(t: number): number {
    const k = (t / SWING) % 1;
    return k < 0.5 ? k * 2 : 2 - k * 2;
  }

  /** Where the float lands with this much power. */
  private target(far: number): Point {
    const aim = this.mouse ? this.toWorld(this.mouse.x, this.mouse.y).x : 240;
    return { x: Phaser.Math.Clamp(aim, this.reach.from, this.reach.to), y: NEAR_Y - far * (NEAR_Y - FAR_Y + (this.metal >= COPPER ? 9 : 0)) };
  }

  /** What the rod is made of. */
  private get metal(): number {
    return this.farm.metal('rod');
  }

  private texture(id: string): string {
    const key = `fish-${id}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawFish(id));
    return key;
  }

  /** The end of the rod. It leans to where the mouse is, back for a cast, and down to a fighting fish. */
  private tip(): Point {
    const s = this.now, aim = this.mouse ? Phaser.Math.Clamp(this.toWorld(this.mouse.x, this.mouse.y).x, this.reach.from, this.reach.to) : 240;
    if (s.is === 'swing') { const k = Math.min(1, s.t / 0.25) * (0.5 + this.power(s.t) / 2); return { x: 276 + k * 64, y: 132 - k * 26 }; }
    if (s.is === 'fly') { const k = Math.min(1, s.t / 0.18); return { x: 340 - k * 88, y: 106 + k * 30 }; }
    if (s.is === 'fight') { const k = s.fight.tension; return { x: 268 + (this.at.x - 268) * (0.1 + k * 0.16), y: 126 + k * 26 }; }
    if (s.is === 'dive') return { x: 266 + (this.at.x - 266) * 0.12, y: 142 };
    return { x: 266 + (aim - 240) * 0.12, y: 130 + (this.calm.matches ? 0 : Math.sin(this.time0 / 900)) };
  }

  private step(dt: number): void {
    const s = this.now;
    if (s.is === 'idle') return;
    s.t += dt;
    if (s.is === 'fly' && s.t >= FLIGHT) {
      this.splash(this.at.x, this.at.y, 8);
      this.ui.sound.play('plop');
      this.now = { is: 'wait', t: 0, bite: biteMs(this.ui.hasBait) / 1000, far: s.far, nibble: 1 + Math.random() * 1.5 };
    } else if (s.is === 'wait' && s.t >= s.bite) {
      const r = this.farm.bite(this.id, s.far, this.ui.hasBait);
      if (!r.ok) {
        this.ui.toast(r.reason);
        this.now = { is: 'idle' };
        return;
      }
      this.now = { is: 'dive', t: 0, id: r.id, grams: r.grams };
      this.ui.sound.play('dive');
      this.splash(this.at.x, this.at.y, 10);
    } else if (s.is === 'dive' && s.t >= DIVE) this.escape();
    else if (s.is === 'fight') {
      const r = s.fight.step(Math.min(dt, 0.05), this.holding), f = s.fight;
      // Swims to and fro, faster while it pulls.
      const near = { x: 262, y: NEAR_Y + 10 }, wild = f.pulling ? 1 : 0.35;
      this.at.x = near.x + (s.from.x - near.x) * f.line + Math.sin(s.t * (f.pulling ? 5 : 1.7)) * 13 * wild;
      this.at.y = near.y + (s.from.y - near.y) * f.line;
      if (f.pulling && Math.random() < dt * 9) this.splash(this.at.x, this.at.y, 3);
      if (f.pulling) this.ui.sound.play('tug', 0.42);
      // The reel clicks while it is wound.
      if (this.holding) this.ui.sound.play('reel', 0.075);
      if (r === 'lost') this.escape();
      else if (r === 'caught') this.land(s.id, s.grams);
    } else if (s.is === 'landed' && s.t >= 0.55) this.now = { is: 'idle' };
  }

  private escape(): void {
    this.ui.sound.play('escape');
    this.splash(this.at.x, this.at.y, 12);
    this.now = { is: 'idle' };
    this.holding = false;
    this.ui.toast('It got away', 'info', true);
  }

  private land(id: string, grams: number): void {
    this.holding = false;
    this.splash(this.at.x, this.at.y, 18);
    const r = this.farm.land(id, grams);
    if (!r.ok) {
      this.now = { is: 'idle' };
      return this.ui.toast(r.reason);
    }
    this.farm.learn('wind');
    this.now = { is: 'landed', t: 0 };
    const img = this.add.image(this.at.x, this.at.y, this.texture(id)).setDepth(615).setSize(FISH_PIC.w, FISH_PIC.h);
    const v = this.cameras.main.worldView, up = v.y + v.height * 0.36;
    this.tweens.add({ targets: img, x: VIEW.w / 2, y: up, angle: this.calm.matches ? 0 : 360, duration: 520, ease: 'Quad.out', onComplete: () => {
      img.destroy();
      if (this.scene.isActive()) this.ui.showCatch(id, grams, r.first, r.record, r.n);
    } });
  }

  private splash(x: number, y: number, n: number): void {
    if (this.calm.matches) return;
    for (let k = 0; k < n; k++) {
      const drop = this.add.rectangle(x, y, k % 3 ? 1 : 2, k % 3 ? 1 : 2, k % 2 ? 0xffffff : 0xbfe8f2).setDepth(605);
      this.tweens.add({ targets: drop, x: x + Phaser.Math.Between(-13, 13), duration: 460, ease: 'Quad.out' });
      this.tweens.add({ targets: drop, y: y - Phaser.Math.Between(5, 16), duration: 230, yoyo: true, ease: 'Quad.out', onComplete: () => drop.destroy() });
    }
  }

  // ---- drawing

  update(time: number, delta: number): void {
    if (!isWaterId(this.id) || !this.farm.reaches(this.id)) {
      this.ui.leave(); // another save was loaded
      return;
    }
    this.time0 = time;
    // No season ever gets below ground.
    const season = this.below ? undefined : this.farm.season, key = `water-${this.id}-${season ?? 'x'}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, dress(drawView(this.id), season));
    if (this.view.texture.key !== key) {
      this.view.setTexture(key);
      const top = this.textures.getPixel(1, 0, key);
      if (top) this.sky.setFillStyle(top.color);
    }
    this.drift.update(time, season, this.below ? 'sun' : this.farm.weather);
    this.step(Math.min(delta, 250) / 1000);
    this.drawSky(time);
    this.drawWater(time, delta);
    this.drawRod(time);
    this.drawGauge(time);
    this.drawHover();
    this.drawGuide();
  }

  private get below(): boolean {
    return this.id === 'cave';
  }

  private drawSky(time: number): void {
    const hour = hourAt(this.farm.now()), { below } = this;
    this.ui.setClock(clockText(hour));
    // Neither the sun nor the stars get through a grey sky.
    const { weather } = this.farm, grey = !below && weather !== 'sun' && weather !== 'heat';
    this.orb.setVisible(!below && !grey);
    for (const s of this.stars) s.setVisible(!below && !grey);
    this.clouds.forEach((c, i) => {
      c.setVisible(grey && weather !== 'fog');
      if (!c.visible) return;
      const w = VIEW.w + CLOUD.w, t = this.calm.matches ? 0 : (time / 1000) * (weather === 'storm' ? 14 : 3) * (0.8 + (i % 3) * 0.2);
      c.setTexture(`cloud${i % 3}${weather !== 'snow'}`).setPosition(Math.round((((i * 0.383 * w - t) % w) + w) % w) - CLOUD.w, 30 - Math.floor(i / 3) * 24 - (i % 2) * 9);
    });
    if (below) {
      this.light.setFillStyle(0xffffff);
      this.dark.setAlpha(0);
      return;
    }
    this.light.setFillStyle(tintAt(hour));
    const night = hour < 12 ? Phaser.Math.Clamp((6.5 - hour) / 2, 0, 1) : Phaser.Math.Clamp((hour - 19) / 2.5, 0, 1);
    this.dark.setAlpha(night * 0.42);
    for (const s of this.stars) s.setAlpha(night * (0.55 + 0.45 * Math.sin(time / 700 + (s.getData('t') as number))));
    const moon = hour < 6 || hour >= 19.5, t = moon ? ((hour + 4.5) % 24) / 10.5 : (hour - 6) / 13.5;
    this.orb.setTexture(moon ? 'moon' : 'sun').setPosition(Math.round(80 + t * 320), Math.round(74 - Math.sin(t * Math.PI) * 26)).setAlpha(Math.min(1, t * 12, (1 - t) * 12));
  }

  /** An ellipse out of single pixels. */
  private ring(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha: number): void {
    g.fillStyle(color, alpha);
    for (let a = 0, n = Math.max(10, Math.round(r * 5)); a < n; a++) g.fillRect(Math.round(x + Math.cos((a / n) * 6.283) * r), Math.round(y + Math.sin((a / n) * 6.283) * r * 0.36), 1, 1);
  }

  private drawWater(time: number, delta: number): void {
    const still = this.calm.matches, s = this.now, g = this.under.clear(), { below } = this;
    this.glints.forEach((w) => {
      const t = w.getData('t') as number;
      w.setFillStyle(below ? 0x8ff0e6 : 0xffffff).setAlpha((still ? 0.3 : 0.32 + 0.32 * Math.sin(time / 800 + t)) * (below ? 0.6 : 1));
      if (this.id === 'river' && !still) w.x = (w.x - (delta / 1000) * (4 + (w.y - HORIZON) / 4) + VIEW.w) % VIEW.w;
    });
    // One shadow comes closer while the float waits.
    this.shadows.forEach((f, i) => {
      const guest = i === 0 && s.is === 'wait' && s.bite - s.t < 1.6;
      if (guest) {
        const k = 1 - (s.bite - s.t) / 1.6;
        f.setPosition(Math.round(this.at.x + 46 - k * 38), Math.round(this.at.y + 7 - k * 3)).setFlipX(false).setAlpha(0.2 + k * 0.3).setVisible(true);
      } else {
        f.setVisible(!still && !(i === 0 && (s.is === 'dive' || s.is === 'fight')));
        const dir = f.getData('dir') as number;
        f.x += (delta / 1000) * dir * (6 + i * 2);
        if (f.x < 60 || f.x > 420) f.setData('dir', -dir);
        f.setFlipX(dir > 0).setAlpha(0.24);
      }
      f.setTexture(`fish-${below ? 'shine' : 'shadow'}${Math.floor(time / 160 + i) % 4}`);
    });
    const { traps } = this, now = this.farm.now();
    const hot = this.mouse && s.is === 'idle' && !this.ui.busy ? this.trapAt(this.toWorld(this.mouse.x, this.mouse.y)) : undefined;
    this.buoys.forEach((b, i) => {
      const t = traps[i];
      b.setVisible(!!t);
      if (!t) return;
      const p = this.trapPos(t), full = t.done <= now, bob = still ? 0 : Math.round(Math.sin(time / (full ? 260 : 700) + i * 2) * (full ? 2 : 1));
      b.setTexture(`buoy${+full}`).setPosition(Math.round(p.x), Math.round(p.y) + bob - (hot === t ? 2 : 0)).setDepth(10 + p.y);
      this.ring(g, p.x, p.y + 1, 9, 0xffffff, 0.5);
    });
    if (this.dragging) {
      this.ring(g, this.dragging.x, this.dragging.y, 13, 0xffe88a, 1);
      this.ring(g, this.dragging.x, this.dragging.y, 9, 0xffffff, 0.8);
    }
    if (s.is === 'swing') {
      const p = this.target(this.power(s.t));
      this.ring(g, p.x, p.y, 8, 0xffe88a, 1);
      this.ring(g, p.x, p.y, 4, 0xffffff, 0.9);
    }
    if (s.is === 'wait' || s.is === 'dive' || s.is === 'fight') {
      const speed = s.is === 'wait' ? 1.6 : 0.6, t = (time / 1000 / speed) % 1;
      this.ring(g, this.at.x, this.at.y + 1, 4 + t * 11, 0xffffff, (1 - t) * 0.8);
      if (s.is !== 'wait') this.ring(g, this.at.x, this.at.y + 1, 4 + ((t + 0.5) % 1) * 14, 0xffffff, (1 - ((t + 0.5) % 1)) * 0.9);
    }
  }

  private drawRod(time: number): void {
    const s = this.now, g = this.rod.clear(), tip = this.tip();
    // where the line ends
    let end: Point | undefined, show = s.is !== 'fight' && s.is !== 'landed';
    if (s.is === 'fly') {
      const k = Math.min(1, s.t / FLIGHT);
      end = { x: s.from.x + (this.at.x - s.from.x) * k, y: s.from.y + (this.at.y - s.from.y) * k - Math.sin(k * Math.PI) * 38 };
    } else if (s.is === 'wait') {
      // Small tugs before the real one.
      const tug = Math.max(0, Math.sin((s.t - s.nibble) * 5)) * (s.t > s.nibble && s.bite - s.t > 0.35 && Math.sin(s.t * 1.3) > 0.3 ? 2 : 0);
      end = { x: this.at.x, y: this.at.y + tug + (this.calm.matches ? 0 : Math.sin(time / 500) * 0.8) };
    } else if (s.is === 'dive') { end = { x: this.at.x, y: this.at.y + 6 }; show = false; }
    else if (s.is === 'fight') end = this.at;
    else if (s.is !== 'landed') end = { x: tip.x - 2, y: tip.y + 26 };

    const dots = (a: Point, b: Point, bend: Point, draw: (p: Point, k: number) => void): void => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 1.3);
      for (let i = 0; i <= n; i++) { const k = i / n, m = 1 - k; draw({ x: m * m * a.x + 2 * m * k * bend.x + k * k * b.x, y: m * m * a.y + 2 * m * k * bend.y + k * k * b.y }, k); }
    };
    const strain = s.is === 'fight' ? s.fight.tension : 0, tight = s.is === 'fight' && strain > s.fight.green.to;
    const bend = { x: GRIP.x + (tip.x - GRIP.x) * 0.45 + 10 + strain * 12, y: GRIP.y + (tip.y - GRIP.y) * 0.75 - 6 - strain * 26 };
    const wide = (k: number): number => (k < 0.2 ? 4 : k < 0.55 ? 3 : k < 0.85 ? 2 : 1);
    // The old one is made of wood, all others show their metal.
    const { metal } = this, tone = (f: number): number => parseInt(shade(METAL[metal], f).slice(1), 16), [blank, lit, band] = metal ? [tone(0.9), tone(1.2), 0xfff4e0] : [0xb35a30, 0xe08a50, 0xffd84a];
    g.fillStyle(0x2b190f);
    dots(GRIP, tip, bend, (p, k) => g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, wide(k) + 2, 3));
    dots(GRIP, tip, bend, (p, k) => {
      const ring = k > 0.2 && Math.round(k * 50) % 10 === 0, x = Math.round(p.x), y = Math.round(p.y);
      g.fillStyle(k < 0.2 ? 0xc99560 : ring ? band : blank).fillRect(x, y, wide(k), 1);
      if (!ring && k < 0.85) g.fillStyle(k < 0.2 ? 0xe8bd86 : lit).fillRect(x, y, 1, 1);
    });
    if (end) {
      const len = Math.hypot(end.x - tip.x, end.y - tip.y), sag = s.is === 'fight' ? (1 - strain) * 14 : s.is === 'wait' ? len * 0.22 : 2;
      dots(tip, end, { x: (tip.x + end.x) / 2, y: (tip.y + end.y) / 2 + sag }, (p) => g.fillStyle(tight ? 0xff8a70 : 0xffffff, 0.85).fillRect(Math.round(p.x), Math.round(p.y), 1, 1));
    }
    this.float.setVisible(show && !!end).setPosition(Math.round(end?.x ?? 0), Math.round(end?.y ?? 0));
    const shake = s.is === 'fight' && this.holding && !this.calm.matches ? Math.round(Math.sin(time / 40)) : 0;
    this.hands.setPosition(GRIP.x - 14 + shake, GRIP.y - 18);
  }

  /** While swinging: how far it will fly. In a fight: how tight the line is, and beside it how much is wound in. */
  private drawGauge(time: number): void {
    const g = this.gauge.clear(), s = this.now, { x, y, w, h } = GAUGE;
    this.guest.setVisible(s.is === 'dive' && this.metal >= GOLD);
    if (s.is === 'dive') {
      if (this.metal >= GOLD) {
        const { from, to } = this.reach, X = Math.round(Phaser.Math.Clamp(this.at.x, from + 20, to - 20)) - BUBBLE.w / 2, Y = Math.round(this.at.y) - 38 - BUBBLE.h;
        g.fillStyle(0x2b190f).fillRect(X - 1, Y, BUBBLE.w + 2, BUBBLE.h).fillRect(X, Y - 1, BUBBLE.w, BUBBLE.h + 2);
        g.fillStyle(0xfff4e0).fillRect(X, Y, BUBBLE.w, BUBBLE.h);
        this.guest.setTexture(this.texture(s.id)).setPosition(X + BUBBLE.w / 2, Y + BUBBLE.h / 2);
      }
      const X = Math.round(this.at.x), Y = Math.round(this.at.y) - 30 - (Math.floor(time / 90) % 2);
      g.fillStyle(0x2b190f).fillRect(X - 4, Y - 1, 8, 25);
      g.fillStyle(0xffd84a).fillRect(X - 3, Y, 6, 15).fillRect(X - 3, Y + 18, 6, 5);
      return;
    }
    if (s.is !== 'swing' && s.is !== 'fight') return;
    g.fillStyle(0x2b190f).fillRect(x - 2, y - 2, w + 4, h + 4);
    if (s.is === 'swing') {
      const k = this.power(s.t);
      g.fillStyle(0xdcbf8b).fillRect(x, y, w, h);
      g.fillStyle(k > 0.85 ? 0xffd84a : 0xf07a1c).fillRect(x, Math.round(y + h * (1 - k)), w, Math.round(h * k));
      return;
    }
    const { tension, line, pulling, green } = s.fight, jolt = pulling && !this.calm.matches ? Math.round(Math.sin(time / 30)) : 0;
    g.fillStyle(0xd8432f).fillRect(x, y, w, h);
    g.fillStyle(0x74b544).fillRect(x, Math.round(y + h * (1 - green.to)), w, Math.round(h * (green.to - green.from)));
    g.fillStyle(0x7fb4c8).fillRect(x, Math.round(y + h * (1 - green.from)), w, Math.round(h * green.from));
    const m = Math.round(y + h * (1 - tension));
    g.fillStyle(0x2b190f).fillRect(x - 4 + jolt, m - 3, w + 8, 7);
    g.fillStyle(pulling ? 0xffd84a : 0xffffff).fillRect(x - 3 + jolt, m - 2, w + 6, 5);
    g.fillStyle(0x2b190f).fillRect(x + w + 6, y - 2, 7, h + 4);
    g.fillStyle(0xffd84a).fillRect(x + w + 8, Math.round(y + h * line), 3, Math.round(h * (1 - line)));
  }

  private drawHover(): void {
    const { mouse, ui } = this, trap = mouse && !ui.busy && this.now.is === 'idle' ? this.trapAt(this.toWorld(mouse.x, mouse.y)) : undefined;
    if (mouse && trap) ui.showTrapTip(mouse.x, mouse.y, trap);
    else ui.hideTip();
    this.game.canvas.style.cursor = trap ? cursor('hand') : this.now.is === 'fight' || this.now.is === 'swing' ? cursor('grab') : 'pointer';
  }

  /** Every step of fishing is shown until it worked once. */
  private drawGuide(): void {
    const { ui, farm } = this, s = this.now, { learned } = farm.state;
    if (ui.busy) return ui.guide();
    if (s.is === 'idle' && !learned.includes('cast')) return ui.guide({ kind: 'hold', ...this.toScreen(240, 168) });
    if (s.is === 'dive' && !learned.includes('strike')) return ui.guide({ kind: 'tap', ...this.toScreen(this.at.x + 8, this.at.y) });
    // The hand holds while the line may be wound in, and is gone while the fish pulls.
    if (s.is === 'fight' && !learned.includes('wind')) return ui.guide(s.fight.pulling || s.fight.tension > s.fight.green.to - 0.15 ? undefined : { kind: 'hold', ...this.toScreen(300, 176) });
    const from = ui.barPoint('trap');
    if (s.is === 'idle' && from && learned.includes('wind') && !learned.includes('trap')) {
      const to = this.toScreen(170, 172);
      return ui.guide({ kind: 'sow', ...from, via: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, to });
    }
    ui.guide();
  }
}
