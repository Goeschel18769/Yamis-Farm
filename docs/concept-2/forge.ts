import { random, rect, shade, type Ctx } from '../../src/art/pixel';
import { THINGS, picture, toolIcon } from './icons';
import { sfx } from './sound';
import { Bits, Floats, clamp, layer, type Hud, type Sample, type Scene, type View } from './stage';

type Shape = (x: number) => [top: number, bottom: number] | null;
/** What a piece looks like along its length, from the bar at the start to the finished head. */
const BAR: Shape = (x) => (Math.abs(x) <= 11 ? [-4, 4] : null);
const HEADS = {
  axe: { name: 'Kupferaxt', good: 'Fällt ab jetzt auch Kiefern.', shape: (x) => (x < -11 || x > 13 ? null : x < -4 ? [-5, 5] : x < 3 ? [-4, 4] : [-4 - ((x - 3) ** 1.35) * 0.4, 4 + ((x - 3) ** 1.35) * 0.4]) as [number, number] | null },
  pickaxe: { name: 'Kupferhacke', good: 'Bricht ab jetzt auch Eisenerz.', shape: (x) => { if (Math.abs(x) > 18) return null; const a = -6 + (x * x) / 34; return [a, a + 7 - Math.abs(x) * 0.33] as [number, number]; } },
  hammer: { name: 'Kupferhammer', good: 'Nägel sitzen beim Bauen leichter.', shape: (x) => (Math.abs(x) > 11 ? null : Math.abs(x) > 5 ? [-7, 7] : [-5, 5]) as [number, number] | null },
} satisfies Record<string, { name: string; good: string; shape: Shape }>;
type Head = keyof typeof HEADS;
const ORDER: Head[] = ['axe', 'pickaxe', 'hammer'], HITS = 7;
const HEAT = ['#6e3a22', '#8f3a1e', '#c4431c', '#ea6a1c', '#ffa02c', '#ffd35a', '#fff3b8'];
const glow = (k: number): string => HEAT[Math.min(HEAT.length - 1, Math.floor(clamp(k) * HEAT.length))];

function smithy(c: Ctx, w: number, h: number, floor: number): void {
  const r = random(12);
  rect(c, 0, 0, w, h, '#4b3c34');
  for (let y = 0, j = 0; y < floor; y += 9, j++) for (let x = -(j % 2) * 9; x < w; x += 18) { const k = ['#594840', '#52423a', '#5f4e45'][Math.floor(r() * 3)]; rect(c, x + 1, y + 1, 16, 7, k); rect(c, x + 1, y + 1, 16, 1, shade(k, 1.14)); }
  rect(c, 0, floor, w, h - floor, '#3d2d22');
  for (let x = 0; x < w; x += 22) { rect(c, x, floor, 1, h - floor, '#2e2119'); rect(c, x + 1, floor + 1, 20, 1, '#4d3a2c'); }
  rect(c, 0, floor, w, 2, '#241a14');
  // a beam with tools
  rect(c, 0, 9, w, 5, '#6b4226'); rect(c, 0, 9, w, 1, '#8a5a35'); rect(c, 0, 13, w, 1, '#3a2314');
}

