import { drawAnimal } from '../../src/art/animals';
import { random, rect, shade, type Ctx } from '../../src/art/pixel';
import { THINGS, picture, toolIcon } from './icons';
import { drawMeadow, panel } from './parts';
import { sfx } from './sound';
import { Bits, Floats, clamp, label, layer, type Hud, type Sample, type Scene, type View } from './stage';

const U = 8, UNITS = 12, W = U * UNITS, BOARDS = 5, BOARD = 9, ROWS = 4, ROW = 9, TILE = 12;
const PAINTS = ['#d8574a', '#3f8fc8', '#e8b83a', '#6fae52', '#f0e6d2'];
const RAW = ['#dba970', '#c99560'];

const stoneAt = (c: Ctx, x: number, y: number, n: number, seed: number): void => {
  const r = random(seed * 91 + n), base = ['#b4b9b1', '#a9aea8', '#bfc3ba'][seed % 3], w = n * U - 1;
  rect(c, x, y, w, 11, shade(base, 0.55));
  rect(c, x + 1, y + 1, w - 2, 9, base);
  rect(c, x + 1, y + 1, w - 2, 2, shade(base, 1.18));
  rect(c, x + 1, y + 8, w - 2, 2, shade(base, 0.8));
  for (let i = 0; i < n * 2; i++) rect(c, x + 2 + r() * (w - 5), y + 3 + r() * 4, 2, 1, shade(base, r() < 0.5 ? 0.85 : 1.1));
};
const boardAt = (c: Ctx, x: number, y: number, w: number, color: string, seed: number): void => {
  const r = random(seed * 17 + 3);
  rect(c, x, y, w, BOARD, color);
  rect(c, x, y, w, 1, shade(color, 1.16));
  rect(c, x, y + BOARD - 1, w, 1, shade(color, 0.66));
  for (let i = 0; i < w / 14; i++) rect(c, x + r() * (w - 8), y + 2 + r() * 5, 4 + r() * 5, 1, shade(color, 0.86));
};

