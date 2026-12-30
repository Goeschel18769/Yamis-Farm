import type { PenId } from './animals';
import { MATERIALS, billPrice, material, type Bill, type MaterialId } from './materials';

/** The field is a grid of plots, each plot is a small grid of tiles. */
export const PLOT_COLS = 4;
export const PLOT_ROWS = 4;
export const TILES_X = 3;
export const TILES_Y = 2;
export const TILES_PER_PLOT = TILES_X * TILES_Y;
export const PLOT_COUNT = PLOT_COLS * PLOT_ROWS;
/** The greenhouse has plots of its own, one more with every level. They count on after those outside. */
export const GLASS_PLOTS = 4;
export const TILE_COUNT = (PLOT_COUNT + GLASS_PLOTS) * TILES_PER_PLOT;
export const isGlassPlot = (plot: number): boolean => plot >= PLOT_COUNT;

/** Land is bought in this order, from the middle outwards. Every plot touches an earlier one. */
export const PLOT_ORDER: readonly number[] = [1, 2, 5, 6, 0, 4, 3, 7, 9, 10, 8, 11, 13, 14, 12, 15];
/** The plot you own from the start. */
export const START_PLOT = PLOT_ORDER[0];

export const START_COINS = 50;
export const START_WHEAT = 10;
/** Units per harvested tile. Sowing takes one. */
export const YIELD = 2;
/** Bone meal or compost adds this to the next harvest of a tile. */
export const BONE_MEAL = 1;
/** So does the soil that peas and soybeans leave behind. */
export const RICH_SOIL = 1;

/** The market sells for this many times the price it pays. */
export const BUY_FACTOR = 2;
/** Units of each crop the market keeps, by market level. An empty shelf is full again after two hours. */
export const SUPPLY_AT: readonly number[] = [0, 20, 30, 45, 65, 90];
export const RESTOCK_MS = 120 * 60_000;
/**
 * Selling a lot of the same thing lowers its price, by this much at most. It takes six full market
 * shelves to get there, and two hours for the price to come back. Dishes keep their price.
 */
export const GLUT = { drop: 0.3, shelves: 6, ms: 120 * 60_000 };
/** The market level that tells next season's prices, and the one that pays more for dishes. */
export const FORECAST_AT = 2, DISH_BONUS_AT = 4;
export const DISH_BONUS = 1.1;

/** The order board stands on the farm from this level on. */
export const ORDERS_FARM = 2;
/** Orders at a time, by market level. */
export const ORDERS_AT: readonly number[] = [0, 3, 3, 4, 4, 5];
/** A new order takes this long when one was sent away. After a delivery it comes at once. */
export const SWAP_MS = 10 * 60_000;
/** Every tenth delivery brings a present. */
export const PRESENT_EVERY = 10;

/** Wheat given to a player who has nothing left. */
export const GIFT = 6;

/** Price of the next plot, given how many you own already. */
export const plotPrice = (owned: number): number => niceRound(40 * 1.55 ** (owned - 1));

export const MAX_LEVEL = 10;
/** How many plots you can own, by farm level. */
export const PLOTS_AT: readonly number[] = [0, 2, 3, 4, 6, 7, 9, 10, 12, 14, 16];
/** Places in the silo and in the barn, each by its own level. */
export const STORE_AT: readonly number[] = [0, 60, 90, 130, 180, 250, 350, 480, 650, 820, 1_000];
/** Every builder works on one building at a time. The first one comes with the farm, more can be hired. */
export const BUILDERS: readonly { n: number; farm: number; coins: number }[] = [
  { n: 2, farm: 5, coins: 6_000 },
  { n: 3, farm: 8, coins: 60_000 },
];

/** The old oak raises the farm level, the farmhouse is the kitchen. */
export type BuildingId = 'oak' | 'farmhouse' | 'silo' | 'barn' | 'market' | 'toolshed' | 'butcher' | 'jetty' | 'greenhouse' | PenId;

export interface Step {
  /** Level the building has afterwards. */
  level: number;
  /** Farm level this needs. */
  farm: number;
  coins: number;
  /** The oak asks for all kinds of goods, big buildings for leather. */
  goods: readonly { id: string; n: number }[];
  /** From the yard. */
  material: Bill;
  /** How long the builders need on their own. */
  minutes: number;
}

