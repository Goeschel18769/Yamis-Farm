import type { SiteJob } from '../core/balance';
import { crop, isCropId, type Crop, type IconShape } from '../core/crops';
import { isFishId } from '../core/fish';
import type { GearId } from '../core/gear';
import { good, isRawId, type Good, type GoodShape } from '../core/goods';
import { isMaterialId, type MaterialId } from '../core/materials';
import { isFree, recipe } from '../core/recipes';
import type { Season } from '../core/seasons';
import type { WeatherId } from '../core/weather';
import { dishIcon } from './kitchen';
import { canvas, rect, shade } from './pixel';
import { METAL } from './tools';

// 1 = main colour, 2 = shadow, 3 = highlight, g/G = leaf green
const SHAPES: Record<IconShape, string> = {
  grain: '....11....|...1311...|..2.11.1..|..13.131..|...1311...|..2.11.1..|..13.131..|...1g1....|....g.....|....g.....',
  cob: '....131...|...13131..|...31213..|...12121..|.g.31213.g|.gg12121gg|.Ggg121ggG|..Ggg2gG..|...GggG...|....GG....',
  root: '...g.gg...|..gGgg.g..|...gGgg...|...1331...|..131112..|..111112..|...1312...|...1112...|....12....|....2.....',
  round: '....gg....|..gGgGg...|..113111..|.13311112.|.13111112.|.11111112.|.11111122.|..111122..|...2222...|..........',
  leaf: '...1331...|..131131..|.13112131.|.31121113.|1113213112|1131121312|.11213112.|.21121122.|..222222..|...2332...',
  long: '........g.|.......gG.|......11..|.....1312.|....13112.|...131112.|..131112..|.131112...|.11122....|..22......',
  berry: '.....gG...|...ggGg...|..13.13...|.1112112..|.11213112.|..1311112.|..1112132.|...131112.|....1122..|.....2....',
  gourd: '....gG....|.....G....|..111311..|.12131121.|1213112112|1213112112|1213112112|.12111121.|..221122..|..........',
  herb: '....1.....|...131.1..|.1..2.131.|131.2..2..|.12.2.2...|...22.2.1.|.1..222131|131.22..1.|.1222.....|....2.....',
  flower: '..1.11.1..|.11311311.|..1222211.|.13222231.|.11222211.|..1222211.|.11311311.|..1.gG.1..|....gG....|..gggG....',
};