/** The forge: heat the metal, strike when the ring closes, and quench it. */
export const forge: Sample = {
  min: 180, wide: 250, h: 150, drag: true, label: 'Spielbares Muster: Werkzeug schmieden',
  play(view: View, hud: Hud): Scene {
    const { c, w, h } = view, floor = h - 26, ax = Math.round(w * 0.56), ay = floor - 27, hx = 38, tub = w - 22;
    const back = layer(w, h, (b) => {
      smithy(b, w, h, floor);
      // hearth and hood
      for (let j = 0; j < 40; j++) rect(b, hx - 14 - j * 0.45, 14 + j, 28 + j * 0.9, 1, j % 9 === 8 ? '#5d5650' : '#7d766e');
      rect(b, hx - 33, 54, 66, 4, '#8f887f'); rect(b, hx - 33, 57, 66, 1, '#57504a');
      rect(b, hx - 30, 58, 6, 22, '#746d65'); rect(b, hx + 24, 58, 6, 22, '#5f5952');
      rect(b, hx - 24, 58, 48, 22, '#1d1410');
      rect(b, hx - 34, 80, 68, floor - 80 + 3, '#7d766e');
      for (let y = 80, j = 0; y < floor; y += 8, j++) { rect(b, hx - 34, y + 7, 68, 1, '#5d5650'); for (let x = (j % 2) * 9; x < 68; x += 18) rect(b, hx - 34 + x, y, 1, 7, '#5d5650'); }
      rect(b, hx - 36, 78, 72, 4, '#9a938a'); rect(b, hx - 36, 81, 72, 1, '#57504a');
      // anvil on its block
      rect(b, ax - 13, floor - 9, 26, 12, '#6b4226'); rect(b, ax - 13, floor - 9, 26, 2, '#8a5a35'); rect(b, ax - 13, floor - 4, 26, 1, '#3a2314');
      rect(b, ax - 10, floor - 12, 20, 3, '#5a626a'); rect(b, ax - 6, floor - 17, 12, 5, '#4a5159'); rect(b, ax - 21, floor - 23, 44, 6, '#6d7680'); rect(b, ax - 21, floor - 23, 44, 1, '#aab4bd'); rect(b, ax - 29, floor - 22, 8, 3, '#6d7680'); rect(b, ax - 32, floor - 22, 3, 2, '#5a626a'); rect(b, ax - 21, floor - 18, 44, 1, '#474e55');
      // tub
      rect(b, tub - 14, floor - 21, 28, 23, '#8a5a35'); for (let x = -14; x < 14; x += 5) rect(b, tub + x, floor - 21, 1, 23, '#6b4226'); rect(b, tub - 15, floor - 17, 30, 2, '#8d969f'); rect(b, tub - 15, floor - 6, 30, 2, '#8d969f'); rect(b, tub - 14, floor - 22, 28, 3, '#3d9ac4'); rect(b, tub - 12, floor - 22, 12, 1, '#a9e2ea');
    });
    const bits = new Bits(view), floats = new Floats(view);
    let head: Head = 'axe', phase: 'heat' | 'strike' | 'quench' | 'done' = 'heat', heat = 0.08, work = 0, good = 0, held = false, ring = 1, wait = 0, t = 0, hit = 0, slip = 0, air = 0, move = 0, steam = 0;

    const LOW = 0.6, HIGH = 0.82;
    const show = (): void => hud.show([THINGS['Copper Ore'], '6'], [THINGS.Coal, '3'], [toolIcon(head, 'copper'), phase === 'done' ? HEADS[head].name : `${work}/${HITS} Schläge`]);
    const shape = (x: number): [number, number] | null => {
      const a = BAR(x), b = (HEADS[head].shape as Shape)(x), k = work / HITS;
      if (a && b) return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      const reach = 11 + ((head === 'pickaxe' ? 18 : 13) - 11) * k;
      return b && Math.abs(x) <= reach ? [b[0] * 0.7, b[1] * 0.7 + (head === 'pickaxe' ? 1 : 0)] : a && k < 0.5 ? a : null;
    };
    const piece = (x: number, y: number, k: number): void => {
      const col = phase === 'done' ? '#d8763a' : glow(k);
      for (let i = -20; i <= 20; i++) {
        const s = shape(i);
        if (!s) continue;
        const [a, b] = [Math.round(s[0]), Math.round(s[1])], n = Math.max(1, b - a);
        rect(c, x + i, y + a - 1, 1, n + 2, '#2b190f');
        rect(c, x + i, y + a, 1, n, col);
        rect(c, x + i, y + a, 1, 1, shade(col, 1.25));
        if (n > 3) rect(c, x + i, y + b - 1, 1, 1, shade(col, 0.72));
      }
      if (work >= 3 && head !== 'hammer') rect(c, x + (head === 'axe' ? -9 : -2), y - 2, 4, 4, '#2b190f');
      if (work >= 3 && head === 'hammer') rect(c, x - 2, y - 2, 4, 4, '#2b190f');
    };
    const tell = (): void => hud.say(phase === 'heat' ? 'Gedrückt halten, bis die Glut im grünen Feld steht, dann loslassen.' : phase === 'strike' ? 'Schlag zu, wenn der Ring den Kreis trifft. Solange das Kupfer heiss ist, geht es am besten.' : 'Ab ins Wasser: Tippe auf die Wanne.');
    tell(); show();

    return {
      down(x, y) {
        if (phase === 'heat') {
          if (!work && y < 48 && x > w - 66) { const k = Math.floor((x - (w - 64)) / 21); if (ORDER[k]) { head = ORDER[k]; sfx('tap'); show(); } return; }
          held = true;
        } else if (phase === 'strike' && wait <= 0) {
          const off = Math.abs(ring - 0.3), hot = heat > 0.25, nice = off < 0.11 && hot;
          hit = 0.16; wait = 0.32; ring = 1; work++;
          if (nice) good++;
          sfx(nice ? 'clang' : 'dull');
          bits.add(nice ? 18 : 7, ax, ay, ['#fff3b8', '#ffd35a', '#ffa02c', '#ea6a1c'], { speed: 80, up: 70, time: 0.6, spread: 6 });
          floats.add(ax, ay - 20, nice ? '!' : '-', undefined, nice ? '#a8f05a' : '#e8dcc6');
          if (work >= HITS) { phase = 'quench'; tell(); }
          show();
        } else if (phase === 'quench' && x > tub - 22 && y > floor - 40) {
          move = 0.01;
        }
      },
      up() {
        if (!held) return;
        held = false;
        if (phase !== 'heat') return;
        if (heat < LOW) { hud.say('Noch zu kalt. Halte weiter gedrückt, bis der Zeiger im Grünen steht.'); return; }
        if (heat > HIGH) { slip++; hud.say('Etwas zu heiss, das kostet beim Stern. Weiter geht es trotzdem.'); setTimeout(tell, 1800); }
        phase = 'strike'; ring = 1; wait = 0.6; sfx('pick');
        if (heat <= HIGH) tell();
      },
      leave() { held = false; },
      draw(dt) {
        t += dt; hit = Math.max(0, hit - dt); wait -= dt; steam = Math.max(0, steam - dt);
        if (phase === 'heat') { heat = clamp(heat + (held ? 0.36 : -0.13) * dt, 0.05, 1); air = held ? air + dt * 2.2 : 0; if (held && Math.floor(air) !== Math.floor(air - dt * 2.2)) { sfx('bellows', 0.3); bits.add(5, hx, 74, ['#ffd35a', '#ff8a1c'], { speed: 26, up: 50, g: -30, time: 0.9, spread: 16 }); } }
        if (phase === 'strike') {
          heat = Math.max(0.1, heat - 0.03 * dt);
          if (wait <= 0) { ring -= dt * (0.95 + work * 0.07); if (ring < 0.06) ring = 1; }
        }
        if (move && phase === 'quench') { move += dt * 2.4; if (move >= 1) { phase = 'done'; steam = 1.6; heat = 0; sfx('steam'); show();
          const stars = good >= 6 && !slip ? 3 : good >= 3 ? 2 : 1;
          setTimeout(() => { hud.done(`${HEADS[head].name}, ${stars} ${stars > 1 ? 'Sterne' : 'Stern'}`, `${good} von ${HITS} Schlägen sassen genau. ${HEADS[head].good} ${stars > 2 ? 'Mit drei Sternen ist das grüne Feld breiter und es gibt 10% mehr Ausbeute.' : 'Mit drei Sternen gäbe es 10% mehr Ausbeute, nachschmieden geht jederzeit.'}`, stars); sfx('goal'); }, 1500); } }

        c.drawImage(back, 0, 0);
        // coals
        const fire = phase === 'heat' ? heat : 0.3;
        for (let i = 0; i < 24; i++) { const x = hx - 23 + i * 2, b = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + t * (1 + fire * 3))); rect(c, x, 73 - Math.round(b * 2), 2, 9, glow(fire * b)); }
        for (let i = 0; i < 9; i++) { const x = hx - 18 + i * 4.4, n = Math.round((3 + fire * 15) * Math.abs(Math.sin(t * 6 + i * 2.1))); for (let j = 0; j < n; j++) rect(c, x + Math.sin(t * 8 + j * 0.5 + i) * 1.4, 72 - j, j > n * 0.6 ? 1 : 3, 1, j < n * 0.35 ? '#ffd35a' : j < n * 0.7 ? '#ff9a2c' : '#e2512f'); }
        for (const [q, a] of [[46, 0.06], [30, 0.08]]) { c.fillStyle = `rgba(255,150,50,${a * (0.5 + fire)})`; c.beginPath(); c.arc(hx, 70, q, 0, 7); c.fill(); }
        // bellows
        const s = held ? Math.round(Math.abs(Math.sin(air * Math.PI)) * 6) : 0;
        for (let j = 0; j < 12 - s; j++) rect(c, hx - 22, 92 + s + j, 30 - Math.abs(j - (12 - s) / 2) * 1.2, 1, j % 3 ? '#a8543a' : '#7d3a28');
        rect(c, hx - 25, 89 + s, 34, 3, '#c99560'); rect(c, hx - 25, 104, 34, 3, '#8a5a35'); rect(c, hx + 9, 97, 14, 4, '#8d969f'); rect(c, hx - 31, 89 + s, 6, 2, '#8a5a35');
        // the shelf with what can be forged
        if (phase === 'heat' && !work) ORDER.forEach((k, i) => { const x = w - 64 + i * 21; rect(c, x, 20, 19, 19, k === head ? '#ffc52e' : '#2b190f'); rect(c, x + 1, 21, 17, 17, k === head ? '#fff4d6' : '#8a7566'); const img = picture(toolIcon(k, 'copper')); if (img.complete) c.drawImage(img, x + 4, 25); });
        // the piece
        if (phase === 'heat') { piece(hx, 71, heat); rect(c, hx + 20, 70, 16, 2, '#8d969f'); }
        else if (phase === 'done') {
          // the finished tool with its handle, held up for a moment
          const y = ay - 26, a = ax + (head === 'axe' ? -8 : 0);
          rect(c, a - 2, y - 6, 5, 40, '#2b190f'); rect(c, a - 1, y - 5, 3, 38, '#a8713f'); rect(c, a - 1, y - 5, 1, 38, '#c99560');
          piece(ax, y, 0);
          for (let i = 0; i < 3; i++) if (Math.sin(t * 4 + i * 2.1) > 0.4) { const q = [[-14, -9], [15, -4], [9, 10]][i]; rect(c, ax + q[0] - 1, y + q[1], 3, 1, '#ffffff'); rect(c, ax + q[0], y + q[1] - 1, 1, 3, '#ffffff'); }
        }
        else {
          const k = clamp(move), x = ax + (tub - ax) * k, y = ay - Math.sin(k * Math.PI) * 26 + k * 8;
          piece(Math.round(x), Math.round(y), heat);
        }
        // ring to aim at
        if (phase === 'strike') {
          const circle = (q: number, col: string): void => { for (let a = 0; a < 40; a++) rect(c, ax + Math.cos((a / 40) * 6.283) * q, ay + Math.sin((a / 40) * 6.283) * q * 0.8, 1, 1, col); };
          circle(9, '#fff4d6'); circle(10, '#fff4d6');
          if (wait <= 0) { const q = 30 * ring, near = Math.abs(ring - 0.3) < 0.11; circle(q, near ? '#a8f05a' : '#ffc52e'); circle(q + 1, near ? '#a8f05a' : '#ffc52e'); }
          // hammer
          const k = hit ? 1 - hit / 0.16 : 0, hy = ay - (hit ? 12 + k * 14 : 30 + Math.sin(t * 3) * 2);
          rect(c, ax + 4, hy + 1, 30, 4, '#2b190f'); rect(c, ax + 5, hy + 2, 28, 2, '#a8713f');
          rect(c, ax - 7, hy - 6, 14, 16, '#2b190f'); rect(c, ax - 6, hy - 5, 12, 14, '#7d868f'); rect(c, ax - 6, hy - 5, 4, 14, '#a9b4bd'); rect(c, ax - 6, hy + 6, 12, 3, '#5a626a');
        }
        if (phase === 'quench' && !move) { const y = floor - 38 + Math.sin(t * 5) * 2; for (let i = 0; i < 5; i++) rect(c, tub - 4 + i, y + i, 9 - i * 2, 1, '#fff4d6'); }
        if (steam) { bits.add(2, tub, floor - 24, ['#ffffff', '#dfe8ec', '#c4d0d6'], { speed: 16, up: 40, g: -40, time: 1.1, size: 2, spread: 10 }); }
        // the gauge
        if (phase === 'heat' || phase === 'strike') {
          const gx = hx - 32, gy = 118, gw = 64;
          rect(c, gx - 1, gy - 1, gw + 2, 8, '#2b190f');
          for (let i = 0; i < gw; i++) rect(c, gx + i, gy, 1, 6, i / gw < LOW ? '#6d5648' : i / gw > HIGH ? '#d8432f' : '#6fc04a');
          rect(c, gx + Math.round(heat * (gw - 1)) - 1, gy - 3, 3, 12, '#2b190f'); rect(c, gx + Math.round(heat * (gw - 1)), gy - 2, 1, 10, '#ffffff');
        }
        bits.draw(dt);
        floats.draw(dt);
      },
    };
  },
};
