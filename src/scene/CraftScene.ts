import * as Phaser from 'phaser';
import { DOG_AT } from '../core/animals';
import type { BuildingId } from '../core/balance';
import type { Game } from '../core/game';
import { bench, wood } from '../core/materials';
import { MINE, QUARRY } from '../core/rock';
import { TOUCH } from '../ui/dom';
import type { CraftId, Ui } from '../ui/ui';
import { Drift } from './Drift';
import { Forge } from './Forge';
import { Kiln } from './Kiln';
import { Mine } from './Mine';
import { Oak } from './Oak';
import { Pasture } from './Pasture';
import { Quarry } from './Quarry';
import { Saw } from './Saw';
import { Site } from './Site';
import { Woods } from './Woods';
import { clockText, hourAt, tintAt } from './daylight';
import type { Place, View } from './place';
import { crisp, letGo, screenSize, setZoom, spot, type Point } from './screen';

/** Art pixels that one press of an arrow key moves the picture. */
const STEP = 40;
const KEYS: Record<string, number> = { arrowdown: STEP, s: STEP, arrowup: -STEP, w: -STEP };

/** Work that is done by hand away from the fields. Each place draws itself on one canvas, this scene shows it. */
export class CraftScene extends Phaser.Scene {
  private view!: View;
  private place: Place | undefined;
  /** Farm level this place takes. Another save may be smaller. */
  private level = 1;
  private paper!: Phaser.Textures.CanvasTexture;
  private picture!: Phaser.GameObjects.Image;
  private drift!: Drift;
  private mouse: Point | undefined;
  private calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private farm: Game, private ui: Ui) {
    super('craft');
  }

  create(data: { id: CraftId }): void {
    this.paper = this.textures.createCanvas('craft', 16, 16)!;
    this.view = { c: this.paper.context, w: 16, h: 16, top: 0, bottom: 0, bar: 0, zoom: 1, touch: TOUCH, calm: this.calm.matches };
    this.picture = this.add.image(0, 0, 'craft').setOrigin(0);
    this.drift = new Drift(this, 2, this.calm);
    this.scale.on('resize', () => this.fit());
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.rightButtonDown() || p.middleButtonDown() || this.ui.busy) return;
      this.view.touch = p.wasTouch;
      const { x, y } = this.point(p);
      this.place?.move(x, y, false);
      this.place?.down(x, y);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { const { x, y } = this.point(p); this.place?.move(x, y, p.isDown); });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.place?.up?.();
      letGo(this, p, this.mouse, () => this.mouse, () => this.place?.out());
    });
    this.input.on('gameout', () => this.place?.out());
    this.input.on('wheel', (_p: unknown, _o: unknown, _x: number, dy: number) => { if (!this.ui.busy) this.place?.scroll?.(dy / this.view.zoom); });
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      if (this.ui.busy) return;
      if (e.key === 'Escape') return this.ui.leave();
      const by = KEYS[e.key.toLowerCase()];
      if (by && !e.ctrlKey && !e.metaKey && !e.altKey) this.place?.scroll?.(by);
    });
    this.events.on('sleep', () => {
      this.place?.leave?.();
      this.place = undefined;
      this.ui.hideTip();
      this.ui.guide();
    });
    this.events.on('wake', (_: unknown, d: { id: CraftId }) => this.arrive(d.id));
    this.arrive(data.id);
  }

  private point(p: Phaser.Input.Pointer): Point {
    this.mouse = spot(p);
    return { x: this.mouse.x / this.view.zoom, y: this.mouse.y / this.view.zoom };
  }

  arrive(id: CraftId): void {
    const { ui } = this;
    this.place?.leave?.();
    this.level = 1;
    this.place = this.build(id);
    // The way there may have changed the bars, and the picture fits between them.
    ui.updatePenBar();
    this.fit();
  }

  private build(id: CraftId): Place {
    const { view, farm, ui } = this;
    switch (id) {
      case 'birch': case 'pine': case 'oak': this.level = wood(id).level; return new Woods(view, farm, ui, id);
      case 'saw': this.level = bench(id).level; return new Saw(view, farm, ui);
      case 'kiln': this.level = bench(id).level; return new Kiln(view, farm, ui);
      case 'forge': this.level = bench(id).level; return new Forge(view, farm, ui);
      case 'quarry': this.level = QUARRY.level; return new Quarry(view, farm, ui);
      case 'mine': this.level = MINE.level; return new Mine(view, farm, ui);
      case 'pasture': this.level = DOG_AT; return new Pasture(view, farm, ui);
      case 'site-oak': return new Oak(view, farm, ui);
      default: return new Site(view, farm, ui, id.slice(5) as Exclude<BuildingId, 'oak'>);
    }
  }

  /** As big as it fits between the bars. The picture itself goes on below them. */
  private fit(): void {
    const { view, place } = this, { w, h } = screenSize(), { top: above, bottom, bar } = this.ui.space;
    if (!place) return;
    // A phone held sideways has no height to give away, and nothing in the middle of the bar at the top.
    const top = h < 480 && w > h * 1.6 && !this.ui.signed ? 8 : above;
    const zoom = view.zoom = Math.max(...place.sizes.map(([a, b]) => crisp(Math.min(w / a, (h - top - bottom) / b))));
    Object.assign(view, { w: Math.ceil(w / zoom), h: Math.ceil(h / zoom), top: Math.ceil(top / zoom), bottom: Math.ceil(bottom / zoom), bar: Math.ceil(bar / zoom), calm: this.calm.matches });
    this.paper.setSize(view.w, view.h);
    this.picture.setTexture('craft').setOrigin(0);
    const cam = this.cameras.main;
    setZoom(cam, zoom);
    cam.centerOn(w / zoom / 2, h / zoom / 2);
    place.fit();
  }

  update(time: number, delta: number): void {
    const { farm, ui, place, view } = this, { c, w, h } = view;
    if (!place) return;
    if (farm.level < this.level) return ui.leave(); // another save was loaded
    const dt = Math.min(0.05, delta / 1000), hour = hourAt(farm.now());
    ui.setClock(clockText(hour));
    c.imageSmoothingEnabled = false;
    place.draw(dt);
    if (!place.ownLight) {
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = `#${tintAt(hour).toString(16).padStart(6, '0')}`;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'source-over';
    }
    place.marks?.(dt);
    this.paper.refresh();
    if (place.indoors) this.drift.update(time, undefined);
    else this.drift.update(time, farm.season, farm.weather);
    this.game.canvas.style.cursor = ui.busy ? 'default' : place.cursor;
  }
}