const GOODS: Record<GoodShape, string> = {
  fish: '..........|...22.....|..2222..2.|.211112.21|21k1111211|2111111211|.331111221|..3333..21|...22...2.|..........',
  long: '..........|..........|.2222.....|2k13122...|2111111122|.333111112|...3331122|......3312|........22|..........',
  squid: '.......22.|.....21132|....211132|...2111112|..21111112|..2k1112..|.1.1122...|1.1.12....|.1.1.1....|1...1.....',
  claws: '.11..11...|1..11..1..|11.11.11..|.1.kk.1...|..1111....|.211112.2.|..1331..22|.2111122..|....11222.|.....2222.',
  lure: '......ss..|.....s..s.|........s.|.w.....s..|.ww...s...|.w11.s....|..3111....|...1111...|....2222..|......2...',
  egg: '..........|...1111...|..133111..|..131111..|.13111112.|.11111112.|.11111122.|..111122..|...2222...|..........',
  milk: '...kkkk...|...bbbb...|...ssss...|..s1111s..|.s111111s.|.s131112s.|.s131112s.|.s111122s.|.s111122s.|..ssssss..',
  wool: '...11.11..|..1331331.|.113311331|.133113311|1331133112|1311331122|.112311322|.121132112|..1221122.|...22.22..',
  truffle: '..........|...1112...|..131121..|.11121112.|.12111212.|.11131112.|.11211122.|..111212..|...2222...|..........',
  honey: '..bbbbbb..|..cccccc..|..s1111s..|.s131111s.|.s131112s.|.s131112s.|.s131112s.|.s111122s.|.s111122s.|..ssssss..',
  meat: '..........|..2222....|.2111122..|2133111122|21w3111112|211ww11112|2111111122|.22111122.|...2222...|..........',
  drumstick: '......ww..|.....wwww.|.....wwW..|...22wW...|..211W2...|.2131112..|2131111112|2111111122|.21111122.|..222222..',
  hide: '.1......1.|1111..1111|.11111111.|..133112..|..131112..|..111112..|..111122..|.11111122.|1112..2221|.1......1.',
  feather: '.......11.|......1131|.....11331|....113321|...1133211|..11332111|..1332111.|..132111..|..2211....|.2........',
  bone: '.......11.|......1131|......1311|.....1321.|....1321..|...1321...|..1321....|.113......|.1311.....|.11.......',
  organ: '..........|..111111..|.13311112.|1331111122|1311111122|1111111222|.111112222|...1112222|.....22222|......222.',
  leather: '..........|..111111..|.13333331.|1322222131|1321112131|1321212131|1321222131|1322111131|.13333331.|..111111..',
  leaves: '...22.....|..2312....|..23112...|..231122..|.2231112..|231221122.|2311221122|.2112.2112|..21w..212|...www..2.',
  berry: '....GG....|...GGGG...|..231312..|.23131312.|.21313132.|.23131312.|..213132..|..231312..|...2132...|....22....',
  berries: '.....GG...|...GGG....|..2222....|.233112...|.2311122..|.21112332.|..22223112|....231112|....211122|.....2222.',
  nut: '....22....|...2332...|..231112..|.23111112.|.23111112.|.21111112.|.2wwwwww2.|..2xxxx2..|...2222...|..........',
  spiky: '.1..1..1..|..1.11.1..|.1122221..|11244442.1|.24434442.|12443444211|.24444442.|1.244442.1|..122221..|.1..1..1..',
  cone: '...2222...|..212121..|.21312121.|.12131212.|.21213121.|.12121212.|..212121..|..121212..|...2121...|....22....',
  morel: '...2222...|..231312..|.23121312.|.21312132.|.23121312.|.21312122.|..222222..|...wwwx...|...wwwx...|..wwwwxx..',
  funnel: '.22..22.2.|2332233232|2311111132|.21111112.|..2w1w12..|..2w1w12..|...2w12...|...2112...|...2112...|...2222...',
  mushroom: '..........|...2222...|..231132..|.23113112.|2311111112|2222222222|...wwx....|...wwx....|...wwxx...|..........',
  bunch: '..........|..2222222.|.23331332.|2313313132|2133113312|.22313322.|...2G22...|....G.....|...GG.....|..........',
  meal: '...cc.c...|...ccc....|....bb....|..c1111c..|.c111111c.|.c133111c.|.c131112c.|.c111122c.|.cc1122cc.|..cccccc..',
};

