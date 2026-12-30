import { blob, canvas, random, rect, type Ctx } from './pixel';
import { snowed } from './seasons';
import type { Tree } from './woods';

/** What can be found on the ground of the woods, as it grows there, and what an animal hides under the snow. */

const W = 34, H = 28, X = 17, Y = 25;
const LEAF = ['#a5d85c', '#74b544', '#4c9137', '#2f6a2b'], DARK = ['#8cc063', '#57953e', '#3a7031', '#234c22'], GOLD = ['#f3d873', '#d8b04a', '#a8842f', '#6e5520'], BLUE = ['#a9cdb9', '#6aa38c', '#467a68', '#28493f'];
const SHADOW = 'rgba(20,40,10,.3)', TWIG = '#7a4b2c';

/** A round thing of two or three pixels with a light on it. */
function berry(c: Ctx, x: number, y: number, [light, mid, dark]: readonly string[], big = true): void {
  rect(c, x, y, big ? 3 : 2, big ? 3 : 2, mid);
  if (big) { rect(c, x + 2, y + 1, 1, 2, dark); rect(c, x + 1, y + 2, 2, 1, dark); }
  rect(c, x, y, 1, 1, light);
}
/** A twig that bows down to one side. */
function twig(c: Ctx, x: number, y: number, side: number, long: number, high: number, color = TWIG): { x: number; y: number }[] {
  const at: { x: number; y: number }[] = [];
  for (let i = 0; i <= long; i++) {
    const k = i / long, p = { x: x + side * long * k, y: y - Math.sin(k * 2.3) * high };
    rect(c, p.x, p.y, 1, 1 + +(k < 0.4), color);
    at.push(p);
  }
  return at;
}
/** A long leaf that comes out of the ground. */
function blade(c: Ctx, x: number, y: number, lean: number, high: number, wide: number, [light, mid, dark]: readonly string[]): void {
  for (let j = 0; j < high; j++) {
    const k = j / (high - 1), half = Math.max(0.5, Math.sin(Math.PI * (0.12 + k * 0.86)) * wide), cx = x + lean * k * k;
    rect(c, cx - half, y - j, half * 2, 1, mid);
    rect(c, cx - half, y - j, Math.max(1, half * 0.7), 1, light);
    rect(c, cx + half - 1, y - j, 1, 1, dark);
  }
}
function mushroom(c: Ctx, x: number, y: number, high: number, stem: readonly [number, string, string], cap: (x: number, y: number) => void): void {
  const [wide, light, dark] = stem;
  for (let j = 0; j < high; j++) { const half = wide + (j < 2 ? 1 : 0); rect(c, x - half, y - j, half * 2 + 1, 1, light); rect(c, x + half, y - j, 1, 1, dark); }
  cap(x, y - high);
}

