import { coinIcon, itemIcon } from '../../src/art/icons';
import { canvas, rect, shade } from '../../src/art/pixel';
import { roomImage } from '../../src/art/rooms';
import { basePrice } from '../../src/core/recipes';
import { THINGS, picture } from './icons';
import { panel } from './parts';
import { sfx } from './sound';
import { Bits, Floats, clamp, label, type Hud, type Sample, type Scene, type View } from './stage';

export type Mood = 'happy' | 'think' | 'cross';
interface Face { name: string; skin: string; hair: string; shirt: string; has: 'long' | 'hat' | 'tail' | 'chef' | 'top' | 'bun' | 'cap' | 'captain' }
/** The eight customers of the game, now big enough to read their faces. */
export const FACES: readonly Face[] = [
  { name: 'Rosa', skin: '#f2c9a0', hair: '#b5432a', shirt: '#4c9137', has: 'long' }, { name: 'Old Ben', skin: '#e8b88c', hair: '#e8e4df', shirt: '#3f6fa8', has: 'hat' },
  { name: 'Mila', skin: '#a8714a', hair: '#2b190f', shirt: '#f0a81f', has: 'tail' }, { name: 'The Inn', skin: '#f2c9a0', hair: '#8a5a35', shirt: '#f4f0ea', has: 'chef' },
  { name: 'Mayor Fritz', skin: '#f2c9a0', hair: '#6d4c33', shirt: '#5b3378', has: 'top' }, { name: 'Granny Ida', skin: '#f6d7b8', hair: '#c9cdd3', shirt: '#c85a7f', has: 'bun' },
  { name: 'The School', skin: '#d49b6a', hair: '#3a2314', shirt: '#2f83b2', has: 'cap' }, { name: 'Captain Tom', skin: '#e0a878', hair: '#e8e4df', shirt: '#24486b', has: 'captain' },
];

