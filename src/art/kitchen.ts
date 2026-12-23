import type { DishShape, Recipe, StationId } from '../core/recipes';
import { canvas, rect, shade, type Ctx } from './pixel';

// 1 = main colour, 2 = shadow, 3 = highlight, w/v/W = china or glass, b = wood, c/C = crust, g/G = leaves, s = steam
const SHAPES: Record<DishShape, string> = {
  bowl: '..........|...1311...|..131121..|.11131111.|wwwwwwwwww|wvvvvvvvvW|.wvvvvvvW.|..wvvvvW..|...wwwW...|..........',
  loaf: '..........|..111111..|.13311112.|1331211212|1312112122|1111211212|1112112122|.21122122.|..222222..|..........',
  plate: '..........|....11....|..113112..|.11311212.|.12112122.|wwwwwwwwww|.wvvvvvvW.|..WWWWWW..|..........|..........',
  salad: '...g..g...|..gGggGg..|.gg1gg1Gg.|.g11Gg11g.|wwwwwwwwww|wvvvvvvvvW|.wvvvvvvW.|..wvvvvW..|...wwwW...|..........',
  pie: '..........|...cccc...|.cc1111cc.|c13c11c11c|c1c11c12cc|cccccccccc|.CccccccC.|..CCCCCC..|..........|..........',
  jar: '...bbbb...|..bbbbbb..|..wwwwww..|.w113111w.|.w131112w.|.w131112w.|.w111122w.|.w111222w.|..wwwwww..|..........',
  bag: '...22.2...|...2112...|....bb....|..311112..|.31111112.|.31111112.|.31111112.|.31111112.|..222222..|..........',
  bottle: '....bb....|....ww....|....ww....|...w11w...|..w1311w..|..w1311w..|..w1312w..|..w1122w..|..w1122w..|..wwwwww..',
  cup: '...s...s..|....s.s...|..........|wwwwwwww..|w111111www|wvvvvvvw.w|wvvvvvvww.|.wvvvvW...|.WWWWWWWW.|..........',
  wedge: '..........|......33..|....33333.|..33333331|3333333331|1111112111|1121111111|1111111121|1111211111|..........',
  burger: '...cccc...|..ccwccc..|.cccccwcc.|.CCCCCCCC.|gGggGgggGg|1111111111|y33yy33y3y|.cccccccc.|.CCCCCCCC.|..........',
  smoked: '..s....s..|.s....s...|..........|.222...2..|21131.21..|211311111.|.33113.21.|bbbbbbbbbb|cccccccccc|..........',
  hide: '.1......1.|1111..1111|.11111111.|..133112..|..131112..|..111112..|..111122..|.11111122.|1112..2221|.1......1.',
  block: '..........|...333333.|..33333321|.333333211|1111112211|1111112211|1111112211|111111221.|11111122..|..........',
};

const cache = new Map<string, string>();

/** Picture of a dish as a data URL, 10 by 10 pixels like the crops. */
export function dishIcon(r: Recipe): string {
  let url = cache.get(r.id);
  if (!url) {
    const { el, ctx } = canvas(10, 10);
    const colors: Record<string, string> = {
      1: r.color, 2: shade(r.color, 0.7), 3: shade(r.color, 1.15), w: '#ffffff', v: '#dfe6ea', W: '#9aa4ad',
      b: '#8a5a35', c: '#e6b05c', C: '#a8702c', g: '#74b544', G: '#3f822f', s: '#b9c3c9', y: '#f2c230',
    };
    SHAPES[r.shape].split('|').forEach((row, y) => [...row].forEach((k, x) => k in colors && rect(ctx, x, y, 1, 1, colors[k])));
    cache.set(r.id, url = el.toDataURL());
  }
  return url;
}

function flames(c: Ctx, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const up = i % 2 ? 5 : 3;
    rect(c, x + i * 3, y - up, 3, up, '#f07a1c');
    rect(c, x + i * 3 + 1, y - up + 2, 1, up - 2, '#ffd84a');
  }
}

