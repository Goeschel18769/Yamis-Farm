import { PLOT_COUNT, isGlassPlot } from '../core/balance';
import type { Crop, PlantKind } from '../core/crops';
import type { Season } from '../core/seasons';
import { blob, canvas, random, rect, shade, type Ctx } from './pixel';

/** Plants for the close-up view. One tile is 32 pixels wide, plants may stick out at the top. */
export const CTILE = 32;
export const FRAME = { w: 48, h: 68, x: 8, y: 32 };

export type Layer = 'sprout' | 'young' | 'grown' | 'base' | number;

interface Spot { x: number; y: number; w: number; h: number }

const box = (x: number, y: number, w: number, h: number): Spot => ({ x, y, w, h });

/** Where the parts of a ripe plant can be grabbed, in tile pixels. */
const SPOTS: Record<PlantKind, readonly Spot[]> = {
  grain: [box(0, -2, 11, 32), box(11, -2, 10, 32), box(21, -2, 11, 32)],
  corn: [box(4, 1, 9, 13), box(20, -2, 9, 13), box(13, 9, 9, 13)],
  herb: [box(0, 3, 11, 26), box(11, 3, 10, 26), box(21, 3, 11, 26)],
  flower: [box(1, -8, 14, 36), box(17, -8, 14, 36)],
  root: [box(1, 6, 10, 21), box(11, 6, 10, 21), box(21, 6, 10, 21)],
  bulb: [box(1, 4, 10, 23), box(11, 4, 10, 23), box(21, 4, 10, 23)],
  leaf: [box(0, 8, 16, 20), box(16, 8, 16, 20)],
  gourd: [box(4, 7, 24, 21)],
  bush: [box(4, -2, 9, 10), box(18, -5, 9, 10), box(8, 10, 9, 10), box(21, 9, 9, 10)],
  vine: [box(3, -9, 9, 12), box(19, -6, 9, 12), box(11, 3, 9, 12), box(21, 10, 9, 12)],
  tree: [box(3, -17, 8, 8), box(18, -21, 8, 8), box(24, -10, 8, 8), box(8, -7, 8, 8), box(14, -14, 8, 8)],
};

const LOW_BUSH: readonly Spot[] = [box(2, 11, 9, 10), box(12, 8, 9, 10), box(21, 12, 9, 10), box(12, 18, 9, 10)];

export const spotsOf = (c: Crop): readonly Spot[] => (c.id === 'strawberry' ? LOW_BUSH : SPOTS[c.plant]);

/** Line in tile pixels below which roots are hidden in the soil. */
export const SOIL_LINE = 25;

const G = '#5fae3c', DARK = '#377a2b', LIGHT = '#8fce4e', PALE = '#a5d85c', DEEP = '#2a5c28';
const LEAVES = [LIGHT, G, '#3f822f', DEEP];
const LEAVES_LIGHT = [PALE, '#6fb944', '#4c9137', DEEP];

/**
 * Draws one layer of a plant. 'base' is what stays behind a ripe plant's parts,
 * a number is that part alone. All layers share one frame, so they simply stack.
 */
