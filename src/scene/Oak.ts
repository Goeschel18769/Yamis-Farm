import { cursor } from '../art/cursors';
import { BOUGH, HOOKS, drawGlow, drawGuest, drawLantern, drawOak } from '../art/oak';
import { rect } from '../art/pixel';
import type { Game } from '../core/game';
import type { Ui } from '../ui/ui';
import { Hoist } from './Hoist';
import { Bits, clamp, type Place, type View } from './place';

/** The old oak gets its lanterns at dusk: pull each one up on its rope and let go at the hook. */
export class Oak implements Place {
  readonly sizes = [[250, 150], [176, 178]] as const;
  readonly ownLight = true;
  private back!: HTMLCanvasElement;
  private backKey = '';
  private mid = 0;
  private ground = 0;
  /** How many there are this time, how many hang, and since when. */
  private all: number;
  private lit: number[] = [];
  private hoist: Hoist | undefined;
  private bits: Bits;
  private t = 0;
  private over = 0;
  private level: number;
  private held = false;
  private flies = Array.from({ length: 26 }, (_, i) => ({ x: Math.random(), y: Math.random(), a: i * 1.7 }));

  constructor(private view: View, private farm: Game, private ui: Ui) {
    const work = farm.handWork('oak');
    this.bits = new Bits(view);
    this.level = farm.level;
    this.all = Math.min(HOOKS.length, work?.steps ?? 3);
    this.lit = Array.from({ length: work?.next ?? 0 }, () => -9);
    this.next();
  }

  fit(): void {
    const { w, h, top, bottom } = this.view;
    this.mid = Math.round(w / 2);
    this.ground = h - bottom - 25 - Math.round(Math.max(0, h - bottom - top - 178) * 0.25);
    this.backKey = '';
  }

  private next(): void {
    const k = this.lit.length;
    this.hoist = k < this.all ? new Hoist(HOOKS[k].y, 26 + k * 9, this.view.touch ? 4.5 : 3.5, (id) => this.ui.sound.play(id, 0.03)) : undefined;
  }

  /** The ring of a lantern that hangs `up` pixels over the ground. */
  private ring(k: number, up: number): { x: number; y: number } {
    return { x: this.mid + HOOKS[k].x, y: this.ground - up - 13 };
  }

  private light(): void {
    const k = this.lit.length, { x, y } = this.ring(k, HOOKS[k].y), { misses } = this.hoist!;
    this.lit.push(this.t);
    this.ui.sound.play('light');
    this.bits.add(16, x, y + 6, ['#ffe07a', '#ffb52e', '#fffbe0'], { speed: 34, up: 34, g: 40, time: 0.9, spread: 4 });
    this.farm.learn('lantern');
    const r = this.farm.craft('oak', Math.max(0, 1 - misses / 3));
    if (!r.ok || r.built) this.finish(); else this.next();
  }

  /** All of them hang, whoever did the rest. */
  private finish(): void {
    this.over = 0.01;
    this.hoist = undefined;
    while (this.lit.length < this.all) this.lit.push(this.t);
    this.ui.sound.play('built');
    for (let k = 0; k < 3; k++) this.bits.add(18, this.mid + (k - 1) * 56, this.ground - 96, ['#ffd84a', '#ffe9a8', '#f07a1c', '#8fce4e'], { speed: 60, up: 60, g: 60, time: 1.8, spread: 20 });
  }

  down(): void {
    this.held = true;
    if (this.over) { if (this.over > 1.2) this.ui.leave(); return; }
    this.hoist?.pull();
  }

  move(): void {}

  up(): void {
    this.held = false;
    if (this.hoist?.release()) this.light();
  }

  out(): void {
    this.up();
  }