const GROWS: Record<string, (c: Ctx) => void> = {
  'wild-garlic': (c) => {
    rect(c, X - 9, Y, 19, 2, SHADOW);
    for (const [lean, high, dx] of [[-10, 11, -2], [10, 11, 2], [-5, 14, -1], [6, 14, 1], [-12, 7, -3], [12, 7, 3]]) blade(c, X + dx, Y, lean, high, 2, LEAF);
    for (const [lean, high] of [[-6, 19], [1, 22], [7, 18]]) {
      for (let j = 0; j < high; j++) rect(c, X + lean * (j / high) ** 2, Y - j, 1, 1, '#8fce4e');
      const x = X + lean, y = Y - high;
      for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 2], [-2, -2], [2, -2], [-2, 1], [2, 1], [0, 0]]) { rect(c, x + a - 1, y + b, 3, 1, '#ffffff'); rect(c, x + a, y + b - 1, 1, 3, '#ffffff'); rect(c, x + a, y + b, 1, 1, '#e3e8a0'); }
    }
  },
  raspberry: (c) => {
    rect(c, X - 13, Y, 27, 2, SHADOW);
    for (const s of [-1, 1]) twig(c, X + s, Y, s, 14, 14);
    blob(c, X - 6, Y - 7, 8, 7, LEAF, 5); blob(c, X + 7, Y - 7, 8, 7, LEAF, 9); blob(c, X, Y - 12, 9, 8, LEAF, 13);
    for (const [x, y] of [[-12, -8], [-7, -4], [-5, -13], [1, -8], [2, -17], [6, -12], [8, -5], [12, -9]]) { berry(c, X + x, Y + y, ['#ff9db4', '#e8436a', '#a82348']); rect(c, X + x + 1, Y + y - 1, 1, 1, '#d9f0a0'); }
  },
  hazelnut: (c) => {
    rect(c, X - 13, Y, 27, 2, SHADOW);
    for (const s of [-1, 0, 1]) for (let j = 0; j < 14; j++) rect(c, X + s * (1 + j * 0.45), Y - j, 1, 1, TWIG);
    blob(c, X - 7, Y - 10, 8, 7, GOLD, 3); blob(c, X + 7, Y - 11, 8, 7, GOLD, 7); blob(c, X, Y - 17, 9, 7, GOLD, 11);
    for (const [x, y] of [[-11, -9], [-4, -15], [-3, -6], [4, -10], [5, -19], [10, -8]]) { rect(c, X + x - 1, Y + y - 1, 5, 2, '#8fae4a'); berry(c, X + x, Y + y, ['#f0c88a', '#c98a48', '#8a5a2c']); }
    for (const x of [-9, 1, 9]) berry(c, X + x, Y - 1, ['#f0c88a', '#c98a48', '#8a5a2c']);
  },
  juniper: (c) => {
    const r = random(21);
    rect(c, X - 11, Y, 23, 2, SHADOW);
    for (let j = 0; j < 22; j++) {
      const half = 2 + Math.sin((j / 22) * Math.PI * 0.72 + 0.5) * 9 - j * 0.12 + (j % 3);
      for (let i = -Math.round(half); i <= half; i++) { const k = i / half + (r() - 0.5) * 0.9; rect(c, X + i, Y - j, 1, 1, Math.abs(i) > half - 1 ? BLUE[3] : k < -0.35 ? BLUE[0] : k < 0.4 ? BLUE[1] : BLUE[2]); }
    }
    for (const [x, y] of [[-8, -6], [-5, -14], [-2, -4], [0, -10], [2, -18], [5, -7], [6, -14]]) berry(c, X + x, Y + y, ['#b3c2ff', '#4f62b8', '#2b3674']);
  },
  morel: (c) => {
    rect(c, X - 12, Y, 25, 2, SHADOW);
    const cap = (half: number, high: number) => (x: number, y: number): void => {
      for (let j = 0; j < high; j++) { const k = half * Math.min(1, 0.45 + Math.sin((1 - j / high) * 1.7) * 0.62); for (let i = -Math.round(k); i <= k; i++) rect(c, x + i, y - j, 1, 1, (i + j * 2 + 20) % 4 < 1 || (i - j + 20) % 5 < 1 ? '#c99a5c' : i < k * 0.2 ? '#8a6234' : '#5f411f'); }
    };
    mushroom(c, X - 9, Y, 5, [1, '#f3e6c8', '#cdb98e'], cap(4, 9));
    mushroom(c, X + 9, Y, 4, [1, '#f3e6c8', '#cdb98e'], cap(3, 8));
    mushroom(c, X, Y, 6, [2, '#f3e6c8', '#cdb98e'], cap(5, 13));
  },
  chanterelle: (c) => {
    rect(c, X - 13, Y, 27, 2, SHADOW);
    const one = (x: number, y: number, high: number, half: number): void => {
      for (let j = 0; j < high; j++) { const k = 1 + (half - 1) * (j / high) ** 2; rect(c, x - k, y - j, k * 2 + 1, 1, '#f2b03c'); rect(c, x + k - 1, y - j, 1, 1, '#c98320'); if (j > high / 2) for (let i = -Math.round(k) + 1; i < k; i += 2) rect(c, x + i, y - j, 1, 1, '#d8963a'); }
      for (let i = -half - 1; i <= half + 1; i++) rect(c, x + i, y - high - (Math.abs(i) < half * 0.5 ? 0 : 1) - (i % 2 ? 0 : 1), 1, 3, i < 0 ? '#ffdb80' : '#f7c04a');
      rect(c, x - half * 0.5, y - high, half + 1, 1, '#d8963a');
    };
    one(X - 9, Y, 7, 4); one(X + 9, Y, 6, 4); one(X - 1, Y, 12, 6);
  },
  porcini: (c) => {
    rect(c, X - 13, Y, 27, 2, SHADOW);
    const cap = (half: number, high: number) => (x: number, y: number): void => {
      for (let j = 0; j < high; j++) { const k = half * Math.sqrt(1 - ((j + 0.2) / high) ** 2); for (let i = -Math.round(k); i <= k; i++) { const s = i / half - j / high; rect(c, x + i, y - j, 1, 1, s < -0.75 ? '#d9a56c' : s < 0.25 ? '#a8683a' : '#7a4524'); } }
      rect(c, x - half + 1, y + 1, half * 2 - 1, 1, '#ead9a6');
    };
    mushroom(c, X + 9, Y, 5, [2, '#f6ead0', '#d3c19a'], cap(5, 5));
    mushroom(c, X - 10, Y, 4, [1, '#f6ead0', '#d3c19a'], cap(4, 4));
    mushroom(c, X - 1, Y, 9, [3, '#f6ead0', '#d3c19a'], cap(8, 8));
  },
  'pine-nut': (c) => {
    const cone = (x: number, y: number, long: number, half: number): void => {
      for (let i = 0; i < long; i++) { const k = half * Math.sin(0.5 + (i / long) * 2.4); for (let j = -Math.round(k); j <= k; j++) rect(c, x + i, y + j, 1, 1, (i + (j & 1) * 2) % 4 === 0 ? '#4f2f1a' : j < -k * 0.3 ? '#c08a54' : j < k * 0.4 ? '#96633a' : '#6b4226'); }
    };
    rect(c, X - 14, Y, 29, 2, SHADOW);
    for (const [x, y, s] of [[-14, -1, 1], [12, -2, -1], [-4, 0, 1], [5, 1, -1]]) for (let i = 0; i < 6; i++) rect(c, X + x + i * s, Y + y - i * 0.5, 1, 1, '#4a8a50');
    cone(X - 13, Y - 5, 14, 5); cone(X + 3, Y - 4, 11, 4); cone(X - 5, Y - 11, 12, 4);
    for (const [x, y] of [[-7, 0], [-1, -1], [3, 1], [10, 1], [13, -1]]) { rect(c, X + x, Y + y - 1, 2, 3, '#f3e2b4'); rect(c, X + x + 1, Y + y, 1, 2, '#c9a86a'); }
  },
  elderflower: (c) => {
    rect(c, X - 13, Y, 27, 2, SHADOW);
    for (const s of [-1, 0, 1]) for (let j = 0; j < 13; j++) rect(c, X + s * (1 + j * 0.5), Y - j, 1, 1, TWIG);
    blob(c, X - 7, Y - 9, 8, 7, DARK, 23); blob(c, X + 7, Y - 10, 8, 7, DARK, 27); blob(c, X, Y - 15, 9, 7, DARK, 31);
    for (const [x, y, w] of [[-13, -11, 9], [-4, -20, 10], [5, -13, 9], [-6, -6, 8]]) {
      rect(c, X + x + 1, Y + y - 1, w - 2, 1, '#ffffff'); rect(c, X + x, Y + y, w, 2, '#fffdf0'); rect(c, X + x + 1, Y + y + 2, w - 2, 1, '#d9d7a8');
      for (let i = 1; i < w; i += 3) rect(c, X + x + i, Y + y, 1, 1, '#ece4a0');
    }
  },
  blackberry: (c) => {
    rect(c, X - 14, Y, 29, 2, SHADOW);
    for (const [s, long, high] of [[-1, 15, 15], [1, 15, 14], [-1, 9, 20], [1, 8, 19]]) twig(c, X, Y, s, long, high, '#8a4a4a');
    blob(c, X - 7, Y - 6, 8, 6, DARK, 41); blob(c, X + 7, Y - 7, 8, 6, DARK, 45); blob(c, X, Y - 11, 9, 7, DARK, 49);
    for (const [x, y, ripe] of [[-13, -8, 1], [-7, -4, 1], [-6, -14, 1], [0, -7, 1], [3, -15, 0], [6, -10, 1], [9, -4, 1], [12, -10, 0]]) berry(c, X + x, Y + y, ripe ? ['#a48ad0', '#4b2d6b', '#271539'] : ['#ff9d9d', '#cf4456', '#8a2436']);
  },
  chestnut: (c) => {
    const r = random(9), spiky = (x: number, y: number, s: number): void => {
      for (let k = 0; k < 26; k++) { const a = (k / 26) * 6.283; rect(c, x + Math.cos(a) * (s + 1 + (k % 2)), y + Math.sin(a) * (s + 1 + (k % 2)), 1, 1, k % 2 ? '#6f8a30' : '#93ab42'); }
      for (let j = -s; j <= s; j++) for (let i = -s; i <= s; i++) if (i * i + j * j <= s * s + 1) rect(c, x + i, y + j, 1, 1, r() < 0.3 ? '#c3d46a' : i + j < 0 ? '#a3ba4c' : '#7f9838');
    }, nut = (x: number, y: number): void => { rect(c, x - 2, y - 1, 5, 3, '#6e3517'); rect(c, x - 1, y - 2, 3, 1, '#6e3517'); rect(c, x - 2, y - 1, 2, 1, '#c98a5a'); rect(c, x - 1, y + 1, 3, 1, '#b8895e'); };
    rect(c, X - 14, Y, 29, 2, SHADOW);
    for (const [x, y, col] of [[-14, -1, '#dc7a2c'], [9, 0, '#f3a640'], [-3, 1, '#b35226']] as const) { rect(c, X + x, Y + y, 6, 1, col); rect(c, X + x + 1, Y + y - 1, 4, 1, col); }
    spiky(X - 8, Y - 6, 5); spiky(X + 9, Y - 5, 4); spiky(X + 1, Y - 11, 4);
    rect(c, X - 11, Y - 7, 7, 4, '#f3e6c8'); nut(X - 8, Y - 5);
    nut(X, Y - 1); nut(X + 14, Y); nut(X - 14, Y + 1);
  },
  rosehip: (c) => {
    rect(c, X - 14, Y, 29, 2, SHADOW);
    const all = [[-1, 15, 13], [1, 15, 14], [-1, 10, 20], [1, 9, 21], [-1, 4, 16]].flatMap(([s, long, high]) => twig(c, X, Y, s, long, high, '#7d5236'));
    for (let i = 3; i < all.length; i += 4) rect(c, all[i].x + 1, all[i].y - 1, 1, 1, '#a5744e');
    for (const [x, y] of [[-9, -10], [-3, -17], [5, -15], [10, -9], [1, -8]]) { rect(c, X + x, Y + y, 3, 2, '#8a9a48'); rect(c, X + x + 1, Y + y - 1, 1, 1, '#a9b85c'); }
    for (const [x, y] of [[-15, -6], [-11, -14], [-6, -7], [-7, -20], [-2, -12], [3, -20], [3, -11], [8, -16], [7, -6], [13, -8]]) { rect(c, X + x + 1, Y + y - 1, 1, 1, '#4a3322'); berry(c, X + x, Y + y, ['#ffab90', '#e5402c', '#9c1f1c']); rect(c, X + x + 1, Y + y + 3, 1, 1, '#4a3322'); }
  },
};