export function drawCloseup(c: Crop, layer: Layer, sway = 0): HTMLCanvasElement {
  const { el, ctx } = canvas(FRAME.w, FRAME.h);
  ctx.translate(FRAME.x, FRAME.y);
  const R = (x: number, y: number, w: number, h: number, color: string): void => rect(ctx, x, y, w, h, color);
  const col = c.color, hi = shade(col, 1.22), lo = shade(col, 0.68), mid = shade(col, 0.85);
  const part = typeof layer === 'number' ? layer : -1;
  const base = layer === 'base';
  const size = layer === 'sprout' ? 0 : layer === 'young' ? 0.45 : layer === 'grown' ? 0.8 : 1;
  const ripe = base || part >= 0;
  const stem = (x: number, y: number, h: number, color = G): void => R(x, y - h, 1, h, color);

  if (layer === 'sprout' && c.plant !== 'tree') {
    for (const [x, y] of [[6, 27], [16, 25], [26, 27]]) {
      R(x - 3, y, 7, 2, '#5f3a20');
      stem(x, y, 5);
      R(x - 3, y - 6, 3, 2, LIGHT);
      R(x - 3, y - 5, 2, 1, G);
      R(x + 1, y - 7, 3, 2, G);
      R(x + 2, y - 7, 2, 1, LIGHT);
    }
    return el;
  }

  /** Round fruit, about 7 pixels wide. */
  const ball = (x: number, y: number, leaf = true): void => {
    R(x - 2, y - 3, 5, 7, col);
    R(x - 3, y - 2, 7, 5, col);
    R(x - 2, y - 2, 2, 2, hi);
    R(x + 2, y + 1, 2, 2, lo);
    R(x - 1, y + 3, 4, 1, lo);
    if (leaf) {
      R(x - 1, y - 4, 3, 1, DARK);
      R(x, y - 5, 1, 2, DARK);
    }
  };
  /** Long hanging fruit: chili, eggplant, cucumber, pods. */
  const pod = (x: number, y: number, w: number, h: number): void => {
    R(x, y - 2, 2, 2, DARK);
    R(x - (w >> 1), y, w, h - 1, col);
    R(x - (w >> 1), y, 1, h - 2, hi);
    R(x - (w >> 1) + w - 1, y + 1, 1, h - 2, lo);
    R(x - (w >> 1) + 1, y + h - 1, Math.max(1, w - 2), 1, lo);
  };
  /** Cluster of small berries. */
  const cluster = (x: number, y: number): void => {
    for (const [i, j] of [[-3, -2], [0, -3], [3, -2], [-2, 1], [2, 1], [0, 4]]) {
      R(x + i - 1, y + j - 1, 3, 3, col);
      R(x + i - 1, y + j - 1, 1, 1, hi);
      R(x + i + 1, y + j + 1, 1, 1, lo);
    }
    R(x, y - 6, 1, 3, DARK);
  };
  const fruit = (x: number, y: number): void => {
    if (c.icon === 'berry') cluster(x, y);
    else if (c.icon === 'long') pod(x, y - 4, c.id === 'eggplant' || c.id === 'cocoa' ? 6 : 4, c.id === 'chili' ? 8 : 10);
    else ball(x, y);
  };
  const center = (s: Spot): [number, number] => [s.x + (s.w >> 1), s.y + (s.h >> 1)];

  switch (c.plant) {
    case 'grain': {
      const sheaf = (x: number, y: number): void => {
        [[-3, 24, -7], [0, 27, -7], [3, 23, -7], [-2, 21, 0], [2, 24, 0]].forEach(([dx, full, dy], i) => {
          const h = Math.round(full * size);
          const X = x + dx + (i % 2 ? sway : 0), Y = y + dy, top = Y - h;
          R(x + dx, top + (ripe ? 8 : 2), 1, h - (ripe ? 8 : 2), ripe ? shade(col, i > 2 ? 0.8 : 0.66) : i % 2 ? G : DARK);
          R(x + dx + 1, Y - h / 2, 1, 3, ripe ? mid : LIGHT);
          if (size < 0.5) return R(X, top, 1, 4, LIGHT);
          const ear = ripe ? col : PALE;
          for (let k = 0; k < 5; k++) {
            R(X - 1, top + k * 2, 1, 2, shade(ear, 1.18));
            R(X, top + k * 2, 1, 2, k % 2 ? ear : shade(ear, 0.9));
            R(X + 1, top + k * 2 + 1, 1, 2, shade(ear, 0.7));
          }
          if (c.id !== 'rice') {
            R(X, top - 3, 1, 3, shade(ear, 1.18));
            R(X - 2, top - 1, 1, 2, ear);
            R(X + 2, top, 1, 2, shade(ear, 0.8));
          }
        });
      };
      [5, 16, 27].forEach((x, i) => {
        if (base) for (const o of [-3, 0, 3]) R(x + o, 26 - (o ? 0 : 1), 1, 3, shade(col, 0.72));
        else if (!ripe || part === i) sheaf(x, 29);
      });
      break;
    }

    case 'corn': {
      if (part < 0) for (const [x, y, full] of [[7, 28, 36], [24, 28, 39], [16, 30, 31]]) {
        const h = Math.round(full * size);
        R(x, y - h, 2, h, DARK);
        R(x, y - h, 1, h, G);
        for (let k = 4; k < h - 3; k += 8) {
          R(x - 4, y - k - 4, 4, 2, LIGHT);
          R(x - 7, y - k - 3, 3, 2, G);
          R(x - 8, y - k - 1, 2, 3, DARK);
          R(x + 2, y - k - 8, 4, 2, G);
          R(x + 6, y - k - 7, 2, 2, G);
          R(x + 7, y - k - 5, 2, 3, DARK);
        }
        if (size > 0.5) for (const o of [-2, 0, 2]) R(x + o + sway, y - h - 4 + Math.abs(o), 1, 5, '#d9c48a');
      }
      if (part >= 0) {
        const [x, y] = center(SPOTS.corn[part]);
        R(x - 2, y - 5, 5, 10, col);
        for (let k = 0; k < 5; k++) for (let i = 0; i < 2; i++) R(x - 2 + i * 2 + (k % 2), y - 5 + k * 2, 1, 1, i ? lo : hi);
        R(x - 3, y, 2, 6, LIGHT);
        R(x + 2, y - 1, 2, 7, G);
        R(x - 1, y + 4, 3, 2, DARK);
        R(x - 1, y - 7, 1, 2, '#b98a4a');
        R(x + 1, y - 7, 1, 2, '#d9c48a');
      }
      break;
    }

    case 'herb': {
      const bunch = (x: number): void => {
        for (const [dx, full] of [[-3, 17], [0, 22], [3, 18]]) {
          const h = Math.round(full * size), X = x + dx;
          stem(X, 28, h, DARK);
          for (let k = 2; k < h; k += 4) {
            const m = k > h / 2 ? sway : 0;
            R(X - 2 + m, 28 - k - 2, 2, 3, col);
            R(X - 2 + m, 28 - k - 2, 1, 1, hi);
            R(X + 1 + m, 28 - k - 4, 2, 3, mid);
            R(X + 2 + m, 28 - k - 2, 1, 1, lo);
          }
          R(X - 1 + sway, 28 - h - 2, 3, 3, ripe ? hi : col);
        }
      };
      [5, 16, 27].forEach((x, i) => {
        if (base) for (const o of [-3, 0, 3]) R(x + o, 26, 1, 3, DARK);
        else if (!ripe || part === i) bunch(x);
      });
      break;
    }

    case 'flower': {
      const tall = c.minutes < 60;
      [8, 24].forEach((x, i) => {
        if (base) {
          R(x, 25, 2, 4, DARK);
          return;
        }
        if (ripe && part !== i) return;
        const h = Math.round((tall ? 27 : 12) * size);
        if (tall) {
          R(x, 28 - h, 2, h, DARK);
          R(x, 28 - h, 1, h, G);
          for (const [k, d] of [[8, -1], [14, 1], [20, -1]]) if (k < h) {
            R(x + (d < 0 ? -6 : 2), 28 - k, 6, 3, G);
            R(x + (d < 0 ? -5 : 2), 28 - k, 4, 1, LIGHT);
          }
          const X = x + 1 + sway, Y = 28 - h - 2;
          if (!ripe) R(X - 2, Y, 5, 5, size > 0.5 ? DARK : LIGHT);
          else {
            R(X - 3, Y - 6, 7, 13, mid);
            R(X - 6, Y - 3, 13, 7, mid);
            R(X - 5, Y - 5, 11, 11, col);
            R(X - 5, Y - 5, 3, 3, hi);
            R(X - 1, Y - 6, 2, 2, hi);
            R(X - 2, Y - 2, 5, 5, '#5a3420');
            R(X - 2, Y - 2, 2, 2, '#8a5a35');
          }
        } else for (const o of [-5, 0, 5]) {
          const t = h - (o ? 2 : 0), X = x + o, Y = 28 - t;
          stem(X, 28, t);
          R(X - 2, 24, 2, 3, LIGHT);
          R(X + 1, 22, 1, 5, DARK);
          if (ripe) {
            R(X - 2, Y - 4, 5, 5, col);
            R(X - 3, Y - 6, 2, 4, hi);
            R(X + 2, Y - 6, 2, 4, mid);
            R(X, Y - 7, 1, 4, col);
            R(X, Y - 3, 1, 4, '#e8452a');
            R(X - 1, Y - 2, 1, 2, '#f7c93a');
          } else if (size > 0.5) R(X - 1, Y - 2, 2, 3, mid);
        }
      });
      break;
    }

    case 'root': {
      const round = c.icon === 'round' || c.id === 'beetroot' || c.id === 'turnip';
      const width = (k: number): number => (round ? [5, 7, 9, 9, 9, 9, 7, 5, 1, 1][k] : [5, 7, 7, 7, 7, 5, 5, 5, 3, 3, 1, 1][k]) ?? 0;
      [6, 16, 26].forEach((x, i) => {
        if (base) {
          R(x - 4, 24, 8, 4, '#4d2e18');
          R(x - 3, 25, 6, 2, '#382010');
          return;
        }
        if (ripe && part !== i) return;
        const top = SOIL_LINE - 3;
        const n = round ? 10 : 12;
        if (ripe) for (let k = 0; k < n; k++) {
          const w = width(k), l = x - (w >> 1);
          R(l, top + k, w, 1, k % 4 === 3 ? mid : col);
          R(l, top + k, w > 5 ? 2 : 1, 1, hi);
          R(l + w - 1, top + k, 1, 1, lo);
        }
        for (const [dx, full] of [[-3, 9], [0, 14], [3, 10]]) {
          const h = Math.round(full * size);
          for (let k = 0; k < h; k++) {
            const X = x + Math.round((dx * k) / h) + (k > h / 2 && dx ? sway : 0), Y = top - 1 - k;
            R(X, Y, 1, 1, c.id === 'beetroot' ? '#8a2a4a' : DARK);
            if (k > 2 || !dx) R(X + (k % 2 ? -1 : 1), Y, 1, 1, k % 2 ? (dx < 0 ? LIGHT : G) : '#4c9137');
            if (round && k > h / 2) R(X - 1, Y, 3, 1, k % 3 ? G : LIGHT);
          }
        }
        R(x - 5, SOIL_LINE, 3, 2, '#8a5733');
        R(x + 3, SOIL_LINE, 3, 2, '#5f3a20');
      });
      break;
    }

    case 'bulb': {
      const leek = c.icon === 'long';
      [6, 16, 26].forEach((x, i) => {
        if (base) {
          R(x - 4, 24, 8, 4, '#4d2e18');
          R(x - 3, 25, 6, 2, '#382010');
          return;
        }
        if (ripe && part !== i) return;
        const top = SOIL_LINE - 4;
        for (const [dx, full, tone] of [[-3, 13, LIGHT], [0, 19, G], [3, 15, DARK], [1, 11, G]] as [number, number, string][]) {
          const h = Math.round(full * size);
          for (let k = 0; k < h; k++) R(x + Math.round((dx * k) / h) + (k > h * 0.6 ? sway : 0), top - k, leek ? 2 : 1, 1, tone);
        }
        if (size > 0.5) {
          if (leek) {
            R(x - 2, top - 3, 5, 6, LIGHT);
            R(x - 2, top + 1, 5, 10, '#eef2dc');
            R(x - 2, top, 1, 10, '#ffffff');
            R(x + 2, top, 1, 11, '#c5cfa8');
          } else {
            [3, 7, 9, 9, 9, 7, 5].forEach((w, k) => {
              R(x - (w >> 1), top + k, w, 1, ripe ? col : mid);
              R(x - (w >> 1), top + k, 2, 1, hi);
              R(x + (w >> 1), top + k, 1, 1, lo);
            });
            R(x, top + 1, 1, 5, mid);
          }
          for (const o of [-1, 0, 1]) R(x + o, top + (leek ? 11 : 7), 1, 2, '#d9c9a8');
        }
        R(x - 5, SOIL_LINE, 3, 2, '#8a5733');
        R(x + 3, SOIL_LINE, 3, 2, '#5f3a20');
      });
      break;
    }

    case 'leaf': {
      const tones = [hi, col, shade(col, 0.8), lo];
      [8, 24].forEach((x, i) => {
        if (base) {
          R(x - 5, 24, 11, 3, '#4a2c18');
          R(x - 1, 23, 3, 3, PALE);
          return;
        }
        if (ripe && part !== i) return;
        const r = Math.max(3, Math.round(8 * size)), y = 26 - r;
        R(x - r + 1, y + r - 1, r * 2 - 1, 3, '#4a2c18');
        blob(ctx, x, y, r, r - 1, tones, 7 + c.name.length);
        if (r > 4) {
          blob(ctx, x - 1, y - 2, r >> 1, r >> 1, [shade(col, 1.45), hi, col, mid], 3);
          for (const [dx, dy] of [[-6, -2], [-4, 3], [3, 3], [5, -2], [0, -6]]) R(x + dx * size, y + dy * size, 2, 1, shade(col, 1.4));
          R(x - 1, y + 1, 1, r - 3, shade(col, 1.4));
          if (c.id === 'kale') for (let k = 0; k < 12; k += 2) R(x - r + 1 + ((k * 5) % (r * 2 - 2)), y - r + 1 + ((k * 7) % (r * 2 - 2)), 1, 1, DEEP);
        }
      });
      break;
    }

    case 'bush': {
      if (part >= 0) {
        fruit(...center(spotsOf(c)[part]));
        break;
      }
      const s = (n: number): number => Math.max(3, Math.round(n * size));
      const y = (n: number): number => Math.round(27 - (27 - n) * size);
      if (c.id === 'strawberry') {
        blob(ctx, 8, y(18), s(9), s(7), LEAVES, 21);
        blob(ctx, 24, y(18), s(9), s(7), LEAVES, 34);
        blob(ctx, 16, y(20), s(11), s(8), LEAVES_LIGHT, 55);
      } else {
        if (size > 0.6) {
          R(15, -11, 2, 39, '#8a5a35');
          R(15, -11, 1, 39, '#b98049');
        }
        blob(ctx, 16, y(-2), s(8), s(7), LEAVES_LIGHT, 13);
        blob(ctx, 9, y(8), s(9), s(8), LEAVES, 21);
        blob(ctx, 23, y(7), s(9), s(9), LEAVES, 34);
        blob(ctx, 16, y(17), s(13), s(9), LEAVES_LIGHT, 55);
        R(14, 24, 5, 5, DARK);
        if (size > 0.5) for (const [a, b] of [[4, 5], [21, 2], [27, 12], [9, 18], [16, 11], [13, -4]]) {
          R(a, y(b), 3, 1, PALE);
          R(a + 1, y(b) + 1, 1, 2, DEEP);
        }
      }
      if (layer === 'grown') for (const p of spotsOf(c)) {
        const [a, b] = center(p);
        R(a - 1, y(b) - 1, 3, 3, '#fff6d8');
        R(a, y(b), 1, 1, '#f7c93a');
      }
      break;
    }

    case 'vine': {
      if (part >= 0) {
        const [x, y] = center(SPOTS.vine[part]);
        if (c.id === 'peas') {
          pod(x - 2, y - 5, 3, 9);
          pod(x + 2, y - 3, 3, 9);
        } else fruit(x, y);
        break;
      }
      for (const x of [2, 28]) {
        R(x, -14, 2, 43, '#8a5a35');
        R(x, -14, 1, 43, '#c99560');
      }
      for (const y of [-12, 0, 12]) {
        R(0, y, 32, 2, '#a8713f');
        R(0, y, 32, 1, '#c99560');
      }
      const r = random(40 + c.name.length);
      const topY = Math.round(26 - 40 * size);
      for (let y = 26; y > topY; y -= 3) for (const x0 of [4, 11, 18, 25]) {
        if (r() < 0.18) continue;
        const x = x0 + Math.round(r() * 3 - 1), t = r() < 0.5 ? G : '#4c9137';
        R(x, y, 5, 4, DARK);
        R(x, y - 1, 4, 4, t);
        R(x, y - 1, 2, 1, LIGHT);
      }
      break;
    }

    case 'gourd': {
      if (part < 0) {
        blob(ctx, 7, 24, Math.max(3, Math.round(8 * size)), Math.max(3, Math.round(5 * size)), LEAVES, 8);
        blob(ctx, 25, 25, Math.max(3, Math.round(8 * size)), Math.max(2, Math.round(5 * size)), LEAVES, 17);
        R(10, 25, 14, 1, DARK);
        if (layer === 'grown') {
          R(14, 18, 5, 5, '#f7d038');
          R(16, 16, 1, 9, '#f7d038');
          R(12, 20, 9, 1, '#f7d038');
          R(16, 20, 1, 1, '#e8862a');
        }
      } else {
        blob(ctx, 16, 18, 12, 9, [hi, col, mid, lo], 90);
        for (const [x, w] of [[8, 1], [12, 1], [16, 1], [20, 1], [24, 1]]) R(x, 11 + Math.abs(x - 16) / 3, w, 15 - Math.abs(x - 16) / 2, c.id === 'melon' ? DARK : mid);
        R(8, 13, 2, 5, hi);
        R(13, 11, 2, 4, hi);
        R(15, 6, 3, 4, DARK);
        R(17, 5, 3, 2, G);
      }
      break;
    }

    case 'tree': {
      if (part >= 0) {
        const [x, y] = center(SPOTS.tree[part]);
        if (c.icon === 'berry') {
          for (const [i, j] of [[-2, 0], [2, 1]]) {
            R(x + i, y + j - 4, 1, 3, DARK);
            R(x + i - 1, y + j - 1, 3, 4, col);
            R(x + i - 1, y + j - 1, 1, 1, hi);
          }
        } else ball(x, y);
        break;
      }
      const k = layer === 'sprout' ? 0.3 : size;
      const r = Math.round(16 * k), trunk = Math.round(16 * k) + 2;
      R(14, 28 - trunk, 5, trunk, '#6b4226');
      R(14, 28 - trunk, 2, trunk, '#8a5a35');
      R(12, 27, 9, 2, '#5a3420');
      const cy = 28 - trunk - Math.round(r * 0.75);
      blob(ctx, 16, cy, r, Math.round(r * 0.95), [PALE, '#74b544', '#4c9137', '#2f6a2b'], 60 + c.name.length);
      if (r > 8) for (const [a, b] of [[-8, -6], [3, -10], [7, 2], [-3, 4], [-10, 3], [1, -2]]) {
        R(16 + a * k, cy + b * k, 4, 1, '#c0e87a');
        R(17 + a * k, cy + b * k + 1, 2, 1, DEEP);
      }
      if (layer === 'grown') for (const s of SPOTS.tree) {
        const [a, b] = center(s);
        const x = 16 + (a - 16) * k, y = cy + (b + 2) * k;
        R(x - 1, y, 3, 2, '#ffe3ec');
        R(x, y - 1, 1, 4, '#ffffff');
      }
      break;
    }
  }
  return el;
}

