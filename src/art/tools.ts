import { canvas, rect, shade } from './pixel';

/** Tools as big as they look in somebody's hand. They stand upright and turn around the end of their handle, at (x, y). */
export interface Held { el: HTMLCanvasElement; x: number; y: number }
export type HeldTool = 'axe' | 'pickaxe' | 'shovel' | 'hammer' | 'brush';

/** What tools are made of: old iron, copper, iron, gold and crystal. */
export const METAL: readonly string[] = ['#9c968d', '#d8763a', '#b8c4cc', '#f7c93a', '#7fe0e8'];
const WOOD = '#a8713f';
const made = new Map<string, Held>();

/** `color` is the paint on the brush, or the metal of everything else. */
export function heldTool(id: HeldTool, color = id === 'brush' ? '' : METAL[0]): Held {
  const key = id + color, IRON = id === 'brush' ? '#a3a9a6' : color;
  let tool = made.get(key);
  if (tool) return tool;
  const w = 25, h = 26, x = 12, { el, ctx } = canvas(w, h);
  const R = (a: number, b: number, c: number, d: number, paint: string): void => rect(ctx, a, b, c, d, paint);
  R(x - 1, 3, 3, h - 3, WOOD);
  R(x - 1, 3, 1, h - 3, shade(WOOD, 1.2));
  R(x + 1, 3, 1, h - 3, shade(WOOD, 0.62));
  R(x - 1, h - 3, 3, 3, shade(WOOD, 0.5));
  if (id === 'axe') {
    for (let k = 0; k < 9; k++) {
      const a = x - 2 - k, top = 5 - Math.round(k * 0.45), bottom = 11 + Math.round(k * 0.55);
      R(a, top, 1, bottom - top, k > 6 ? shade(IRON, 1.5) : k > 4 ? shade(IRON, 1.12) : IRON);
      R(a, bottom - 1, 1, 1, shade(IRON, 0.6));
      R(a, top, 1, 1, shade(IRON, 1.25));
    }
    R(x - 2, 4, 6, 8, shade(IRON, 0.75));
    R(x - 2, 4, 6, 1, IRON);
    R(x - 1, 2, 3, 2, shade(WOOD, 0.8));
  } else if (id === 'pickaxe') {
    for (let k = -11; k <= 11; k++) {
      const top = 2 + Math.round((k / 11) ** 2 * 6), thick = Math.max(2, 5 - Math.floor(Math.abs(k) / 3));
      R(x + k, top, 1, thick, Math.abs(k) > 8 ? shade(IRON, 1.4) : IRON);
      R(x + k, top, 1, 1, shade(IRON, 1.25));
      R(x + k, top + thick - 1, 1, 1, shade(IRON, 0.6));
    }
    R(x - 2, 1, 5, 7, shade(IRON, 0.72));
    R(x - 2, 1, 5, 1, IRON);
  } else if (id === 'shovel') {
    for (let k = 0; k < 11; k++) { const half = k < 7 ? 4 : 4 - (k - 6); R(x - half, 9 - k, half * 2 + 1, 1, k > 7 ? shade(IRON, 1.4) : IRON); R(x - half, 9 - k, 1, 1, shade(IRON, 1.3)); R(x + half, 9 - k, 1, 1, shade(IRON, 0.62)); }
    R(x - 1, 4, 3, 7, shade(IRON, 0.72));
    R(x - 1, 4, 1, 7, shade(IRON, 1.05));
  } else if (id === 'hammer') {
    R(x - 8, 2, 15, 8, IRON);
    R(x - 8, 2, 15, 2, shade(IRON, 1.25));
    R(x - 8, 8, 15, 2, shade(IRON, 0.62));
    R(x - 9, 1, 3, 10, shade(IRON, 0.85));
    R(x - 9, 1, 1, 10, shade(IRON, 1.5));
    R(x + 5, 3, 3, 6, shade(IRON, 0.75));
    R(x - 2, 2, 5, 8, shade(IRON, 0.8));
  } else {
    const paint = color || '#e8dcc6';
    R(x - 1, 11, 3, h - 14, WOOD);
    R(x - 5, 8, 11, 4, IRON);
    R(x - 5, 8, 11, 1, shade(IRON, 1.25));
    R(x - 5, 11, 11, 1, shade(IRON, 0.6));
    R(x - 5, 0, 11, 8, paint);
    R(x - 5, 0, 2, 8, shade(paint, 1.2));
    R(x + 4, 0, 2, 8, shade(paint, 0.75));
    for (let k = -3; k < 5; k += 2) R(x + k, 0, 1, 2 + (k & 2), shade(paint, 0.82));
  }
  tool = { el, x, y: h };
  made.set(key, tool);
  return tool;
}

/** The watering can, green or in a better metal. Its window shows how much is left in it, up to six rows of water. */
export function drawCan(level: number, metal = 0): HTMLCanvasElement {
  const { el, ctx } = canvas(24, 17), R = (x: number, y: number, w: number, h: number, paint: string): void => rect(ctx, x, y, w, h, paint);
  const green = metal ? shade(METAL[metal], 0.9) : '#4f8f7a', hi = shade(green, 1.25), lo = shade(green, 0.62);
  // spout and rose
  for (let k = 0; k < 7; k++) { R(3 + k, 6 + k * 0.9, 2, 3, green); R(3 + k, 6 + k * 0.9, 2, 1, hi); }
  R(1, 3, 3, 6, lo); R(1, 3, 1, 6, hi);
  // body
  R(8, 5, 12, 11, green); R(8, 5, 2, 11, hi); R(18, 5, 2, 11, lo); R(8, 15, 12, 1, lo); R(7, 5, 14, 2, hi); R(7, 6, 14, 1, lo);
  // handles
  R(9, 1, 10, 1, lo); R(8, 2, 1, 3, lo); R(19, 2, 1, 3, lo); R(9, 2, 10, 1, green);
  R(21, 8, 2, 1, lo); R(22, 9, 1, 4, lo); R(20, 13, 3, 1, lo);
  // the window
  R(11, 8, 6, 7, '#1f3b38');
  if (level > 0) { R(11, 15 - level, 6, level, '#4fa8d8'); R(11, 15 - level, 6, 1, '#bfe8f5'); }
  return el;
}
