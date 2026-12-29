import { blob, canvas, random, rect, type Ctx } from '../../src/art/pixel';

export type Wood = 'birch' | 'pine' | 'oak';
export const LEAVES: Record<Wood, readonly string[]> = {
  birch: ['#c2e870', '#92cc4e', '#64a438', '#3c7428'], pine: ['#5fa06a', '#357a50', '#235a3e', '#15402c'], oak: ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'],
};
export const BARK: Record<Wood, { light: string; mid: string; dark: string; mark: string; face: string }> = {
  birch: { light: '#fffdf4', mid: '#e8e3d4', dark: '#b5ae9c', mark: '#3a3a36', face: '#f2d8a8' }, pine: { light: '#b0714a', mid: '#8f5636', dark: '#643a24', mark: '#4a2a1a', face: '#eec48a' }, oak: { light: '#8a5a35', mid: '#6b4226', dark: '#4a2c1a', mark: '#3a2314', face: '#dba970' },
};
/** Half of the trunk, height of the tree, and where its lowest leaves hang. */
export const BUILD: Record<Wood, { r: number; h: number; low: number; crown: number }> = { birch: { r: 2.5, h: 84, low: 40, crown: 17 }, pine: { r: 3, h: 98, low: 30, crown: 18 }, oak: { r: 6, h: 92, low: 44, crown: 30 } };

function trunk(c: Ctx, x: number, top: number, bottom: number, w: Wood, r: () => number): void {
  const b = BARK[w], half = BUILD[w].r;
  for (let y = top; y < bottom; y++) {
    const k = half * (0.55 + 0.45 * ((y - top) / Math.max(1, bottom - top))) + (y > bottom - 5 ? (y - bottom + 5) * 0.45 : 0);
    rect(c, x - k, y, k * 2, 1, b.mid);
    rect(c, x - k, y, Math.max(1, k * 0.7), 1, b.light);
    rect(c, x + k - Math.max(1, k * 0.5), y, Math.max(1, k * 0.5), 1, b.dark);
  }
  for (let y = top + 4; y < bottom - 3; y += 4 + Math.floor(r() * 5)) rect(c, x - half + r() * half, y, 2 + r() * half * 0.8, 1, b.mark);
}

/** A standing tree seen from the side. The middle of its foot is at (x, y) of the picture. */
export function drawTree(w: Wood, seed: number): { el: HTMLCanvasElement; x: number; y: number } {
  const { h, low, crown } = BUILD[w], { el, ctx: c } = canvas(crown * 2 + 14, h + 6), x = crown + 7, y = h + 5, r = random(seed * 131 + 7), col = LEAVES[w];
  if (w === 'pine') {
    trunk(c, x, y - h + 10, y, w, r);
    for (let k = 0; k < 6; k++) {
      const top = y - h + k * 10, half = 5 + k * 2.4;
      for (let j = 0; j < 15; j++) {
        const s = (half * (j + 2)) / 15 + (j % 3 === 2 ? 1 : 0);
        for (let i = -Math.round(s); i <= s; i++) rect(c, x + i, top + j, 1, 1, j > 12 || Math.abs(i) > s - 1 ? col[3] : i + (r() - 0.5) * 5 < -s * 0.25 ? col[0] : r() < 0.7 - j * 0.02 ? col[1] : col[2]);
      }
    }
    return { el, x, y };
  }
  trunk(c, x, y - h + 16, y, w, r);
  // a few boughs
  for (const [s, at] of [[-1, 0.52], [1, 0.6], [-1, 0.7]] as const) for (let i = 0; i < 9; i++) rect(c, x + s * i, y - h * at - i * 0.7, 2, 1, BARK[w].dark);
  const puffs: [number, number, number][] = w === 'birch'
    ? [[-9, low + 8, 9], [9, low + 4, 8], [-6, low + 22, 11], [8, low + 20, 10], [0, low + 13, 11], [1, low + 33, 10]]
    : [[-20, low + 6, 13], [20, low + 8, 13], [-13, low + 24, 15], [14, low + 26, 14], [0, low + 14, 17], [0, low + 34, 14]];
  puffs.forEach(([a, b, s], i) => blob(c, x + a, y - b, s, Math.round(s * 0.88), col, seed * 17 + i));
  return { el, x, y };
}

