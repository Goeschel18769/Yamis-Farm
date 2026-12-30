import { describe, expect, it } from 'vitest';
import { GRAZERS, herdStars, pen, type GrazerId } from '../src/core/animals';
import { Flock, GATE, meadow, type Meadow } from '../src/core/flock';

/** The views a window, a phone held sideways and one held upright get. */
const VIEWS: Record<string, [w: number, top: number, low: number]> = { window: [350, 30, 170], sideways: [400, 14, 142], upright: [176, 50, 276], small: [176, 50, 232] };

/** Brings a herd in like somebody who knows how: always behind the last one, seen from the gate. */
function drive(m: Meadow, id: GrazerId, n: number, seed: number, every = 15, off = 0): number {
  let s = seed;
  const r = (): number => (s = (s * 16_807) % 2_147_483_647) / 2_147_483_647, f = new Flock(m, id, Array<boolean>(n).fill(false), r), gate = m.tall ? { x: m.mid, y: m.fence - 10 } : { x: m.fence + 10, y: m.mid };
  let seen = { x: f.dog.x, y: f.dog.y };
  for (let k = 0; f.waiting && k < 60 * 120; k++) {
    // A hand is not faster than four looks a second, and a new one is slower and misses a bit.
    if (k % every === 0) {
      const left = f.beasts.filter((b) => !b.out), way = (b: { x: number; y: number }): number => Math.hypot(b.x - gate.x, b.y - gate.y), last = left.reduce((a, b) => (way(b) > way(a) ? b : a)), d = way(last) || 1;
      seen = { x: last.x + ((last.x - gate.x) / d) * 16 + (r() - 0.5) * 2 * off, y: last.y + ((last.y - gate.y) / d) * 16 + (r() - 0.5) * 2 * off };
      if (left.some((b) => b.stubborn > 0.8)) f.call();
    }
    f.lead(Math.max(8, Math.min(m.w - 8, seen.x)), Math.max(m.top + 8, Math.min(m.low, seen.y)));
    f.step(1 / 60);
  }
  return f.waiting ? Infinity : f.time;
}

describe('driving a herd', () => {
  it('works out for every kind, for every number of them, and on a phone too', () => {
    for (const [name, size] of Object.entries(VIEWS)) for (const id of GRAZERS) {
      const max = pen(id).places(10);
      for (const n of [1, 2, 3, 5, max].filter((k) => k <= max)) {
        const seeds = [3, 77, 4_711, 90_210, 123_456], run = (every: number, off: number): number[] => seeds.map((s) => drive(meadow(...size, s), id, n, s, every, off)).sort((a, b) => a - b), good = run(15, 0), fresh = run(40, 18);
        expect.soft(good.every((t) => herdStars(id, n, t) === 3), `${name} ${id} ${n}`).toBe(true);
        expect.soft(fresh.filter((t) => herdStars(id, n, t) > 1).length, `${name} ${id} ${n}`).toBeGreaterThan(2);
        expect.soft(fresh.at(-1), `${name} ${id} ${n}`).toBeLessThan(75);
      }
    }
  });

  it('keeps everybody inside of the fences', () => {
    for (const size of Object.values(VIEWS)) for (const id of GRAZERS) {
      const m = meadow(...size, 11);
      let s = 5;
      const f = new Flock(m, id, [false, false, true, false, false, true], () => (s = (s * 16_807) % 2_147_483_647) / 2_147_483_647);
      for (let k = 0; k < 3_000; k++) {
        if (k % 20 === 0) f.lead(((k * 37) % 100) / 100 * m.w, m.top + (((k * 61) % 100) / 100) * (m.low - m.top));
        if (k % 90 === 0) f.call();
        f.step(1 / 30);
        for (const b of f.beasts) {
          expect(b.x >= 0 && b.x <= m.w && b.y >= m.top && b.y <= m.low, `${id} ${b.x} ${b.y}`).toBe(true);
          const past = m.tall ? m.fence - b.y : b.x - m.fence, aside = m.tall ? b.x - m.mid : b.y - m.mid;
          if (!b.out && past > -5) expect(Math.abs(aside)).toBeLessThan(GATE + 1);
        }
      }
    }
  });
});