const LOG = '......222.|....221112|..22111412|.211411112|2332111122|2353211422|235532122.|23553222..|.2332.....|..22......', PILE = '..........|....33....|...3113...|..311g13..|.31131112.|.31111g12.|3g13111122|3111111222|2222222222|..........';
const LUMP = '..........|...2222...|..233112..|.23311112.|2331111122|2311111122|2111111222|.21112222.|..222222..|..........', ORE = '..........|...2222...|..231kk2..|.231kKk12.|2k1111kk12|kKk11kKk12|2k1111k122|.21112222.|..222222..|..........';
const tone = (c: string, more: Record<string, string> = {}): Record<string, string> => ({ 1: c, 2: shade(c, 0.55), 3: shade(c, 1.22), ...more });
const MATERIAL: Record<MaterialId, [shape: string, colors: Record<string, string>]> = {
  log: [LOG, { 1: '#f0ecdf', 2: '#5f584a', 3: '#eec98f', 4: '#6a6458', 5: '#b9824a' }],
  plank: ['........22|......2231|....223112|..22311223|2231122311|3112231122|122311222.|2311222...|1222......|22........', { 1: '#dba970', 2: '#7a5532', 3: '#fbd9a4' }],
  hardwood: [LOG, { 1: '#8a5a35', 2: '#3f2716', 3: '#d99a5a', 4: '#5f3b22', 5: '#8f5226' }],
  beam: ['......2222|....223332|..22333122|2233311221|3331122112|2211221122|21122112..|2112112...|.21122....|..22......', tone('#a8713f')],
  resin: ['....2.....|...212....|...212....|..21112...|..21112...|.2131112..|.2311112..|.2311112..|..21112...|...222....', tone('#f0a020')],
  stone: [LUMP, { 1: '#a9aea8', 2: '#5d625c', 3: '#e2e6df' }],
  clay: ['..........|..........|...2222...|..233112..|.23311112.|2311111112|2111211122|2111111122|.22222222.|..........', tone('#c98a6a')],
  brick: ['..........|2222222222|2331221112|2111221112|2222222222|2112211122|2112211122|2222222222|..........|..........', tone('#c8603f')],
  sand: [PILE, tone('#e8cc8a', { g: '#fff0c4' })],
  glass: ['.22222222.|2333111112|2331111132|2311111332|2111113312|2111133112|2111331112|2113311112|2133111112|.22222222.', tone('#bfe8f0')],
  coal: [LUMP, { 1: '#4a4a52', 2: '#1c1c22', 3: '#8d8d9a' }],
  'copper-ore': [ORE, tone('#a9aea8', { k: '#d8763a', K: '#ffb07a' })],
  nails: ['..........|.2222.....|.2332.2222|..21..2332|..21...21.|..21...21.|..21...21.|..2....21.|.......2..|..........', tone('#d8894f')],
  'iron-ore': [ORE, tone('#a9aea8', { k: '#8a4a3a', K: '#e0b8a0' })],
  fittings: ['..22..22..|.23122312.|2231111222|.211..112.|2211..1122|2211..1122|.211..112.|2231111222|.21122112.|..22..22..', tone('#9aa4ad')],
  'gold-ore': [ORE, tone('#a9aea8', { k: '#f0b020', K: '#fff0a8' })],
  'gold-bar': ['..........|..........|...222222.|..23333312|.233333112|2222222112|2311112122|231111222.|222222....|..........', tone('#f7c93a', { 2: '#a8681a' })],
  crystal: ['....2.....|...232....|...2312.2.|.2.2312232|2322312312|2312312312|2312312122|.212312.2.|..222222..|..........', tone('#8fd8ea')],
  compost: [PILE, { 1: '#7a4b2c', 2: '#43281a', 3: '#a9743f', g: '#8fce4e' }],
};