/** Building by hand: foundation, walls, roof, paint. Whoever would rather wait lets the builders do it. */
export const site: Sample = {
  min: 180, wide: 250, h: 156, drag: true, label: 'Spielbares Muster: Den Hühnerstall selber bauen',
  play(view: View, hud: Hud): Scene {
    const { c, w, h } = view, ground = h - 38, cx = Math.round(w / 2), x0 = cx - W / 2, wallTop = ground - 4 - BOARDS * BOARD;
    const back = layer(w, h, (b) => { drawMeadow(b, w, h, ground - 12); rect(b, x0 - 12, ground - 3, W + 24, 13, '#a98658'); rect(b, x0 - 9, ground - 5, W + 18, 16, '#b8935f'); });
    const bits = new Bits(view), floats = new Floats(view), hammer = picture(toolIcon('hammer', 'copper'));
    const r = random(Math.floor(Math.random() * 1e6));

    // 1: stones that have to fill the trench exactly
    const tray = [3, 5, 2, 4, 3].map((n, i) => ({ n, i, at: -1 })).sort(() => r() - 0.5);
    const used = (): number => tray.reduce((s, k) => s + (k.at >= 0 ? k.n : 0), 0);
    // 2: boards with two nails each
    let boards = 0, drop = 0, nails: { x: number; y: number; deep: number }[] = [];
    // 3: shingles
    const half = (row: number): number => W / 2 + 11 - row * 6;
    const roof = Array.from({ length: ROWS }, (_, j) => { const n = Math.ceil((half(j) * 2) / TILE); return Array.from({ length: n }, () => false); });
    const span = (j: number, i: number): [number, number] => [clamp(cx - half(j) + i * TILE - (j % 2 ? 0 : 6), cx - half(j), cx + half(j)), clamp(cx - half(j) + (i + 1) * TILE - (j % 2 ? 0 : 6), cx - half(j), cx + half(j))];
    for (const [j, row] of roof.entries()) if (j % 2 === 0) row.push(false);
    // 4: paint
    const G = 4, gw = W / G, gh = Math.ceil((BOARDS * BOARD) / G), coat = new Uint8Array(gw * gh);
    let color = '';

    let step = 0, t = 0, hit = 0, px = -99, py = 0, clean = 0, chances = 0, back2 = 0, helpers = false, pause = 0, open = 0, told = 0;
    const hens = [0, 1, 2].map((k) => ({ look: k, x: 0, wait: k * 0.7 }));
    const NAMES = ['Fundament', 'Wände', 'Dach', 'Farbe'];
    const HINTS = [
      `${view.touch ? 'Tippe' : 'Klick'} auf Steine, bis der Graben genau voll ist: zwölf Felder.`,
      'Nagle die Bretter an. Genau in die Mitte getroffen, sitzt der Nagel mit einem Schlag.',
      'Gedrückt halten und Schindeln legen, von unten nach oben. Sonst regnet es rein.',
      'Such eine Farbe aus und streiche mit gedrücktem Finger die Wand.',
    ];
    const show = (): void => hud.show([toolIcon('hammer', 'copper'), step < 4 ? `${step + 1}/4 ${NAMES[step]}` : 'Fertig'], [THINGS.Plank, `${chances ? Math.round((clean / chances) * 20) : 0}% zurück`]);
    const next = (): void => {
      step++; pause = 0.5;
      sfx(step === 4 ? 'built' : 'place');
      if (step < 4 && !helpers) hud.say(HINTS[step]);
      if (step === 1) addBoard();
      if (step === 4) {
        open = 0.01;
        hud.button();
        hud.say('Die Hühner ziehen ein.');
        setTimeout(() => {
          const share = chances ? clean / chances : 0;
          if (helpers) hud.done('Die Handwerker sind fertig', 'Im Spiel brauchen sie so lange wie heute. Du verlierst nichts, bekommst aber auch kein Material zurück.', 0, true);
          else hud.done('Der Stall steht', `Sauber gearbeitet: ${Math.round(share * 100)}%. Dafür gibt es ${Math.round(share * 20)}% der Bretter und Steine zurück, und die Bauzeit fällt weg.`, share > 0.8 ? 3 : share > 0.45 ? 2 : 1, true);
          sfx('goal');
        }, 3_400);
      }
      show();
    };
    const addBoard = (): void => {
      drop = 1;
      const y = ground - 4 - (boards + 1) * BOARD + 4;
      nails = [x0 + 8 + r() * 18, x0 + W - 26 + r() * 18].map((x) => ({ x: Math.round(x), y, deep: 0 }));
    };
    const strike = (n: (typeof nails)[number], good: boolean): void => {
      hit = 0.14; chances += n.deep ? 0 : 1;
      if (good && !n.deep) clean++;
      n.deep = good ? 2 : n.deep + 1;
      sfx('nail', 0.02);
      bits.add(good ? 7 : 3, n.x, n.y, ['#ffd84a', '#fff4d6', '#dba970'], { speed: 40, up: 30, time: 0.35 });
      if (good) floats.add(n.x, n.y - 6, '!', undefined, '#a8f05a');
      if (nails.every((k) => k.deep >= 2)) { boards++; if (boards === BOARDS) { nails = []; next(); } else addBoard(); }
      show();
    };
    const canLay = (j: number, i: number): boolean => { if (!j) return true; const [a, b] = span(j, i); return roof[j - 1].every((on, k) => { const [p, q] = span(j - 1, k); return on || q <= a + 0.5 || p >= b - 0.5; }); };
    const lay = (x: number, y: number): void => {
      for (let j = 0; j < ROWS; j++) for (let i = 0; i < roof[j].length; i++) {
        const [a, b] = span(j, i), top = wallTop - (j + 1) * ROW + 3;
        if (roof[j][i] || x < a - 3 || x > b + 3 || y < top - 3 || y > top + ROW + 3) continue;
        if (!canLay(j, i)) { if (t - told > 1.5) { told = t; hud.say('Zuerst die Reihe darunter schliessen.'); } continue; }
        roof[j][i] = true;
        sfx('place', 0.04);
        bits.add(2, (a + b) / 2, top + 4, ['#e27a5a', '#a83c2c'], { speed: 20, up: 25, time: 0.4 });
      }
      if (roof.every((row) => row.every(Boolean))) next();
    };
    const brush = (x: number, y: number): void => {
      if (!color) { hud.say('Zuerst unten eine Farbe antippen.'); return; }
      let some = false;
      const R = view.touch ? 10 : 8;
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (!coat[j * gw + i] && Math.hypot(x0 + i * G + 2 - x, wallTop + j * G + 2 - y) < R) { coat[j * gw + i] = 1; some = true; }
      if (some) sfx('brush', 0.09);
      if (coat.reduce((s, k) => s + k, 0) > gw * gh * 0.96) { coat.fill(1); next(); }
    };
    const swatch = (k: number): number => cx - PAINTS.length * 11 + k * 22;
    const stones = (): { k: (typeof tray)[number]; x: number }[] => { const rest = tray.filter((k) => k.at < 0), all = rest.reduce((s, k) => s + k.n * U + 6, -6); let x = Math.round(cx - all / 2); return rest.map((k) => { const at = { k, x }; x += k.n * U + 6; return at; }); };
    const setStone = (k: (typeof tray)[number]): void => {
      if (used() + k.n > UNITS) { sfx('no'); hud.say(`Der Stein ist zu lang, es fehlen noch ${UNITS - used()} Felder. Tippe auf einen gelegten Stein, um ihn herauszunehmen.`); return; }
      k.at = used();
      sfx('stone');
      bits.add(8, x0 + (k.at + k.n / 2) * U, ground + 4, ['#8a5a38', '#b8935f'], { speed: 40, up: 30 });
      if (used() === UNITS) { chances += 2; clean += Math.max(0, 2 - back2); next(); }
    };
    hud.say(HINTS[0]);
    show();
    hud.button('Handwerker rufen', () => { if (step < 4 && !helpers) { helpers = true; clean = 0; hud.say('Zwei Handwerker übernehmen. Hier im Zeitraffer, im Spiel in der Bauzeit von heute.'); sfx('hire'); hud.button(); show(); } });

    return {
      down(x, y) {
        if (helpers || step > 3) return;
        if (step === 0) {
          const s = stones().find((k) => x >= k.x - 2 && x < k.x + k.k.n * U + 2 && y > h - 24);
          if (s) { setStone(s.k); return; }
          const laid = tray.find((k) => k.at >= 0 && x >= x0 + k.at * U && x < x0 + (k.at + k.n) * U && Math.abs(y - ground - 2) < 12);
          if (laid) { const from = laid.at; laid.at = -1; back2++; for (const k of tray) if (k.at > from) k.at -= laid.n; sfx('pick'); hud.say(HINTS[0]); }
        } else if (step === 1) {
          const n = nails.filter((k) => k.deep < 2).map((k) => ({ k, d: Math.hypot(k.x - x, k.y - y) })).sort((a, b) => a.d - b.d)[0];
          if (n && n.d < (view.touch ? 16 : 11)) strike(n.k, n.d < (view.touch ? 6 : 3.5));
          else { hit = 0.14; sfx('dull'); }
        } else if (step === 2) lay(x, y);
        else {
          const k = PAINTS.findIndex((_, i) => Math.abs(swatch(i) + 9 - x) < 11 && y > h - 26);
          if (k >= 0) { color = PAINTS[k]; sfx('tap'); hud.say('Jetzt über die Wand streichen.'); } else brush(x, y);
        }
      },
      move(x, y, held) {
        [px, py] = [x, y];
        if (!held || helpers || pause > 0) return;
        if (step === 2) lay(x, y);
        else if (step === 3 && color && y < h - 26) brush(x, y);
      },
      leave() { px = -99; },
      draw(dt) {
        t += dt; hit = Math.max(0, hit - dt); drop = Math.max(0, drop - dt * 5); pause = Math.max(0, pause - dt);
        if (helpers && step < 4 && Math.floor(t * 9) !== Math.floor((t - dt) * 9)) {
          if (step === 0) { const k = [5, 4, 3].map((n) => tray.find((s) => s.n === n && s.at < 0)).find((s) => s && used() + s.n <= UNITS); if (k) setStone(k); else { for (const s of tray) s.at = -1; } }
          else if (step === 1) { const n = nails.find((k) => k.deep < 2); if (n) { strike(n, true); clean = 0; } }
          else if (step === 2) { for (let j = 0, left = 4; j < ROWS && left; j++) for (let i = 0; i < roof[j].length && left; i++) if (!roof[j][i] && canLay(j, i)) { roof[j][i] = true; left--; sfx('place', 0.04); } if (roof.every((row) => row.every(Boolean))) next(); }
          else { color ||= PAINTS[0]; const k = coat.indexOf(0) % gw; brush(x0 + k * G, wallTop + (((t * 9) | 0) % 5) * 9 + 4); }
        }
        c.drawImage(back, 0, 0);
        // trench and stones
        rect(c, x0 - 1, ground - 5, W + 2, 13, '#5d3a22');
        rect(c, x0, ground - 4, W, 11, '#4a2c1a');
        if (step === 0) for (let i = 0; i < UNITS; i++) rect(c, x0 + i * U, ground - 4, 1, 11, '#5d3a22');
        for (const k of tray) if (k.at >= 0) stoneAt(c, x0 + k.at * U, ground - 4, k.n, k.i);
        // walls
        for (let j = 0; j < boards + (step === 1 ? 1 : 0); j++) {
          const mine = j === boards && step === 1, y = ground - 4 - (j + 1) * BOARD - (mine ? drop * 22 : 0);
          boardAt(c, x0, Math.round(y), W, RAW[j % 2], j);
        }
        if (step === 1) { for (const a of [x0 + 2, x0 + W - 6]) { rect(c, a, wallTop - 4, 4, BOARDS * BOARD + 4, 'rgba(90,58,34,.5)'); rect(c, a, wallTop - 4, 1, BOARDS * BOARD + 4, 'rgba(138,90,53,.6)'); } }
        if (color) for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (coat[j * gw + i]) {
          const y = wallTop + j * G, last = Math.min(G, BOARDS * BOARD - j * G);
          for (let k = 0; k < last; k++) { const q = (j * G + k) % BOARD; rect(c, x0 + i * G, y + k, G, 1, q === 0 ? shade(color, 1.12) : q === BOARD - 1 ? shade(color, 0.7) : color); }
        }
        if (boards === BOARDS) {
          // corner posts, window, door
          for (const a of [x0, x0 + W - 5]) { rect(c, a, wallTop, 5, BOARDS * BOARD, '#fff4e0'); rect(c, a + 4, wallTop, 1, BOARDS * BOARD, '#d8c8a8'); }
          rect(c, x0 + 14, wallTop + 11, 18, 15, '#fff4e0'); rect(c, x0 + 16, wallTop + 13, 14, 11, '#7cc4dc'); rect(c, x0 + 16, wallTop + 13, 6, 4, '#d8f5fa'); rect(c, x0 + 22, wallTop + 13, 2, 11, '#fff4e0'); rect(c, x0 + 16, wallTop + 18, 14, 1, '#fff4e0');
          const dx = cx + 6, dw = 28, dh = 33, dy = ground - 4 - dh;
          rect(c, dx - 2, dy - 2, dw + 4, dh + 2, '#fff4e0');
          rect(c, dx, dy, dw, dh, open ? '#2b190f' : '#8a5a35');
          if (open) { rect(c, dx + 3, dy + 3, dw - 6, dh - 5, '#4a2f1a'); rect(c, dx + dw, dy, 6, dh, '#8a5a35'); rect(c, dx + dw + 5, dy, 1, dh, '#5d3a22'); }
          else { for (let i = 7; i < dw; i += 7) rect(c, dx + i, dy, 1, dh, '#6b4226'); rect(c, dx + 3, dy + 7, dw - 6, 2, '#6b4226'); rect(c, dx + 3, dy + dh - 9, dw - 6, 2, '#6b4226'); rect(c, dx + 3, dy + 16, 3, 3, '#f4d060'); }
        }
        // roof: rafters first, then what lies on them
        if (step >= 2) {
          for (let j = 0; j < ROWS; j++) { const y = wallTop - (j + 1) * ROW + 3; for (let x = -half(j); x <= half(j) - 3; x += 14) rect(c, cx + x, y, 3, ROW, '#a8713f'); rect(c, cx - half(j), y + ROW - 2, half(j) * 2, 2, '#8a5a35'); }
          for (let j = ROWS - 1; j >= 0; j--) for (let i = 0; i < roof[j].length; i++) {
            const [a, b] = span(j, i), y = wallTop - (j + 1) * ROW + 3;
            if (b <= a) { roof[j][i] = true; continue; }
            if (roof[j][i]) {
              const red = ['#c8503a', '#bd4936', '#d05a40'][(i * 7 + j * 3) % 3];
              rect(c, a, y, b - a, ROW + 1, red); rect(c, a, y, b - a, 1, shade(red, 1.2)); rect(c, a, y + ROW - 1, b - a, 2, shade(red, 0.62)); rect(c, b - 1, y, 1, ROW, shade(red, 0.7));
            } else if (step === 2 && canLay(j, i)) { c.fillStyle = `rgba(255,244,214,${0.28 + 0.14 * Math.sin(t * 5 + i)})`; c.fillRect(Math.round(a), y, Math.round(b - a) - 1, ROW - 1); }
          }
          if (roof[ROWS - 1].every(Boolean)) { const y = wallTop - ROWS * ROW + 1; rect(c, cx - half(ROWS - 1) - 2, y, half(ROWS - 1) * 2 + 4, 4, '#9a3426'); rect(c, cx - half(ROWS - 1) - 2, y, half(ROWS - 1) * 2 + 4, 1, '#e27a5a'); }
        }
        // nails with a ring to aim at
        if (step === 1 && drop < 0.1) for (const n of nails) {
          if (n.deep < 2) {
            const q = 5 + Math.round(1 + Math.sin(t * 6 + n.x)), light = n.deep ? '#ffd84a' : '#ffffff';
            for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) rect(c, n.x + i * q - (i ? 1 : 2), n.y + j * q - (j ? 1 : 2), i ? 2 : 4, j ? 2 : 4, light);
            rect(c, n.x - 2, n.y - 2, 4, 4, '#3a2314'); rect(c, n.x - 1, n.y - 1, 2, 2, '#e8eef2');
          } else rect(c, n.x - 1, n.y - 1, 2, 2, '#6d766f');
        }
        for (let j = 0; j < boards && step === 1; j++) for (const x of [x0 + 12, x0 + W - 14]) rect(c, x, ground - 4 - j * BOARD - 5, 2, 2, '#7a5a3a');
        // the tray at the bottom
        if (step === 0) {
          for (const { k, x } of stones()) { rect(c, x, h - 9, k.n * U - 1, 3, 'rgba(20,50,10,.35)'); stoneAt(c, x, h - 20, k.n, k.i); label(c, `${k.n}`, x + (k.n * U) / 2, h - 12, '#fff4d6'); }
          label(c, `${UNITS - used()}`, x0 + ((used() + UNITS) / 2) * U, ground + 6, '#ffc52e');
        }
        if (step === 3) PAINTS.forEach((p, i) => { const x = swatch(i); panel(c, x, h - 22, 18, 18, p); rect(c, x + 2, h - 20, 14, 2, shade(p, 1.2)); if (p === color) for (const [a, b, m, n] of [[-1, -1, 20, 1], [-1, 18, 20, 1], [-1, -1, 1, 20], [18, -1, 1, 20]]) rect(c, x + a, h - 22 + b, m, n, '#ffffff'); });
        if (step === 4) {
          open += dt;
          for (const k of hens) {
            if (open < k.wait + 0.4) continue;
            const goal = [-74, -34, 62][k.look], from = 20, at = clamp((open - k.wait - 0.4) / 1.7), x = from + (goal - from) * at, left = goal < from;
            const el = henPicture(k.look, at < 1 ? Math.floor(open * 7) % 2 : Math.floor(open * 1.5 + k.look) % 3 === 0 ? 5 : 0), y = ground + 6 + k.look * 5;
            rect(c, cx + x - 9, y - 1, 18, 2, 'rgba(20,50,10,.28)');
            c.save(); c.translate(Math.round(cx + x), y); c.scale(left ? 1 : -1, 1); c.drawImage(el, -32, -52 - (at < 1 ? Math.floor(open * 8) % 2 : 0)); c.restore();
            if (Math.random() < 0.004) sfx('cluck', 0.6);
          }
        }
        if (helpers && step < 4) for (const k of [0, 1]) worker(c, Math.round(cx + (k ? 1 : -1) * (W / 2 + 12)), ground + 7, k, Math.floor(t * 8 + k) % 2);
        bits.draw(dt);
        floats.draw(dt);
        if (!helpers && step === 1 && px > 0 && hammer.complete) { c.save(); c.translate(px + 10, py + 14); c.rotate(hit ? -0.72 : -0.08); c.drawImage(hammer, -10, -20, 20, 20); c.restore(); }
        if (!helpers && step === 3 && px > 0 && color) { rect(c, px, py - 2, 3, 12, '#8a5a35'); rect(c, px - 3, py - 5, 9, 4, '#b8c4cc'); rect(c, px - 3, py - 8, 9, 4, color); }
      },
    };
  },
};

