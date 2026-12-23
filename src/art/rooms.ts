import { blob, canvas, random, rect, shade, type Ctx } from './pixel';

const W = 384, H = 216;

function planks(c: Ctx, y0: number, h: number, step: number, a: string, b: string, line: string, seed: number): void {
  const r = random(seed);
  for (let y = y0, n = 0; y < y0 + h; y += step, n++) {
    rect(c, 0, y, W, step, n % 2 ? a : b);
    rect(c, 0, y, W, 1, shade(n % 2 ? a : b, 1.08));
    rect(c, 0, y + step - 1, W, 1, line);
    for (let i = 0; i < 9; i++) rect(c, r() * W, y + 2 + r() * (step - 5), 6 + r() * 14, 1, line);
    for (let x = Math.floor(r() * 60); x < W; x += 70 + Math.floor(r() * 50)) rect(c, x, y, 1, step, line);
  }
}

function crate(c: Ctx, x: number, y: number, color?: string): void {
  if (color) for (const [i, j] of [[4, -3], [12, -4], [20, -3], [27, -2]]) {
    rect(c, x + i - 3, y + j, 8, 7, color);
    rect(c, x + i - 2, y + j, 3, 2, shade(color, 1.2));
    rect(c, x + i + 3, y + j + 3, 2, 3, shade(color, 0.7));
  }
  rect(c, x, y + 2, 34, 22, '#a8713f');
  for (let j = 0; j < 3; j++) {
    rect(c, x, y + 2 + j * 7, 34, 1, '#c99560');
    rect(c, x, y + 8 + j * 7, 34, 1, '#6b4226');
  }
  rect(c, x, y + 2, 3, 22, '#8a5a35');
  rect(c, x + 31, y + 2, 3, 22, '#8a5a35');
}

function market(c: Ctx): void {
  ['#8fd3ea', '#9bd9ec', '#a9e0ee', '#b9e7f0', '#c9eef2'].forEach((col, i) => rect(c, 0, i * 25, W, 25, col));
  for (const [x, y] of [[60, 62], [250, 48], [330, 70]]) {
    rect(c, x, y, 40, 6, '#ffffff');
    rect(c, x + 8, y - 5, 22, 6, '#ffffff');
  }
  for (let x = 0; x < W; x++) rect(c, x, 108 + Math.sin(x / 31) * 7 + Math.sin(x / 11) * 2, 1, 60, '#8cc46a');
  // village
  [[30, 96, '#d4553a'], [92, 102, '#5a7fa8'], [266, 98, '#c98f3a'], [326, 94, '#a8566a']].forEach(([x, y, col]) => {
    const X = x as number, Y = y as number, roof = col as string;
    rect(c, X, Y, 32, 24, '#f0dcb4');
    for (let j = 0; j < 12; j++) rect(c, X - 5 + j * 0.8, Y - j, 42 - j * 1.6, 1, j % 4 === 3 ? shade(roof, 0.75) : roof);
    rect(c, X + 5, Y + 7, 7, 7, '#7fb4c8');
    rect(c, X + 19, Y + 9, 7, 15, '#8a5a35');
  });
  for (const [x, y] of [[74, 116], [150, 112], [222, 114], [312, 118]]) {
    rect(c, x - 2, y, 4, 14, '#6b4226');
    blob(c, x, y - 7, 12, 12, ['#a5d85c', '#74b544', '#4c9137', '#2f6a2b'], x);
  }
  rect(c, 0, 126, W, 40, '#74b544');
  rect(c, 0, 136, W, 18, '#d9b877');
  // stall frame, awning and counter
  for (const x of [10, 364]) {
    rect(c, x, 20, 10, 150, '#8a5a35');
    rect(c, x, 20, 3, 150, '#b98049');
  }
  for (let i = 0; i < 12; i++) {
    const col = i % 2 ? '#fff4e0' : '#f07a1c';
    rect(c, i * 32, 0, 32, 26, col);
    rect(c, i * 32 + 2, 26, 28, 4, shade(col, 0.88));
    rect(c, i * 32 + 6, 30, 20, 3, shade(col, 0.8));
  }
  planks(c, 160, 56, 14, '#a8713f', '#b07a46', '#7a4b2c', 5);
  rect(c, 0, 156, W, 8, '#c99560');
  rect(c, 0, 156, W, 2, '#e0b27a');
  [['#e23b2a', 16], ['#7cc444', 54], ['#f0801f', 296], ['#e9b93c', 334]].forEach(([col, x]) => crate(c, x as number, 138, col as string));
}

