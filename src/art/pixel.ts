/** Small helpers for drawing pixel art with code. */
export type Ctx = CanvasRenderingContext2D;

export function canvas(w: number, h: number): { el: HTMLCanvasElement; ctx: Ctx } {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return { el, ctx: el.getContext('2d')! };
}

export function rect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Darker for f < 1, lighter for f > 1. Expects #rrggbb. */
export function shade(hex: string, f: number): string {
  const part = (i: number): string => {
    const v = Math.round(parseInt(hex.slice(i, i + 2), 16) * f + (f > 1 ? 26 : 0));
    return Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0');
  };
  return `#${part(1)}${part(3)}${part(5)}`;
}

/** Repeatable random numbers, so the world looks the same on every visit. */
export function random(seed: number): () => number {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** A leafy ball, lit from the top left. Colours go from light to outline. */
export function blob(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, colors: readonly string[], seed: number): void {
  const r = random(seed);
  for (let j = -ry; j <= ry; j++) {
    for (let i = -rx; i <= rx; i++) {
      const d = (i / rx) ** 2 + (j / ry) ** 2 + (r() - 0.5) * 0.22;
      if (d >= 1) continue;
      const light = i / rx + (j / ry) * 1.3 + (r() - 0.5) * 0.7;
      rect(ctx, cx + i, cy + j, 1, 1, d > 0.86 && light > -0.3 ? colors[3] : light < -0.65 ? colors[0] : light < 0.35 ? colors[1] : colors[2]);
    }
  }
}
