import { random, rect, shade, type Ctx } from '../../src/art/pixel';
import { SIGNS, THINGS, picture, toolIcon, type Thing } from './icons';
import { sfx } from './sound';
import { Bits, Floats, clamp, label, layer, type Hud, type Sample, type Scene, type View } from './stage';

/** One block of the mine. Hits is how many strokes it takes, gives what is in it. */
interface Kind { hits: number; gives?: Thing; n?: number; base: string; ore?: readonly [string, string] }
const KINDS = {
  earth: { hits: 1, base: '#8a5a38' }, stone: { hits: 2, gives: 'Stone', n: 2, base: '#8d918c' }, clay: { hits: 1, gives: 'Clay', n: 2, base: '#b87a5c' }, sand: { hits: 1, gives: 'Sand', n: 2, base: '#d8bc7c' },
  coal: { hits: 2, gives: 'Coal', n: 2, base: '#7d817d', ore: ['#2b2b32', '#5a5a66'] }, copper: { hits: 3, gives: 'Copper Ore', n: 1, base: '#7d817d', ore: ['#d8763a', '#ffb888'] },
  iron: { hits: 4, gives: 'Iron Ore', n: 1, base: '#6d7178', ore: ['#b07a62', '#f0cdb8'] }, gem: { hits: 3, gives: 'Crystal', n: 1, base: '#6d7178', ore: ['#2fbf9f', '#d8fff0'] },
  chest: { hits: 2, base: '#8a5a38' }, rock: { hits: 99, base: '#4a4c52' },
} satisfies Record<string, Kind>;
type KindId = keyof typeof KINDS;
interface Block { kind: KindId; hits: number; crack: [number, number] }
const T = 20, LAMP = 40, ROWS = 26;

function face(c: Ctx, x: number, y: number, k: KindId, seed: number): void {
  const kind: Kind = KINDS[k], r = random(seed * 57 + 11), { base } = kind;
  rect(c, x, y, T, T, base);
  for (let i = 0; i < 16; i++) rect(c, x + r() * (T - 3), y + r() * (T - 2), 2 + r() * 3, 1 + r() * 2, shade(base, r() < 0.5 ? 0.86 : 1.04));
  if (k === 'stone' || k === 'coal' || k === 'copper' || k === 'iron' || k === 'gem' || k === 'rock') {
    // joints between the stones
    const a = 5 + Math.floor(r() * 8), b = 5 + Math.floor(r() * 8);
    rect(c, x, y + a, T, 1, shade(base, 0.68));
    rect(c, x + b, y, 1, a, shade(base, 0.68));
    rect(c, x + (b + 9) % T, y + a, 1, T - a, shade(base, 0.68));
    rect(c, x, y + a + 1, T, 1, shade(base, 1.1));
  }
  if (kind.ore) for (const [i, j] of [[3, 4], [12, 3], [7, 10], [14, 12], [3, 14]]) {
    const n = 3 + Math.floor(r() * 2), a = x + i + Math.floor(r() * 2), b = y + j;
    rect(c, a - 1, b, n + 2, n, shade(base, 0.6));
    rect(c, a, b - 1, n, n + 2, shade(base, 0.6));
    rect(c, a, b, n, n, kind.ore[0]);
    rect(c, a, b, 2, 1, kind.ore[1]);
  }
  if (k === 'chest') { rect(c, x + 3, y + 6, 14, 10, '#4a2c1a'); rect(c, x + 4, y + 7, 12, 3, '#c99560'); rect(c, x + 4, y + 11, 12, 4, '#a8713f'); rect(c, x + 9, y + 9, 2, 4, '#ffd84a'); }
}

