import { CTILE, FRAME, SOIL_LINE, drawCloseSoil, drawCloseup, spotsOf, type Layer } from '../../src/art/closeup';
import { clockIcon } from '../../src/art/icons';
import { rect, type Ctx } from '../../src/art/pixel';
import { crop } from '../../src/core/crops';
import { SIGNS, THINGS, picture, toolIcon } from './icons';
import { drawGrass } from './parts';
import { sfx } from './sound';
import { Bits, Floats, clamp, layer, type Hud, type Sample, type Scene, type View } from './stage';

const PLANT = crop('tomato'), TIME = 17, SAVE = 0.1, FULL = 6;
interface Tile { x: number; y: number; right: boolean; p: number; wet: number; watered: Set<number>; weed: boolean; plop: number }

/** Watering: two beds side by side, one left alone and one looked after. */
export const water: Sample = {
  min: 176, wide: 236, h: 158, drag: true, label: 'Spielbares Muster: Giessen im Vergleich',
  play(view: View, hud: Hud): Scene {
    const { c, w, h } = view, soil = drawCloseSoil(), well: [number, number] = [Math.round(w / 2), 34], can = picture(toolIcon('can', 'copper'));
    const beds = [Math.round(w * 0.25 - 37), Math.round(w * 0.75 - 37)];
    const tiles: Tile[] = beds.flatMap((x, b) => [0, 1, 2, 3].map((k) => ({ x: x + (k % 2) * 39, y: 52 + (k >> 1) * 45, right: b === 1, p: 0, wet: 0, watered: new Set<number>(), weed: false, plop: k * 0.4 })));
    const back = layer(w, h, (b) => {
      drawGrass(b, w, h, 31);
      drawWell(b, ...well);
      for (const t of tiles) b.drawImage(soil, t.x - 1, t.y - 1);
    });
    const plants = new Map<Layer, HTMLCanvasElement>(), plant = (k: Layer): HTMLCanvasElement => { let el = plants.get(k); if (!el) plants.set(k, el = drawCloseup(PLANT, k)); return el; };
    const wet = layer(CTILE + 2, CTILE + 2, (b) => { b.drawImage(soil, 0, 0); b.globalCompositeOperation = 'source-atop'; rect(b, 1, 1, CTILE, CTILE, 'rgba(28,14,8,.5)'); });
    const bits = new Bits(view), floats = new Floats(view);
    let t = 0, load = FULL, px = -99, py = 0, pouring = false, running = false, over = false, compost = 0, told = false;
    const phase = (k: Tile): number => Math.min(2, Math.floor(k.p * 3));
    const side = (right: boolean): number => tiles.filter((k) => k.right === right).reduce((s, k) => s + k.p, 0) / 4;
    const show = (): void => hud.show([toolIcon('can', 'copper'), `${load}/${FULL}`], [clockIcon(), `${tiles.filter((k) => k.right).reduce((s, k) => s + k.watered.size, 0) * 2.5}% gespart`], ...(compost ? [[THINGS.Compost, `${compost}`] as [string, string]] : []));
    const pour = (x: number, y: number): void => {
      pouring = false;
      if (over) return;
      if (Math.hypot(x - well[0], y - well[1] + 10) < 17) { if (load < FULL) { load = FULL; sfx('plop'); bits.add(12, well[0], well[1] - 12, ['#a9e2ea', '#5db6d3'], { up: 50 }); show(); hud.say('Voll. Rechts darf wieder gegossen werden.'); } return; }
      const k = tiles.find((s) => s.right && x > s.x - 2 && x < s.x + CTILE + 2 && y > s.y - 16 && y < s.y + CTILE);
      if (!k || k.p >= 1) return;
      if (k.weed) { k.weed = false; compost++; sfx('uproot'); bits.add(8, k.x + 16, k.y + 22, ['#6fae42', '#7a4b2c'], { up: 40 }); floats.add(k.x + 16, k.y + 8, '+1', THINGS.Compost); show(); return; }
      if (k.watered.has(phase(k))) return;
      if (!load) { if (!told) { told = true; sfx('miss'); } hud.say('Die Kanne ist leer. Füll sie am Brunnen in der Mitte.'); return; }
      told = false; pouring = true; running = true; load--;
      k.watered.add(phase(k)); k.p = Math.min(1, k.p + SAVE); k.wet = 1;
      floats.add(k.x + 16, k.y + 2, '-10%', clockIcon());
      bits.add(14, k.x + 16, k.y + 14, ['#a9e2ea', '#5db6d3', '#ffffff'], { speed: 30, up: 10, g: 160, spread: 11, time: 0.5 });
      sfx('pour', 0.05); show();
    };
    hud.say(view.touch ? 'Wisch mit der Kanne über das rechte Beet. Das linke wächst wie heute. Jede Wachstumsstufe hat einmal Durst.' : 'Gedrückt halten und mit der Kanne über das rechte Beet fahren. Das linke wächst wie heute.');
    show();

    return {
      down: pour,
      move(x, y, held) { [px, py] = [x, y]; if (held) pour(x, y); },
      up() { pouring = false; },
      leave() { px = -99; },
      probe: () => ({ tiles, load, well }),
      draw(dt) {
        t += dt;
        for (const k of tiles) {
          const was = phase(k);
          if (running && !over) k.p = Math.min(1, k.p + dt / TIME);
          k.wet = Math.max(0, k.wet - dt * (was === phase(k) ? 0.05 : 9));
          if (phase(k) !== was) { k.wet = 0; if (phase(k) === 1 && k === tiles[k.right ? 6 : 1]) k.weed = true; }
        }
        if (!over && tiles.filter((k) => k.right).every((k) => k.p >= 1)) {
          over = true; sfx('goal');
          const done = Math.round(side(false) * 100), m = PLANT.minutes;
          setTimeout(() => hud.done('Rechts ist reif', `Links steht erst bei ${done}%. Dreimal gegossen heisst 30% weniger warten: Tomaten brauchen dann ${Math.round(m * 0.7)} statt ${m} Minuten. Wer nie giesst, erntet genau wie heute.`, done < 74 ? 3 : done < 85 ? 2 : 1), 1100);
        }
        c.drawImage(back, 0, 0);
        for (const k of tiles) if (k.wet > 0) { c.globalAlpha = Math.min(1, k.wet * 2); c.drawImage(wet, k.x - 1, k.y - 1); c.globalAlpha = 1; }
        for (const k of tiles) {
          const at = (id: Layer): void => { c.drawImage(plant(id), k.x - FRAME.x, k.y - FRAME.y); };
          if (k.p >= 1) { at('base'); spotsOf(PLANT).forEach((_, i) => at(i)); } else at((['sprout', 'young', 'grown'] as const)[phase(k)]);
          if (k.weed) for (const [a, b] of [[4, 0], [9, 2], [23, 1], [27, 3]]) { rect(c, k.x + a, k.y + SOIL_LINE - b, 1, 5, '#a9c23a'); rect(c, k.x + a - 2, k.y + SOIL_LINE - b - 1, 2, 2, '#c6d94e'); rect(c, k.x + a + 1, k.y + SOIL_LINE - b - 2, 2, 2, '#8fae2e'); }
          // a drop above whoever is thirsty
          if (k.right && k.p < 1 && !k.weed && !k.watered.has(phase(k))) { const img = picture(SIGNS.drop), y = k.y - 9 + Math.round(Math.sin(t * 4 + k.plop) * 1.5); if (img.complete) c.drawImage(img, k.x + 11, y); }
        }
        // how far both beds are
        beds.forEach((x, i) => {
          const y = h - 13, q = side(i === 1);
          rect(c, x - 1, y - 1, 74, 9, '#2b190f'); rect(c, x, y, 72, 7, '#5d3a22'); rect(c, x, y, Math.round(72 * clamp(q)), 7, q >= 1 ? '#ffc52e' : i ? '#6fc04a' : '#c9a26a'); rect(c, x, y, Math.round(72 * clamp(q)), 2, 'rgba(255,255,255,.35)');
        });
        bits.draw(dt);
        floats.draw(dt);
        if (px > 0 && can.complete) {
          c.save(); c.translate(px, py); c.rotate(pouring ? -0.55 : 0); c.drawImage(can, -4, -12, 20, 20); c.restore();
          for (let i = 0; i < 3; i++) if (i < Math.ceil(load / 2)) rect(c, px + 18, py - 2 - i * 4, 3, 3, '#5db6d3'); else rect(c, px + 18, py - 2 - i * 4, 3, 3, 'rgba(43,25,15,.5)');
        }
      },
    };
  },
};

function drawWell(c: Ctx, x: number, y: number): void {
  rect(c, x - 14, y - 1, 29, 4, 'rgba(20,50,10,.3)');
  rect(c, x - 11, y - 29, 2, 19, '#8a5a35'); rect(c, x + 9, y - 29, 2, 19, '#6b4226');
  for (let j = 0; j < 6; j++) rect(c, x - 8 - j * 1.4, y - 34 + j, 16 + j * 2.8, 1, j % 3 === 2 ? '#7d2820' : '#c8503a');
  rect(c, x, y - 28, 1, 14, '#e8dcc6'); rect(c, x - 2, y - 17, 5, 4, '#8a5a35');
  rect(c, x - 13, y - 13, 26, 4, '#c3c8c0'); rect(c, x - 11, y - 12, 22, 3, '#2a76a3'); rect(c, x - 11, y - 12, 8, 1, '#a9e2ea');
  rect(c, x - 13, y - 9, 26, 10, '#9a9f98');
  for (const [a, b] of [[-13, -9], [-3, -9], [6, -9], [-9, -4], [1, -4]]) { rect(c, x + a, y + b, 9, 4, '#adb3aa'); rect(c, x + a, y + b + 4, 10, 1, '#72776f'); }
}
