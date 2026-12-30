import type * as Phaser from 'phaser';
import { DOG_SMALL, GATE_PIC, KENNEL, WINDFALL, drawGate, drawKennel, drawSmallDog, drawWindfall } from '../art/dog';
import { itemIcon } from '../art/icons';
import { GATE_X, GROUND, KENNEL_AT, SITES, gateAt, tilePos } from '../art/layout';
import { snowed } from '../art/seasons';
import { drawSmallCrow, drawSmallGiant } from '../art/surprise';
import { drawPuddle } from '../art/weather';
import { DOG_AT } from '../core/animals';
import { hourAt, isDark } from '../core/clock';
import { PLOT_COUNT, TILES_PER_PLOT } from '../core/balance';
import type { Game } from '../core/game';
import { h } from '../ui/dom';
import type { Ui } from '../ui/ui';
import type { Point } from './screen';

/** What can be clicked besides buildings, fields and the board. */
export type Thing = 'dog' | 'pasture' | 'wood';
/** The middle of the street, and where the wood of a storm lies. */
const STREET = GROUND + 12, WOOD = { x: SITES.farmhouse.x, y: GROUND + 14 };
const HOME: Point = { x: KENNEL_AT.x + 17, y: KENNEL_AT.y + 2 };
/** Where the dog likes to go: to the pens, to the oak, to the farmhouse, and home again. */
const WALKS: readonly Point[] = [HOME, { x: GATE_X, y: 184 }, { x: GATE_X, y: 250 }, { x: 366, y: STREET + 2 }, { x: 246, y: STREET + 1 }, { x: 430, y: STREET }];
/** Pixels a second. */
const PACE = 24;
/** Where the rain stands on the street, and which of the puddles. */
const PUDDLES: readonly [x: number, y: number, kind: number][] = [[154, 9, 0], [258, 7, 2], [352, 11, 1], [428, 8, 0], [92, 10, 2]];

/** Life on the farm: the dog with its kennel, the way to the pasture, wood after a storm, crows, and giant pumpkins. */
export class Around {
  private kennel: Phaser.GameObjects.Image;
  private gate: Phaser.GameObjects.Image;
  private wood: Phaser.GameObjects.Image;
  private dog: Phaser.GameObjects.Image;
  private crow: Phaser.GameObjects.Image;
  private giants: Phaser.GameObjects.Image[] = [];
  private puddles: Phaser.GameObjects.Image[];
  private badge = h('div', { className: 'badge site' });
  private at: Point = { ...HOME };
  private way: Point[] = [];
  private rest = 0;
  private winter = false;

  constructor(private scene: Phaser.Scene, private farm: Game, private ui: Ui, private calm: MediaQueryList) {
    const image = (x: number, y: number, pic: { x?: number; w: number; base?: number; h: number }, depth: number): Phaser.GameObjects.Image =>
      scene.add.image(x - (pic.x ?? pic.w / 2), y - (pic.base ?? pic.h), '__DEFAULT').setOrigin(0).setDepth(depth).setVisible(false);
    this.kennel = image(KENNEL_AT.x, KENNEL_AT.y, KENNEL, 6);
    this.gate = image(GATE_X, 0, GATE_PIC, 6);
    this.wood = image(WOOD.x, WOOD.y, WINDFALL, 7);
    this.dog = image(0, 0, DOG_SMALL, 7.5);
    this.crow = image(0, 0, { w: 9, h: 8 }, 600);
    this.puddles = PUDDLES.map(([x, y, kind]) => scene.add.image(x, GROUND + y, this.pic(`puddle${kind}`, () => drawPuddle(kind))).setOrigin(0).setDepth(2).setVisible(false));
  }

  clear(): void {
    this.badge.remove();
  }

  /** What stands at a point of the farm. */
  thingAt(x: number, y: number): Thing | undefined {
    const { farm, at } = this, near = (p: Point, w: number, up: number, down = 3): boolean => Math.abs(x - p.x) < w && y > p.y - up && y < p.y + down;
    if (farm.level < DOG_AT) return undefined;
    if (near(at, 9, 14) || near(KENNEL_AT, 12, 20)) return 'dog';
    if (farm.windfall && near(WOOD, 17, 15)) return 'wood';
    return near({ x: GATE_X, y: gateAt(farm.level) }, 19, 24) ? 'pasture' : undefined;
  }

  name(thing: Thing): string {
    return thing === 'pasture' ? 'Pasture' : thing === 'wood' ? 'Storm wood' : this.farm.puppy ? 'A puppy' : this.farm.dogName;
  }

  /** The middle of a thing, for a hand that points at it. */
  spot(thing: Thing): Point {
    return thing === 'pasture' ? { x: GATE_X, y: gateAt(this.farm.level) - 8 } : thing === 'wood' ? { x: WOOD.x, y: WOOD.y - 5 } : { x: this.at.x, y: this.at.y - 5 };
  }

  open(thing: Thing, screen: (x: number, y: number) => Point): void {
    const { farm, ui } = this;
    if (thing !== 'wood') return ui.enterPasture();
    const r = farm.takeWindfall();
    if (!r.ok) return ui.toast(r.reason);
    r.got.forEach(({ id, n }, i) => { const p = screen(WOOD.x + i * 26 - (r.got.length - 1) * 13, WOOD.y - 12); ui.float(p.x, p.y, itemIcon(id), `+${n}`); });
  }