const hensMade = new Map<string, HTMLCanvasElement>();
function henPicture(look: number, head: number): HTMLCanvasElement {
  const key = `${look} ${head}`;
  let el = hensMade.get(key);
  if (!el) hensMade.set(key, el = drawAnimal('coop', { size: 'grown', look, head, ready: false }));
  return el;
}

/** One of the builders, hammering. */
function worker(c: Ctx, x: number, y: number, look: number, up: number): void {
  const shirt = ['#3f6fa8', '#c8603f'][look], side = look ? -1 : 1;
  rect(c, x - 5, y - 1, 11, 2, 'rgba(20,50,10,.28)');
  rect(c, x - 3, y - 8, 3, 8, '#5a4a3a'); rect(c, x + 1, y - 8, 3, 8, '#4a3c2e');
  rect(c, x - 4, y - 18, 9, 11, shirt); rect(c, x - 4, y - 18, 9, 1, shade(shirt, 1.2));
  rect(c, x - 3, y - 26, 7, 8, '#f2c9a0'); rect(c, x - 4, y - 28, 9, 4, '#ffc52e'); rect(c, x - 5, y - 25, 11, 1, '#d99a1a');
  rect(c, x + side * 2, y - 22, 1, 2, '#2b190f');
  rect(c, x + side * 4 - (side < 0 ? 5 : 0), y - (up ? 22 : 15), 6, 3, '#f2c9a0');
  rect(c, x + side * 9 - (side < 0 ? 2 : 0), y - (up ? 28 : 17), 2, 9, '#8a5a35'); rect(c, x + side * 9 - 2, y - (up ? 30 : 19), 6, 4, '#8d8378');
}
