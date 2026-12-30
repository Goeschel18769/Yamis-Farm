import { fish, type Fish } from '../core/fish';
import { canvas, random, rect, shade, type Ctx } from './pixel';

/** Pictures of fish from the side, looking left, on a canvas of this size. */
export const FISH_PIC = { w: 60, h: 34 };
const MIDY = 17;

/** Half height of the body along its length, from the nose (0) to the root of the tail (1). */
const outline = (t: number, tall: number, blunt: number): number => tall * Math.sin(Math.PI * Math.min(1, t ** blunt)) ** 0.8 + (t > 0.5 ? (1 - t) * 1.5 + 1 : 0.6);

/** How each fish differs from the next: how high it is, and what is on its skin. */
const LOOK: Record<string, { tall: number; skin: 'plain' | 'stripes' | 'spots' | 'patches' | 'waves' | 'plates'; fin?: string }> = {
  roach: { tall: 7, skin: 'plain', fin: '#d8553a' }, carp: { tall: 10, skin: 'plates' }, perch: { tall: 9, skin: 'stripes', fin: '#e0702a' }, tench: { tall: 9, skin: 'plain' },
  koi: { tall: 9, skin: 'patches', fin: '#ffc48f' }, 'moon-carp': { tall: 11, skin: 'plates', fin: '#aebfe8' }, trout: { tall: 7, skin: 'spots' }, grayling: { tall: 7, skin: 'waves', fin: '#a05a8a' },
  salmon: { tall: 8, skin: 'spots' }, herring: { tall: 5, skin: 'plain' }, mackerel: { tall: 6, skin: 'waves' }, cod: { tall: 9, skin: 'spots' }, 'sea-bass': { tall: 8, skin: 'plain' }, tuna: { tall: 11, skin: 'plain', fin: '#f2c230' },
  catfish: { tall: 6, skin: 'plain' }, pike: { tall: 5, skin: 'spots' }, eel: { tall: 2.4, skin: 'plain' }, sturgeon: { tall: 5, skin: 'plates' }, 'old-whiskers': { tall: 8, skin: 'spots' }, 'silver-marlin': { tall: 7, skin: 'waves', fin: '#3f5f8f' },
  blindfish: { tall: 6, skin: 'plain', fin: '#e8968e' }, 'stone-loach': { tall: 4.4, skin: 'spots' }, 'glow-eel': { tall: 2.4, skin: 'plain' }, 'crystal-carp': { tall: 11, skin: 'plates', fin: '#d8f8fc' },
};