type StepRow = [farm: number, coins: number, minutes: number, ...goods: [string, number][]];
const steps = (first: number, rows: StepRow[]): Step[] =>
  rows.map(([farm, coins, minutes, ...goods], i) => ({ level: first + i, farm, coins, minutes, goods: goods.map(([id, n]) => ({ id, n })), material: [] }));

/** Silo, barn and pens need leather from level 6 on. */
const LEATHER: Record<number, number> = { 6: 2, 7: 3, 8: 4, 9: 5, 10: 6 };
const withLeather = (list: Step[]): Step[] => list.map((s) => (LEATHER[s.level] ? { ...s, goods: [{ id: 'leather', n: LEATHER[s.level] }] } : s));
const PEN_COST = [1, 1.5, 2.5, 4, 6.5, 10, 15, 22, 31, 42];
const PEN_MINUTES = [3, 8, 20, 40, 70, 120, 200, 300, 420, 560];
/** Ten levels of a pen, the first one from a farm level on. */
const penSteps = (farm: number, coins: number): Step[] => steps(1, PEN_COST.map((k, i): StepRow => [Math.max(farm, i + 1), niceRound(coins * k), PEN_MINUTES[i]]));

/**
 * What a building is worth, all in coins. The oak also wants goods, always from the farm level before,
 * so new crops and recipes are used right away. Nothing takes longer than 16 hours.
 */
const WORTH: Record<BuildingId, readonly Step[]> = {
  oak: steps(2, [
    [1, 60, 2, ['carrot', 6], ['lettuce', 4], ['bread', 2]],
    [2, 250, 10, ['potato', 10], ['tomato', 6], ['garden-soup', 3]],
    [3, 800, 30, ['onion', 15], ['barley-salad', 5], ['cheese', 3]],
    [4, 2_000, 60, ['strawberry', 25], ['garden-pan', 6], ['beef-burger', 3]],
    [5, 4_500, 120, ['sunflower', 25], ['coleslaw', 10], ['smoked-trout', 3]],
    [6, 9_000, 240, ['rice', 35], ['strawberry-jam', 10], ['leather', 4]],
    [7, 18_000, 420, ['eggplant', 35], ['ratatouille', 12], ['honey', 6]],
    [8, 28_000, 660, ['grape', 50], ['pumpkin-pie', 12]],
    [9, 45_000, 960, ['coffee', 50], ['olive-focaccia', 12], ['truffle-risotto', 6]],
  ]),
  farmhouse: steps(2, [
    [2, 80, 1], [3, 250, 5], [4, 700, 15], [5, 1_600, 40], [6, 3_500, 80], [7, 7_000, 160], [8, 13_000, 280], [9, 20_000, 420], [10, 32_000, 600],
  ]),
  silo: withLeather(steps(2, [
    [2, 100, 1], [3, 300, 5], [4, 600, 15], [5, 1_200, 30], [6, 2_500, 60], [7, 5_000, 120], [8, 9_000, 210], [9, 16_000, 330], [10, 28_000, 480],
  ])),
  barn: withLeather(steps(2, [
    [2, 80, 1], [3, 250, 5], [4, 500, 15], [5, 1_000, 30], [6, 2_000, 60], [7, 4_000, 120], [8, 7_500, 210], [9, 13_000, 330], [10, 24_000, 480],
  ])),
  market: steps(2, [[3, 350, 8], [5, 1_300, 40], [7, 4_500, 150], [9, 14_000, 360]]),
  toolshed: steps(1, [[3, 400, 10], [5, 1_500, 45], [6, 3_500, 90], [9, 25_000, 480], [10, 40_000, 600]]),
  butcher: steps(1, [[4, 500, 15], [6, 2_500, 90], [8, 8_000, 240]]),
  jetty: steps(1, [[3, 200, 8], [4, 600, 20], [5, 1_800, 50], [6, 4_000, 110], [8, 12_000, 280], [9, 24_000, 450], [10, 45_000, 600]]),
  greenhouse: steps(1, [[6, 5_000, 120], [7, 10_000, 220], [8, 18_000, 360], [9, 30_000, 540]]),
  coop: withLeather(penSteps(2, 100)),
  cowbarn: withLeather(penSteps(3, 300)),
  goatshed: withLeather(penSteps(3, 250)),
  fold: withLeather(penSteps(5, 600)),
  pigpen: withLeather(penSteps(6, 900)),
  hives: penSteps(7, 1_200),
};