/** Digging: every stroke costs lamp light, a stroke on the crack counts double, and everything comes home. */
export const mine: Sample = {
  min: 180, wide: 260, h: 180, drag: false, label: 'Spielbares Muster: In der Mine graben',
  play(view: View, hud: Hud): Scene {
    const { c, w, h } = view, cols = Math.max(9, Math.floor(w / T)), left = Math.floor((w - cols * T) / 2), mid = Math.floor(cols / 2);
    const r = random(Math.floor(Math.random() * 1e6) + 3), grid: (Block | null)[][] = [];
    const pick = (y: number): KindId => {
      const k = r();
      if (y < 5) return k < 0.4 ? 'earth' : k < 0.62 ? 'stone' : k < 0.78 ? 'clay' : k < 0.9 ? 'sand' : 'coal';
      if (y < 12) return k < 0.22 ? 'earth' : k < 0.58 ? 'stone' : k < 0.7 ? 'coal' : k < 0.88 ? 'copper' : k < 0.93 ? 'gem' : 'clay';
      return k < 0.12 ? 'earth' : k < 0.5 ? 'stone' : k < 0.62 ? 'coal' : k < 0.76 ? 'copper' : k < 0.92 ? 'iron' : 'gem';
    };
    for (let y = 0; y < ROWS; y++) grid.push(Array.from({ length: cols }, () => { const kind = pick(y); return { kind, hits: KINDS[kind].hits, crack: [5 + Math.floor(r() * 10), 5 + Math.floor(r() * 10)] }; }));
    // ore comes in veins, and one chest hides a little way down
    for (let v = 0; v < 5; v++) { const y = 6 + Math.floor(r() * 9), x = 1 + Math.floor(r() * (cols - 3)), kind: KindId = y > 12 ? 'iron' : 'copper'; for (const [a, b] of [[0, 0], [1, 0], [1, 1]]) grid[y + b][x + a] = { kind, hits: KINDS[kind].hits, crack: [10, 8] }; }
    const cx = clamp(mid + (r() < 0.5 ? -2 : 2), 0, cols - 1); grid[6 + Math.floor(r() * 3)][cx] = { kind: 'chest', hits: 2, crack: [10, 10] };
    for (let y = 0; y < 2; y++) grid[y][mid] = null;
    const faces = layer(cols * T, ROWS * T, (b) => grid.forEach((row, y) => row.forEach((k, x) => k && face(b, x * T, y * T, k.kind, x + y * 31))));

    const bits = new Bits(view), floats = new Floats(view), axe = picture(toolIcon('pickaxe', 'copper')), got = new Map<Thing, number>();
    let lamp = LAMP, t = 0, cam = -34, over = false, hitAt = 0, px = -1, py = -1, depth = 1, lx = mid, ly = 1, quake = 0;
    const open = (x: number, y: number): boolean => y < 0 ? x === mid : y < ROWS && x >= 0 && x < cols && grid[y][x] === null;
    const reach = (x: number, y: number): boolean => y >= 0 && y < ROWS && x >= 0 && x < cols && grid[y][x] !== null && (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1));
    const light = (x: number, y: number): number => { let best = 9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (open(x + i, y + j)) best = Math.min(best, Math.hypot(i, j)); return best; };
    const show = (): void => hud.show([SIGNS.lamp, `${lamp}`], ...[...got].slice(w < 220 ? -3 : -5).map(([k, n]): [string, string] => [THINGS[k], `${n}`]));
    const finish = (): void => {
      over = true;
      const list = [...got].map(([k, n]) => `${n} ${GERMAN[k] ?? k}`).join(', ');
      setTimeout(() => { hud.done(`${depth * 2} m tief`, `Ausbeute: ${list || 'nichts'}. Alles kommt mit nach oben. Mit Lampenöl oder einem Znüni im Gepäck reicht das Licht für 60 Schläge.`, depth > 12 ? 3 : depth > 7 ? 2 : 1); sfx('goal'); }, 700);
    };
    hud.say(`${view.touch ? 'Tippe' : 'Klick'} auf einen Block neben dem Schacht. Triffst du das Glitzern, zählt der Schlag doppelt.`);
    show();

    const cell = (x: number, y: number): [number, number] => [Math.floor((x - left) / T), Math.floor((y + cam) / T)];
    return {
      down(mx, my) {
        if (over) return;
        const [x, y] = cell(mx, my);
        if (!reach(x, y)) return;
        const b = grid[y][x]!, sx = left + x * T, sy = y * T - cam;
        const good = Math.hypot(mx - sx - b.crack[0], my - sy - b.crack[1]) < (view.touch ? 7 : 4.5);
        b.hits -= good ? 2 : 1; lamp--; hitAt = 0.14; lx = x; ly = y; quake = view.calm ? 0 : 0.08;
        const kind: Kind = KINDS[b.kind];
        bits.add(good ? 12 : 6, mx, my, [shade(kind.base, 1.15), kind.base, kind.ore?.[1] ?? '#fff4d6'], { speed: 50, up: 40 });
        sfx('pick', 0.02);
        if (good) { sfx('ore'); floats.add(mx, my - 8, '!', undefined, '#a8f05a'); }
        b.crack = [4 + Math.floor(Math.random() * 12), 4 + Math.floor(Math.random() * 12)];
        if (b.hits <= 0) {
          grid[y][x] = null;
          depth = Math.max(depth, y + 1);
          sfx(b.kind === 'earth' ? 'dig' : 'stone');
          bits.add(14, sx + T / 2, sy + T / 2, [shade(kind.base, 1.2), kind.base, shade(kind.base, 0.7)], { speed: 60, up: 60, spread: 8 });
          const gain = (thing: Thing, n: number): void => { const was = got.get(thing) ?? 0; got.delete(thing); got.set(thing, was + n); floats.add(sx + T / 2 + 4, sy + 6, `+${n}`, THINGS[thing]); };
          if (kind.gives) gain(kind.gives, kind.n ?? 1);
          if (b.kind === 'chest') { gain('Fossil', 1); lamp += 6; sfx('present'); hud.say('Eine alte Kiste: ein Fossil fürs Farmbuch und Öl für 6 Schläge.'); }
          if (depth === 6) hud.say('Hier unten glitzert Kupfer. Eisen braucht im Spiel zuerst die Kupferhacke.');
        }
        show();
        if (lamp <= 0) { hud.say('Das Licht geht aus, zurück nach oben.'); finish(); }
      },
      move(x, y) { [px, py] = [x, y]; },
      leave() { px = -1; },
      draw(dt) {
        t += dt; hitAt = Math.max(0, hitAt - dt); quake = Math.max(0, quake - dt);
        const want = clamp(ly * T - h * 0.52, -34, ROWS * T - h);
        cam += (want - cam) * Math.min(1, dt * 4);
        const top = Math.round(cam), shaky = quake ? Math.round(Math.sin(t * 120)) : 0;
        rect(c, 0, 0, w, h, '#17130f');
        c.save();
        c.translate(shaky, 0);
        // day light at the top
        if (top < 0) {
          rect(c, 0, 0, w, -top, '#9fdcec');
          for (let i = 0; i < w; i += 14) for (let j = 0; j < 7; j++) rect(c, i + j, -top - 12 + Math.abs(j - 3), 1, 12, j < 3 ? '#6fae48' : '#4f9138');
          rect(c, 0, -top - 5, w, 5, '#74b544');
          for (let i = 0; i < w; i += 5) rect(c, i, -top - 6, 1, 2, '#8fce5a');
          const sx = left + mid * T;
          for (const a of [sx - 3, sx + T]) { rect(c, a, -top - 27, 3, 27, '#8a5a35'); rect(c, a, -top - 27, 1, 27, '#c99560'); }
          for (let j = 0; j < 8; j++) rect(c, sx - 8 + j, -top - 28 - j, T + 16 - j * 2, 1, j % 3 === 2 ? '#7a2c20' : '#c8503a');
        }
        for (let y = Math.max(0, Math.floor(top / T)); y < Math.min(ROWS, Math.ceil((top + h) / T)); y++) {
          for (let x = 0; x < cols; x++) {
            const b = grid[y][x], sx = left + x * T, sy = y * T - top, l = light(x, y);
            if (l > 4.2 && !(y < 1)) { const k = b && (KINDS[b.kind] as Kind).ore; if (k && Math.sin(t * 2.2 + x * 5 + y * 3) > 0.9) { rect(c, sx + 9, sy + 8, 1, 3, k[1]); rect(c, sx + 8, sy + 9, 3, 1, k[1]); } continue; }
            if (!b) {
              rect(c, sx, sy, T, T, '#33271d');
              for (const [i, j] of [[4, 5], [12, 11], [7, 15]]) rect(c, sx + i, sy + j, 3, 1, '#42332a');
              if (!open(x, y - 1)) rect(c, sx, sy, T, 3, '#221a13');
              if (!open(x - 1, y)) rect(c, sx, sy, 2, T, '#221a13');
              if (!open(x + 1, y)) rect(c, sx + T - 2, sy, 2, T, '#221a13');
              if (x === mid) { for (const a of [sx + 6, sx + 12]) rect(c, a, sy, 1, T, '#8a5a35'); for (let j = 3; j < T; j += 6) rect(c, sx + 6, sy + j, 7, 1, '#c99560'); }
              continue;
            }
            c.drawImage(faces, x * T, y * T, T, T, sx, sy, T, T);
            const max = KINDS[b.kind].hits;
            if (b.hits < max) for (let i = 0; i < (max - b.hits) * 3; i++) { const q = (i * 7 + x * 3) % 15; rect(c, sx + 3 + q, sy + 4 + ((i * 5 + y) % 13), 1, 3, 'rgba(20,14,10,.75)'); rect(c, sx + 4 + q, sy + 6 + ((i * 5 + y) % 13), 2, 1, 'rgba(20,14,10,.75)'); }
            if (l > 1.05) { c.fillStyle = `rgba(14,10,8,${l > 3.3 ? 0.9 : l > 2.3 ? 0.78 : l > 1.6 ? 0.6 : 0.4})`; c.fillRect(sx, sy, T, T); }
            else if (reach(x, y)) {
              const s = 1 + +(Math.sin(t * 5 + x) > 0), [a, e] = b.crack;
              rect(c, sx + a - s, sy + e, s * 2 + 1, 1, '#ffffff'); rect(c, sx + a, sy + e - s, 1, s * 2 + 1, '#ffffff');
            }
          }
        }
        // the lamp hangs where the last stroke fell
        const gx = left + lx * T + T / 2, gy = ly * T - top + T / 2, glow = lamp / LAMP;
        for (const [q, a] of [[52, 0.05], [36, 0.07], [22, 0.1]]) { c.fillStyle = `rgba(255,205,110,${a * (0.4 + glow * 0.6)})`; c.beginPath(); c.arc(gx, gy, q + Math.sin(t * 7) * 1.5, 0, 7); c.fill(); }
        if (grid[ly]?.[lx] === null || ly < 1) { rect(c, gx - 2, gy - 4, 5, 7, '#3a2a1a'); rect(c, gx - 1, gy - 3, 3, 5, lamp > 6 || Math.sin(t * 9) > 0 ? '#ffe08a' : '#a8713f'); rect(c, gx - 1, gy - 6, 3, 2, '#8a6a3a'); }
        const [hx, hy] = cell(px, py);
        if (px >= 0 && reach(hx, hy) && !over) { const a = left + hx * T, b = hy * T - top; for (const [i, j, m, n] of [[0, 0, T, 1], [0, T - 1, T, 1], [0, 0, 1, T], [T - 1, 0, 1, T]]) rect(c, a + i, b + j, m, n, '#fff4d6'); }
        if (axe.complete && (px >= 0 || hitAt > 0)) { c.save(); c.translate(px + 13, py + 5); c.rotate(hitAt ? -0.5 : 0.2); c.drawImage(axe, -10, -20, 20, 20); c.restore(); }
        bits.draw(dt);
        floats.draw(dt);
        // depth and lamp
        for (let d = 5; d < ROWS; d += 5) { const y = d * T - top; if (y > 6 && y < h - 2) { rect(c, w - 5, y, 5, 1, '#fff4d6'); label(c, `${d * 2}m`, w - 15, y + 3, '#e8dcc6', 'center'); } }
        rect(c, 4, h - 9, 62, 6, '#2b190f'); rect(c, 5, h - 8, 60, 4, '#4a3320'); rect(c, 5, h - 8, Math.round(60 * clamp(lamp / LAMP)), 4, lamp > 10 ? '#ffc52e' : '#e2512f');
        c.restore();
      },
    };
  },
};
export const GERMAN: Partial<Record<Thing, string>> = { 'Stone': 'Steine', 'Clay': 'Lehm', 'Sand': 'Sand', 'Coal': 'Kohle', 'Copper Ore': 'Kupfererz', 'Iron Ore': 'Eisenerz', 'Crystal': 'Edelsteine', 'Fossil': 'Fossil' };