  private pic(key: string, paint: () => HTMLCanvasElement, base?: number): string {
    const snow = this.winter && base !== undefined, id = snow ? `${key}-snow` : key, { textures } = this.scene;
    if (!textures.exists(id)) textures.addCanvas(id, snow ? snowed(paint(), base) : paint());
    return id;
  }

  update(time: number, delta: number, hot: Thing | undefined, place: (el: HTMLElement, x: number, y: number, up: number) => void): void {
    const { farm, calm } = this, { level, puppy } = farm, { dog } = farm.state, here = level >= DOG_AT, color = dog?.collar ?? 0, up = (t: Thing): number => (hot === t && !calm.matches ? 2 : 0);
    this.winter = farm.season === 3;
    const wet = !this.winter && (farm.weather === 'rain' || farm.weather === 'storm');
    this.puddles.forEach((p) => p.setVisible(wet));
    const wood = here ? farm.windfall : undefined;
    for (const img of [this.kennel, this.gate, this.dog]) img.setVisible(here);
    this.wood.setVisible(!!wood);
    if (here) {
      this.kennel.setTexture(this.pic(`kennel${color}${hot === 'dog'}`, () => drawKennel(color, hot === 'dog'), KENNEL.base));
      this.gate.setTexture(this.pic(`gate${hot === 'pasture'}`, () => drawGate(hot === 'pasture'), GATE_PIC.base)).setY(gateAt(level) - GATE_PIC.base - up('pasture'));
      this.walk(time, delta, puppy);
    }
    if (wood) this.wood.setTexture(this.pic(`windfall${wood.length}${hot === 'wood'}`, () => drawWindfall(wood.length > 1, hot === 'wood'), WINDFALL.base)).setY(WOOD.y - WINDFALL.base - up('wood'));
    if (here && puppy) {
      if (!this.badge.textContent) this.badge.textContent = 'Puppy';
      place(this.badge, KENNEL_AT.x + 8, KENNEL_AT.y - 21, 100);
    } else this.badge.remove();
    this.drawField(time);
  }

  /** The dog strolls over the farm. A puppy that is new, and everybody at night, stays next to the kennel. */
  private walk(time: number, delta: number, puppy: boolean): void {
    const { farm, at, way, calm } = this, night = isDark(hourAt(farm.now())), small = farm.isPup, { collar = 0 } = farm.state.dog ?? {};
    const walks = !calm.matches && !puppy, go = (to: Point): void => { this.way = at.x === to.x ? [to] : [{ x: at.x, y: STREET }, { x: to.x, y: STREET }, to]; };
    if (!walks) { at.x = HOME.x; at.y = HOME.y; way.length = 0; }
    else if (!way.length && time > this.rest) {
      const home = at.x === HOME.x && at.y === HOME.y, others = WALKS.filter((w) => w.x !== at.x || w.y !== at.y);
      if (!night) go(others[Math.floor(Math.random() * others.length)]);
      else if (!home) go(HOME);
      this.rest = time + 4_000;
    }
    const to = way[0], dx = to ? to.x - at.x : 0, dy = to ? to.y - at.y : 0, far = Math.hypot(dx, dy), step = (delta / 1000) * PACE;
    if (to) {
      if (far <= step) { Object.assign(at, to); way.shift(); if (!way.length) this.rest = time + 5_000 + Math.random() * 14_000; }
      else { at.x += (dx / far) * step; at.y += (dy / far) * step; }
    }
    const sit = !to && (calm.matches || time > this.rest - 12_000 || puppy), beat = calm.matches ? 0 : Math.floor(time / (to ? 130 : 260)) % 2;
    this.dog.setTexture(this.pic(`dog${collar}${beat}${small}${sit}`, () => drawSmallDog(collar, beat, small, sit)))
      .setPosition(Math.round(at.x) - DOG_SMALL.w / 2, Math.round(at.y) - DOG_SMALL.h).setDepth(7 + (at.y - GROUND) / 1000);
    if (to && Math.abs(dx) > 0.5) this.dog.setFlipX(dx > 0);
  }

  /** Four pumpkins that are one, and a crow that has a look around. */
  private drawField(time: number): void {
    const { farm, calm } = this;
    let n = 0;
    for (let p = 0; p < PLOT_COUNT; p++) for (const k of [0, 1]) {
      const giant = farm.state.plots[p] ? farm.giantAt(p * TILES_PER_PLOT + k * 2) : undefined;
      if (!giant || giant.tiles[0] !== p * TILES_PER_PLOT + k) continue;
      const { x, y } = tilePos(giant.tiles[0]), img = (this.giants[n] ??= this.scene.add.image(0, 0, this.pic('giant', drawSmallGiant)).setOrigin(0));
      img.setPosition(x + 1, y + 4).setDepth(10 + y + 21).setVisible(true);
      n++;
    }
    for (; n < this.giants.length; n++) this.giants[n].setVisible(false);
    const { perches } = farm;
    this.crow.setVisible(perches.length > 0);
    if (!perches.length) return;
    // It hops on now and then.
    const { x, y } = tilePos(perches[Math.floor(time / 9_000) % perches.length]), peck = !calm.matches && Math.sin(time / 420) > 0.35 && Math.sin(time / 90) > 0;
    this.crow.setTexture(this.pic(`crow${peck}`, () => drawSmallCrow(peck))).setPosition(x + 9, y + 11).setDepth(10 + y + 0.5);
  }
}