// ---- ground

export const CPLOT = { w: 3 * CTILE + 2 * 6, h: 2 * CTILE + 14, gapX: 30, gapY: 34, tileGapX: 6, tileGapY: 14, margin: 170 };
export const CWORLD = {
  w: CPLOT.margin * 2 + 4 * CPLOT.w + 3 * CPLOT.gapX,
  h: CPLOT.margin * 2 + 4 * CPLOT.h + 3 * CPLOT.gapY,
};

/** One tile of soil. In the greenhouse its edge is earth instead of grass. */
export function drawCloseSoil(edge = '#4c7f2c'): HTMLCanvasElement {
  const { el, ctx: c } = canvas(CTILE + 2, CTILE + 2);
  rect(c, 0, 0, 34, 34, edge);
  rect(c, 1, 1, 32, 32, '#7a4b2c');
  for (let j = 3; j < 32; j += 7) {
    rect(c, 1, 1 + j, 32, 3, '#5f3a20');
    if (j < 29) rect(c, 1, 4 + j, 32, 1, '#94603c');
    for (let i = (j * 5) % 6; i < 30; i += 7) {
      rect(c, 1 + i, j - 1, 2, 1, '#8a5733');
      rect(c, 1 + ((i * 3 + j) % 31), 2 + j, 1, 1, '#4d2e18');
    }
  }
  return el;
}

