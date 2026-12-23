import type { Crop } from '../core/crops';
import { blob, canvas, rect, shade } from './pixel';

export const PLANT_W = 20;
export const PLANT_H = 32;
/** Growth pictures per plant: sprout, small, almost grown, ripe. */
export const STAGES = 4;

const G = '#5fae3c';
const DARK = '#377a2b';
const LIGHT = '#8fce4e';
const GROUND = 28;

/** Draws one plant on a transparent 20 by 32 canvas. The soil line is at y = 28. */
export function drawPlant(c: Crop, stage: number): HTMLCanvasElement {
  const { el, ctx } = canvas(PLANT_W, PLANT_H);
  const R = (x: number, y: number, w: number, h: number, color: string): void => rect(ctx, x, y, w, h, color);
  const col = c.color;
  const hi = shade(col, 1.22);
  const lo = shade(col, 0.68);
  const ripe = stage === 3;
  const y = GROUND;
  const fruit = (x: number, fy: number, size = 3): void => {
    R(x, fy, size, size, col);
    R(x, fy, 1, 1, hi);
    R(x + size - 1, fy + size - 1, 1, 1, lo);
  };

  if (stage === 0 && c.plant !== 'tree') {
    for (const x of [5, 13]) {
      R(x, y - 3, 1, 3, G);
      R(x - 1, y - 4, 1, 1, LIGHT);
      R(x + 1, y - 4, 1, 1, G);
    }
    return el;
  }

  const h = [0, 6, 10, 13][stage];
  switch (c.plant) {
    case 'grain':
      for (let x = 2; x < 18; x += 3) {
        const o = x % 2;
        R(x, y - h + o, 1, h - o, ripe ? shade(col, 0.8) : G);
        if (stage === 1) R(x + 1, y - h + 2 + o, 1, 2, LIGHT);
        if (stage > 1) {
          const ear = ripe ? col : LIGHT;
          R(x - 1, y - h - 2 + o, 3, 5, ear);
          R(x - 1, y - h - 2 + o, 1, 3, shade(ear, 1.2));
          R(x + 1, y - h + 1 + o, 1, 2, shade(ear, 0.72));
        }
      }
      break;
    case 'corn': {
      const t = [0, 8, 15, 19][stage];
      for (const x of [5, 14]) {
        R(x, y - t, 2, t, DARK);
        R(x, y - t, 1, t, G);
        for (let k = 3; k < t - 1; k += 5) {
          R(x - 3, y - k - 2, 3, 1, LIGHT);
          R(x - 4, y - k - 1, 2, 1, G);
          R(x + 2, y - k - 4, 3, 1, G);
          R(x + 4, y - k - 3, 2, 1, DARK);
        }
        if (stage > 1) R(x, y - t - 2, 1, 2, '#d9c48a');
        if (ripe) {
          R(x + 2, y - 13, 3, 6, col);
          R(x + 2, y - 13, 1, 5, hi);
          R(x + 2, y - 8, 3, 2, G);
        }
      }
      break;
    }
    case 'root':
      for (const x of [4, 10, 16]) {
        const t = Math.ceil(h * 0.6);
        R(x - 2, y - t - 1, 4, t, G);
        R(x - 1, y - t - 3, 1, 3, LIGHT);
        R(x + 1, y - t - 2, 1, 3, DARK);
        R(x - 3, y - t, 1, 2, LIGHT);
        if (ripe) {
          R(x - 2, y - 2, 4, 3, col);
          R(x - 2, y - 2, 1, 2, hi);
          R(x - 1, y + 1, 2, 1, lo);
        }
      }
      break;
    case 'bulb':
      for (const x of [5, 14]) {
        R(x - 1, y - h, 1, h, G);
        R(x + 1, y - h + 2, 1, h - 2, DARK);
        R(x - 3, y - h + 3, 1, h - 5, LIGHT);
        R(x + 3, y - h + 4, 1, h - 6, G);
        if (stage > 1) {
          const w = ripe ? 6 : 4;
          R(x - w / 2, y - 3, w, 4, ripe ? col : shade(col, 0.85));
          R(x - w / 2, y - 3, 2, 2, hi);
          R(x - w / 2 + 1, y + 1, w - 2, 1, lo);
        }
      }
      break;
    case 'leaf':
      for (const x of [5, 14]) {
        const w = [0, 4, 6, 9][stage];
        const q = w >> 1;
        const top = y - w + 1;
        R(x - q, top + 1, w, w - 1, lo);
        R(x - q, top, w - 1, w - 1, col);
        R(x - q + 1, top - 1, w - 2, 2, hi);
        R(x, top + 1, 1, w - 3, shade(col, 0.8));
        if (ripe) {
          R(x - q + 1, top + 3, 2, 1, hi);
          R(x + 2, top + 4, 2, 1, hi);
        }
      }
      break;
    case 'bush':
      for (const x of [5, 14]) {
        R(x - 4, y - h + 1, 8, h - 1, DARK);
        R(x - 4, y - h, 7, h - 2, G);
        R(x - 3, y - h - 1, 5, 1, LIGHT);
        R(x - 3, y - h + 1, 2, 2, LIGHT);
        R(x + 1, y - h + 4, 1, 1, LIGHT);
        if (stage === 2) for (const [i, j] of [[-2, -7], [1, -4]]) R(x + i, y + j, 1, 1, '#fff6d8');
        if (ripe) for (const [i, j] of [[-3, -10], [1, -11], [0, -6], [-4, -4]]) fruit(x + i, y + j);
      }
      break;
    case 'vine': {
      const t = [0, 9, 15, 18][stage];
      for (const x of [3, 16]) R(x, y - 19, 1, 19, '#9a6238');
      R(2, y - 19, 16, 1, '#c99560');
      R(2, y - 11, 16, 1, '#8a5a35');
      for (let k = 0; k < t; k += 3) {
        const w = k % 2;
        R(2 + w, y - k - 3, 4, 3, G);
        R(2 + w, y - k - 3, 2, 1, LIGHT);
        R(13 + w, y - k - 3, 4, 3, G);
        R(16, y - k - 2, 1, 2, DARK);
        if (stage > 1) R(7 + ((k * 2) % 5), y - k - 3, 3, 2, k % 2 ? DARK : G);
      }
      if (ripe) for (const [i, j] of [[5, -16], [12, -15], [8, -10], [3, -8], [14, -7]]) {
        fruit(i, y + j);
        R(i + 1, y + j + 3, 1, 2, lo);
      }
      break;
    }
    case 'gourd':
      R(2, y - 5, 16, 6, DARK);
      R(3, y - 7, 13, 6, G);
      R(4, y - 6, 3, 1, LIGHT);
      R(12, y - 5, 3, 1, LIGHT);
      if (stage === 2) R(9, y - 6, 3, 3, '#f7d038');
      if (ripe) {
        R(5, y - 8, 11, 9, lo);
        R(5, y - 9, 10, 9, col);
        R(7, y - 9, 1, 9, shade(col, 0.78));
        R(11, y - 9, 1, 9, shade(col, 0.78));
        R(6, y - 7, 1, 3, hi);
        R(9, y - 11, 2, 2, DARK);
      }
      break;
    case 'herb':
      for (const x of [5, 10, 15]) {
        const t = x === 10 ? h : h - 2;
        R(x, y - t, 1, t, DARK);
        for (let k = 1; k < t; k += 3) {
          R(x - 2, y - k - 2, 2, 2, col);
          R(x + 1, y - k - 3, 2, 2, col);
          R(x - 2, y - k - 2, 1, 1, hi);
          R(x + 2, y - k - 2, 1, 1, lo);
        }
        if (ripe) R(x - 1, y - t - 2, 3, 2, hi);
      }
      break;
    case 'flower': {
      const tall = c.minutes < 60;
      const t = tall ? [0, 7, 13, 18][stage] : [0, 4, 6, 8][stage];
      for (const x of tall ? [5, 14] : [4, 10, 16]) {
        R(x, y - t, 1, t, G);
        R(x - 2, y - 4, 2, 1, LIGHT);
        R(x + 1, y - 6, 2, 1, G);
        if (stage === 2) R(x - 1, y - t - 1, 3, 2, DARK);
        if (ripe && tall) {
          R(x - 3, y - t - 4, 7, 7, col);
          R(x - 3, y - t - 4, 2, 2, hi);
          R(x - 1, y - t - 2, 3, 3, '#6b4226');
        } else if (ripe) {
          R(x - 2, y - t - 3, 5, 4, col);
          R(x - 2, y - t - 4, 1, 1, hi);
          R(x + 2, y - t - 4, 1, 1, hi);
          R(x, y - t - 2, 1, 3, '#e8452a');
        }
      }
      break;
    }
    case 'tree': {
      const size = [3, 5, 8, 8][stage];
      R(9, y - size - 2, 3, size + 2, '#6b4226');
      R(9, y - size - 2, 1, size + 2, '#8a5a35');
      blob(ctx, 10, y - size - (stage > 1 ? 9 : 3), size, size, ['#a5d85c', '#74b544', '#4c9137', '#2f6a2b'], 11 + size);
      if (ripe) for (const [i, j] of [[5, -21], [12, -22], [14, -15], [8, -14], [9, -19]]) fruit(i, y + j);
    }
  }
  return el;
}
