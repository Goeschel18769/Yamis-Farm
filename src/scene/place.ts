import { rect, type Ctx } from '../art/pixel';
import type { Held } from '../art/tools';

/** What a place gets to draw on. Everything is measured in art pixels. */
export interface View {
  c: Ctx;
  w: number;
  h: number;
  /** Rows under the bars at the top and the bottom. */
  top: number;
  bottom: number;
  /** How wide the bar at the bottom is. */
  bar: number;
  /** CSS pixels per art pixel. */
  zoom: number;
  /** A finger instead of a mouse. */
  touch: boolean;
  /** The player asked for less motion. */
  calm: boolean;
}

/** Somewhere to work with your hands, drawn on one canvas. */
export interface Place {
  /** What has to fit between the bars: in a wide window, and in a tall one. The bigger picture wins. */
  readonly sizes: readonly (readonly [w: number, h: number])[];
  /** It has its own time of the day, so the light of the farm stays away. */
  readonly ownLight?: boolean;
  /** Under a roof there is no snow, and there are no leaves in the air. */
  readonly indoors?: boolean;
  /** The view has a new size. */
  fit(): void;
  draw(dt: number): void;
  /** Marks on top, which stay bright at night. */
  marks?(dt: number): void;
  down(x: number, y: number): void;
  move(x: number, y: number, held: boolean): void;
  up?(): void;
  /** The wheel, or the arrow keys, in art pixels. */
  scroll?(by: number): void;
  /** The pointer is gone. */
  out(): void;
  /** Somebody walks away. */
  leave?(): void;
  readonly cursor: string;
}

export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
/** Goes back and forth between 0 and 1. */
export const swing = (t: number): number => { const k = t % 2; return k < 1 ? k : 2 - k; };

/** A small arrow that points down at (x, y + 4), to where there is something to do. */
export function arrow(c: Ctx, x: number, y: number): void {
  for (let j = 0; j < 6; j++) rect(c, x - 6 + j, y - 1 + j, 12 - j * 2, 1, '#2b190f');
  for (let j = 0; j < 4; j++) rect(c, x - 4 + j, y + j, 8 - j * 2, 1, '#ffd84a');
}

/** Something in the hand, with the end of its handle at (x, y). It strikes to the left, or to the right with `flip` below zero. */
export function wield(c: Ctx, t: Held, x: number, y: number, turn: number, flip = 1): void {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(flip < 0 ? -1 : 1, 1);
  c.rotate(turn);
  c.drawImage(t.el, -t.x, -t.y);
  c.restore();
}

interface Bit { x: number; y: number; vx: number; vy: number; left: number; color: string; size: number; g: number }
/** Splinters, leaves, sparks and drops. */
export class Bits {
  private list: Bit[] = [];
  constructor(private view: View) {}

  add(n: number, x: number, y: number, colors: readonly string[], o: { speed?: number; up?: number; g?: number; time?: number; spread?: number } = {}): void {
    const { speed = 40, up = 30, g = 140, time = 0.6, spread = 2 } = o;
    for (let i = 0; i < (this.view.calm ? n / 3 : n); i++) this.list.push({ x: x + (Math.random() - 0.5) * spread * 2, y: y + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 2 * speed, vy: -Math.random() * up - up * 0.3, left: time * (0.5 + Math.random() * 0.7), color: colors[Math.floor(Math.random() * colors.length)], size: 1 + +(Math.random() < 0.35), g });
  }

  draw(dt: number): void {
    for (const b of this.list) {
      b.left -= dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      rect(this.view.c, b.x, b.y, b.size, b.size, b.color);
    }
    this.list = this.list.filter((b) => b.left > 0);
  }
}