/** Bone meal scattered over a tile. */
export function drawBoneDust(): HTMLCanvasElement {
  const { el, ctx: c } = canvas(CTILE + 2, CTILE + 2);
  const r = random(6);
  for (let i = 0; i < 70; i++) rect(c, 2 + r() * 28, 3 + r() * 27, r() < 0.3 ? 2 : 1, 1, r() < 0.5 ? '#fff4e0' : '#e8dfca');
  return el;
}

function tuft(c: Ctx, x: number, y: number, r: () => number): void {
  for (let i = -3; i <= 3; i++) {
    const h = 3 + Math.floor(r() * 6);
    rect(c, x + i, y - h, 1, h, r() < 0.5 ? '#4d8a2e' : '#8fce5a');
  }
}

/** Meadow around and between the plots. */
export function drawCloseMeadow(): HTMLCanvasElement {
  const { el, ctx: c } = canvas(CWORLD.w, CWORLD.h);
  const r = random(31);
  const { w: W, h: H } = CWORLD;
  const spot = (): [number, number] => [Math.floor(r() * W), Math.floor(r() * H)];
  rect(c, 0, 0, W, H, '#74b544');
  for (let j = 0; j < H / 32; j++) for (let i = 0; i < W / 32; i++) if ((i * 5 + j * 3) % 7 < 3) rect(c, i * 32, j * 32, 32, 32, '#7bbd49');
  for (let i = 0; i < 9000; i++) rect(c, ...spot(), 1, 1 + Math.floor(r() * 3), ['#64a43b', '#8fce5a', '#69ad3d'][Math.floor(r() * 3)]);
  for (let i = 0; i < 260; i++) tuft(c, ...spot(), r);
  for (let i = 0; i < 230; i++) {
    const [x, y] = spot(), col = ['#ffffff', '#ffe066', '#f5a3c0'][Math.floor(r() * 3)];
    rect(c, x, y + 2, 1, 4, DARK);
    rect(c, x - 2, y, 5, 1, col);
    rect(c, x, y - 2, 1, 5, col);
    rect(c, x - 1, y - 1, 3, 3, col);
    rect(c, x, y, 1, 1, '#f0a020');
  }
  // bushes along the outer edge
  const M = CPLOT.margin;
  for (let i = 0; i < 90; i++) {
    const [x, y] = spot();
    if (x > M - 50 && x < W - M + 50 && y > M - 60 && y < H - M + 50) continue;
    rect(c, x - 10, y + 9, 24, 3, 'rgba(20,50,10,.28)');
    blob(c, x, y, 13, 11, i % 3 ? LEAVES : LEAVES_LIGHT, i + 5);
  }
  return el;
}

