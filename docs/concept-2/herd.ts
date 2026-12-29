import { SMALL, drawSmall } from '../../src/art/animals';
import { BASE, drawBuilding } from '../../src/art/buildings';
import { clockIcon } from '../../src/art/icons';
import { blob, canvas, rect, type Ctx } from '../../src/art/pixel';
import { SIGNS } from './icons';
import { drawGrass } from './parts';
import { sfx } from './sound';
import { Bits, Floats, clamp, layer, type Hud, type Sample, type Scene, type View } from './stage';

interface Beast { x: number; y: number; vx: number; vy: number; look: number; face: number; home: boolean; seed: number }

/** The dog, looking left: two steps and one with its ears up for barking. */
export function drawDog(step: number, bark = false): HTMLCanvasElement {
  const { el, ctx: c } = canvas(20, 16), a = step ? 1 : 0;
  for (const [x, d] of [[6, a], [8, -a], [13, a], [15, -a]]) rect(c, x + d, 11, 1, 4, d > 0 ? '#17171c' : '#f4efe6');
  rect(c, 6, 7, 10, 5, '#26262e');
  rect(c, 6, 11, 10, 1, '#17171c');
  rect(c, 6, 8, 3, 4, '#f4efe6');
  rect(c, 15, 5, 2, 3, '#26262e'); rect(c, 17, 3, 2, 3, '#26262e'); rect(c, 18, 2, 1, 2, '#f4efe6');
  rect(c, 2, 4, 5, 5, '#26262e');
  rect(c, 1, 6, 3, 3, '#f4efe6'); rect(c, 0, 6, 1, 1, '#17171c'); rect(c, 4, 4, 1, 4, '#f4efe6');
  rect(c, 3, 5, 1, 1, '#c99560');
  rect(c, 5, bark ? 1 : 3, 2, 3, '#17171c');
  rect(c, 2, bark ? 9 : 8, 2, 1, '#e8736a');
  return el;
}

function fence(c: Ctx, x: number, a: number, b: number): void {
  for (let y = a; y < b; y += 14) {
    rect(c, x - 1, y + 4, 6, 3, 'rgba(20,50,10,.28)');
    rect(c, x, y - 6, 3, 12, '#c99560'); rect(c, x + 2, y - 6, 1, 12, '#8a5a35'); rect(c, x, y - 7, 3, 1, '#dba970');
    if (y + 14 < b) { rect(c, x + 1, y - 3, 1, 14, '#dba970'); rect(c, x + 2, y - 3, 1, 14, '#a8713f'); }
  }
}