  draw(dt: number): void {
    const { view, farm, mid, ground, lit, hoist } = this, { c, w, h, calm } = view, season = farm.season, key = String(season);
    this.t += dt;
    // The builders were faster.
    if (!this.over && !farm.handWork('oak')) this.finish();
    if (this.over && (this.over += dt) > 6) return this.ui.leave();
    hoist?.step(dt);
    if (key !== this.backKey) { this.backKey = key; this.back = drawOak(w, h, ground, this.level, season); }
    c.drawImage(this.back, 0, 0);

    const bright = (k: number): number => clamp((this.t - lit[k]) / 0.5) * (calm ? 1 : 0.92 + 0.08 * Math.sin(this.t * 5 + k * 2));
    // Those of the years before glow deep in the leaves.
    for (let i = 0; i < Math.min(12, (this.level - 1) * 2); i++) {
      const a = i * 2.4 + 0.5, x = mid + Math.cos(a) * (20 + i * 5.4), y = ground - 112 + Math.sin(a) * 19;
      rect(c, x, y, 3, 4, '#ffb52e'); rect(c, x, y + 1, 2, 2, '#ffe9a8');
      drawGlow(c, x + 1, y + 2, 7, 0.5);
    }
    HOOKS.slice(0, this.all).forEach((hook, k) => {
      const x = mid + hook.x, on = k < lit.length, now = k === lit.length && hoist, y = this.ring(k, on ? hook.y : now ? hoist.up : 0).y, bough = ground - hook.y - BOUGH - 1;
      if (on) {
        const sway = calm ? 0 : Math.round(Math.sin(this.t * 1.3 + k * 2) * 0.8);
        rect(c, x, bough, 1, y - bough, '#d9c9a0');
        drawGlow(c, x + sway, y + 6, 26 + (this.over ? 8 * clamp(this.over) : 0), bright(k));
        drawLantern(c, x + sway, y, true, calm ? 0 : Math.abs(Math.sin(this.t * 7 + k)));
        // light on the grass
        c.fillStyle = `rgba(255,190,90,${0.13 * bright(k)})`;
        for (let j = -3; j <= 3; j++) c.fillRect(x - 24 + Math.abs(j) * 4, ground + 2 + j * 2, 48 - Math.abs(j) * 8, 2);
        return;
      }
      if (now) {
        // The rope runs over the bough and down to the trunk.
        rect(c, x, bough, 1, y - bough - 2, '#d9c9a0');
        const s = Math.sign(hook.x), to = mid + s * 15, steps = Math.abs(x - to);
        for (let i = 0; i <= steps; i++) rect(c, x - s * i, bough + (i / steps) ** 0.8 * (ground - 14 - bough), 1, 2, '#b8a67c');
        this.drawHook(x, this.ring(k, hook.y).y, hoist.near);
      }
      rect(c, x - 6, ground + 1, 13, 2, 'rgba(10,8,40,.35)');
      drawLantern(c, x, y, false);
    });
    // Everybody who sees the light comes closer.
    lit.forEach((_, k) => {
      // They stand between the lanterns that still wait on the ground.
      const s = k % 2 ? 1 : -1, goal = mid + [-58, 57, -34, 34, 0][k], from = mid + s * (w / 2 + 14), at = clamp((this.t - lit[k]) / 3);
      drawGuest(c, Math.round(from + (goal - from) * at), ground + [18, 20, 23, 17, 27][k], k, calm ? 0 : at < 1 ? Math.floor(this.t * 8) % 2 : this.over ? Math.round(Math.abs(Math.sin(this.over * 7 + k)) * 4) : 0);
    });
    this.flies.slice(0, 6 + lit.length * 4).forEach((f, i) => {
      const x = (f.x + Math.sin(this.t * 0.21 + f.a) * 0.09) * w, y = ground - 6 - f.y * 74 + Math.sin(this.t * 0.7 + f.a) * 7, on = Math.sin(this.t * 1.8 + i * 1.3);
      if (calm || on > -0.2) rect(c, x, y, on > 0.6 ? 2 : 1, on > 0.6 ? 2 : 1, on > 0.6 ? '#f2ff9a' : '#b9d860');
    });
    this.bits.draw(dt);
  }

  /** Where the lantern belongs. */
  private drawHook(x: number, y: number, near: boolean): void {
    const { c } = this.view, color = near ? '#a8f05a' : '#ffe9c0', q = near || this.view.calm ? 0 : Math.round((Math.sin(this.t * 4) + 1) / 2);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const a = x + i * (8 + q), b = y + 5 + j * (9 + q);
      rect(c, i < 0 ? a : a - 3, b, 4, 1, color);
      rect(c, a, j < 0 ? b : b - 3, 1, 4, color);
    }
  }

  marks(): void {
    const { ui, hoist, view: { zoom } } = this;
    if (ui.busy || !hoist || this.held || this.farm.state.learned.includes('lantern')) return ui.guide();
    const { x, y } = this.ring(this.lit.length, 0);
    ui.guide({ kind: 'hold', x: x * zoom, y: (y + 8) * zoom });
  }

  get cursor(): string {
    return this.over ? 'pointer' : cursor(this.held ? 'grab' : 'hand');
  }
}