type Parts = Partial<Record<MaterialId, number>>;
/** An upgrade that is worth so many coins takes this much, by farm level. Things come in as soon as there is a place to get them. */
const TYPICAL: readonly { coins: number; bill: Parts }[] = [
  { coins: 90, bill: {} }, { coins: 90, bill: {} },
  { coins: 90, bill: { plank: 12, stone: 3 } },
  { coins: 275, bill: { plank: 22, stone: 24 } },
  { coins: 650, bill: { plank: 20, stone: 16, brick: 8, nails: 4 } },
  { coins: 1_400, bill: { plank: 24, stone: 8, brick: 18, nails: 8, glass: 3 } },
  { coins: 3_000, bill: { plank: 16, stone: 12, beam: 10, brick: 20, fittings: 3, glass: 3 } },
  { coins: 6_000, bill: { plank: 20, stone: 14, beam: 14, brick: 22, fittings: 9, glass: 10 } },
  { coins: 11_000, bill: { plank: 24, stone: 16, beam: 16, brick: 24, fittings: 22, glass: 18 } },
  { coins: 18_000, bill: { plank: 28, stone: 18, beam: 20, brick: 26, fittings: 14, 'gold-bar': 6 } },
  { coins: 30_000, bill: { plank: 32, stone: 20, beam: 24, brick: 30, fittings: 12, 'gold-bar': 6, crystal: 4 } },
];
/** Every building takes more of what it is made of, for the same price. */
const WOODEN: Parts = { plank: 1.5, stone: 0, beam: 1.6, brick: 0.5, glass: 0, nails: 1.3 }, WALLED: Parts = { plank: 0, stone: 1.6, beam: 0.6, brick: 1.5, nails: 0.6 };
const TASTE: Partial<Record<BuildingId, Parts>> = {
  farmhouse: WALLED, silo: WALLED, butcher: WALLED, barn: WOODEN, jetty: WOODEN, coop: WOODEN, cowbarn: WOODEN, goatshed: WOODEN, fold: WOODEN, pigpen: WOODEN, hives: WOODEN,
  greenhouse: { plank: 0, stone: 0, beam: 0.7, brick: 0.7, glass: 4 },
  market: { stone: 0, plank: 1.2, beam: 1.3 }, toolshed: { plank: 0, fittings: 1.3, nails: 1.5 },
};
/** Material makes up this part of a typical upgrade. */
const SHARE = 1 / 3;
/** What the oak wants on top of its price, by level. Always something that the farm level before has brought. */
const OAK: readonly Bill[] = [
  [], [], [], [{ id: 'plank', n: 12 }], [{ id: 'brick', n: 10 }], [{ id: 'nails', n: 8 }], [{ id: 'glass', n: 8 }], [{ id: 'fittings', n: 6 }], [{ id: 'glass', n: 12 }], [{ id: 'beam', n: 20 }], [{ id: 'gold-bar', n: 3 }],
];

/** Part of the worth is paid in material. The coins fall by what the merchant asks for it, so buying everything costs the same. */
function withMaterial(id: BuildingId, s: Step): Step {
  if (id === 'oak') return { ...s, material: OAK[s.level] };
  // At first there are only planks and stones, so every building takes both.
  const typical = TYPICAL[s.farm], taste = s.farm > 2 ? TASTE[id] : undefined, few = s.farm < 4 ? 0.4 : 0;
  const parts = MATERIALS.map((m) => ({ id: m.id, worth: (typical.bill[m.id] ?? 0) * Math.max(few, taste?.[m.id] ?? 1) * (m.price ?? 0) })).filter((p) => p.worth > 0);
  // Dear upgrades take more, but not so much more that nobody could keep up.
  const size = s.coins / typical.coins, k = (typical.coins * SHARE * (size > 1 ? size ** 0.6 : size)) / parts.reduce((sum, p) => sum + p.worth, 0), counted = new Map<MaterialId, number>();
  // The dear ones are counted first. What is too much or too little of them is made up for by the cheaper ones.
  let rest = 0;
  for (const p of [...parts].sort((a, b) => material(b.id).price! - material(a.id).price!)) {
    const price = material(p.id).price!, n = Math.max(0, Math.round((p.worth * k + rest) / price));
    rest += p.worth * k - n * price;
    counted.set(p.id, n);
  }
  const bill: Bill = parts.map((p) => ({ id: p.id, n: counted.get(p.id)! })).filter((m) => m.n > 0);
  return { ...s, material: bill, coins: niceRound(s.coins - billPrice(bill)) };
}
/** What upgrades cost. */
export const UPGRADES = Object.fromEntries(Object.entries(WORTH).map(([id, list]) => [id, list.map((s) => withMaterial(id as BuildingId, s))])) as unknown as Record<BuildingId, readonly Step[]>;