/** Driving sheep to the pasture: they shy away from the dog and keep together. */
export const herd: Sample = {
  min: 156, wide: 204, h: 142, drag: true, label: 'Spielbares Muster: Schafe auf die Weide treiben',
  play(view: View, hud: Hud): Scene {
    const { c, w, h } = view, gate = Math.round(w * 0.66), gy = Math.round(h * 0.62), GAP = 19, TOP = 34;
    /** The stable stands in the corner, nobody walks through it. */
    const least = (x: number): number => (x < 66 ? 58 : TOP);
    const back = layer(w, h, (b) => {
      drawGrass(b, w, h, 21);
      // the pasture is greener
      b.fillStyle = 'rgba(120,214,70,.28)'; b.fillRect(gate, 0, w - gate, h);
      for (let i = 0; i < 26; i++) { const x = gate + 10 + ((i * 37) % (w - gate - 14)), y = 6 + ((i * 53) % (h - 12)); rect(b, x, y, 2, 2, ['#ffffff', '#ffe066', '#f5a3c0', '#b9a7f0'][i % 4]); rect(b, x, y + 2, 1, 2, '#4c8f33'); }
      // worn ground around the gate, and the corner of the fold
      for (let k = 0; k < 9; k++) blob(b, gate - 30 + k * 8, gy + ((k * 5) % 7) - 3, 9, 7, ['#d9b877', '#d2b06e', '#c6a263', '#b8935f'], k + 2);
      for (let k = 0; k < 9; k++) blob(b, gate - 26 + k * 7, gy, 7, 4, ['#d9b877', '#d9b877', '#d9b877', '#d9b877'], k + 9);
      for (let x = -4; x < w + 10; x += 13) blob(b, x, 13 + ((x * 7) % 5), 10, 9, ['#8fce4e', '#5fa63a', '#3f822f', '#2a5c28'], x + 9);
      rect(b, 0, 21, w, 3, 'rgba(20,50,10,.22)');
      const stall = drawBuilding('fold', 4);
      rect(b, 8, 47, 52, 4, 'rgba(20,50,10,.25)');
      b.drawImage(stall.el, 34 - 66, 50 - BASE);
      // water for the pasture
      const tx = w - 26, ty = h - 20; rect(b, tx - 11, ty - 4, 24, 10, '#5d3a22'); rect(b, tx - 10, ty - 3, 22, 5, '#5db6d3'); rect(b, tx - 10, ty - 3, 10, 1, '#a9e2ea'); rect(b, tx - 10, ty + 2, 22, 3, '#a8713f');
      fence(b, gate, 28, gy - GAP + 4);
      fence(b, gate, gy + GAP, h + 8);
    });
    const bits = new Bits(view), floats = new Floats(view), dog = [drawDog(0), drawDog(1), drawDog(0, true)];
    const sheep: Beast[] = Array.from({ length: 5 }, (_, i) => ({ x: 30 + (i % 3) * 21, y: 72 + Math.floor(i / 3) * 34 + (i % 2) * 14, vx: 0, vy: 0, look: i === 3 ? 1 : 0, face: 1, home: false, seed: i * 1.7 }));
    const woolly = [0, 1].map((look) => [0, 1].map((step) => drawSmall('fold', look, false, step)));
    let dx = 14, dy = h - 12, face = -1, goal: [number, number] | undefined, t = 0, time = 0, moving = false, bark = 0, over = false, begun = false;
    const show = (): void => hud.show([SIGNS.heart, `${sheep.filter((s) => s.home).length} von 5 auf der Weide`], [clockIcon(), `${Math.floor(time)} s`]);
    hud.say(view.touch ? 'Der Hund läuft deinem Finger nach. Schafe weichen ihm aus: Komm von hinten und treib sie durchs Tor.' : 'Der Hund läuft dem Mauszeiger nach. Schafe weichen ihm aus: Komm von hinten und treib sie durchs Tor. Klick: bellen.');
    show();

    return {
      down() { bark = 0.35; begun = true; sfx('bark', 0.3); },
      move(x, y, held) { if (!view.touch || held) { goal = [x, y]; begun = true; } },
      leave() { goal = undefined; },
      probe: () => ({ sheep, gate, gy, dx, dy, time }),
      draw(dt) {
        t += dt; bark = Math.max(0, bark - dt);
        if (begun && !over) { const was = Math.floor(time); time += dt; if (Math.floor(time) !== was) show(); }
        // the dog
        moving = false;
        if (goal) {
          const [a, b] = [goal[0] - dx, goal[1] - dy], d = Math.hypot(a, b);
          if (d > 3) {
            const v = Math.min(d * 5, 105) * dt; moving = true;
            const nx = clamp(dx + (a / d) * v, 8, w - 8);
            const through = (dx - gate) * (nx - gate) < 0 && Math.abs(dy - gy) > GAP;
            if (!through) dx = nx;
            dy = clamp(dy + (b / d) * v, least(dx), h - 6);
            if (Math.abs(a) > 2) face = a > 0 ? 1 : -1;
          }
        }
        // sheep: away from the dog, close to each other but not on top
        for (const s of sheep) {
          let ax = 0, ay = 0;
          const d = Math.hypot(s.x - dx, s.y - dy), fear = bark > 0 ? 62 : 44;
          if (d < fear && !(s.home && s.x > gate + 26)) { const k = ((fear - d) / fear) * (bark > 0 ? 420 : 300); ax += ((s.x - dx) / (d || 1)) * k; ay += ((s.y - dy) / (d || 1)) * k; }
          let mx = 0, my = 0, n = 0;
          for (const o of sheep) if (o !== s && o.home === s.home) { const q = Math.hypot(o.x - s.x, o.y - s.y) || 1; if (q < 13) { ax -= ((o.x - s.x) / q) * 90; ay -= ((o.y - s.y) / q) * 90; } mx += o.x; my += o.y; n++; }
          if (n && d < fear + 26) { ax += (mx / n - s.x) * 0.9; ay += (my / n - s.y) * 0.9; }
          if (d >= fear) { ax += Math.cos(t * 0.6 + s.seed * 3) * 7; ay += Math.sin(t * 0.7 + s.seed * 5) * 7; }
          // the gate pulls a little, so that nobody gets stuck on the post
          if (!s.home && Math.abs(s.x - gate) < 30 && Math.abs(s.y - gy) < GAP + 8 && d < fear + 20) { ay += (gy - s.y) * 3.4; ax += 26; }
          if (s.home && s.x < gate + 24) ax += 70;
          const drag = d < fear ? 2.4 : 4;
          s.vx += (ax - s.vx * drag) * dt; s.vy += (ay - s.vy * drag) * dt;
          const v = Math.hypot(s.vx, s.vy), max = bark > 0 ? 62 : 46;
          if (v > max) { s.vx *= max / v; s.vy *= max / v; }
          let nx = clamp(s.x + s.vx * dt, 10, w - 10);
          const ny = clamp(s.y + s.vy * dt, least(nx) + 2, h - 6);
          if ((s.x - gate - 1) * (nx - gate - 1) <= 0 && s.x !== nx && Math.abs(ny - gy) > GAP - 3) { nx = s.x; s.vx *= -0.4; }
          if (Math.abs(nx - gate) < 9 && Math.abs(ny - gy) > GAP) { nx = gate + (s.x < gate ? -9 : 11); }
          if (Math.abs(s.vx) > 4) s.face = s.vx > 0 ? 1 : -1;
          s.x = nx; s.y = ny;
          if (!s.home && s.x > gate + 12) {
            s.home = true; floats.add(s.x, s.y - 14, '+1', SIGNS.heart); sfx('baa', 0.1); sfx('collect'); show();
            if (sheep.every((k) => k.home)) { over = true; hud.say('Alle auf der Weide.'); setTimeout(() => { hud.done('Alle auf der Weide', `In ${Math.round(time)} Sekunden. Ein Weidegang ersetzt eine Fütterung und gibt jedem Schaf ein halbes Herz. Volle Herzen bringen bis zu 50% mehr Wolle.`, time < 22 ? 3 : time < 45 ? 2 : 1); sfx('goal'); }, 900); }
          }
        }
        c.drawImage(back, 0, 0);
        const order: { y: number; paint: () => void }[] = sheep.map((s) => ({ y: s.y, paint: () => {
          const go = Math.hypot(s.vx, s.vy) > 8, el = woolly[s.look][go ? Math.floor(t * 8 + s.seed) % 2 : 0], up = go && Math.floor(t * 8 + s.seed) % 2 ? 1 : 0;
          rect(c, s.x - 6, s.y - 1, 12, 2, 'rgba(20,50,10,.3)');
          c.save(); c.translate(Math.round(s.x), Math.round(s.y) - up); c.scale(s.face > 0 ? -1 : 1, 1); c.drawImage(el, -SMALL.w / 2, -SMALL.h); c.restore();
        } }));
        order.push({ y: dy, paint: () => {
          const el = dog[bark > 0.15 ? 2 : moving ? Math.floor(t * 11) % 2 : 0];
          rect(c, dx - 7, dy - 1, 14, 2, 'rgba(20,50,10,.3)');
          c.save(); c.translate(Math.round(dx), Math.round(dy)); c.scale(face > 0 ? -1 : 1, 1); c.drawImage(el, -10, -15); c.restore();
          if (bark > 0.1) for (const q of [1, 2, 3]) rect(c, dx + face * (12 + q * 3), dy - 11 - q, 2, 1 + q, '#fff4d6');
        } });
        for (const o of order.sort((a, b) => a.y - b.y)) o.paint();
        if (!begun && Math.sin(t * 5) > -0.2) { for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const a = gate - 34 + i * 7 + ((t * 9) % 7); rect(c, a + j, gy - 3 + j, 1, 1, '#fff4d6'); rect(c, a + j, gy + 3 - j, 1, 1, '#fff4d6'); } }
        bits.draw(dt);
        floats.draw(dt);
      },
    };
  },
};
