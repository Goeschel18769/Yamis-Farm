import { rect } from '../../src/art/pixel';
import { THINGS, picture, toolIcon } from './icons';
import { sfx } from './sound';
import { Bits, Floats, clamp, layer, swing, type Hud, type Sample, type Scene, type View } from './stage';
import { BARK, BUILD, LEAVES, drawForest, drawStump, drawTree, drawTrunk } from './trees';

interface Tree {
  x: number;
  pic: ReturnType<typeof drawTree>;
  /** Points of the notch. Four and it falls. */
  cut: number;
  /** The side the notch is on, and so the side it falls to. */
  side: -1 | 1;
  state: 'up' | 'falling' | 'lying' | 'gone';
  angle: number;
  speed: number;
  shake: number;
  /** Trees that fall one after the other share this counter. */
  chain: { n: number };
  /** Which one of them this is. */
  row: number;
  boughs: { at: number; up: boolean; left: boolean }[];
}
const NEED = 4, WOOD = 'birch', LEN = 66;

/** Felling trees: hit the green, choose the side, and let a whole row fall. */
export const woods: Sample = {
  min: 176, wide: 236, h: 150, drag: true, label: 'Spielbares Muster: Birken fällen',
  play(view: View, hud: Hud): Scene {
    const { c, w, h } = view, ground = h - 24, back = layer(w, h, (b) => drawForest(b, w, h, ground));
    const bits = new Bits(view), floats = new Floats(view), trunk = drawTrunk(WOOD, LEN), axe = picture(toolIcon('axe', 'old'));
    const count = Math.floor((w - 34) / 31), gap = (w - 44) / (count - 1);
    const trees: Tree[] = Array.from({ length: count }, (_, i) => ({
      x: Math.round(22 + i * gap + ((i * 7) % 5) - 2), pic: drawTree(WOOD, i + 3), cut: 0, side: 1, state: 'up', angle: 0, speed: 0, shake: 0, chain: { n: 1 }, row: 1,
      boughs: [0.34, 0.5, 0.64, 0.8].map((at, k) => ({ at, up: k % 2 === 0, left: true })),
    }));
    const finds = [{ x: Math.round(w * 0.3), thing: 'Morel' as const }, { x: Math.round(w * 0.72), thing: 'Wild Garlic' as const }].map((f) => ({ ...f, taken: false }));
    let t = 0, logs = 0, best = 0, found = 0, chop = 0, quake = 0, px = -99, py = 0, aim: Tree | undefined, over = false;

    const show = (): void => hud.show([THINGS.Log, `${logs}`], [THINGS.Morel, `${found}`], [toolIcon('axe', 'old'), best > 1 ? `Reihe ${best}` : 'Reihe 0']);
    const near = (x: number): Tree | undefined => trees.filter((k) => k.state === 'up').sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).find((k) => Math.abs(k.x - x) < gap * 0.5 + 2);
    const mark = (): number => swing(t * 1.5);
    const topple = (k: Tree, chain: { n: number }): void => {
      k.state = 'falling'; k.speed = 0.35; k.chain = chain; k.row = chain.n;
      best = Math.max(best, chain.n);
      sfx('creak', 0.15);
    };
    const land = (k: Tree): void => {
      k.state = 'lying'; k.angle = Math.PI / 2; quake = view.calm ? 0 : 0.25;
      sfx('thud', 0.05);
      for (let i = 0; i < 8; i++) bits.add(3, k.x + k.side * (20 + i * 7), ground - 4, LEAVES[WOOD], { up: 45, speed: 30, time: 0.9 });
      if (k.row > 1) floats.add(k.x + k.side * 30, ground - 30, `x${k.row}`, undefined, '#ffd84a');
    };
    const finish = (k: Tree): void => {
      const n = k.chain.n > 1 ? 3 : 2;
      k.state = 'gone'; logs += n;
      floats.add(k.x + k.side * 34, ground - 10, `+${n}`, THINGS.Log);
      sfx('harvest');
      show();
      if (trees.every((s) => s.state === 'gone') && !over) {
        over = true;
        setTimeout(() => { hud.done(`${logs} Stämme`, `${best > 2 ? `Deine längste Reihe: ${best} Bäume auf einen Streich.` : 'Tipp: Kerbe mehrere Bäume zur Hälfte an und fälle dann den ersten in ihre Richtung.'} Ein Stamm gibt zwei Bretter, für den Hühnerstall reichen 13. Mit Setzling steht der Wald nach 48 Minuten wieder.`, best > 3 ? 3 : best > 1 ? 2 : 1); sfx('goal'); }, 900);
      }
    };
    /** Sweeping over a lying tree takes its boughs off. */
    const sweep = (x: number, y: number): void => {
      for (const k of trees) if (k.state === 'lying') for (const b of k.boughs) {
        const bx = k.x + k.side * (4 + b.at * LEN), by = ground - (b.up ? 13 : 4);
        if (!b.left || Math.abs(bx - x) > 9 || Math.abs(by - y) > 13) continue;
        b.left = false;
        bits.add(9, bx, by, LEAVES[WOOD], { up: 50, speed: 50 });
        sfx('cut', 0.02);
        if (k.boughs.every((s) => !s.left)) finish(k);
      }
    };
    hud.say(view.touch ? 'Tippe links oder rechts an einen Stamm. Im grünen Feld zählt der Schlag doppelt.' : 'Klick links oder rechts an einen Stamm. Im grünen Feld zählt der Schlag doppelt.');
    show();

    return {
      down(x, y) {
        const f = finds.find((k) => !k.taken && Math.abs(k.x - x) < 8 && Math.abs(ground + 8 - y) < 10);
        if (f) { f.taken = true; found++; floats.add(f.x, ground, '+1', THINGS[f.thing]); sfx('pick'); show(); return; }
        const lying = trees.some((k) => k.state === 'lying' && x > Math.min(k.x, k.x + k.side * LEN) && x < Math.max(k.x, k.x + k.side * LEN) && y > ground - 24);
        if (lying) { sweep(x, y); return; }
        const k = near(x);
        if (!k || y < ground - 90) return;
        if (!k.cut) k.side = x < k.x ? -1 : 1;
        const good = Math.abs(mark() - 0.5) < 0.16;
        k.cut += good ? 2 : 1; k.shake = 0.25; chop = 0.16; aim = k;
        sfx(good ? 'chop-hit' : 'chop');
        bits.add(good ? 12 : 5, k.x + k.side * 3, ground - 19, [BARK[WOOD].face, BARK[WOOD].light, '#d8b880'], { speed: 45, up: 40 });
        if (good) floats.add(k.x + k.side * 12, ground - 32, '!', undefined, '#a8f05a');
        if (k.cut >= NEED) { topple(k, { n: 1 }); hud.say('Jetzt gedrückt halten und über die Äste wischen.'); }
        else if (trees.filter((s) => s.state === 'up' && s.cut >= 2).length > 1) hud.say('Halb angekerbte Bäume fallen mit, wenn der Nachbar auf sie stürzt.');
      },
      move(x, y, held) {
        px = x; py = y;
        aim = y > ground - 90 ? near(x) : undefined;
        if (held) sweep(x, y);
      },
      leave() { px = -99; aim = undefined; },
      draw(dt) {
        t += dt; chop = Math.max(0, chop - dt); quake = Math.max(0, quake - dt);
        c.save();
        if (quake) c.translate(Math.round(Math.sin(t * 90) * quake * 6), Math.round(Math.cos(t * 70) * quake * 4));
        c.drawImage(back, 0, 0);
        for (const k of trees) if (k.state !== 'up') drawStump(c, k.x, ground, WOOD);
        for (const f of finds) if (!f.taken) { const img = picture(THINGS[f.thing]); if (img.complete) c.drawImage(img, f.x - 5, ground + 2); if (Math.sin(t * 3 + f.x) > 0.93) rect(c, f.x + 3, ground + 1, 1, 1, '#ffffff'); }
        for (const k of trees) {
          if (k.state === 'falling') {
            k.speed += Math.sin(k.angle + 0.12) * 5.2 * dt;
            k.angle += k.speed * dt;
            const next = trees.filter((s) => s.state === 'up' && (s.x - k.x) * k.side > 0).sort((a, b) => Math.abs(a.x - k.x) - Math.abs(b.x - k.x))[0];
            if (next && next.cut >= NEED / 2 && Math.sin(k.angle) * BUILD[WOOD].h > Math.abs(next.x - k.x) - 6) { next.side = k.side; k.chain.n++; topple(next, k.chain); }
            if (k.angle >= Math.PI / 2) land(k);
          }
          if (k.state === 'gone') continue;
          if (k.state === 'lying') {
            const y = ground - 6;
            rect(c, k.side > 0 ? k.x + 2 : k.x - LEN - 2, ground, LEN, 2, 'rgba(20,40,10,.3)');
            c.save();
            c.translate(k.x + k.side * 4, y);
            c.scale(k.side, 1);
            c.drawImage(trunk, 0, 0);
            c.restore();
            for (const b of k.boughs) if (b.left) {
              const bx = Math.round(k.x + k.side * (4 + b.at * LEN)), s = b.up ? -1 : 1;
              for (let i = 0; i < 7; i++) rect(c, bx + i * 0.4 * k.side, y + 2 + s * i, 1, 1, BARK[WOOD].dark);
              const g = LEAVES[WOOD];
              for (let j = -5; j <= 5; j++) for (let i = -7; i <= 7; i++) if ((i / 7.5) ** 2 + (j / 5.5) ** 2 < 0.8 + ((i * 7 + j * 5) % 3) * 0.1) rect(c, bx + i, y + 2 + s * 9 + j, 1, 1, i + j * 1.4 < -4 ? g[0] : i + j < 3 ? g[1] : g[2]);
            }
            continue;
          }
          k.shake = Math.max(0, k.shake - dt);
          const lean = k.state === 'up' ? Math.sin(t * 1.1 + k.x) * 0.006 + Math.sin(t * 60) * k.shake * 0.06 : k.angle * k.side;
          rect(c, k.x - 6, ground - 1, 15, 2, 'rgba(20,40,10,.3)');
          c.save();
          c.translate(k.x, ground - (k.state === 'up' ? 0 : 6));
          c.rotate(lean);
          c.drawImage(k.pic.el, -k.pic.x, -k.pic.y);
          c.restore();
          if (k.state === 'up' && k.cut) {
            const n = Math.min(4, k.cut + 1);
            for (let j = -n; j <= n; j++) rect(c, k.side > 0 ? k.x + 3 - (n - Math.abs(j)) : k.x - 3, ground - 19 + j, n - Math.abs(j) + 1, 1, BARK[WOOD].face);
            rect(c, k.side > 0 ? k.x + 2 - n : k.x + n - 3, ground - 19, 2, 1, BARK[WOOD].dark);
          }
        }
        // the bar next to the tree in reach
        if (aim?.state === 'up') {
          const side = aim.cut ? aim.side : px < aim.x ? -1 : 1, bx = clamp(aim.x + side * 17, 13, w - 14), y = ground - 38;
          rect(c, bx - 12, y - 1, 25, 6, '#2b190f');
          rect(c, bx - 11, y, 23, 4, '#d8574a');
          rect(c, bx - 7, y, 15, 4, '#f0b52a');
          rect(c, bx - 3, y, 7, 4, '#6fc04a');
          rect(c, bx - 11 + Math.round(mark() * 22), y - 2, 1, 8, '#ffffff');
          for (let i = 0; i < NEED; i++) { rect(c, bx - 8 + i * 5, y - 7, 3, 3, '#2b190f'); if (i < aim.cut) rect(c, bx - 8 + i * 5, y - 7, 3, 3, '#ffd84a'); }
          if (axe.complete) {
            c.save();
            c.translate(aim.x + side * 18, ground - 7);
            c.scale(side, 1);
            c.rotate(chop ? -0.3 : 0.4);
            c.drawImage(axe, -12, -20, 20, 20);
            c.restore();
          }
          // where it will fall
          for (let i = 0; i < 3; i++) { const a = aim.x + side * (12 + i * 5 + ((t * 8) % 5)); for (let j = 0; j < 3; j++) { rect(c, a + side * j, ground + 6 - (2 - j), 1, 1, '#fff4d6'); rect(c, a + side * j, ground + 6 + (2 - j), 1, 1, '#fff4d6'); } }
        } else if (px > 0 && trees.some((k) => k.state === 'lying') && axe.complete) c.drawImage(axe, px - 2, py - 7, 20, 20);
        bits.draw(dt);
        floats.draw(dt);
        c.restore();
      },
    };
  },
};