// What turns up below ground, 12 by 12 pixels. Fossils lie in a slab of rock.
const FIND_SHAPE: Record<string, [shape: string, colors: Record<string, string>]> = {
  'rusty-key': ['............|...2222.....|..231132....|..21..12....|..21..12....|..231132....|...2112.....|....21......|....2112....|....21......|....21112...|....2222....', tone('#b8653a')],
  'fern-leaf': ['...RRRRRR...|.RRhhhrrrRR.|Rhhrrrr1rrrR|Rhr1rr11r1rR|Rhr11r111rrR|Rr1r1111r1rR|Rr111r1111rR|Rrr1111rrrrR|Rrrr1r111rrR|Rrrr1111rrrR|.RRr1rrrrRR.|...RRRRRR...', {}],
  'snail-shell': ['...RRRRRR...|.RRhhhrrrRR.|Rhh11111rrrR|Rh1122211rrR|Rr1211121rrR|Rr1212221rrR|Rr1212121rrR|Rr1211221rrR|Rr112222111R|Rrr11111111R|.RRrrrrrrRR.|...RRRRRR...', {}],
  'old-lamp': ['....2222....|...2....2...|...2....2...|..22222222..|..23333312..|...2yYYy2...|...2yYYy2...|...2yYYy2...|...2yyyy2...|..22222222..|..23331112..|..22222222..', tone('#7f8a94', { y: '#ffb52e', Y: '#fff0a8' })],
  trilobite: ['...RRRRRR...|.RRr1111rRR.|Rhr111111rrR|Rh1R1221R1rR|Rr11122111rR|R1r222222r1R|Rr11122111rR|R1r222222r1R|Rrr112211rrR|Rrrr2222rrrR|.RRrr11rrRR.|...RRRRRR...', {}],
  'fish-bones': ['...RRRRRR...|.RRhhhrrrRR.|Rhhrrrrrrr1R|R111r1r1r11R|R12111r1r1rR|R111111111rR|R11111r1r1rR|R111r1r1r11R|Rrrrrrrrrr1R|Rrrrrrrrrrrr|.RRrrrrrrRR.|...RRRRRR...', {}],
  'pocket-watch': ['....2222....|....2..2....|.....22.....|..22333322..|.233wwww332.|.23wwkwww32.|.23wwkwww32.|.23wwkkkw32.|.23wwwwww32.|.213wwww312.|..22111122..|....2222....', tone('#f0b83a', { 2: '#8a5a1a', w: '#fff8e4', k: '#2b190f' })],
  dragonfly: ['...RRRRRR...|.RRhr11rrRR.|R11rr11rr11R|R1111111111R|Rrr111111rrR|R1111111111R|R11rr11rr11R|Rrrrr11rrrrR|Rrrrr11rrrrR|Rrrrr1rrrrrR|.RRrr1rrrRR.|...RRRRRR...', {}],
  'raptor-claw': ['...RRRRRR...|.RRhhhrrrRR.|Rhh11111rrrR|Rh1111111rrR|Rr1112211rrR|Rr112rr111rR|Rr11rrr211rR|Rrr1rrrr11rR|Rrrrrrrr11rR|Rrrrrrr11rrR|.RRrrrr1rRR.|...RRRRRR...', {}],
  compass: ['.....22.....|...222222...|..23333312..|.23wwwwww12.|.23wwrwww12.|.23wwrrww12.|.23wwkrww12.|.23wwkkww12.|.23wwwkww12.|.21wwwwww12.|..21111112..|...222222...', tone('#c98f3a', { 2: '#6b4226', w: '#fff8e4', r: '#d8302a', k: '#4d5560' })],
  'dinosaur-egg': ['.....22.....|....2332....|...233112...|..23311412..|..23141112..|.2331111112.|.2311411142.|.2114411112.|.2111111412.|..21114122..|..RR2222RR..|.RrrrrrrrrR.', { 1: '#c9d8b8', 2: '#5f6b50', 3: '#eef6e0', 4: '#7f9a66' }],
  'lost-crown': ['............|.2....22...2|232..2332.23|212..2112.21|2112211122112|211111111112|231r11r11r12|211111111112|222222222222|213131313112|222222222222|............', tone('#f7c93a', { 2: '#a8681a', r: '#d8302a' })],
};
const SLAB = { r: '#b5a184', R: '#66573f', h: '#d2c2a4', 1: '#fff6e2', 2: '#8a765a' };
const TOOL = {
  axe: '.22..b4...|2312.b4...|23112b42..|23111b412.|23112b42..|2312.b4...|.22..b4...|.....b4...|.....b4...|.....44...',
  pickaxe: '...2222...|.22333322.|2311b41132|212.b4.212|22..b4..22|2...b4...2|....b4....|....b4....|....b4....|....44....',
  hammer: '.22222222.|2333333112|2311111112|2111111122|.222b4222.|....b4....|....b4....|....b4....|....b4....|....44....',
  saw: '........44|.......4bb|......4bb4|.22222b4..|2333312b4.|.233111224|..23111122|...2321112|....2.2112|......2.22',
  can: '..........|...2222...|..2....2..|2.222222..|332333122.|.232311122|..2211112.|...211112.|...211122.|...222222.',
  rod: '........b.|.......b.s|......b..s|.....b...s|....b....s|..2b2....s|.2312....w|.2112...ww|.b22.....r|bb........',
};
export type ToolPicture = keyof typeof TOOL;
const DROP = '....2.....|...232....|...212....|..23112...|..23112...|.2311112..|.2311112..|.2111112..|..21112...|...222....';
const LANTERN = '...2222...|..2....2..|..222222..|..21yy12..|..2yYYy2..|..2yYYy2..|..21yy12..|..222222..|.22222222.|..........';