/** A trunk on the ground, pointing to the right, without its boughs. The foot is at x = 0. */
export function drawTrunk(w: Wood, len: number): HTMLCanvasElement {
  const b = BARK[w], half = BUILD[w].r, t = Math.round(half * 2 + 1), { el, ctx: c } = canvas(len, t + 1), r = random(len * 3 + t);
  for (let i = 0; i < len; i++) {
    const k = Math.round(t * (1 - (0.4 * i) / len)), y = Math.round((t - k) * 0.7);
    rect(c, i, y, 1, k, b.mid);
    rect(c, i, y, 1, Math.max(1, k * 0.35), b.light);
    rect(c, i, y + k - 1, 1, 1, b.dark);
  }
  for (let i = 6; i < len - 3; i += 4 + Math.floor(r() * 5)) rect(c, i, 1 + r() * (t - 3), 1, 2, b.mark);
  rect(c, 0, 0, 3, t, b.dark);
  rect(c, 0, 1, 2, t - 2, b.face);
  return el;
}

export function drawStump(c: Ctx, x: number, y: number, w: Wood): void {
  const b = BARK[w], k = Math.round(BUILD[w].r) + 1;
  rect(c, x - k - 1, y - 1, k * 2 + 5, 2, 'rgba(20,40,10,.3)');
  rect(c, x - k, y - 6, k * 2 + 1, 6, b.mid);
  rect(c, x - k, y - 6, 1, 6, b.light);
  rect(c, x + k, y - 6, 1, 6, b.dark);
  rect(c, x - k - 1, y - 2, k * 2 + 3, 2, b.dark);
  rect(c, x - k, y - 7, k * 2 + 1, 2, b.face);
  rect(c, x - 1, y - 7, 2, 1, b.dark);
}

/** The edge of the forest: pale far away, darker towards the front. `ground` is where the trees stand. */
export function drawForest(c: Ctx, w: number, h: number, ground: number, seed = 4): void {
  const r = random(seed);
  rect(c, 0, 0, w, h, '#d6efb4');
  for (let y = 0; y < ground; y++) rect(c, 0, y, w, 1, ['#e6f6c4', '#d6efb4', '#c4e6a4', '#b2dc96'][Math.min(3, Math.floor(y / (ground / 4)))]);
  const rows: [number, string, string, readonly string[]][] = [
    [0.62, '#a6d08c', '#94c27e', ['#c0e29e', '#b0d892', '#a0cc84', '#90c078']],
    [0.8, '#7fb46c', '#6ea25e', ['#9ccc7c', '#88be6e', '#74ac60', '#629a54']],
  ];
  rows.forEach(([k, light, dark, leaf], n) => {
    for (let x = -6 + r() * 8; x < w + 10; x += 13 + r() * 12) {
      const t = 2 + n + r() * 2;
      rect(c, x, 0, t, ground * k + 20, light);
      rect(c, x + t - 1, 0, 1, ground * k + 20, dark);
    }
    for (let x = 0; x < w + 20; x += 13) blob(c, x + r() * 6, 4 + n * 3 + r() * 9, 15, 11, leaf, x + n * 77 + 3);
    for (let x = 0; x < w + 20; x += 11) blob(c, x + r() * 6, ground * k + 12 + r() * 6, 12, 8, leaf, x + n * 31 + 9);
    rect(c, 0, ground * k + 14, w, ground, leaf[2]);
  });
  // sun between the trees
  for (let k = 0; k < w / 90; k++) { const x = 20 + k * 90 + r() * 40; c.fillStyle = 'rgba(255,250,200,.16)'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 16, 0); c.lineTo(x - 26, ground); c.lineTo(x - 56, ground); c.fill(); }
  // ground
  for (let x = -4; x < w + 12; x += 9) blob(c, x + r() * 4, ground - 6 + r() * 3, 9, 7, ['#7fbf45', '#5fa63a', '#4b8f34', '#3a7a2c'], x + 60);
  rect(c, 0, ground - 3, w, h - ground + 3, '#6aa83e');
  for (let i = 0; i < w * 1.6; i++) rect(c, r() * w, ground - 4 + r() * (h - ground), 1, 1 + r() * 3, ['#5b9a35', '#8fce5a', '#4d8a2e', '#7bbd49'][Math.floor(r() * 4)]);
  for (let i = 0; i < w / 9; i++) rect(c, r() * w, ground + 1 + r() * (h - ground - 3), 2, 1, ['#c98a3a', '#a8643a', '#d9b04a'][Math.floor(r() * 3)]);
}