/** Whoever builds by hand does it in a few steps: small jobs have three, new buildings four, big ones five. */
export const handSteps = (s: Step): number => (s.minutes > 120 ? 5 : s.minutes > 15 || s.level === 1 ? 4 : 3);
export type SiteJob = 'stones' | 'beams' | 'boards' | 'roof' | 'paint' | 'lantern';
/** What these steps are. Small jobs keep their foundation, only big ones need new beams, and the oak gets lanterns. With a very good hammer the first one is not needed. */
export function handJobs(id: BuildingId, s: Step, steps = handSteps(s)): readonly SiteJob[] {
  const n = handSteps(s);
  if (id === 'oak') return Array.from({ length: steps }, () => 'lantern');
  return (['stones', 'beams', 'boards', 'roof', 'paint'] as const).filter((k) => (k !== 'stones' || n > 3) && (k !== 'beams' || n > 4)).slice(-steps);
}
/** Up to this part of the material is left over when every step was done cleanly. */
export const LEFTOVER = 0.2;
/** Colours to choose from after building by hand. The first one leaves everything as it is. */
export const PAINTS = 8;

/** A crate for farms that are older than some of the material. It has enough for two buildings, and ore for the first tools. */
export function crateFor(level: number, version: number): Bill {
  const first: Bill = version < 11 ? [...(level > 2 ? [{ id: 'clay' as const, n: 8 }, { id: 'coal' as const, n: 2 }] : []), ...(level > 3 ? [{ id: 'copper-ore' as const, n: 12 }, { id: 'coal' as const, n: 6 }] : [])] : [];
  const bill = [...Object.entries(TYPICAL[level].bill).map(([id, n]) => ({ id: id as MaterialId, n: n * 2 })), ...first].filter((m) => version < 10 || (m.id !== 'plank' && m.id !== 'stone'));
  return MATERIALS.map((m) => ({ id: m.id, n: bill.reduce((sum, b) => sum + (b.id === m.id ? b.n : 0), 0) })).filter((m) => m.n > 0);
}

export const BUILDING_NAMES: Record<BuildingId, string> = { oak: 'Old Oak', farmhouse: 'Farmhouse', silo: 'Silo', barn: 'Barn', market: 'Market', toolshed: 'Toolshed', butcher: 'Butcher', jetty: 'Jetty', greenhouse: 'Greenhouse', coop: 'Chicken Coop', cowbarn: 'Cow Barn', goatshed: 'Goat Shed', fold: 'Sheep Fold', pigpen: 'Pig Pen', hives: 'Beehives' };

/** Dishes a kitchen station holds at first, cooking, waiting and finished ones together. */
export const START_PLACES = 2;
/** More places are bought for every station on its own. `house` is the farmhouse level they need. */
export const PLACES: readonly { n: number; house: number; coins: number }[] = [
  { n: 3, house: 2, coins: 200 },
  { n: 4, house: 5, coins: 900 },
  { n: 5, house: 7, coins: 4_000 },
  { n: 6, house: 9, coins: 12_000 },
];
export const MAX_PLACES = PLACES.at(-1)!.n;
/** The helper fills in ingredients on its own from this farmhouse level. */
export const HELPER_AT = 4;
/** Part of the cooking time that is left, by farmhouse level. */
export const FASTER: readonly { house: number; time: number }[] = [
  { house: 10, time: 0.7 },
  { house: 8, time: 0.85 },
];
/**
 * Every dish can be worked on by hand, once. That takes half of its cooking time off. When this part of the moves
 * was good it gets one star more, and two when every single one was. Where there are no stars, a quarter more comes out.
 */
export const HAND = { saves: 0.5, good: 0.6, more: 0.25 };
/** A dish that got ready in the middle of the work still counts, for so long. */
export const HAND_GRACE = 60_000;

/** What provisions do: strokes of light in the mine, and wider green zones in the woods or more rare fish for a while. Better dishes do more of it. */
export const SNACK = { light: 20, wide: 1.5, rare: 2, ms: 12 * 60_000 };

/** Slots per row in a chest, and the rows it always shows. */
export const CHEST_COLS = 9;
export const CHEST_ROWS = 3;

/** Rounds to two significant digits, so prices look tidy. */
function niceRound(n: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / unit) * unit;
}