export function drawCloseWild(variant: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(CPLOT.w, CPLOT.h);
  const r = random(900 + variant * 17);
  const { w, h } = CPLOT;
  rect(c, 0, 0, w, h, '#5f9c37');
  for (let i = 0; i < 500; i++) rect(c, Math.floor(r() * w), Math.floor(r() * (h - 4)), 1, 3, r() < 0.5 ? '#4d8a2e' : '#6fae42');
  for (let i = 0; i < 26; i++) tuft(c, 5 + Math.floor(r() * (w - 10)), 10 + Math.floor(r() * (h - 12)), r);
  for (const [x, y] of [[18 + variant * 6, 22], [80 - variant * 9, 56]]) {
    rect(c, x - 1, y + 7, 17, 3, 'rgba(20,50,10,.3)');
    rect(c, x, y, 14, 8, '#8f948d');
    rect(c, x + 2, y - 2, 9, 3, '#b9beb6');
    rect(c, x + 2, y, 4, 2, '#d3d7d0');
    rect(c, x + 10, y + 3, 4, 5, '#6d726a');
  }
  const sx = 70 - variant * 14, sy = 20 + variant * 4;
  rect(c, sx, sy, 14, 10, '#6b4226');
  rect(c, sx + 2, sy + 1, 2, 8, '#8a5a35');
  rect(c, sx - 1, sy - 3, 16, 5, '#c99560');
  rect(c, sx + 4, sy - 2, 6, 3, '#a8713f');
  rect(c, sx + 6, sy - 1, 2, 1, '#6b4226');
  blob(c, 26 + variant * 8, 58, 12, 9, LEAVES, variant + 3);
  return el;
}

