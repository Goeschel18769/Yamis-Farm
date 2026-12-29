import type { Season } from '../core/seasons';
import { canvas } from './pixel';

/**
 * Everything is drawn in its summer green. This turns a finished picture into another season:
 * leaves and flowers have fixed colours to swap, every other green counts as grass.
 */
type Swap = Record<string, string>;
const swap = (from: readonly string[], to: readonly string[]): Swap => Object.fromEntries(from.map((c, i) => [c, to[i]]));

const LEAF = ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], DEEP = ['#7fbf45', '#549838', '#376f2c', '#244f24'];
const FRUIT = ['#a5d85c', '#74b544', '#4c9137', '#2f6a2b'], PINE = ['#5f9a5a', '#3f7a48', '#2c5f3a', '#1c452c'];
const BIRCH = ['#c2e870', '#92cc4e', '#64a438', '#3c7428'];
const FLOWERS = ['#f5a3c0', '#ffe066', '#f0a020', '#a987e0'];
export const BLOSSOM = ['#ffe6ef', '#f8bcd3', '#e08fb2', '#a8607f'];
/** Ice only at the edge of a pond, so there is still open water to fish in. */
const POND = ['#a9e2ea', '#5db6d3'];

const SWAPS: Record<Season, Swap> = {
  0: {}, 1: {},
  2: { ...swap(BIRCH, ['#ffe27a', '#f2c23e', '#cf9428', '#8f5f1e']), ...swap(LEAF, ['#f3a640', '#dc7a2c', '#b35226', '#7a3420']), ...swap(DEEP, ['#edc850', '#d3a036', '#aa7a2a', '#704c20']), ...swap(PINE, PINE), ...swap([FRUIT[0], FRUIT[2], FRUIT[3]], ['#e9b850', '#b3662a', '#7a4420']), ...swap(FLOWERS, ['#dc7a2c', '#e8b83c', '#b35226', '#a8482c']) },
  3: { ...swap(BIRCH, ['#ffffff', '#e2edf4', '#a3bac3', '#66828a']), ...swap(LEAF, ['#ffffff', '#dde9f1', '#93acb2', '#566f74']), ...swap(DEEP, ['#f4f9fc', '#6a9a78', '#417052', '#2b4c3c']), ...swap(PINE, ['#f4f9fc', '#c9dbe2', '#3f6b52', '#28493a']), ...swap([FRUIT[0], FRUIT[2], FRUIT[3]], ['#ffffff', '#93acb2', '#566f74']), ...swap(FLOWERS, ['#ffffff', '#f4f9fc', '#ffffff', '#f4f9fc']), ...swap(POND, ['#ffffff', '#9fd3e4']) },
};

const hex = (n: number): string => n.toString(16).padStart(2, '0');

function grass(r: number, g: number, b: number, season: Season): [number, number, number] {
  if (season === 2) return [Math.min(255, g * 0.98), g * 0.89, b * 1.05];
  // Snow, with a little of the ground in the dark spots.
  if (g < 118) return [96 + r * 0.3, 122 + g * 0.2, 126 + b * 0.3];
  const k = Math.min(250, 156 + g * 0.42);
  return [k - 7, k, Math.min(255, k + 7)];
}

/** The picture in another season. In spring and summer it stays as it is. */
export function dress(el: HTMLCanvasElement, season: Season | undefined): HTMLCanvasElement {
  if (season === undefined || season < 2) return el;
  const { el: out, ctx } = canvas(el.width, el.height);
  ctx.drawImage(el, 0, 0);
  const img = ctx.getImageData(0, 0, el.width, el.height), d = img.data, done = new Map<number, [number, number, number]>();
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]], key = (r << 16) | (g << 8) | b;
    let to = done.get(key);
    if (!to) {
      const s = SWAPS[season][`#${hex(r)}${hex(g)}${hex(b)}`];
      to = s ? [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16)) as [number, number, number] : g >= r * 1.02 && g > b * 1.2 ? grass(r, g, b, season) : [r, g, b];
      done.set(key, to);
    }
    d.set(to, i);
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

/** Snow on everything that faces the sky. `ground` is the line where it stops. */
export function snowed(el: HTMLCanvasElement, ground: number): HTMLCanvasElement {
  const { el: out, ctx } = canvas(el.width, el.height);
  ctx.drawImage(el, 0, 0);
  const { data } = ctx.getImageData(0, 0, el.width, el.height);
  for (let x = 0; x < el.width; x++) {
    let y = 0;
    while (y < ground && data[(y * el.width + x) * 4 + 3] < 250) y++;
    if (y >= ground - 8) continue;
    const thick = 2 + ((x * 7) % 5 < 2 ? 1 : 0);
    for (let k = 0; k < thick; k++) {
      if (data[((y + k) * el.width + x) * 4 + 3] < 250) break;
      ctx.fillStyle = k === thick - 1 ? '#d3e2ec' : '#ffffff';
      ctx.fillRect(x, y + k, 1, 1);
    }
  }
  return out;
}