/** Warm room with a stove and a window. */
function farmhouse(c: Ctx): void {
  rect(c, 0, 0, W, 152, '#f0dcb4');
  for (let x = 0; x < W; x += 16) rect(c, x, 0, 7, 152, '#ead2a4');
  planks(c, 106, 46, 23, '#c99560', '#c08b55', '#8a5a35', 4);
  rect(c, 0, 104, W, 3, '#8a5a35');
  planks(c, 152, 64, 13, '#a8713f', '#9d6838', '#6b4226', 9);
  rect(c, 0, 0, W, 9, '#8a5a35');
  rect(c, 0, 8, W, 2, '#6b4226');
  for (const x of [58, 286]) {
    rect(c, x, 28, 46, 46, '#6b4226');
    rect(c, x + 3, 31, 40, 40, '#9fdcec');
    rect(c, x + 3, 56, 40, 15, '#74b544');
    rect(c, x + 22, 31, 2, 40, '#6b4226');
    rect(c, x + 3, 50, 40, 2, '#6b4226');
    for (const o of [-6, 40]) for (let i = 0; i < 12; i++) rect(c, x + o + i, 26, 1, 46 - Math.abs(i - 6), i % 4 < 2 ? '#d4553a' : '#b8402d');
    rect(c, x - 6, 73, 58, 4, '#8a5a35');
    ['#f5a3c0', '#ffe066', '#e8344a'].forEach((col, i) => { rect(c, x + 6 + i * 13, 66, 8, 7, '#c98f3a'); blob(c, x + 10 + i * 13, 62, 5, 4, [col, col, '#4c9137', '#377a2b'], i + x); });
  }
  // stove
  rect(c, 8, 96, 44, 62, '#4a5058');
  rect(c, 8, 96, 44, 4, '#6d766f');
  rect(c, 14, 118, 32, 24, '#2b190f');
  rect(c, 17, 126, 26, 14, '#f07a1c');
  rect(c, 22, 122, 14, 16, '#ffd84a');
  rect(c, 24, 0, 10, 96, '#4a5058');
  rect(c, 24, 0, 3, 96, '#6d766f');
  // shelf
  rect(c, 338, 60, 40, 3, '#8a5a35');
  rect(c, 338, 92, 40, 3, '#8a5a35');
  ['#e23b2a', '#f0801f', '#7cc444', '#e9b93c', '#7a3f9e', '#e8344a'].forEach((col, i) => {
    const x = 341 + (i % 3) * 12, y = i < 3 ? 48 : 80;
    rect(c, x, y, 9, 12, col);
    rect(c, x + 1, y, 2, 10, shade(col, 1.2));
    rect(c, x, y - 2, 9, 3, '#dcbf8b');
  });
  // rug
  for (let j = 0; j < 18; j++) rect(c, 96 - j, 178 + j, 192 + j * 2, 1, j % 6 < 3 ? '#b8402d' : '#e2d3b4');
}

/** Inside the silo: corrugated steel and a mountain of grain. */
function silo(c: Ctx): void {
  for (let x = 0; x < W; x++) {
    const k = Math.abs(x - W / 2) / (W / 2);
    rect(c, x, 0, 1, H, x % 16 < 2 ? '#7d8a92' : k < 0.35 ? '#c4ccd2' : k < 0.7 ? '#aab4bb' : '#8d969f');
  }
  for (let y = 18; y < H; y += 26) {
    rect(c, 0, y, W, 2, '#7d8a92');
    for (let x = 8; x < W; x += 16) rect(c, x, y, 2, 2, '#e6ebee');
  }
  for (let i = 0; i < 70; i++) rect(c, 150 + i, 0, 1, 150 - Math.abs(35 - i) * 0.4, i % 3 ? 'rgba(255,240,184,.18)' : 'rgba(255,240,184,.3)');
  const r = random(31);
  for (let x = 0; x < W; x++) {
    const top = 176 - Math.exp(-(((x - 192) / 90) ** 2)) * 34 + Math.sin(x / 9) * 1.5;
    rect(c, x, top, 1, H - top, '#d9a93c');
    rect(c, x, top, 1, 3, '#f0cb6a');
  }
  for (let i = 0; i < 1300; i++) {
    const x = r() * W, top = 178 - Math.exp(-(((x - 192) / 90) ** 2)) * 34;
    rect(c, x, top + r() * (H - top), 2, 1, r() < 0.5 ? '#f0cb6a' : '#b98a2a');
  }
  for (const x of [18, 34]) rect(c, x, 0, 3, 190, '#4a5058');
  for (let y = 6; y < 190; y += 12) rect(c, 18, y, 19, 3, '#6d766f');
}

