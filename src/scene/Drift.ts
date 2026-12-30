import type * as Phaser from 'phaser';
import { FOG, drawFog, drawRaindrop } from '../art/weather';
import type { Season } from '../core/seasons';
import { sinceBolt, type WeatherId } from '../core/weather';

/** Small things that all move the same way, in art pixels a second. `n` is how many there are, or how many art pixels of the view each of them has. */
interface Kind { n: number; per?: boolean; fall: number; blow?: number; sway: number; w: number; h: number; colors: number[]; alpha?: number; drop?: 'drop' | 'slant' }

const PETALS: Kind = { n: 14, fall: 7, sway: 14, w: 2, h: 1, colors: [0xffe6ef, 0xf8bcd3, 0xffffff] };
const LEAVES: Kind = { n: 18, fall: 12, sway: 18, w: 2, h: 2, colors: [0xf3a640, 0xdc7a2c, 0xb35226] };
const FLAKES: Kind = { n: 16, fall: 12, sway: 6, w: 1, h: 1, colors: [0xffffff, 0xffffff, 0xdfeaf2] };
const RAIN: Kind = { n: 900, per: true, fall: 210, blow: -8, sway: 0, w: 1, h: 6, colors: [0xffffff], alpha: 0.75, drop: 'drop' };
const GUST: Kind = { n: 850, per: true, fall: 260, blow: -190, sway: 0, w: 5, h: 7, colors: [0xffffff], alpha: 0.75, drop: 'slant' };
const TORN: Kind = { n: 5_200, per: true, fall: 34, blow: -150, sway: 26, w: 3, h: 2, colors: [0x92cc4e, 0x64a438, 0x92cc4e] };
const WIND: Kind = { n: 15_000, per: true, fall: 0, blow: -230, sway: 2, w: 22, h: 1, colors: [0xffffff], alpha: 0.4 };
const SNOW: Kind = { n: 620, per: true, fall: 26, blow: -7, sway: 9, w: 1, h: 1, colors: [0xffffff, 0xffffff, 0xdfeaf2] };
const BLIZZARD: Kind = { n: 420, per: true, fall: 62, blow: -120, sway: 14, w: 2, h: 1, colors: [0xffffff, 0xffffff, 0xdfeaf2] };
const HAZE: Kind = { n: 4_500, per: true, fall: -9, sway: 10, w: 9, h: 1, colors: [0xfff6c8], alpha: 0.3 };

/** Petals in spring, leaves in autumn, a few flakes in winter. */
const AIR: Record<Season, readonly Kind[]> = { 0: [PETALS], 1: [], 2: [LEAVES], 3: [FLAKES] };
/** What the weather brings, and the colour it lays over everything. */
const SKY: Record<Exclude<WeatherId, 'sun'>, { kinds: readonly Kind[]; veil: number; alpha: number }> = {
  rain: { kinds: [RAIN], veil: 0x243a60, alpha: 0.3 },
  fog: { kinds: [], veil: 0xe4ece8, alpha: 0.2 },
  storm: { kinds: [GUST, TORN, WIND], veil: 0x282c52, alpha: 0.36 },
  heat: { kinds: [HAZE], veil: 0xffd84a, alpha: 0.13 },
  snow: { kinds: [SNOW], veil: 0xa9c1de, alpha: 0.26 },
};
/** Seconds until other weather has come in. */
const FADE = 2.5;
const frac = (v: number): number => v - Math.floor(v), noise = (n: number): number => frac(Math.sin(n * 12.9898) * 43758.5453);

/** Petals, leaves and the weather in front of a scene. They only move, and never get in the way. */
export class Drift {
  private bits: { img: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image; kind: Kind }[] = [];
  private banks: Phaser.GameObjects.Image[] = [];
  private rings: Phaser.GameObjects.Rectangle[] = [];
  private veil: Phaser.GameObjects.Rectangle;
  private key = '';
  /** How much of it is there, from 0 to 1. */
  private part = 1;
  private last = 0;

  constructor(private scene: Phaser.Scene, private depth: number, private calm: MediaQueryList) {
    this.veil = scene.add.rectangle(0, 0, 1, 1, 0xffffff).setOrigin(0).setDepth(depth - 0.01).setVisible(false);
  }