/** The room inside the greenhouse lies far below the meadow, two beds wide and two deep. */
export const GLASS = { x: 0, y: CWORLD.h + 40, w: CPLOT.margin * 2 + 2 * CPLOT.w + CPLOT.gapX, h: CPLOT.margin * 2 + 2 * CPLOT.h + CPLOT.gapY };

export const closePlotPos = (p: number): { x: number; y: number } => {
  const inside = isGlassPlot(p), k = inside ? p - PLOT_COUNT : p, cols = inside ? 2 : 4;
  return { x: CPLOT.margin + (k % cols) * (CPLOT.w + CPLOT.gapX), y: (inside ? GLASS.y : 0) + CPLOT.margin + Math.floor(k / cols) * (CPLOT.h + CPLOT.gapY) };
};

/** Stone floor, wooden beds and glass all around. `plots` is how many beds are laid out. */
export function drawGlassRoom(plots: number, season?: Season): HTMLCanvasElement {
  const { w: W, h: H } = GLASS, { el, ctx: c } = canvas(W, H), r = random(83);
  // outside, seen through the panes
  const trees = season === 3 ? ['#eef8fb', '#d5e8ee', '#b9d3dc', '#9dbdc8'] : season === 2 ? ['#dcc79a', '#cfae7c', '#b9946a', '#9c7f62'] : ['#8fcfb0', '#79bd9d', '#68ab8e', '#5b9c82'];
  rect(c, 0, 0, W, H, '#8ccbd2');
  for (let i = 0; i < 60; i++) blob(c, r() * W, r() * H, 14 + r() * 12, 12 + r() * 9, trees, i + 3);
  const x0 = CPLOT.margin - 64, y0 = CPLOT.margin - 34, x1 = W - x0, y1 = H - CPLOT.margin + 74;
  const frame = '#eef6f2', line = '#a9c4bf';
  for (let x = x0 % 26; x < W; x += 26) { rect(c, x, 0, 3, H, frame); rect(c, x + 2, 0, 1, H, line); }
  for (let y = y0 % 34; y < H; y += 34) { rect(c, 0, y, W, 3, frame); rect(c, 0, y + 2, W, 1, line); }
  for (let k = 0; k < 26; k++) { const x = 10 + r() * W, y = 6 + r() * H; for (let j = 0; j < 9; j++) rect(c, x - j, y + j, 3, 1, 'rgba(255,255,255,.55)'); }
  // floor
  rect(c, x0, y0, x1 - x0, y1 - y0, '#b9ad98');
  for (let y = y0, row = 0; y < y1; y += 14, row++) for (let x = x0 - (row % 2) * 12; x < x1; x += 24) {
    const a = Math.max(x0, x), w = Math.min(x1, x + 23) - a;
    if (w > 0) { rect(c, a, y, w, 13, ['#d6cab4', '#cdc0a8', '#dccfb8'][Math.floor(r() * 3)]); rect(c, a, y, w, 1, '#e8dcc6'); }
    if (r() < 0.12) rect(c, a + 4, y + 9, 5, 2, '#8fbf6a');
  }
  // low brick wall
  for (const [a, b, w, h] of [[x0 - 8, y0 - 12, x1 - x0 + 16, 12], [x0 - 8, y1, x1 - x0 + 16, 10], [x0 - 8, y0, 8, y1 - y0], [x1, y0, 8, y1 - y0]]) {
    rect(c, a, b, w, h, '#a35a3e');
    for (let j = 0; j < h; j += 5) for (let i = (j % 2) * 4; i < w - 2; i += 10) rect(c, a + i, b + j, Math.min(9, w - i), 4, r() < 0.5 ? '#c97f5c' : '#b5694a');
    rect(c, a, b, w, 2, '#e0a58e');
  }
  // pots along the wall and a watering can
  for (const [x, y] of [[x0 + 14, y0 + 12], [x0 + 34, y0 + 9], [x1 - 34, y0 + 11], [x1 - 14, y0 + 14], [x0 + 12, y1 - 14], [x1 - 14, y1 - 12]]) {
    blob(c, x, y - 8, 9, 8, LEAVES, x + y);
    for (const [a, b] of [[-4, -10], [3, -7], [0, -13]]) rect(c, x + a, y + b, 2, 2, ['#f5a3c0', '#ffe066', '#e23b2a'][(x + a + b & 3) % 3]);
    for (let j = 0; j < 8; j++) rect(c, x - 6 + (j >> 2), y - 2 + j, 12 - (j >> 2) * 2, 1, j < 2 ? '#dd8a5c' : '#b5603a');
  }
  const cx = x1 - 40, cy = y1 - 18;
  rect(c, cx, cy, 13, 10, '#6fa8bd'); rect(c, cx, cy, 13, 2, '#a4d0de'); rect(c, cx + 13, cy + 3, 3, 2, '#6fa8bd'); rect(c, cx + 16, cy, 3, 4, '#6fa8bd'); rect(c, cx - 4, cy + 1, 2, 7, '#4d8296'); rect(c, cx - 4, cy + 1, 4, 2, '#4d8296');
  // beds
  for (let k = 0; k < 4; k++) {
    const p = closePlotPos(PLOT_COUNT + k), x = p.x - 7, y = p.y - GLASS.y - 7, w = CPLOT.w + 14, h = CPLOT.h + 14;
    if (k >= plots) { for (let i = 0; i < w; i += 10) { rect(c, x + i, y, 6, 2, '#a89c86'); rect(c, x + i, y + h - 2, 6, 2, '#a89c86'); } for (let j = 0; j < h; j += 10) { rect(c, x, y + j, 2, 6, '#a89c86'); rect(c, x + w - 2, y + j, 2, 6, '#a89c86'); } continue; }
    rect(c, x + 2, y + h, w, 4, 'rgba(60,40,20,.3)');
    rect(c, x, y, w, h, '#8a5a35');
    rect(c, x, y, w, 2, '#dba970');
    rect(c, x, y + h - 5, w, 5, '#a8713f');
    rect(c, x, y + h - 5, w, 1, '#c99560');
    rect(c, x + 4, y + 4, w - 8, h - 10, '#4d2e18');
    for (let i = 0; i < 160; i++) rect(c, x + 5 + r() * (w - 11), y + 5 + r() * (h - 13), 2, 1, r() < 0.5 ? '#5f3a20' : '#6f4526');
    for (const a of [x, x + w - 4]) for (const b of [y, y + h - 5]) { rect(c, a, b, 4, 5, '#6b4226'); rect(c, a, b, 4, 1, '#c99560'); }
  }
  return el;
}

export function closeTilePos(i: number): { x: number; y: number } {
  const p = closePlotPos(Math.floor(i / 6)), k = i % 6;
  return { x: p.x + (k % 3) * (CTILE + CPLOT.tileGapX), y: p.y + Math.floor(k / 3) * (CTILE + CPLOT.tileGapY) };
}