const COIN = '..222222..|.21111112.|2133111112|2131221112|2111221112|2111221112|2111221112|2111111112|.21111112.|..222222..';
const SHOVEL = '.......22.|......2112|.......212|......212.|.....212..|.33.212...|333321....|33333.....|.3333.....|..33......';

const CLOCK = '..222222..|.23331112.|2333111112|2331211112|2311211112|2111222112|2111111112|2111111112|.21111112.|..222222..';
const LAND = '..........|..g....g..|.gGg..gGg.|..........|1111111111|1222222221|1333333331|1222222221|1333333331|1111111111';
const BOOK = '..........|1111..1111|1332112331|1322112231|1332112331|1322112231|1332112331|1111111111|.22222222.|..........';
const BUILDER = '..33333...|.3333333..|.33333333.|....11....|....11....|....11....|....11....|....11....|....11....|....22....';

const STAR = '....11....|....11....|...1331...|1111331112|.13333312.|..133312..|..133312..|.13311212.|.112..212.|..........';
const HEART = '..........|.222..222.|2331221112|2311111112|2311111112|2111111112|.21111112.|..211112..|...2112...|....22....';
const WHISTLE = '......22..|.....2..2.|..22222222|.233333331|2331111112|2311221222|231122112.|211111112.|.2111112..|..22222...';
const BRISTLE = '..........|..222222..|.25555552.|2554444442|2444444442|2222222222|.31313131.|.31313131.|.13131313.|..........';
const CLOUD = '...2222...|..233112..|.23111122.|2311111112|2111111112|.22222222.';
const HAT = '..111111..|.13333312.|1333333312|1333313312|.13131312.|..133312..|..133312..|..222222..|..133312..|..........';
const ANY = '...2222...|..2....2..|.......2..|......2...|.....2....|....2.....|....2.....|..........|....2.....|..........';

const PLACE = '1111111111|1........1|1........1|1...22...1|1...22...1|1.222222.1|1.222222.1|1...22...1|1...22...1|1111111111';

const SEASON = [
  '...11.....|..1331....|..1331.11.|.11331331.|133322331.|133322331.|.11331331.|..1331.11.|..1331....|...11.....',
  '....2.....|.2..2..2..|..1111....|.133111...|2131111.22|.11111122.|.1111112..|..111122..|.2..2..2..|....2.....',
  '.......11.|.....1131.|...113121.|..1311211.|.13112111.|.1121112..|.121111...|.21122....|.2........|2.........',
  '....1.....|.1..1..1..|..1.1.1...|...131....|1113331111|...131....|..1.1.1...|.1..1..1..|....1.....|..........',
];
const NOTE = '.22222222.|.21111112.|.21133112.|.21111112.|.21333312.|.21111112.|.21333112.|.21111112.|.22222222.|..........';
const GEM = '..........|..222222..|.23311112.|2331111112|2222222222|.21331142.|..213142..|...2342...|....22....|..........';
const SPEAKER = ['....11....|...111..1.|.11111...1|.11111.1.1|.11111.1.1|.11111.1.1|.11111.1.1|.11111...1|...111..1.|....11....', '....11....|...111....|.11111....|.111112..2|.11111.22.|.11111.22.|.111112..2|.11111....|...111....|....11....'];
const MENU = '..........|.11111111.|.11111111.|..........|.11111111.|.11111111.|..........|.11111111.|.11111111.|..........';
const LUNCH = '...2222...|..2....2..|.2..r3r..2|.2r3r3r3.2|2r3r3r3r32|2222222222|1212121212|2121212121|1212121212|.22222222.';
const CHECK = '..........|........1.|.......111|......111.|.1...111..|111.111...|.11111....|..111.....|...1......|..........';
const PRESENT = '..33..33..|.3..33..3.|..333333..|1111331111|1111331111|2222332222|.11133111.|.11133111.|.11133111.|.22233222.';

