import * as Phaser from 'phaser';
import type { BuildingId } from '../core/balance';
import type { Game } from '../core/game';
import { TOUCH } from '../ui/dom';
import type { CraftId, Ui } from '../ui/ui';
import { Drift } from './Drift';
import { Oak } from './Oak';
import { Site } from './Site';
import { Woods } from './Woods';
import { Workshop } from './Workshop';
import { clockText, hourAt, tintAt } from './daylight';
import type { Place, View } from './place';
import { crisp, letGo, screenSize, setZoom, spot, type Point } from './screen';

/** Work that is done by hand away from the fields. Each place draws itself on one canvas, this scene shows it. */
export class CraftScene extends Phaser.Scene {
  private view!: View;
  private place: Place | undefined;
  private id: CraftId = 'woods';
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
    this.view = { c: this.paper.context, w: 16, h: 16, top: 0, bottom: 0, zoom: 1, touch: TOUCH, calm: this.calm.matches };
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
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => { if (!this.ui.busy && e.key === 'Escape') this.ui.leave(); });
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
    const { view, farm, ui } = this;
    this.place?.leave?.();
    this.id = id;
    this.place = id === 'woods' ? new Woods(view, farm, ui) : id === 'workshop' ? new Workshop(view, farm, ui) : id === 'site-oak' ? new Oak(view, farm, ui) : new Site(view, farm, ui, id.slice(5) as Exclude<BuildingId, 'oak'>);
    this.fit();
  }

  /** As big as it fits between the bars. The picture itself goes on below them. */
  private fit(): void {
    const { view, place } = this, { w, h } = screenSize(), { top: bar, bottom } = this.ui.space;
    if (!place) return;
    // A phone held sideways has no height to give away, and nothing in the middle of the bar at the top.
    const top = h < 480 && w > h * 1.6 ? 8 : bar;
    const zoom = view.zoom = Math.max(...place.sizes.map(([a, b]) => crisp(Math.min(w / a, (h - top - bottom) / b))));
    Object.assign(view, { w: Math.ceil(w / zoom), h: Math.ceil(h / zoom), top: Math.ceil(top / zoom), bottom: Math.ceil(bottom / zoom), calm: this.calm.matches });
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
    if (!farm.hasWoods && (this.id === 'woods' || this.id === 'workshop')) return ui.leave(); // another save was loaded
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
    this.drift.update(time, place.indoors ? undefined : farm.season);
    this.game.canvas.style.cursor = ui.busy ? 'default' : place.cursor;
  }
}