function finned(c: Ctx, f: Fish): void {
  const { tall, skin, fin = shade(f.color, 0.72) } = LOOK[f.id];
  const eel = f.id === 'eel' || f.id === 'glow-eel', nose = f.body === 'long' ? 4 : 11, root = f.body === 'long' ? 49 : 45, len = root - nose;
  const back = shade(f.color, 0.72), belly = shade(f.color, 1.28), edge = shade(f.color, 0.42), r = random(f.id.length * 31 + f.price);
  const bend = (x: number): number => (eel ? Math.sin((x - nose) / 8) * 6 : 0);
  const half = (x: number): number => outline((x - nose) / len, tall, f.body === 'long' ? 0.62 : 0.78);
  // fins behind the body
  const tri = (x: number, y: number, w: number, h: number, up: boolean): void => {
    for (let i = 0; i < w; i++) { const k = Math.round(h * Math.sin((i / w) * Math.PI) ** 0.7 * (1 - i / w / 2.2)); rect(c, x + i, up ? y - k : y, 1, k + 1, i % 3 ? fin : shade(fin, 0.8)); }
  };
  if (!eel) {
    tri(nose + len * 0.36, MIDY - tall * 0.8, len * 0.42, f.id === 'silver-marlin' ? 12 : f.id === 'grayling' ? 9 : 6, true);
    tri(nose + len * 0.62, MIDY + tall * 0.5, len * 0.22, 5, false);
    for (let i = 0; i < 11; i++) { const k = 2 + i * 0.85; rect(c, root - 1 + i, MIDY - k, 1, k * 2 - (i > 5 ? 0 : 0), i % 2 ? fin : shade(fin, 0.82)); if (i > 6) c.clearRect(root - 1 + i, Math.round(MIDY - (i - 6) * 1.3), 1, Math.round((i - 6) * 2.6)); }
  } else for (let x = nose + 12; x < root + 5; x++) rect(c, x, MIDY + bend(x) - 5, 1, 10 - (x > root ? (x - root) * 2 : 0), shade(f.color, 0.8));
  // body with a dark edge
  for (let x = nose; x < root + (eel ? 4 : 1); x++) { const h = half(x), y = MIDY + bend(x); rect(c, x, y - h - 1, 1, h * 2 + 2, edge); }
  for (let x = nose + 1; x < root + (eel ? 3 : 0); x++) {
    const h = half(x) - 0.4, y = MIDY + bend(x);
    rect(c, x, y - h, 1, h * 2, f.color);
    rect(c, x, y - h, 1, h * 0.65, back);
    rect(c, x, y + h * 0.35, 1, h * 0.65, belly);
  }
  // skin
  const at = (t: number, v: number): [number, number, boolean] => { const x = nose + len * t, h = half(x); return [x, MIDY + bend(x) + v * h, h > 2]; };
  if (skin === 'stripes') for (let i = 0; i < 5; i++) for (let v = -0.9; v < 0.35; v += 0.12) { const [x, y] = at(0.34 + i * 0.12, v); rect(c, x, y, 2, 1, shade(f.color, 0.45)); }
  if (skin === 'waves') for (let i = 0; i < 9; i++) for (let v = -0.95; v < -0.1; v += 0.14) { const [x, y] = at(0.3 + i * 0.075, v); rect(c, x + Math.round(Math.sin(v * 9)), y, 1, 1, shade(f.color, 0.42)); }
  if (skin === 'spots') for (let i = 0; i < 30; i++) { const [x, y] = at(0.26 + r() * 0.68, -0.8 + r() * 1.1); rect(c, x, y, 1 + (i % 4 === 0 ? 1 : 0), 1, i % 3 ? shade(f.color, 0.45) : f.id === 'trout' ? '#c8402a' : shade(f.color, 1.4)); }
  if (skin === 'patches') for (const [t, v, w] of [[0.34, -0.7, 8], [0.62, -0.5, 7], [0.5, 0.2, 5]]) { const [x, y] = at(t, v); for (let j = 0; j < 5; j++) rect(c, x - w / 2 + Math.abs(j - 2), y + j - 1, w - Math.abs(j - 2) * 2, 1, '#fff4e0'); }
  if (skin === 'plates') for (let i = 0; i < 9; i++) for (let v = -0.6; v <= 0.4; v += 0.32) { const [x, y, ok] = at(0.32 + i * 0.07 + (Math.round(v * 10) % 2) * 0.02, v); if (ok) { rect(c, x, y, 1, 2, shade(f.color, 0.78)); rect(c, x + 1, y, 1, 1, shade(f.color, 1.35)); } }
  // head
  const gill = nose + len * (f.body === 'long' ? 0.2 : 0.25), gh = half(gill) * 0.7;
  rect(c, gill, MIDY + bend(gill) - gh, 1, gh * 2, edge);
  const ex = nose + (f.body === 'long' ? 6 : 5), ey = MIDY + bend(ex) - 2;
  // Some never needed eyes.
  if (f.id === 'blindfish') rect(c, ex, ey + 1, 3, 1, shade(f.color, 0.8));
  else {
    rect(c, ex, ey, 3, 3, '#fffbea');
    rect(c, ex, ey + 1, 2, 2, '#1c1410');
  }
  if (f.id === 'glow-eel') for (let i = 0; i < 9; i++) { const [x, y] = at(0.2 + i * 0.085, 0); rect(c, x - 1, y - 1, 3, 2, '#d8fff6'); rect(c, x, y - 2, 1, 4, '#eafffb'); }
  rect(c, nose, MIDY + bend(nose) + 1, 4, 1, edge);
  if (!eel) for (let i = 0; i < 7; i++) rect(c, gill + 3 + i, MIDY + 2 + i * 0.5, 1, 4 - i * 0.4, fin);
  if (f.id === 'catfish' || f.id === 'old-whiskers' || f.id === 'sturgeon' || f.id === 'stone-loach') for (let i = 0; i < 8; i++) { rect(c, nose + 3 - i * 0.4, MIDY + 3 + i, 1, 1, edge); rect(c, nose + 6 - i * 0.2, MIDY + 4 + i, 1, 1, edge); }
  if (f.id === 'silver-marlin') rect(c, 0, MIDY - 1, 6, 1, edge);
  if (f.rarity === 'legendary') for (const [x, y] of [[8, 4], [30, 2], [52, 6], [18, 30], [44, 29]]) { rect(c, x - 1, y, 3, 1, '#ffe88a'); rect(c, x, y - 1, 1, 3, '#ffe88a'); }
}

function squid(c: Ctx, f: Fish): void {
  const lo = shade(f.color, 0.74), hi = shade(f.color, 1.2), edge = shade(f.color, 0.45);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 20; k++) rect(c, 24 - k, 11 + i * 2.4 + Math.sin(k / 3 + i) * (1 + k / 10), 1, k < 14 ? 2 : 1, i % 2 ? lo : f.color);
  for (let x = 0; x < 32; x++) { const h = x < 8 ? 6 : 8.5 * Math.sqrt(Math.max(0, 1 - ((x - 8) / 25) ** 2)); rect(c, 22 + x, MIDY - h - 1, 1, h * 2 + 2, edge); rect(c, 22 + x, MIDY - h, 1, h * 2, f.color); rect(c, 22 + x, MIDY - h, 1, h * 0.6, hi); rect(c, 22 + x, MIDY + h * 0.5, 1, h * 0.5, lo); }
  for (let i = 0; i < 12; i++) { rect(c, 42 + i, MIDY - 13 + i * 0.8, 1, 6, lo); rect(c, 42 + i, MIDY + 7 - i * 0.8 + 2, 1, 5, lo); }
  rect(c, 25, MIDY - 2, 4, 4, '#fffbea');
  rect(c, 25, MIDY - 1, 2, 3, '#1c1410');
  for (const [x, y] of [[34, -4], [40, 2], [46, -2], [37, 4]]) rect(c, x, MIDY + y, 2, 1, lo);
}