function toolshed(c: Ctx): void {
  planks(c, 0, 152, 19, '#8a6242', '#80593b', '#5a3a22', 13);
  planks(c, 152, 64, 13, '#a07548', '#966c40', '#6e4b2a', 18);
  rect(c, 0, 150, W, 4, '#4a2c1a');
  rect(c, 0, 22, W, 6, '#5a3420');
  for (let x = 20; x < W; x += 34) rect(c, x, 26, 3, 6, '#c4ccd2');
  // rake, spade and scythe on the wall
  for (const [x, n] of [[24, 0], [58, 1], [330, 2], [360, 0]]) {
    rect(c, x, 30, 3, 104, '#c99560');
    rect(c, x + 2, 30, 1, 104, '#8a5a35');
    if (n === 0) for (let i = -8; i <= 9; i += 4) rect(c, x + i, 132, 2, 12, '#9aa4ad');
    if (n === 0) rect(c, x - 8, 130, 19, 3, '#6d766f');
    if (n === 1) { rect(c, x - 6, 128, 15, 20, '#9aa4ad'); rect(c, x - 6, 128, 5, 20, '#c4ccd2'); }
    if (n === 2) for (let i = 0; i < 30; i++) rect(c, x - i, 34 + (i * i) / 60, 1, 5, '#c4ccd2');
  }
  rect(c, 160, 34, 64, 34, '#4a2c1a');
  rect(c, 163, 37, 58, 28, '#9fdcec');
  rect(c, 163, 54, 58, 11, '#74b544');
  rect(c, 191, 37, 2, 28, '#4a2c1a');
  crate(c, 20, 180, '#c4ccd2');
  crate(c, 330, 178);
}

/** Under the old oak: a mighty trunk, roots and the forest behind. */
function oak(c: Ctx): void {
  rect(c, 0, 0, W, H, '#4c8a3a');
  for (let i = 0; i < 26; i++) blob(c, (i * 53) % W, 20 + ((i * 37) % 90), 24, 20, i % 2 ? ['#6fae48', '#4f9138', '#3a742c', '#2a5c28'] : ['#5fa63a', '#458434', '#326a2a', '#244f24'], i + 5);
  rect(c, 0, 128, W, 88, '#6aa83e');
  const r = random(12);
  for (let i = 0; i < 500; i++) rect(c, r() * W, 128 + r() * 88, 1, 2, r() < 0.5 ? '#5b9a35' : '#8fce5a');
  for (let j = -30; j <= 30; j++) { const w = Math.sqrt(1 - (j / 31) ** 2) * 180; rect(c, W / 2 - w, 186 + j, w * 2, 1, '#d9b877'); }
  for (let i = 0; i < 260; i++) rect(c, W / 2 + (r() - 0.5) * 300, 166 + r() * 44, 3, 1, r() < 0.5 ? '#c6a263' : '#e8cc92');
  for (let y = 0; y < 176; y++) {
    const w = 62 + Math.max(0, y - 130) ** 2 / 40 + Math.max(0, 40 - y) * 0.9;
    rect(c, W / 2 - w, y, w * 2, 1, '#6b4226');
    rect(c, W / 2 - w, y, w * 0.8, 1, '#8a5a35');
    rect(c, W / 2 - w, y, w * 0.22, 1, '#a06c42');
  }
  for (let i = 0; i < 90; i++) rect(c, W / 2 - 64 + r() * 126, r() * 150, 2, 8 + r() * 14, '#543019');
  for (let i = 0; i < 16; i++) blob(c, (i * 71) % W, (i * 13) % 22, 30, 16, ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], i + 40);
  for (const [x, y] of [[40, 46], [92, 60], [292, 58], [344, 44]]) {
    rect(c, x + 3, 0, 1, y, '#3a2314');
    rect(c, x, y, 7, 2, '#3a2314');
    rect(c, x, y + 2, 7, 9, '#ffd873');
    rect(c, x + 2, y + 3, 3, 6, '#fff0b8');
    rect(c, x, y + 11, 7, 1, '#3a2314');
  }
}