/** Head and shoulders, 44 by 52 pixels, with a face that shows what they think. */
export function drawBust(who: number, mood: Mood, blink = false): HTMLCanvasElement {
  const f = FACES[who], { el, ctx: c } = canvas(44, 52), line = '#3a2314', dark = shade(f.hair, 0.72), light = shade(f.hair, 1.18), low = shade(f.skin, 0.84);
  const round = (x: number, y: number, w: number, h: number, col: string): void => { rect(c, x + 2, y, w - 4, h, col); rect(c, x + 1, y + 1, w - 2, h - 2, col); rect(c, x, y + 2, w, h - 4, col); };
  if (f.has === 'long') { round(9, 8, 26, 34, line); round(10, 9, 24, 32, dark); }
  if (f.has === 'tail') { round(31, 13, 8, 18, line); round(32, 14, 6, 16, f.hair); rect(c, 32, 16, 6, 2, '#d8432f'); }
  // shoulders
  round(3, 38, 38, 18, line); round(4, 39, 36, 18, f.shirt); rect(c, 4, 44, 3, 8, shade(f.shirt, 0.8)); rect(c, 37, 44, 3, 8, shade(f.shirt, 0.72)); rect(c, 8, 39, 28, 1, shade(f.shirt, 1.18));
  rect(c, 17, 34, 10, 7, low); rect(c, 16, 39, 12, 3, low);
  if (f.has === 'top') { rect(c, 20, 41, 4, 11, '#ffd84a'); rect(c, 19, 41, 6, 3, '#f0a81f'); }
  if (f.has === 'chef' || f.has === 'captain') for (let y = 43; y < 52; y += 4) { rect(c, 18, y, 2, 2, f.has === 'chef' ? '#c9b48a' : '#ffd84a'); rect(c, 24, y, 2, 2, f.has === 'chef' ? '#c9b48a' : '#ffd84a'); }
  if (f.has === 'long') { rect(c, 14, 41, 3, 11, '#dba970'); rect(c, 27, 41, 3, 11, '#dba970'); }
  if (f.has === 'cap') { rect(c, 12, 41, 3, 11, '#f0a81f'); rect(c, 29, 41, 3, 11, '#f0a81f'); }
  // head
  round(10, 11, 24, 26, line); round(11, 12, 22, 24, f.skin);
  rect(c, 13, 34, 18, 1, low); rect(c, 31, 15, 2, 17, low);
  rect(c, 9, 22, 2, 6, line); rect(c, 10, 23, 2, 4, f.skin); rect(c, 33, 22, 2, 6, line); rect(c, 32, 23, 2, 4, low);
  // hair
  if (f.has !== 'chef' && f.has !== 'captain') { rect(c, 11, 11, 22, 6, f.hair); rect(c, 10, 13, 3, 9, f.hair); rect(c, 31, 13, 3, 9, dark); rect(c, 13, 11, 12, 1, light); rect(c, 14, 17, 5, 1, f.hair); rect(c, 23, 17, 6, 1, f.hair); }
  else { rect(c, 10, 17, 2, 7, f.hair); rect(c, 32, 17, 2, 7, dark); }
  // eyes and brows
  const y = 23, up = mood === 'happy' ? 0 : mood === 'think' ? 1 : 2;
  for (const [x, s] of [[16, -1], [25, 1]] as const) {
    if (blink) rect(c, x, y + 2, 3, 1, line);
    else if (mood === 'happy') { rect(c, x, y, 3, 4, '#2b190f'); rect(c, x + 1, y, 1, 1, '#ffffff'); }
    else { rect(c, x, y + 1, 3, 3, '#2b190f'); rect(c, x + (mood === 'think' ? 2 : 1), y + 1, 1, 1, '#ffffff'); }
    const b = f.has === 'captain' || f.has === 'hat' || f.has === 'bun' ? shade(f.hair, 0.8) : dark;
    if (up === 0) rect(c, x - 1, y - 3, 5, 1, b);
    else if (up === 1) { rect(c, x - 1, y - (s < 0 ? 4 : 2), 5, 1, b); }
    else { rect(c, s < 0 ? x : x - 1, y - 1, 4, 1, b); rect(c, s < 0 ? x + 2 : x - 1, y, 2, 1, b); }
  }
  rect(c, 21, 26, 2, 3, low);
  if (mood !== 'cross') { rect(c, 13, 28, 3, 2, '#e8957a'); rect(c, 28, 28, 3, 2, '#e8957a'); }
  if (f.has === 'bun') for (const x of [14, 23]) { rect(c, x, 22, 7, 1, '#6d4c33'); rect(c, x, 28, 7, 1, '#6d4c33'); rect(c, x, 22, 1, 7, '#6d4c33'); rect(c, x + 6, 22, 1, 7, '#6d4c33'); }
  // mouth, and beards around it
  if (f.has === 'hat' || f.has === 'captain') { rect(c, 13, 29, 18, 7, f.hair); rect(c, 12, 27, 2, 7, f.hair); rect(c, 30, 27, 2, 7, dark); rect(c, 15, 36, 14, 3, f.hair); rect(c, 17, 39, 10, 1, dark); }
  if (f.has === 'chef' || f.has === 'top') { rect(c, 17, 29, 4, 1, f.hair); rect(c, 23, 29, 4, 1, f.hair); rect(c, 15, 28, 3, 1, f.hair); rect(c, 26, 28, 3, 1, f.hair); }
  if (mood === 'happy') { rect(c, 19, 31, 6, 1, '#7d2820'); rect(c, 18, 30, 1, 1, '#7d2820'); rect(c, 25, 30, 1, 1, '#7d2820'); rect(c, 20, 32, 4, 1, '#d8574a'); }
  else if (mood === 'think') rect(c, 20, 31, 5, 1, '#7d2820');
  else { rect(c, 19, 31, 6, 1, '#7d2820'); rect(c, 18, 32, 1, 1, '#7d2820'); rect(c, 25, 32, 1, 1, '#7d2820'); }
  // what makes them easy to tell apart
  if (f.has === 'hat') { rect(c, 3, 14, 38, 4, line); rect(c, 4, 14, 36, 3, '#e3b45a'); rect(c, 10, 3, 24, 12, line); rect(c, 11, 4, 22, 10, '#f0c97a'); rect(c, 11, 11, 22, 3, '#a8472c'); for (let x = 12; x < 32; x += 4) rect(c, x, 5, 1, 6, '#d9a441'); }
  if (f.has === 'chef') { rect(c, 11, 10, 22, 7, line); rect(c, 12, 10, 20, 6, '#f4f0ea'); round(8, 0, 28, 12, line); round(9, 1, 26, 10, '#ffffff'); rect(c, 15, 6, 1, 6, '#d8d4cc'); rect(c, 22, 5, 1, 7, '#d8d4cc'); rect(c, 28, 6, 1, 6, '#d8d4cc'); }
  if (f.has === 'top') { rect(c, 7, 11, 30, 4, line); rect(c, 12, 0, 20, 12, line); rect(c, 13, 1, 18, 9, '#4a3040'); rect(c, 13, 8, 18, 3, '#d8432f'); rect(c, 15, 1, 2, 7, '#6b4a5c'); }
  if (f.has === 'bun') { round(15, 1, 14, 11, line); round(16, 2, 12, 9, f.hair); rect(c, 18, 3, 6, 1, light); rect(c, 17, 9, 10, 1, dark); }
  if (f.has === 'cap') { rect(c, 10, 7, 24, 9, line); rect(c, 11, 8, 22, 7, '#d8432f'); rect(c, 13, 8, 12, 1, '#f07a6a'); rect(c, 28, 13, 13, 4, line); rect(c, 28, 14, 12, 2, '#a8321f'); rect(c, 19, 9, 5, 4, '#ffffff'); }
  if (f.has === 'captain') { rect(c, 7, 6, 30, 7, line); rect(c, 8, 5, 28, 7, '#ffffff'); rect(c, 10, 13, 24, 5, line); rect(c, 11, 13, 22, 3, '#24486b'); rect(c, 9, 17, 26, 2, '#17171c'); rect(c, 19, 7, 6, 6, '#f0a81f'); rect(c, 21, 6, 2, 8, '#ffd84a'); }
  return el;
}