/** How something grows in the woods. Its foot is in the middle. */
export function drawWild(id: string, snow: boolean): Tree {
  const { el, ctx } = canvas(W, H);
  GROWS[id](ctx);
  return { el: snow ? snowed(el, Y) : el, x: X, y: Y };
}

const images = new Map<string, string>();
/** The same as a picture for the Farm Book. As long as nobody has found it there is only its shadow. */
export function wildImage(id: string, known = true): string {
  const key = `${id} ${known}`;
  let url = images.get(key);
  if (!url) {
    const { el, ctx } = canvas(W, W);
    ctx.drawImage(drawWild(id, false).el, 0, (W - H) / 2);
    if (!known) { ctx.globalCompositeOperation = 'source-in'; rect(ctx, 0, 0, W, W, '#c9ab78'); }
    images.set(key, url = el.toDataURL());
  }
  return url;
}

/** What an animal has hidden in the snow: a heap with a hole, and the more it is dug out, the more of the store can be seen. */
export function drawStash(dug: number): Tree {
  const { el, ctx: c } = canvas(W, H), r = random(5);
  rect(c, X - 13, Y, 27, 2, 'rgba(70,100,130,.3)');
  for (let j = 0; j < 9; j++) { const half = 13 * Math.sqrt(1 - (j / 9.5) ** 2) + (j % 2); rect(c, X - half, Y - j, half * 2 + 1, 1, j < 2 ? '#c3d6e4' : '#e9f2f8'); rect(c, X - half, Y - j, half * 0.9, 1, '#ffffff'); }
  const wide = 3 + dug * 2.4;
  for (let j = -2 - dug; j <= 2 + dug; j++) { const half = wide * Math.sqrt(1 - (j / (3 + dug)) ** 2); rect(c, X + 1 - half, Y - 4 + j, half * 2, 1, j < 0 ? '#4a3322' : '#6b4a30'); }
  if (dug > 0) for (let i = 0; i < dug * 3; i++) { const x = X - 4 + (i % 3) * 4 + r(), y = Y - 3 - Math.floor(i / 3) * 3; rect(c, x, y, 3, 3, '#c98a48'); rect(c, x, y, 1, 1, '#f0c88a'); rect(c, x + 1, y + 2, 2, 1, '#8a5a2c'); }
  // Shells tell that somebody eats here.
  for (const [x, y] of [[-10, 1], [9, 2], [12, 0], [-6, 2]]) { rect(c, X + x, Y + y, 2, 1, '#b07a40'); rect(c, X + x, Y + y - 1, 1, 1, '#e0b070'); }
  return { el, x: X, y: Y };
}

/** Tracks of a squirrel: two long feet, and two small ones behind them. */
export function drawTrack(c: Ctx, x: number, y: number, a: number): void {
  const put = (along: number, side: number, long: number): void => { for (let i = 0; i < long; i++) rect(c, x + Math.cos(a) * (along + i) - Math.sin(a) * side, y + (Math.sin(a) * (along + i) + Math.cos(a) * side) * 0.7, 1, 1, '#6f8dab'); };
  for (const s of [-1, 1]) { put(1, s * 2.4, 3); put(-2, s * 1.1, 1); }
}