/** Inside the barn: red planks, beams and hay. */
function barn(c: Ctx): void {
  planks(c, 0, 158, 20, '#9c4a38', '#934433', '#6b2c20', 21);
  planks(c, 158, 58, 14, '#b58a56', '#aa804e', '#7d5a34', 8);
  for (const x of [0, 118, 252, 372]) { rect(c, x, 0, 12, 160, '#6b4226'); rect(c, x, 0, 3, 160, '#8a5a35'); }
  rect(c, 0, 26, W, 10, '#6b4226');
  rect(c, 0, 26, W, 3, '#8a5a35');
  rect(c, 160, 44, 64, 44, '#4a2c1a');
  rect(c, 164, 48, 56, 36, '#9fdcec');
  rect(c, 164, 70, 56, 14, '#74b544');
  rect(c, 191, 48, 3, 36, '#4a2c1a');
  const r = random(17);
  const bale = (x: number, y: number): void => {
    rect(c, x, y, 46, 26, '#d9a93c');
    rect(c, x, y, 46, 3, '#f0cb6a');
    for (let i = 0; i < 40; i++) rect(c, x + r() * 42, y + r() * 25, 4, 1, r() < 0.5 ? '#f0cb6a' : '#b98a2a');
    for (const o of [11, 32]) rect(c, x + o, y, 2, 26, '#8a5a35');
  };
  for (const [x, y] of [[4, 178], [52, 180], [26, 152], [290, 180], [338, 178], [314, 153], [336, 127]]) bale(x, y);
}

/** The butcher's shop: white tiles, a counter, hams and sausages on hooks. */
function butcher(c: Ctx): void {
  rect(c, 0, 0, W, 152, '#f3ece0');
  for (let y = 0; y < 152; y += 12) { rect(c, 0, y, W, 1, '#d9cfbe'); for (let x = (y / 12) % 2 ? 0 : 10; x < W; x += 20) rect(c, x, y, 1, 12, '#d9cfbe'); }
  rect(c, 0, 98, W, 6, '#b3261e');
  for (let y = 152; y < H; y += 16) for (let x = 0; x < W; x += 16) rect(c, x, y, 16, 16, ((x + y - 152) / 16) % 2 ? '#c9bba4' : '#e6dcc8');
  rect(c, 0, 22, W, 5, '#6d766f');
  rect(c, 0, 22, W, 1, '#aab4bb');
  // hams and strings of sausages
  for (const x of [22, 62, 306, 346]) { rect(c, x + 5, 27, 1, 8, '#4a5058'); blob(c, x + 6, 50, 10, 15, ['#f0a08c', '#d97a68', '#b85c4e', '#7d3a32'], x); rect(c, x + 4, 34, 4, 5, '#fff4e0'); }
  for (const x of [98, 264]) for (let i = 0; i < 6; i++) { const a = x + Math.sin(i / 5 * Math.PI) * 5; rect(c, a, 28 + i * 9, 6, 8, '#b5563c'); rect(c, a + 1, 29 + i * 9, 1, 5, '#e08a6c'); rect(c, a + 2, 27 + i * 9, 1, 1, '#6b2a1c'); }
  rect(c, 150, 38, 84, 46, '#5d3a22');
  rect(c, 154, 42, 76, 38, '#9fdcec');
  rect(c, 154, 66, 76, 14, '#74b544');
  rect(c, 190, 42, 3, 38, '#5d3a22');
  for (let i = 0; i < 7; i++) { rect(c, 148 + i * 13, 32, 13, 9, i % 2 ? '#fff4e0' : '#b3261e'); rect(c, 149 + i * 13, 41, 11, 2, i % 2 ? '#e2d3b4' : '#8c1f1a'); }
  // counter with a scale
  rect(c, 0, 170, W, 46, '#a8713f');
  rect(c, 0, 166, W, 7, '#c99560');
  rect(c, 0, 166, W, 2, '#e0b27a');
  for (let x = 0; x < W; x += 32) rect(c, x, 176, 2, 40, '#8a5a35');
  rect(c, 22, 158, 32, 8, '#b3261e');
  rect(c, 28, 148, 20, 11, '#fff4e0');
  rect(c, 18, 145, 40, 3, '#aab4bb');
  rect(c, 318, 160, 46, 6, '#dba970');
  rect(c, 330, 150, 3, 10, '#4a2c1a'); rect(c, 326, 142, 12, 9, '#c4ccd2');
}

export type RoomId = 'oak' | 'farmhouse' | 'silo' | 'barn' | 'market' | 'toolshed' | 'butcher';
const cache = new Map<RoomId, string>();

/** Background picture of a place you step into. */
export function roomImage(id: RoomId): string {
  let url = cache.get(id);
  if (!url) {
    const { el, ctx } = canvas(W, H);
    ({ oak, farmhouse, silo, barn, market, toolshed, butcher })[id](ctx);
    url = el.toDataURL();
    cache.set(id, url);
  }
  return url;
}