const GOODS = [
  { id: 'bread', name: 'Brot', kind: 'hearty' }, { id: 'cheese', name: 'Käse', kind: 'hearty' }, { id: 'honey-cake', name: 'Honigkuchen', kind: 'sweet' },
  { id: 'honey', name: 'Honig', kind: 'sweet' }, { id: 'Sweater', name: 'Pullover', kind: 'warm', price: 195 }, { id: 'Candle', name: 'Kerze', kind: 'warm', price: 60 },
] as const;
const WISHES = { hearty: 'etwas Währschaftes', sweet: 'etwas Süsses', warm: 'etwas Warmes für den Winter' } as const;

/** Market day: offer what they like, then hold to raise the price and let go in time. */
export const market: Sample = {
  min: 180, wide: 246, h: 158, drag: true, label: 'Spielbares Muster: Am Markttag feilschen',
  play(view: View, hud: Hud): Scene {
    const { c, w, h } = view, cx = Math.round(w / 2), counter = h - 52, room = picture(roomImage('market'));
    const bits = new Bits(view), floats = new Floats(view);
    const goods = GOODS.map((g) => ({ ...g, icon: g.id in THINGS ? THINGS[g.id as keyof typeof THINGS] : itemIcon(g.id), worth: 'price' in g ? g.price : basePrice(g.id), left: true }));
    const line = [0, 5, 7, 2].map((who, i) => ({ who, wish: (['sweet', 'warm', 'hearty', 'sweet'] as const)[i], limit: 1.24 + Math.random() * 0.34 }));
    let n = 0, t = 0, enter = 0, leaving = 0, offer: (typeof goods)[number] | undefined, raise = 0, held = false, earned = 0, usual = 0, over = false, no = 0, best = 0;
    const gap = Math.min(38, (w - 8) / 6), gx = (i: number): number => cx + (i - 2.5) * gap;
    const now = (): (typeof line)[number] | undefined => line[n];
    const mood = (): Mood => { const k = now(); if (!k) return 'happy'; if (no > 0) return 'cross'; if (!offer) return 'happy'; const q = 1 + raise; return q > k.limit - 0.07 ? 'cross' : q > k.limit - 0.17 ? 'think' : 'happy'; };
    const show = (): void => hud.show([coinIcon(), `${earned}`], [THINGS.Bag, `${w < 240 ? '' : 'Kunde '}${Math.min(n + 1, line.length)}/${line.length}`], ...(usual ? [[THINGS['Gold Bar'], `+${Math.round((earned / usual - 1) * 100)}%`] as [string, string]] : []));
    const ask = (): void => { const k = now(); if (k) hud.say(`${FACES[k.who].name} möchte ${WISHES[k.wish]}. Halte die passende Ware gedrückt, um den Preis zu erhöhen, und lass los, bevor die Stimmung kippt.`); };
    const sell = (price: number, words: string): void => {
      const g = offer!;
      g.left = false; earned += price; usual += g.worth; leaving = 0.01; offer = undefined; raise = 0;
      sfx('sell'); bits.add(14, cx, counter - 16, ['#ffd84a', '#f7c93a', '#fff0a8'], { speed: 60, up: 80, time: 0.8 });
      floats.add(cx + 6, counter - 26, `+${price}`, coinIcon(), '#ffd84a');
      hud.say(words); show();
    };
    ask(); show();

    return {
      down(x, y) {
        const k = now();
        if (!k || enter < 1 || leaving || over || y < counter - 4) return;
        const i = goods.findIndex((g, j) => g.left && Math.abs(gx(j) - x) < gap / 2);
        if (i < 0) return;
        if (goods[i].kind !== k.wish) { no = 0.7; sfx('no'); hud.say(`${goods[i].name}? ${FACES[k.who].name} schüttelt den Kopf und möchte ${WISHES[k.wish]}.`); return; }
        offer = goods[i]; raise = 0; held = true; sfx('pick');
      },
      up() {
        if (!held || !offer) return;
        held = false;
        const plus = Math.round(raise * 100), name = FACES[now()!.who].name;
        best = Math.max(best, plus);
        sell(Math.round(offer.worth * (1 + raise)), plus > 22 ? `Stark, ${plus}% mehr. ${name} geht zufrieden.` : plus > 6 ? `${plus}% mehr. Da wäre noch etwas gegangen.` : 'Normaler Preis. Halte länger gedrückt, um mehr zu verlangen.');
      },
      leave() { if (held && offer) { held = false; offer = undefined; raise = 0; ask(); } },
      probe: () => ({ line, n, goods, raise, enter, earned, usual }),
      draw(dt) {
        t += dt; no = Math.max(0, no - dt);
        const k = now();
        if (k && !leaving) enter = Math.min(1, enter + dt * 2.2);
        if (leaving) { leaving += dt * 1.3; if (leaving > 1.7) { leaving = 0; enter = 0; n++; show(); if (n >= line.length) { over = true; const p = Math.round((earned / usual - 1) * 100); hud.say('Der Markt schliesst. Morgen kommen andere.'); setTimeout(() => { hud.done(`${earned} Coins`, `Zum normalen Preis wären es ${usual} gewesen, also ${p}% mehr. Wer oft gut bedient wird, wird ein Freund und bringt ein Rezept oder einen Bauplan mit.`, p > 24 ? 3 : p > 12 ? 2 : 1); sfx('goal'); }, 500); } else ask(); } }
        if (held && offer && k) {
          raise += dt * 0.2;
          if (Math.floor(raise * 25) !== Math.floor((raise - dt * 0.2) * 25)) sfx('tap', 0.05);
          if (1 + raise > k.limit) { held = false; sell(offer.worth, `Zu viel verlangt. ${FACES[k.who].name} zahlt nur den normalen Preis.`); no = 0.9; }
        }
        // square, sky and stall
        rect(c, 0, 0, w, h, '#9fdcec');
        if (room.complete && room.width) { const x = Math.round((room.width - w) / 2), cut = counter + 2; c.drawImage(room, x, 156 - cut, w, cut, 0, 0, w, cut); c.drawImage(room, x, 0, w, 33, 0, -6, w, 33); }
        // the customer
        const lean = no > 0 ? Math.round(Math.sin(t * 26) * 2) : 0;
        if (k) {
          const walk = leaving ? clamp((leaving - 0.7) / 1) : 1 - enter, side = leaving ? 1 : -1, x = Math.round(cx - 22 + side * walk * (w / 2 + 40)) + lean, y = counter - 50 + (walk > 0 && walk < 1 ? Math.round(Math.abs(Math.sin(t * 9)) * 2) : 0);
          c.drawImage(bust(k.who, leaving ? (no > 0 ? 'cross' : 'happy') : mood(), t % 3.4 < 0.12), x, y);
          if (enter >= 1 && !leaving) {
            // the wish in a bubble
            const bx = cx + 26, by = counter - 56, icons = goods.filter((g) => g.kind === k.wish);
            panel(c, bx, by, 17 * icons.length + 7, 20, '#fffbea'); rect(c, bx - 3, by + 11, 4, 2, '#3a2314'); rect(c, bx - 1, by + 10, 3, 3, '#fffbea');
            icons.forEach((g, i) => { const img = picture(g.icon); if (img.complete) { c.globalAlpha = g.left ? 1 : 0.3; c.drawImage(img, bx + 6 + i * 17, by + 5); c.globalAlpha = 1; } });
            // their mood
            const m = mood(), mx = cx - 60, q = offer ? clamp(raise / 0.6) : 0;
            rect(c, mx - 1, counter - 50, 34, 8, '#2b190f'); rect(c, mx, counter - 49, 32, 6, '#4a3320'); rect(c, mx, counter - 49, Math.round(32 * q), 6, m === 'happy' ? '#6fc04a' : m === 'think' ? '#ffc52e' : '#e2512f');
            label(c, `+${Math.round(raise * 100)}%`, mx + 16, counter - 53, m === 'cross' && offer ? '#ff9a7a' : '#fff4d6');
          }
        }
        // the counter with the goods
        rect(c, 0, counter, w, h - counter, '#a8713f'); rect(c, 0, counter, w, 3, '#dba970'); rect(c, 0, counter + 3, w, 1, '#6b4226');
        for (let y = counter + 14; y < h; y += 13) rect(c, 0, y, w, 1, '#8a5a35');
        goods.forEach((g, i) => {
          const x = Math.round(gx(i)), y = counter + 7, s = Math.min(33, gap - 3) | 1, a = x - (s >> 1), match = k && !leaving && enter >= 1 && g.kind === k.wish && g.left;
          rect(c, a, y + 1, s, 36, '#5d3a22'); rect(c, a + 1, y + 2, s - 2, 34, g.left ? '#e8c890' : '#b98f5e'); rect(c, a + 1, y + 2, s - 2, 1, '#fff0c8');
          if (!g.left) return;
          const img = picture(g.icon), up = offer === g ? 3 + Math.round(Math.sin(t * 20)) : match && Math.sin(t * 4) > 0 ? 1 : 0;
          if (img.complete) c.drawImage(img, x - 10, y + 4 - up, 20, 20);
          label(c, `${Math.round(g.worth * (offer === g ? 1 + raise : 1))}`, x, y + 32, offer === g ? '#b3420a' : '#3a2314', 'center', null);
        });
        bits.draw(dt);
        floats.draw(dt);
      },
    };
  },
};
const busts = new Map<string, HTMLCanvasElement>();
function bust(who: number, mood: Mood, blink: boolean): HTMLCanvasElement {
  const key = `${who}${mood}${blink}`;
  let el = busts.get(key);
  if (!el) busts.set(key, el = drawBust(who, mood, blink));
  return el;
}
