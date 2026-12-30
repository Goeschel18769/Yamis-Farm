import { canvas, random, rect } from './pixel';

/** One drop on its way down. In a storm it comes from the side. */
export function drawRaindrop(slant: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(slant ? 5 : 1, slant ? 7 : 6);
  if (slant) for (let j = 0; j < 7; j++) rect(c, 4 - Math.floor((j * 5) / 7), j, 1, 1, j < 2 ? 'rgba(207,234,246,.55)' : '#cfeaf6');
  else { rect(c, 0, 0, 1, 2, 'rgba(207,234,246,.5)'); rect(c, 0, 2, 1, 4, '#cfeaf6'); }
  return el;
}

/** A long bank of fog with soft edges: thin rows, each a bit further in than the last. */
export const FOG = { w: 210, h: 44 };
export function drawFog(seed: number): HTMLCanvasElement {
  const { el, ctx: c } = canvas(FOG.w, FOG.h), r = random(seed * 37 + 5);
  // The ones at both ends are small, so that nothing gets cut off.
  const puffs = Array.from({ length: 7 }, (_, i) => { const mid = 1 - Math.abs(i - 3) / 3; return { x: 30 + i * 25, y: 22 + (r() - 0.5) * 12 * (0.4 + mid * 0.6), rx: 20 + mid * 16 + r() * 5, ry: 6 + mid * 6 + r() * 5 }; });
  for (const [grow, alpha] of [[1.15, 0.16], [0.95, 0.2], [0.7, 0.24]]) {
    c.fillStyle = `rgba(244,248,246,${alpha})`;
    for (let y = 0; y < FOG.h; y++) {
      // One stretch per row, so that puffs that overlap do not get lighter.
      const spans = puffs.flatMap((p) => { const k = 1 - ((y - p.y) / (p.ry * grow)) ** 2; return k > 0 ? [[Math.round(p.x - p.rx * grow * Math.sqrt(k)), Math.round(p.x + p.rx * grow * Math.sqrt(k))]] : []; }).sort((a, b) => a[0] - b[0]);
      let from = -1, to = -1;
      for (const [a, b] of spans) { if (a > to) { if (to > from) c.fillRect(from, y, to - from, 1); from = a; to = b; } else to = Math.max(to, b); }
      if (to > from) c.fillRect(from, y, to - from, 1);
    }
  }
  return el;
}

/** A cloud that hides the sun, flat below. */
export const CLOUD = { w: 124, h: 30 };
export function drawCloud(seed: number, dark: boolean): HTMLCanvasElement {
  const { el, ctx: c } = canvas(CLOUD.w, CLOUD.h), r = random(seed * 91 + 11), [top, body, base] = dark ? ['#8b9bb0', '#6b7c94', '#56677f'] : ['#dfe7ee', '#c3cfda', '#aebccb'];
  const puffs = Array.from({ length: 6 }, (_, i) => { const mid = 1 - Math.abs(i - 2.5) / 2.5; return { x: 20 + i * 17 + r() * 6, ry: 8 + mid * 11 + r() * 5, rx: 14 + mid * 8 }; });
  for (let y = 0; y < CLOUD.h - 1; y++) for (const p of puffs) {
    const k = 1 - ((CLOUD.h - 4 - y) / p.ry) ** 2;
    if (k <= 0) continue;
    const half = Math.round(p.rx * Math.sqrt(k)), lit = CLOUD.h - 4 - y > p.ry * 0.62;
    rect(c, Math.round(p.x) - half, y, half * 2, 1, y > CLOUD.h - 7 ? base : lit ? top : body);
  }
  return el;
}

/** Rain water that stands on the street of the farm. */
export function drawPuddle(kind: number): HTMLCanvasElement {
  const [w, h] = [[22, 7], [15, 5], [28, 8]][kind % 3], { el, ctx: c } = canvas(w, h);
  for (let y = 0; y < h; y++) {
    const half = Math.floor((w / 2) * Math.sqrt(1 - ((y - (h - 1) / 2) / (h / 2 + 0.2)) ** 2));
    rect(c, Math.floor(w / 2) - half, y, half * 2, 1, y ? '#5db6d3' : '#3f8fb0');
  }
  rect(c, w * 0.3, h * 0.35, w * 0.3, 1, '#c4eef4');
  rect(c, w * 0.55, h * 0.65, w * 0.18, 1, '#a9e2ea');
  return el;
}