function paint(shape: string, colors: Record<string, string>): HTMLCanvasElement {
  const rows = shape.split('|'), { el, ctx } = canvas(rows[0].length, rows.length);
  rows.forEach((row, y) => [...row].forEach((k, x) => k in colors && rect(ctx, x, y, 1, 1, colors[k])));
  return el;
}
const draw = (shape: string, colors: Record<string, string>): string => paint(shape, colors).toDataURL();

const cache = new Map<string, string>();

const cropColors = (c: Crop): Record<string, string> => ({ 1: c.color, 2: shade(c.color, 0.66), 3: shade(c.color, 1.22), g: '#5fae3c', G: '#377a2b' });

/** A thought bubble of a hungry animal, with the crop it dreams of. */
export function bubble(id: string): HTMLCanvasElement {
  const { el, ctx } = canvas(18, 19);
  for (const [x, y, w, h, col] of [[2, 0, 14, 14, '#3a2314'], [1, 1, 16, 12, '#3a2314'], [0, 2, 18, 10, '#3a2314'], [2, 1, 14, 12, '#ffffff'], [1, 2, 16, 10, '#ffffff'], [2, 14, 4, 3, '#3a2314'], [3, 14, 2, 2, '#ffffff'], [1, 17, 2, 2, '#3a2314']] as const) rect(ctx, x, y, w, h, col);
  const c = crop(id);
  ctx.drawImage(paint(SHAPES[c.icon], cropColors(c)), 4, 2);
  return el;
}

/** Icon of a crop as a data URL, 10 by 10 pixels. */
export function cropIcon(c: Crop): string {
  let url = cache.get(c.id);
  if (!url) {
    url = draw(SHAPES[c.icon], cropColors(c));
    cache.set(c.id, url);
  }
  return url;
}

/** What grows in the woods has darker edges, and here and there a second colour. */
const WILD: Record<string, Record<string, string>> = { elderflower: { 1: '#efe8c8', 2: '#8f9a5a', 3: '#ffffff', g: '#5fae3c' }, chanterelle: { w: '#ffd77a', 2: '#a8681a' }, hazelnut: { w: '#e3c08a', x: '#c89a5a' }, chestnut: { 2: '#6f8a30', 3: '#d89a6a', 4: '#8a5a35' }, morel: { 2: '#6b4a2a' } };

export function goodIcon(g: Good): string {
  let url = cache.get(g.id);
  if (!url) {
    url = draw(GOODS[g.shape], g.wild ? { 1: g.color, 2: shade(g.color, 0.55), 3: shade(g.color, 1.22), w: '#f0dfb8', x: '#c3a878', G: '#4c9137', ...WILD[g.id] } : { 1: g.color, 2: shade(g.color, 0.72), 3: shade(g.color, 1.18), b: '#8a5a35', k: isFishId(g.id) ? '#1c1410' : '#6d766f', s: '#9aa4ad', c: '#c98f3a', w: '#fff4e0', W: '#d9c9a8' });
    cache.set(g.id, url);
  }
  return url;
}

export function materialIcon(id: MaterialId): string {
  let url = cache.get(id);
  if (!url) cache.set(id, url = draw(...MATERIAL[id]));
  return url;
}

/** Icon of anything that can lie in the silo, the barn or the yard, or a question mark for a free choice. */
export const itemIcon = (id: string): string => (isMaterialId(id) ? materialIcon(id) : isFree(id) ? draw(ANY, { 2: '#8a5a35' }) : isCropId(id) ? cropIcon(crop(id)) : isRawId(id) ? goodIcon(good(id)) : dishIcon(recipe(id)));