  /** Without a season there is only the sky, or nothing at all inside of a house. */
  update(time: number, season: Season | undefined, weather: WeatherId = 'sun'): void {
    const { calm, scene } = this, { x, y, width, height } = scene.cameras.main.worldView, sky = weather === 'sun' ? undefined : SKY[weather], winter = season === 3;
    const area = width * height, key = [season, weather, calm.matches, Math.round(area / 4_000)].join();
    this.part = Math.min(1, this.part + (this.last ? Math.min(0.2, (time - this.last) / 1000) / FADE : 1));
    this.last = time;
    if (key !== this.key) {
      // The first look at a place shows it as it is. After that the weather comes and goes slowly.
      if (this.key && this.key.split(',')[1] !== weather) this.part = 0;
      this.key = key;
      this.build(season, weather, area);
    }
    this.veil.setVisible(!!sky);
    const t = time / 1000;
    if (sky) {
      // Lightning only takes the grey away for a moment.
      const bolt = weather === 'storm' && !winter && !calm.matches ? sinceBolt(performance.now()) : Infinity, light = bolt < 900 ? (bolt < 110 ? bolt / 110 : 1 - (bolt - 110) / 790) : 0;
      this.veil.setPosition(x - 1, y - 1).setSize(width + 2, height + 2).setFillStyle(light > 0 ? 0xfff0c8 : winter && weather === 'storm' ? 0x9fb4d0 : sky.veil, (light > 0 ? 0.3 * light : sky.alpha) * this.part);
    }
    // They stay where they are in the world while the camera moves, and come in again on the other side.
    const wrap = (v: number, from: number, size: number): number => from + ((((v - from) % size) + size) % size);
    this.bits.forEach(({ img, kind }, i) => {
      const speed = 0.7 + ((i * 37) % 10) / 14, w = width + kind.w * 2, h = height + kind.h * 2;
      const sway = kind.sway * (kind.blow === undefined ? t * 0.3 : 0) + Math.sin(t * 0.8 + i * 1.9) * kind.sway * 0.5;
      img.setPosition(Math.round(wrap(noise(i + 1.3) * 5_000 + t * (kind.blow ?? 0) * speed + sway, x - kind.w, w)), Math.round(wrap(noise(i * 1.7 + 8.1) * 5_000 + t * kind.fall * speed, y - kind.h, h)));
      if (kind === HAZE) img.setAlpha(kind.alpha! * this.part * Math.abs(Math.sin(t * 0.7 + i)));
      else if (this.part < 1) img.setAlpha((kind.alpha ?? 0.9) * this.part);
    });
    this.banks.forEach((b, i) => {
      const w = width + FOG.w * 2, move = calm.matches ? 0 : t * (4 + (i % 3) * 3) * (i % 2 ? 1 : -1);
      b.setPosition(Math.round(wrap(i * 131.7 + move, x - FOG.w, w)), Math.round(y + ((i + 0.5) / this.banks.length) * height - FOG.h / 2 + (calm.matches ? 0 : Math.sin(t * 0.25 + i * 2) * 5))).setAlpha(this.part);
    });
    // Drops that hit the ground
    this.rings.forEach((r, i) => {
      const at = t / 0.55 + i * 0.37, n = Math.floor(at), k = at - n;
      r.setPosition(Math.round(wrap(noise(n * 3.1 + i) * 9_000, x, width)), Math.round(wrap(noise(n * 5.7 + i * 2.3) * 9_000, y, height))).setSize(k < 0.3 ? 1 : k < 0.6 ? 3 : 5, 1).setAlpha(0.55 * (1 - k) * this.part);
    });
  }

  private build(season: Season | undefined, weather: WeatherId, area: number): void {
    const { scene, depth, calm } = this, winter = season === 3, wet = weather === 'rain' || (weather === 'storm' && !winter);
    [...this.bits.map((b) => b.img), ...this.banks, ...this.rings].forEach((o) => o.destroy());
    // Nothing floats through the rain.
    const air = season === undefined || wet || weather === 'snow' ? [] : AIR[season], sky = weather === 'sun' ? [] : weather === 'storm' && winter ? [BLIZZARD, WIND] : SKY[weather].kinds;
    this.bits = calm.matches ? [] : [...air, ...sky].flatMap((kind) => Array.from({ length: kind.per ? Math.round(Math.min(170, Math.max(4, area / kind.n))) : kind.n }, (_, i) => {
      const img = kind.drop ? scene.add.image(0, 0, this.pic(`wx-${kind.drop}`, () => drawRaindrop(kind.drop === 'slant'))).setOrigin(0) : scene.add.rectangle(0, 0, kind.w, kind.h, kind.colors[i % kind.colors.length]).setOrigin(0);
      return { img: img.setDepth(depth).setAlpha((kind.alpha ?? 0.9) * this.part), kind };
    }));
    this.banks = weather !== 'fog' ? [] : Array.from({ length: Math.min(9, 3 + Math.round(area / 16_000)) }, (_, i) => scene.add.image(0, 0, this.pic(`wx-fog${i % 3}`, () => drawFog(i % 3))).setOrigin(0).setDepth(depth));
    this.rings = !wet || calm.matches ? [] : Array.from({ length: Math.round(Math.min(40, Math.max(4, area / 3_400))) }, () => scene.add.rectangle(0, 0, 3, 1, 0xcfeaf6).setDepth(depth));
  }

  private pic(key: string, paint: () => HTMLCanvasElement): string {
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paint());
    return key;
  }
}