function clawed(c: Ctx, f: Fish): void {
  const lo = shade(f.color, 0.7), hi = shade(f.color, 1.25), edge = shade(f.color, 0.42);
  // feelers and legs
  for (let i = 0; i < 16; i++) { rect(c, 18 - i, 10 - i * 0.55, 1, 1, edge); rect(c, 18 - i, 24 + i * 0.5, 1, 1, edge); }
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) rect(c, 26 + i * 4 - k * 0.5, MIDY + s * (6 + k), 1, 1, lo);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 9; k++) rect(c, 22 - k, MIDY + s * (5 + k * 0.4) - 1, 2, 3, lo);
    for (let j = -4; j <= 4; j++) { const w = Math.sqrt(1 - (j / 4.6) ** 2) * 7; rect(c, 8 - w, MIDY + s * 10 + j, w * 2, 1, edge); rect(c, 9 - w, MIDY + s * 10 + j, w * 2 - 2, 1, j < 0 ? hi : f.color); }
    rect(c, 0, MIDY + s * 10, 7, 1, edge);
  }
  for (let x = 0; x < 18; x++) { const h = 6 * Math.sin((Math.min(17, x + 3) / 20) * Math.PI) ** 0.5; rect(c, 18 + x, MIDY - h - 1, 1, h * 2 + 2, edge); rect(c, 18 + x, MIDY - h, 1, h * 2, f.color); rect(c, 18 + x, MIDY - h, 1, h * 0.6, hi); }
  for (let i = 0; i < 5; i++) { const h = 5.5 - i * 0.5; rect(c, 36 + i * 4, MIDY - h - 1, 4, h * 2 + 2, edge); rect(c, 36 + i * 4, MIDY - h, 3, h * 2, i % 2 ? lo : f.color); rect(c, 36 + i * 4, MIDY - h, 3, 2, hi); }
  for (const [a, b] of [[-5, 5], [-1, 6], [3, 5]]) { rect(c, 55, MIDY + a - 1, b - 1, 4, edge); rect(c, 55, MIDY + a, b - 2, 2, f.color); }
  for (const s of [-1, 1]) { rect(c, 18, MIDY + s * 3 - 1, 2, 2, '#1c1410'); }
}

export function drawFish(id: string): HTMLCanvasElement {
  const f = fish(id), { el, ctx } = canvas(FISH_PIC.w, FISH_PIC.h);
  (f.body === 'squid' ? squid : f.body === 'claws' ? clawed : finned)(ctx, f);
  return el;
}

const cache = new Map<string, string>();
export function fishImage(id: string): string {
  let url = cache.get(id);
  if (!url) cache.set(id, url = drawFish(id).toDataURL());
  return url;
}

export const SWIMMER = { w: 26, h: 14 };
/** A fish seen from above, swimming to the left. `frame` moves its tail. */
export function drawSwimmer(id: string, frame: number): HTMLCanvasElement {
  const f = fish(id), { el, ctx: c } = canvas(SWIMMER.w, SWIMMER.h), y = 7, wag = [0, 1, 0, -1][frame], dark = shade(f.color, 0.62), hi = shade(f.color, 1.2);
  const wide = f.body === 'long' ? 2.4 : f.body === 'claws' ? 3 : 3.6;
  if (f.body === 'claws') for (const s of [-1, 1]) { rect(c, 1, y + s * 4 - 1, 5, 3, dark); rect(c, 5, y + s * 3 - 1, 4, 2, dark); }
  for (let x = 2; x < 22; x++) { const t = (x - 2) / 20, h = wide * Math.sin(Math.PI * Math.min(1, t ** 0.7 + 0.06)) + 0.6; rect(c, x, y - h + wag * t * t * 2, 1, h * 2, dark); if (h > 1.4) { rect(c, x, y - h + 1 + wag * t * t * 2, 1, h * 2 - 2, f.color); rect(c, x, y - 0.5 + wag * t * t * 2, 1, 1, hi); } }
  for (let i = 0; i < 4; i++) rect(c, 21 + i, y - i + wag * 2, 1, 1 + i * 2, dark);
  if (f.body !== 'claws') { rect(c, 8, y - wide - 2, 3, 2, dark); rect(c, 8, y + wide, 3, 2, dark); }
  rect(c, 4, y - 2, 1, 1, '#1c1410');
  rect(c, 4, y + 1, 1, 1, '#1c1410');
  if (f.id === 'koi') { rect(c, 8, y - 1, 4, 2, '#fff4e0'); rect(c, 15, y, 3, 1, '#fff4e0'); }
  return el;
}
