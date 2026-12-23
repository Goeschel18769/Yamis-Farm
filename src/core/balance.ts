import type { PenId } from './animals';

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
/** Bone meal adds this to the next harvest of a tile. */
export const BONE_MEAL = 1;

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
  minutes: number;
}

type StepRow = [farm: number, coins: number, minutes: number, ...goods: [string, number][]];
const steps = (first: number, rows: StepRow[]): Step[] =>
  rows.map(([farm, coins, minutes, ...goods], i) => ({ level: first + i, farm, coins, minutes, goods: goods.map(([id, n]) => ({ id, n })) }));

/** Silo, barn and pens need leather from level 6 on. */
const LEATHER: Record<number, number> = { 6: 2, 7: 3, 8: 4, 9: 5, 10: 6 };
const withLeather = (list: Step[]): Step[] => list.map((s) => (LEATHER[s.level] ? { ...s, goods: [{ id: 'leather', n: LEATHER[s.level] }] } : s));
const PEN_COST = [1, 1.5, 2.5, 4, 6.5, 10, 15, 22, 31, 42];
const PEN_MINUTES = [3, 8, 20, 40, 70, 120, 200, 300, 420, 560];
/** Ten levels of a pen, the first one from a farm level on. */
const penSteps = (farm: number, coins: number): Step[] => steps(1, PEN_COST.map((k, i): StepRow => [Math.max(farm, i + 1), niceRound(coins * k), PEN_MINUTES[i]]));

/**
 * What upgrades cost. The oak also wants goods, always from the farm level before,
 * so new crops and recipes are used right away. Nothing takes longer than 16 hours.
 */
export const UPGRADES: Record<BuildingId, readonly Step[]> = {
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
/** Part of the cooking time a good hit in the timing game saves. */
export const TIMING_BONUS = 0.25;

/** Slots per row in a chest, and the rows it always shows. */
export const CHEST_COLS = 9;
export const CHEST_ROWS = 3;

/** Rounds to two significant digits, so prices look tidy. */
function niceRound(n: number): number {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / unit) * unit;
}
