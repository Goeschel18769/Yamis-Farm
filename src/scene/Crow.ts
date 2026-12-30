import type * as Phaser from 'phaser';
import { CROW_PIC, drawCrow, type CrowPose } from '../art/surprise';
import { CROW } from '../core/surprise';
import type { Game } from '../core/game';
import type { Ui } from '../ui/ui';
import type { Point } from './screen';

/** Seconds a flight to another plant takes. */
const HOP = 0.7;
const between = (a: number, b: number): number => a + Math.random() * (b - a);

/** A crow in the field. It looks around, then it pecks, and only then somebody can get close to it. */
export class Crow {
  private img: Phaser.GameObjects.Image;
  private mode: 'gone' | 'sit' | 'hop' | 'leave' = 'gone';
  private tile = -1;
  private at: Point = { x: 0, y: 0 };
  private from: Point = { x: 0, y: 0 };
  /** Seconds in this mode, and until something else happens. */
  private t = 0;
  private wait = 0;
  private pecking = false;
  /** How often it was scared, and how often it has pecked here. */
  private scared = 0;
  private pecks = 0;
  private right = false;

  constructor(private scene: Phaser.Scene, private farm: Game, private ui: Ui, private calm: MediaQueryList, private place: (tile: number) => Point) {
    this.img = scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, CROW_PIC.base / CROW_PIC.h).setVisible(false);
  }

  /** Its middle, while it sits on a plot. `off` is true for a moment when it can be caught. */
  spot(plot: number): (Point & { off: boolean }) | undefined {
    return this.mode === 'sit' && this.farm.state.crow?.plot === plot ? { x: this.at.x, y: this.at.y - 9, off: this.pecking } : undefined;
  }

  /** Whether a point is on it. */
  on(p: Point, plot: number): boolean {
    const s = this.spot(plot);
    return !!s && Math.abs(p.x - s.x) < 14 && Math.abs(p.y - s.y) < 13;
  }

  /** Somebody reaches for it. It has to be busy pecking. */
  grab(): { feathers: number; gems: number } | undefined {
    if (!this.pecking) {
      this.ui.sound.play('caw');
      this.scared++;
      if (this.scared >= CROW.tries) this.leave();
      else this.hop();
      return undefined;
    }
    const r = this.farm.catchCrow();
    if (!r.ok) { this.ui.toast(r.reason); return undefined; }
    this.go('leave');
    return r;
  }

  private go(mode: 'sit' | 'hop' | 'leave'): void {
    this.mode = mode;
    this.t = 0;
    this.from = { ...this.at };
    if (mode === 'sit') { this.pecking = false; this.pecks = 0; this.wait = between(0.9, 1.7); }
  }

  /** To another plant, or once around if there is only one. */
  private hop(): void {
    const { perches } = this.farm, others = perches.filter((i) => i !== this.tile);
    this.tile = others[Math.floor(Math.random() * others.length)] ?? this.tile;
    this.go('hop');
    this.ui.sound.play('flutter');
  }

  /** It has had enough. */
  private leave(): void {
    this.ui.sound.play('flutter');
    this.go('leave');
    this.farm.shooCrow();
  }

  private show(pose: CrowPose, x: number, y: number, depth: number): void {
    const key = `c-crow-${pose}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, drawCrow(pose));
    this.img.setTexture(key).setPosition(Math.round(x), Math.round(y)).setDepth(depth).setFlipX(this.right).setVisible(true);
  }

  update(ms: number): void {
    const { farm, calm } = this, { crow } = farm.state, dt = Math.min(0.1, ms / 1000), { perches } = farm;
    this.t += dt;
    if (this.mode === 'gone') {
      this.img.setVisible(false);
      if (!crow || !perches.length) return;
      this.tile = perches[Math.floor(Math.random() * perches.length)];
      this.at = this.place(this.tile);
      this.right = Math.random() < 0.5;
      this.scared = 0;
      this.go('sit');
    }
    // The day is over, or its plant was harvested.
    if (!crow && this.mode !== 'leave') this.go('leave');
    else if (this.mode === 'sit' && !perches.includes(this.tile)) this.hop();
    const flap: CrowPose = Math.floor(this.t * 11) % 2 ? 'up' : 'down';
    if (this.mode === 'leave') {
      const k = this.t / 1.1, side = this.right ? 1 : -1;
      if (k >= 1 || calm.matches) { this.mode = 'gone'; this.img.setVisible(false); return; }
      return this.show(flap, this.from.x + side * k * 120, this.from.y - k * k * 60 - k * 50, 8800);
    }
    if (this.mode === 'hop') {
      const to = this.place(this.tile), k = calm.matches ? 1 : Math.min(1, this.t / HOP);
      if (Math.abs(to.x - this.from.x) > 4) this.right = to.x > this.from.x;
      this.at = { x: this.from.x + (to.x - this.from.x) * k, y: this.from.y + (to.y - this.from.y) * k };
      if (k < 1) return this.show(flap, this.at.x, this.at.y - Math.sin(k * Math.PI) * 26, 8800);
      this.go('sit');
    }
    if (this.t > this.wait) {
      // Looking takes a bit longer than pecking. After a while it tries the next plant.
      if (this.pecking && ++this.pecks > 3) return this.hop();
      this.pecking = !this.pecking;
      this.t = 0;
      this.wait = this.pecking ? between(0.9, 1.5) : between(0.8, 1.9);
      if (!this.pecking && Math.random() < 0.25) this.ui.sound.play('caw', 6);
    }
    const down = this.pecking && (calm.matches || Math.floor(this.t * 7) % 3 !== 1);
    this.show(down ? 'peck' : this.pecking ? 'look' : Math.floor(this.t * 1.6) % 2 ? 'back' : 'look', this.at.x, this.at.y, 10 + this.at.y);
  }
}