export const starIcon = (on = true): string => draw(STAR, on ? { 1: '#d08a10', 2: '#a8681a', 3: '#ffd84a' } : { 1: '#c9ab78', 2: '#c9ab78', 3: '#e6cf9f' });
export const hatIcon = (): string => draw(HAT, { 1: '#8d969f', 2: '#6d766f', 3: '#ffffff' });
export const coinIcon = (): string => draw(COIN, { 1: '#f7c93a', 2: '#a8681a', 3: '#fff0a8' });
export const shovelIcon = (): string => draw(SHOVEL, { 1: '#c99560', 2: '#5a3420', 3: '#9aa4ad' });
export const clockIcon = (): string => draw(CLOCK, { 1: '#fff4d6', 2: '#3a2314', 3: '#ffffff' });
export const placeIcon = (): string => draw(PLACE, { 1: '#8a5a35', 2: '#f07a1c' });
export const landIcon = (): string => draw(LAND, { 1: '#5b8a35', 2: '#7a4b2c', 3: '#8f5b38', g: '#8fce4e', G: '#5fae3c' });
export const bookIcon = (): string => draw(BOOK, { 1: '#7a4b2c', 2: '#dcbf8b', 3: '#fff4d6' });
export const seasonIcon = (s: Season): string => draw(SEASON[s], [{ 1: '#e08fb2', 2: '#ffd84a', 3: '#f8bcd3' }, { 1: '#ffc52e', 2: '#e07a10', 3: '#fff0a8' }, { 1: '#dc7a2c', 2: '#8a3f1c', 3: '#f3a640' }, { 1: '#4d8fc4', 3: '#a9d8f0' }][s]);
/** A full heart, half of one, or an empty place for one. */
export const heartIcon = (halves = 2): string => draw(halves === 1 ? HEART.split('|').map((row) => row.slice(0, 5) + row.slice(5).replace(/[13]/g, '4').replace(/2/g, '5')).join('|') : HEART, halves ? { 1: '#e0402f', 2: '#8f1f1a', 3: '#ff9a86', 4: '#e6cf9f', 5: '#c9ab78' } : { 1: '#e6cf9f', 2: '#c9ab78', 3: '#e6cf9f' });
export const whistleIcon = (): string => draw(WHISTLE, { 1: '#f0b52a', 2: '#7a4a12', 3: '#ffe9a0' });
export const bristleIcon = (): string => draw(BRISTLE, { 1: '#e8d8b0', 2: '#5a3420', 3: '#b99a62', 4: '#a8713f', 5: '#dba970' });
/** What the sky looks like. */
export const weatherIcon = (id: WeatherId): string => draw(...SKY[id]);
const PALE = { 1: '#e4ecf2', 2: '#6f8296', 3: '#ffffff' };
const SKY: Record<WeatherId, [shape: string, colors: Record<string, string>]> = {
  sun: [SEASON[1], { 1: '#ffc52e', 2: '#e07a10', 3: '#fff0a8' }],
  rain: [`${CLOUD}|..4..4..4.|.4..4..4..|....4..4..|..4..4....`, { 1: '#a9bccb', 2: '#4f6479', 3: '#dbe7ef', 4: '#2f8fd0' }],
  fog: [`${CLOUD}|..........|.44444444.|..........|..4444444.`, { ...PALE, 4: '#8ea3b5' }],
  storm: [`${CLOUD.slice(0, -10)}.22255222.|...55.....|..55555...|....55....|...5......`, { 1: '#77839a', 2: '#39435a', 3: '#a9b4c8', 5: '#f7b51f' }],
  heat: ['..2.22.2..|...1111...|.21333312.|.21333312.|...1111...|..........|.4..4..4..|4..4..4...|.4..4..4..|4..4..4...', { 1: '#f07a1c', 2: '#d8402f', 3: '#ffc52e', 4: '#e0641c' }],
  snow: [`${CLOUD}|..4...4...|....4...4.|..4...4...|....4...4.`, { ...PALE, 4: '#5fa8d8' }],
};
export const noteIcon = (): string => draw(NOTE, { 1: '#fffbea', 2: '#8a5a35', 3: '#c9a26a' });
export const presentIcon = (): string => draw(PRESENT, { 1: '#d8432f', 2: '#9c2a1a', 3: '#ffd84a' });
export const gemIcon = (): string => draw(GEM, { 1: '#2fbf9f', 2: '#0f5f58', 3: '#b9f5e2', 4: '#1c9482' });
export const speakerIcon = (on: boolean): string => draw(SPEAKER[on ? 0 : 1], { 1: '#6d4c33', 2: '#b3261e' });
export const menuIcon = (): string => draw(MENU, { 1: '#6d4c33' });
/** A basket with a cloth: something to eat on the way. */
export const lunchIcon = (): string => draw(LUNCH, { 1: '#dba35c', 2: '#7a4b2c', 3: '#fff4d6', r: '#d8432f' });
export const checkIcon = (): string => draw(CHECK, { 1: '#4c9137' });
/** A tool in the metal it is made of. The old can is painted green. */
export function toolPicture(id: ToolPicture, metal = 0): string {
  const key = `tool:${id}:${metal}`, c = id === 'can' && !metal ? '#4f8f7a' : METAL[metal];
  let url = cache.get(key);
  if (!url) cache.set(key, url = draw(TOOL[id], { 1: c, 2: shade(c, 0.5), 3: shade(c, 1.3), b: '#b98049', 4: '#7a4b2c', s: '#b8c4cc', w: '#fff4e0', r: '#d8302a' }));
  return url;
}
export const gearIcon = (id: GearId, metal: number): string => toolPicture(id, metal);
/** A fossil or an old thing. As long as nobody has found it there is only its shadow. */
export function findImage(id: string, known = true): string {
  const key = `find:${id}:${known}`, [shape, colors] = FIND_SHAPE[id];
  let url = cache.get(key);
  if (!url) {
    const all: Record<string, string> = { ...SLAB, ...colors };
    cache.set(key, url = draw(shape, known ? all : Object.fromEntries(Object.keys(all).map((k) => [k, '#c9ab78']))));
  }
  return url;
}
/** Blue when a plant had its water, pale when it did not. */
export const dropIcon = (on = true): string => draw(DROP, on ? { 1: '#4fa8d8', 2: '#1f3f5a', 3: '#e2f6ff' } : { 1: '#d8c8a0', 2: '#a8946c', 3: '#efe2c0' });
const JOB: Partial<Record<SiteJob, [shape: string, colors: Record<string, string>]>> = {
  beams: ['....11....|....11....|...1..1...|..1....1..|.1......1.|2222222222|3333333333|3433334333|4444444444|..........', { 1: '#6d766f', 2: '#dba970', 3: '#b98049', 4: '#7a5232' }],
  roof: ['....11....|...1221...|..112211..|.11221122.|1122112211|3333333333|.44444444.|.44455444.|.44455444.|.44455444.', { 1: '#d4553a', 2: '#b3402a', 3: '#7a2a1a', 4: '#f0dcb4', 5: '#8a5a35' }],
  paint: ['.......55.|......555.|.....555..|....335...|...3333...|..11333...|.11113....|.1112.....|1112......|22........', { 1: '#5a93c4', 2: '#3f6f9c', 3: '#a9b2b8', 5: '#a8713f' }],
};
/** What the steps on a building site are, for the bar below it. */
export const jobIcon = (job: SiteJob): string => (job === 'stones' ? materialIcon('stone') : job === 'boards' ? toolPicture('hammer') : job === 'lantern' ? lanternIcon() : draw(...JOB[job]!));
export const lanternIcon = (): string => draw(LANTERN, { 1: '#fff0a8', 2: '#6b4226', y: '#ffb52e', Y: '#fffbe0' });
export const hammerIcon = (): string => draw(BUILDER, { 1: '#c99560', 2: '#8a5a35', 3: '#6d766f' });