/** Everything stands on the line y = 30. `on` is how it looks while working. */
const STATION: Record<StationId, (c: Ctx, on: boolean) => void> = {
  mill(c, on) {
    rect(c, 5, 20, 30, 10, '#8d948b');
    rect(c, 5, 20, 30, 2, '#c3c8c0');
    rect(c, 5, 28, 30, 2, '#6a7068');
    rect(c, 9, 12, 22, 8, '#aab0a7');
    rect(c, 9, 12, 22, 2, '#d5dad2');
    for (let x = 12; x < 31; x += 5) rect(c, x, 14, 1, 6, '#7d847b');
    rect(c, 15, 6, 10, 6, '#8a5a35');
    rect(c, 13, 4, 14, 3, '#a8713f');
    if (on) rect(c, 15, 3, 10, 2, '#f7d038');
    const x = on ? 6 : 31;
    rect(c, x, 5, 3, 10, '#c99560');
    rect(c, x, 3, 3, 3, '#6b4226');
    if (on) [[2, 26], [35, 27], [1, 29], [36, 29], [33, 28]].forEach(([a, b]) => rect(c, a, b, 3, 1, '#fff4e0'));
  },
  oven(c, on) {
    for (let j = 0; j < 26; j++) {
      const w = Math.round(17 * Math.sqrt(1 - Math.max(0, (13 - j) / 14) ** 2));
      rect(c, 20 - w, 4 + j, w * 2, 1, j % 4 === 3 ? '#8c4a35' : '#b9654a');
    }
    for (let j = 8; j < 30; j += 4) for (let x = (j % 8 ? 7 : 11); x < 36; x += 8) rect(c, x, j, 1, 3, '#8c4a35');
    rect(c, 25, 0, 5, 8, '#8c4a35');
    rect(c, 24, 0, 7, 2, '#d08a70');
    rect(c, 12, 15, 16, 13, '#d9b9a0');
    rect(c, 14, 13, 12, 3, '#d9b9a0');
    rect(c, 14, 16, 12, 12, on ? '#5a1f10' : '#2b190f');
    if (on) flames(c, 14, 28, 4);
    rect(c, 3, 28, 34, 2, '#6d4c3a');
  },
  pot(c, on) {
    rect(c, 6, 27, 28, 3, '#4a5058');
    if (on) flames(c, 9, 28, 7);
    rect(c, 7, 11, 26, 13, '#5a636c');
    rect(c, 9, 24, 22, 1, '#3c434a');
    rect(c, 9, 12, 3, 10, '#8b96a0');
    rect(c, 3, 14, 4, 3, '#3c434a');
    rect(c, 33, 14, 4, 3, '#3c434a');
    const y = on ? 6 : 8;
    rect(c, 6, y, 28, 3, '#7d8893');
    rect(c, 9, y - 2, 22, 2, '#99a4ae');
    rect(c, 18, y - 4, 4, 2, '#3c434a');
    if (on) { rect(c, 8, 9, 24, 2, '#f0a050'); rect(c, 12, 0, 1, 4, '#e8eef0'); rect(c, 27, 1, 1, 3, '#e8eef0'); }
  },
  board(c, on) {
    rect(c, 3, 22, 34, 8, '#8a5a35');
    rect(c, 3, 18, 34, 7, '#dba970');
    rect(c, 3, 18, 34, 1, '#f0c898');
    for (const j of [20, 23]) rect(c, 6, j, 26, 1, '#c99560');
    for (let i = 0; i < 4; i++) { rect(c, 7 + i * 4, 15, 3, 4, '#f0801f'); rect(c, 7 + i * 4, 15, 1, 3, '#ffb066'); }
    rect(c, 5, 13, 3, 3, '#5fae3c');
    const y = on ? 8 : 2;
    rect(c, 22, y, 4, 11, '#d5dde2');
    rect(c, 22, y, 1, 11, '#ffffff');
    rect(c, 26, y + 1, 9, 3, '#4a2c1a');
  },
  skillet(c, on) {
    rect(c, 4, 26, 32, 4, '#4a5058');
    if (on) flames(c, 6, 27, 6);
    rect(c, 3, 17, 24, 5, '#3c434a');
    rect(c, 5, 22, 20, 1, '#2b3036');
    rect(c, 3, 16, 24, 2, '#6d766f');
    rect(c, 27, 17, 12, 3, '#6b4226');
    [['#f0801f', 6], ['#7cc444', 11], ['#e9b93c', 16], ['#e23b2a', 21]].forEach(([col, x], i) => rect(c, x as number, on ? 8 + (i % 2) * 4 : 14, 4, 3, col as string));
  },
  jar(c, on) {
    [[4, '#e8344a', 20], [21, '#6f9f3c', 16]].forEach(([x, col, height]) => {
      const a = x as number, h = height as number, y = 30 - h;
      rect(c, a, y, 15, h, '#e4eef1');
      rect(c, a + 1, y + (on ? 7 : 3), 13, h - (on ? 8 : 4), col as string);
      rect(c, a + 2, y + 2, 2, h - 4, '#ffffff');
      rect(c, a + 11, y + 6, 3, h - 7, shade(col as string, 0.75));
      if (!on) { rect(c, a - 1, y - 3, 17, 4, '#c98f3a'); rect(c, a - 1, y - 3, 17, 1, '#f0c878'); }
    });
    if (on) for (const [x, y] of [[8, 5], [13, 2], [25, 8], [31, 5]]) rect(c, x, y, 2, 2, '#e8344a');
  },
  churn(c, on) {
    for (let j = 0; j < 20; j++) { const w = 9 + (j >> 2); rect(c, 20 - w, 10 + j, w * 2, 1, '#b98049'); rect(c, 20 - w, 10 + j, 4, 1, '#dba970'); rect(c, 20 + w - 4, 10 + j, 4, 1, '#8a5a35'); }
    for (const [y, w] of [[13, 10], [25, 13]]) rect(c, 20 - w, y, w * 2, 2, '#6d766f');
    rect(c, 10, 8, 20, 3, '#8a5a35');
    rect(c, 19, on ? 3 : 0, 2, 9, '#c99560');
    rect(c, 16, on ? 3 : 0, 8, 2, '#dba970');
    if (on) for (const [x, y] of [[8, 6], [31, 5], [12, 3], [28, 7]]) rect(c, x, y, 2, 2, '#f7f1e6');
  },
  press(c, on) {
    rect(c, 4, 27, 32, 3, '#8a5a35');
    rect(c, 7, 2, 3, 26, '#a8713f');
    rect(c, 30, 2, 3, 26, '#a8713f');
    rect(c, 5, 2, 30, 4, '#c99560');
    const y = on ? 14 : 10;
    rect(c, 19, 0, 3, y, '#6d766f');
    rect(c, 14, on ? 1 : 0, 13, 2, '#8d969f');
    rect(c, 11, y, 18, 3, '#8a5a35');
    rect(c, 11, y + 3, 18, 27 - y - 3, '#f2c230');
    rect(c, 11, y + 3, 18, 2, '#ffe07a');
    for (const [a, b] of [[14, 20], [21, 22], [25, 19]]) rect(c, a, b, 2, 2, '#d49b1c');
    if (on) { rect(c, 9, 25, 22, 2, '#f7f1e6'); rect(c, 33, 23, 2, 4, '#f7f1e6'); }
  },
  smoker(c, on) {
    rect(c, 7, 6, 26, 24, '#8a5a35');
    for (let x = 7; x < 33; x += 5) rect(c, x, 6, 1, 24, '#6b4226');
    for (let j = 0; j < 6; j++) rect(c, 9 - j, 1 + j, 22 + j * 2, 1, j < 3 ? '#7d8893' : '#5a636c');
    rect(c, 11, 9, 18, 13, '#2b190f');
    for (const [x, col] of [[13, '#d08a3c'], [18, '#e8724a'], [23, '#d08a3c']] as const) { rect(c, x + 1, 9, 1, 2, '#c4ccd2'); rect(c, x, 11, 3, 7, col); rect(c, x, 11, 1, 7, shade(col, 1.2)); rect(c, x - 1, 18, 5, 1, col); }
    rect(c, 11, 24, 18, 5, '#3a2314');
    if (on) { flames(c, 13, 29, 5); for (const [x, y] of [[4, 4], [35, 2], [33, 8], [2, 10]]) rect(c, x, y, 3, 2, '#e8eef0'); }
  },
  bench(c, on) {
    rect(c, 3, 19, 34, 4, '#c99560');
    rect(c, 3, 19, 34, 1, '#e0b27a');
    for (const x of [5, 32]) rect(c, x, 23, 3, 7, '#8a5a35');
    rect(c, 8, 9, 3, 10, '#6d766f'); rect(c, 8, 9, 9, 2, '#8d969f');
    // a feather hook in the vice
    const y = on ? 6 : 9;
    rect(c, 17, y, 6, 3, '#f07a1c'); rect(c, 23, y - 3, 3, 4, '#fff4e0'); rect(c, 25, y - 5, 3, 4, '#d9d4cc'); rect(c, 18, y + 3, 1, 4, '#4a5058'); rect(c, 18, y + 6, 4, 1, '#4a5058');
    rect(c, 26, 13, 7, 6, '#b3261e'); rect(c, 26, 15, 7, 2, '#d8553a');
    if (on) for (const [a, b] of [[14, 4], [29, 6], [31, 2]]) rect(c, a, b, 2, 2, '#ffd84a');
  },
  tannery(c, on) {
    rect(c, 4, 2, 3, 28, '#8a5a35');
    rect(c, 33, 2, 3, 28, '#8a5a35');
    rect(c, 2, 4, 36, 3, '#a8713f');
    rect(c, 2, 25, 36, 3, '#a8713f');
    const col = on ? '#a9683a' : '#d8b48c';
    rect(c, 11, 9, 18, 14, col);
    for (const [x, y] of [[9, 8], [28, 8], [9, 21], [28, 21]]) rect(c, x, y, 3, 3, col);
    rect(c, 11, 9, 18, 1, shade(col, 1.15));
    rect(c, 11, 21, 18, 2, shade(col, 0.8));
    for (const [x, y] of [[8, 7], [31, 7], [8, 23], [31, 23]]) rect(c, x, y, 1, 2, '#fff4e0');
    if (on) { rect(c, 16, 12, 9, 5, '#8a5a35'); rect(c, 17, 11, 7, 1, '#c99560'); }
  },
  grinder(c, on) {
    rect(c, 6, 24, 28, 6, '#8a5a35');
    rect(c, 6, 24, 28, 1, '#c99560');
    for (let j = 0; j < 8; j++) rect(c, 9 + j, 6 + j, 22 - j * 2, 1, '#8d969f');
    rect(c, 8, 4, 24, 2, '#c4ccd2');
    rect(c, 15, 14, 10, 8, '#6d766f');
    rect(c, 15, 14, 3, 8, '#9aa4ad');
    rect(c, 25, on ? 12 : 17, 8, 2, '#4a5058');
    rect(c, 31, on ? 9 : 17, 3, 5, '#b3261e');
    for (const x of [12, 18, 24]) { rect(c, x, on ? 3 : 1, 5, 2, '#e8dfca'); rect(c, x - 1, on ? 2 : 0, 2, 2, '#fff4e0'); }
    if (on) { rect(c, 18, 22, 4, 4, '#f0e9d8'); rect(c, 14, 26, 12, 2, '#f0e9d8'); }
  },
};

export function stationImage(id: StationId, on = false): string {
  const key = `${id}${on}`;
  let url = cache.get(key);
  if (!url) {
    const { el, ctx } = canvas(40, 31);
    STATION[id](ctx, on);
    cache.set(key, url = el.toDataURL());
  }
  return url;
}
