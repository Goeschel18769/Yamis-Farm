import { blob, canvas, random, rect } from './pixel';

/** The fish ponds from above. FOCUS always fits on the screen. */
export const TWORLD = { w: 640, h: 380 };
export const TFOCUS = { x: 180, y: 112, w: 280, h: 150 };
export const BASIN = { w: 124, h: 58 };

/** Middle of a pond, by how many there are. */
export const basinPos = (i: number, count: number): { x: number; y: number } => ({ x: 320 + (i % 2 ? 70 : -70), y: count > 2 ? 150 + Math.floor(i / 2) * 72 : 186 });

export function drawTankGround(count: number): HTMLCanvasElement {
  const { w: W, h: H } = TWORLD, { el, ctx: c } = canvas(W, H), r = random(61);
  rect(c, 0, 0, W, H, '#74b544');
  for (let j = 0; j < H / 32; j++) for (let i = 0; i < W / 32; i++) if ((i * 5 + j * 3) % 7 < 3) rect(c, i * 32, j * 32, 32, 32, '#7bbd49');
  for (let i = 0; i < 3600; i++) rect(c, r() * W, r() * H, 1, 1 + Math.floor(r() * 3), ['#64a43b', '#8fce5a', '#69ad3d'][Math.floor(r() * 3)]);
  // the lake and its reeds behind
  rect(c, 0, 0, W, 86, '#3d9ac4');
  for (let i = 0; i < 260; i++) rect(c, r() * W, r() * 84, 5 + r() * 12, 1, r() < 0.5 ? '#7fcbe0' : '#2f83b2');
  for (let x = 0; x < W; x++) { const k = 84 + Math.sin(x / 23) * 4 + Math.sin(x / 9) * 1.5; rect(c, x, k, 1, 8, '#d9b877'); rect(c, x, k - 2, 1, 2, '#a9e2ea'); rect(c, x, k + 7, 1, 2, '#b18f55'); }
  for (let i = 0; i < 90; i++) { const x = r() * W, h = 12 + r() * 16; if (x > 230 && x < 410) continue; rect(c, x, 92 - h, 1, h, i % 2 ? '#4c8a3a' : '#6fae42'); if (i % 4 === 0) rect(c, x - 1, 90 - h, 3, 6, '#7a4b2c'); }
  for (const x of [40, 104, 540, 606]) blob(c, x, 128 + (x % 5) * 16, 22, 19, ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], x);
  for (let i = 0; i < 90; i++) { const x = r() * W, y = 110 + r() * (H - 120), col = ['#ffffff', '#ffe066', '#f5a3c0', '#a987e0'][i % 4]; rect(c, x - 1, y, 3, 1, col); rect(c, x, y - 1, 1, 3, col); rect(c, x, y, 1, 1, '#f0a020'); }
  for (let i = 0; i < count; i++) {
    const { x: mx, y: my } = basinPos(i, count), x = mx - BASIN.w / 2, y = my - BASIN.h / 2, { w, h } = BASIN;
    rect(c, x - 4, y + h, w + 11, 7, 'rgba(20,50,10,.28)');
    // stone rim
    rect(c, x - 6, y - 6, w + 12, h + 12, '#5f655d');
    for (let a = 0; a < w + 12; a += 13) for (const b of [-6, h]) { rect(c, x - 6 + a, y + b, Math.min(12, w + 12 - a), 5, (a / 13) % 2 ? '#a4aba2' : '#b7beb4'); rect(c, x - 6 + a, y + b, Math.min(12, w + 12 - a), 1, '#d3d9cf'); }
    for (let b = 0; b < h; b += 10) for (const a of [-6, w]) { rect(c, x + a, y + b, 5, 9, (b / 10) % 2 ? '#a4aba2' : '#b7beb4'); rect(c, x + a, y + b, 5, 1, '#d3d9cf'); }
    rect(c, x, y, w, h, '#2f83a8');
    rect(c, x, y, w, 5, '#1f6184');
    rect(c, x, y + 5, w, 2, '#28749a');
    for (let k = 0; k < 46; k++) rect(c, x + 2 + r() * (w - 14), y + 8 + r() * (h - 11), 4 + r() * 7, 1, r() < 0.5 ? '#4fa6c6' : '#28749a');
    for (const [a, b] of [[10, h - 9], [w - 18, 12]]) { rect(c, x + a, y + b, 11, 5, '#4c9137'); rect(c, x + a + 1, y + b, 9, 2, '#6fb84a'); rect(c, x + a + 7, y + b + 1, 3, 1, '#2f83a8'); }
  }
  return el;
}
