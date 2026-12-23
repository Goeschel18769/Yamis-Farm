import type * as Phaser from 'phaser';
import type { Season } from '../core/seasons';

/** What floats through the air: petals, nothing, leaves, snow. */
const KINDS: Record<Season, { n: number; fall: number; sway: number; w: number; h: number; colors: number[] } | undefined> = {
  0: { n: 14, fall: 7, sway: 14, w: 2, h: 1, colors: [0xffe6ef, 0xf8bcd3, 0xffffff] },
  1: undefined,
  2: { n: 18, fall: 12, sway: 18, w: 2, h: 2, colors: [0xf3a640, 0xdc7a2c, 0xb35226] },
  3: { n: 60, fall: 15, sway: 6, w: 1, h: 1, colors: [0xffffff, 0xffffff, 0xdfeaf2] },
};

/** Petals, leaves and snow in front of a scene. They only move, and never get in the way. */
export class Drift {
  private bits: Phaser.GameObjects.Rectangle[] = [];
  private season: Season | undefined;

  constructor(private scene: Phaser.Scene, private depth: number, private calm: MediaQueryList) {}

  update(time: number, season: Season | undefined): void {
    const kind = season === undefined || this.calm.matches ? undefined : KINDS[season];
    if (season !== this.season || (!kind && this.bits.length)) {
      this.season = season;
      this.bits.forEach((b) => b.destroy());
      this.bits = Array.from({ length: kind?.n ?? 0 }, (_, i) => this.scene.add.rectangle(0, 0, kind!.w, kind!.h, kind!.colors[i % kind!.colors.length]).setDepth(this.depth).setAlpha(0.9));
    }
    if (!kind) return;
    const { x, y, width, height } = this.scene.cameras.main.worldView, t = time / 1000;
    // They stay where they are in the world while the camera moves, and come in again on the other side.
    const wrap = (v: number, from: number, size: number): number => from + ((((v - from) % size) + size) % size);
    this.bits.forEach((b, i) => {
      const speed = kind.fall * (0.7 + ((i * 37) % 10) / 14);
      const at = i * 97.3 + t * kind.sway * 0.3 + Math.sin(t * 0.8 + i * 1.9) * kind.sway * 0.5;
      b.setPosition(Math.round(wrap(at, x, width)), Math.round(wrap(i * 61.7 + t * speed, y, height)));
    });
  }
}
