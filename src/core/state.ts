import {
  CHEST_COLS, CHEST_ROWS, BUILDERS, GLASS_PLOTS, GLUT, MAX_PLACES, ORDERS_AT, PAINTS, PLOTS_AT, PRESENT_EVERY, PLOT_COUNT, SNACK, START_COINS, START_PLACES, START_PLOT, START_WHEAT, STORE_AT, SUPPLY_AT, SWAP_MS, TILE_COUNT, TILES_PER_PLOT, UPGRADES,
  crateFor, handSteps, isGlassPlot, type BuildingId,
} from './balance';
import { BREEDING, COLLARS, LOOKS, MAX_LOVE, MAX_NAME, PENS, isGrazerId, type PenId } from './animals';
import { dayAt } from './clock';
import { CROPS, crop, isCropId } from './crops';
import { SPOTS, WILD_FOOD } from './forage';
import { FISH, MAX_TANKS, TANKS_AT, TRAPS_AT, TRAP_MS, canBreed, fish, isWaterId, tankMs, water, type WaterId } from './fish';
import { COUNTS, GOALS, goal, type Count } from './goals';
import { CAN_FIELDS, GEAR, METALS, type Gear, type GearId } from './gear';
import { ACTIONS, HARVEST, type Action } from './harvest';
import { BENCHES, BOULDERS, MATERIALS, REGROW_MS, WATER, WEED_MS, WOODS, craft, isMaterialId, isWildKind, type BenchId, type MaterialId, type WildKind, type WoodId } from './materials';
import { DISHES, STARS, STAR_VALUE, STATIONS, baseOf, isDishId, isGoodId, recipe, yieldOf, type Snack, type StationId } from './recipes';
import { FINDS, LIFTS, MINE, QUARRY, metres } from './rock';
import { SEASON_MS, YEAR_MS, seasonCount } from './seasons';
import { CROW } from './surprise';
import { isWeatherId, type WeatherId } from './weather';

export const SAVE_VERSION = 13;

export interface Tile {
  crop: string;
  /** When it was sown, or for a tree last harvested (ms since epoch). In the future for a tree that rests until its season. */
  at: number;
  /** True for a tree that has been harvested before: it stays fully grown. */
  regrow?: true;
  /** Bit mask of the parts already taken off a ripe plant. */
  picked?: number;
  /** Bone meal or compost was spread here. */
  meal?: true;
  /** It grows in soil that peas or soybeans left behind. */
  rich?: true;
  /** Bit mask of the phases of growing that were watered. */
  wet?: number;
  /** A weed came up next to it. */
  weed?: true;
}

export interface Animal {
  name?: string;
  /** Which coat it has. */
  look: number;
  /** Meals so far. That is its age. */
  meals: number;
  /** When its product is ready. Missing while it is hungry. */
  done?: number;
  /** When it was fed, for the progress bar. */
  from?: number;
  /** Half hearts. */
  love?: number;
  /** Farm days on which it was out on the pasture, and on which it was brushed. */
  out?: number;
  groomed?: number;
  /** It has eaten for the next time already, out on the pasture. */
  fed?: true;
}

export interface Herd {
  animals: Animal[];
  /** When a young one is born. */
  baby?: number;
}

/** The farm dog. */
export interface Dog {
  name?: string;
  collar: number;
}

export interface Trap {
  water: WaterId;
  /** Where it floats, both from 0 to 1. */
  x: number;
  y: number;
  start: number;
  done: number;
}

/** A fish pond with two of a kind in it. */
export interface Tank {
  fish: string;
  /** When the next ones can be netted. Missing while they are hungry. */
  done?: number;
  from?: number;
}

/** How many of a fish were caught by hand, and the heaviest in grams. */
export interface Catch {
  n: number;
  best: number;
}

/** What somebody in the village would like to have. */
export interface Order {
  /** Place in the list of customers. */
  who: number;
  needs: { id: string; n: number }[];
  coins: number;
}
/** An empty hook on the board, until the next order comes. */
export interface Wait {
  until: number;
}
export const isOrder = (o: Order | Wait | undefined): o is Order => o !== undefined && 'needs' in o;

export interface Stack {
  /** A crop, or a dish with its stars. */
  id: string;
  n: number;
}

export interface Build {
  id: BuildingId;
  start: number;
  done: number;
  /** Steps that were done by hand, and how clean each of them was, from 0 to 1. */
  hand?: number[];
}

/** A tree or boulder that is gone, and when there is another one. */
export interface Regrow {
  from: number;
  done: number;
  /** Somebody planted a sapling. */
  planted?: true;
}

/** What a bench does on its own, one batch after the other, and since when it is at the first of them. */
export interface Bench {
  queue: { id: MaterialId; n: number }[];
  from: number;
}

/** Blocks that were dug out on a farm day. On another day all of them are there again. */
export interface Pit {
  day: number;
  gone: number[];
}
export interface Mine extends Pit {
  /** Lifts that were built, one every ten metres. */
  lifts: number;
  /** The deepest anybody has been, in metres. */
  depth: number;
  /** Somebody found the lake, so now there is fishing below ground. */
  lake?: true;
}

export interface Job {
  /** What comes out, with stars. */
  dish: string;
  start: number;
  done: number;
  /** Somebody worked on it by hand. */
  hand?: true;
  /** So many more come out of it, because the work was good. */
  more?: number;
}

export interface Station {
  jobs: Job[];
  /** Dishes that fit on it. */
  places: number;
}

export interface State {
  version: number;
  coins: number;
  /** The second currency. Only goals bring it, and nothing costs any yet. */
  gems: number;
  /** Goals that were reached, and those whose gems were collected. */
  reached: string[];
  taken: string[];
  /** Kinds of crops harvested and dishes cooked so far. */
  grown: string[];
  dishes: string[];
  counts: Record<Count, number>;
  buildings: Record<BuildingId, number>;
  builders: number;
  /** Upgrades under way. */
  builds: Build[];
  /** The silo holds crops, the barn everything else. How things are arranged is up to the player. */
  silo: (Stack | null)[];
  barn: (Stack | null)[];
  kitchen: Record<StationId, Station>;
  pens: Record<PenId, Herd>;
  /** Missing until somebody takes the puppy in. */
  dog?: Dog;
  /** The fish book: everything that was ever on the hook. */
  caught: Record<string, Catch>;
  traps: Trap[];
  tanks: (Tank | null)[];
  /** What the market ran low on: units missing at a point in time. */
  bought: Record<string, { n: number; at: number }>;
  /** Units sold lately, which keep the price down. */
  sold: Record<string, { n: number; at: number }>;
  /** When the first spring began. Missing until the farm is big enough. */
  spring?: number;
  /** Seasons since then that the player has been told about. */
  seen: number;
  orders: (Order | Wait)[];
  /** Orders delivered so far, presents not opened yet, and saplings that cost nothing. */
  delivered: number;
  presents: number;
  saplings: number;
  plots: boolean[];
  tiles: (Tile | null)[];
  /** What has to be cleared before anything can be sown there. */
  wild: (WildKind | null)[];
  /** Tiles with rich soil that wait for the next crop. */
  rich: number[];
  /** Water left in the can, and when the next weed comes up. */
  can: number;
  weedAt: number;
  /** A crow that sits in the field, and when the next one comes. */
  crow?: { plot: number; until: number };
  crowAt: number;
  /** Until when it has rained on the fields. The rest is made up for when somebody comes back. */
  rainAt: number;
  /** Farm day up to which the wood of all storms was carried away. */
  storm: number;
  /** Other weather than usual on one farm day. Only for the test farm. */
  sky?: { day: number; weather: WeatherId };
  /** Everything from logs to gold bars. */
  yard: Record<MaterialId, number>;
  /** What stands in the woods is null. */
  trees: Record<WoodId, (Regrow | null)[]>;
  boulders: (Regrow | null)[];
  /** Spots in the clearings where something was picked up today, and how many of each thing were found so far. */
  forage: Record<WoodId, Pit>;
  foraged: Record<string, number>;
  /** Until when provisions help. */
  snacks: Partial<Record<Snack, number>>;
  quarry: Pit;
  mine: Mine;
  /** Fossils and old things from below ground, and how many of each. */
  finds: Record<string, number>;
  bench: Record<BenchId, Bench>;
  /** Tools from the forge. */
  gear: Record<GearId, Gear>;
  /** Colours chosen after building by hand. */
  paint: Partial<Record<BuildingId, number>>;
  /** A crate of material for a farm that is older than some of it. It waits to be opened. */
  crate: { id: MaterialId; n: number }[];
  /** Gestures the player has done before. */
  learned: Action[];
  stats: { sown: number; harvested: number; earned: number; cooked: number };
  savedAt: number;
}

export const emptyChest = (): (Stack | null)[] => Array.from({ length: CHEST_COLS * CHEST_ROWS }, () => null);

/** Puts goods on a matching stack, else into a free slot. Adds a row when the chest has no free slot. */
export function store(slots: (Stack | null)[], id: string, n: number): void {
  const same = slots.find((s) => s?.id === id);
  if (same) {
    same.n += n;
    return;
  }
  let free = slots.indexOf(null);
  if (free < 0) {
    free = slots.length;
    slots.push(...Array.from({ length: CHEST_COLS }, () => null));
  }
  slots[free] = { id, n };
}

export function newState(now: number): State {
  const silo = emptyChest();
  store(silo, 'wheat', START_WHEAT);
  return {
    version: SAVE_VERSION,
    coins: START_COINS,
    gems: 0,
    reached: [],
    taken: [],
    grown: [],
    dishes: [],
    counts: Object.fromEntries(COUNTS.map((k) => [k, 0])) as State['counts'],
    // Everything that has no first upgrade stands there from the start.
    buildings: Object.fromEntries(Object.entries(UPGRADES).map(([id, list]) => [id, list[0].level - 1])) as State['buildings'],
    builders: 1,
    builds: [],
    silo,
    barn: emptyChest(),
    kitchen: Object.fromEntries(STATIONS.map((k) => [k.id, { jobs: [], places: START_PLACES }])) as unknown as State['kitchen'],
    pens: Object.fromEntries(PENS.map((p) => [p.id, { animals: [] }])) as unknown as State['pens'],
    caught: {},
    traps: [],
    tanks: Array.from({ length: MAX_TANKS }, () => null),
    bought: {},
    sold: {},
    seen: 0,
    orders: [],
    delivered: 0,
    presents: 0,
    saplings: 0,
    plots: Array.from({ length: PLOT_COUNT }, (_, i) => i === START_PLOT),
    tiles: Array.from({ length: TILE_COUNT }, () => null),
    wild: Array.from({ length: PLOT_COUNT * TILES_PER_PLOT }, () => null),
    rich: [],
    can: WATER.can,
    weedAt: now + WEED_MS,
    crowAt: now + CROW.every,
    rainAt: now,
    storm: dayAt(now),
    yard: Object.fromEntries(MATERIALS.map((m) => [m.id, 0])) as State['yard'],
    trees: Object.fromEntries(WOODS.map((w) => [w.id, Array.from({ length: w.trees }, () => null)])) as unknown as State['trees'],
    boulders: Array.from({ length: BOULDERS }, () => null),
    forage: Object.fromEntries(WOODS.map((w) => [w.id, { day: 0, gone: [] }])) as unknown as State['forage'],
    foraged: {},
    snacks: {},
    quarry: { day: 0, gone: [] },
    mine: { day: 0, gone: [], lifts: 0, depth: 0 },
    finds: {},
    bench: Object.fromEntries(BENCHES.map((b) => [b.id, { queue: [], from: now }])) as unknown as State['bench'],
    gear: Object.fromEntries(GEAR.map((g) => [g.id, { metal: 0, stars: 0 }])) as State['gear'],
    paint: {},
    crate: [],
    learned: [],
    stats: { sown: 0, harvested: 0, earned: 0, cooked: 0 },
    savedAt: now,
  };
}

/** Whether a plot belongs to the farm: land that was bought, or a bed in the greenhouse. */
export const ownsPlot = (state: State, plot: number): boolean => (isGlassPlot(plot) ? plot - PLOT_COUNT < Math.min(state.buildings.greenhouse, GLASS_PLOTS) : state.plots[plot] === true);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const count = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), Number.MAX_SAFE_INTEGER) : fallback;

/** Brings saves from earlier versions up to date, without taking anything away. */
function upgrade(input: Record<string, unknown>): Record<string, unknown> {
  let raw = input;
  if (raw.version === 1) {
    // Version 1 kept a plain list of goods and used half as many experience points.
    const slots = emptyChest();
    if (isRecord(raw.stock)) for (const [id, n] of Object.entries(raw.stock)) if (isCropId(id) && count(n) > 0) store(slots, id, count(n));
    // From version 4 on a stack names its content "id".
    raw = { ...raw, version: 2, slots, xp: count(raw.xp) * 2 };
  }
  if (raw.version === 2) {
    // Version 2 had player levels. The farmhouse gets the level that covers every crop and plot it had.
    let level = 1;
    while (level < 99 && count(raw.xp) >= 2 * Math.round(12 * level ** 1.8)) level++;
    const reached = (at: number[]): number => at.filter((l) => l <= level).length;
    const owned = Array.isArray(raw.plots) ? raw.plots.filter((p) => p === true).length : 1;
    const places = [60, 100, 150, 220, 320, 450, 650, 1_000][Math.min(count(raw.barn), 7)];
    raw = {
      ...raw,
      version: 3,
      buildings: {
        farmhouse: Math.max(1 + reached([4, 7, 10, 13, 16, 20, 25, 31, 38]), PLOTS_AT.findIndex((n) => n >= Math.min(owned, PLOT_COUNT))),
        silo: STORE_AT.findIndex((n) => n >= places),
        toolshed: reached([6, 14, 22, 35]),
      },
    };
  }
  if (raw.version === 3) {
    // Version 3 had no kitchen, and the farmhouse carried the level that the oak has now. The house keeps its size.
    const b = isRecord(raw.buildings) ? raw.buildings : {};
    raw = {
      ...raw,
      version: 4,
      buildings: { ...b, oak: b.farmhouse, barn: 1 },
      builds: Array.isArray(raw.builds) ? raw.builds.map((k: unknown) => (isRecord(k) && k.id === 'farmhouse' ? { ...k, id: 'oak' } : k)) : [],
      silo: Array.isArray(raw.slots) ? raw.slots.map((k: unknown) => (isRecord(k) ? { id: k.id ?? k.crop, n: k.n } : null)) : [],
    };
  }
  if (raw.version === 4) {
    // Version 4 gave places and the second builder away with the levels. Whoever has them keeps them.
    const b = isRecord(raw.buildings) ? raw.buildings : {}, k = isRecord(raw.kitchen) ? raw.kitchen : {};
    const house = count(b.farmhouse, 1), places = [0, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6][Math.min(house, 10)];
    raw = {
      ...raw,
      version: 5,
      builders: count(b.oak) >= 5 ? 2 : 1,
      kitchen: Object.fromEntries(STATIONS.map((s) => [s.id, { ...(isRecord(k[s.id]) ? k[s.id] as object : {}), places: s.at === 'farmhouse' && s.house <= house ? places : START_PLACES }])),
    };
  }
  if (typeof raw.version === 'number' && raw.version < 9) {
    // Version 9 brought goals. Nobody wrote down what had grown or been cooked before, so whatever lies around counts.
    const ids = (list: unknown, key: string): unknown[] => (Array.isArray(list) ? list.map((k: unknown) => (isRecord(k) ? k[key] : undefined)) : []);
    const jobs = isRecord(raw.kitchen) ? Object.values(raw.kitchen).flatMap((k) => (isRecord(k) ? ids(k.jobs, 'dish') : [])) : [];
    raw = { ...raw, grown: ids(raw.silo, 'id'), dishes: [...ids(raw.barn, 'id'), ...jobs].map((id) => (typeof id === 'string' ? baseOf(id) : id)) };
  }
  if (typeof raw.version === 'number' && raw.version < 11) {
    // Version 10 brought the woods, version 11 the mine and the forge. Whoever built without all that so far gets some material to begin with.
    const level = Math.min(Math.max(1, count(isRecord(raw.buildings) ? raw.buildings.oak : 1)), UPGRADES.oak.at(-1)!.level), saw = isRecord(raw.saw) ? raw.saw : {};
    raw = {
      ...raw,
      crate: [...(Array.isArray(raw.crate) ? raw.crate as unknown[] : []), ...crateFor(level, raw.version as number)],
      trees: { birch: raw.trees },
      bench: { saw: { queue: [{ id: 'plank', n: saw.logs }], from: saw.from } },
    };
  }
  // Version 6 brought animals, version 7 fish, version 8 seasons and orders. Older saves simply have none.
  return raw;
}

/** What was built or cleared before that could be done by hand counts for the goals about it, as far as there is not enough left to reach them. */
function credit(state: State): void {
  const left = (Object.keys(UPGRADES) as BuildingId[]).flatMap((id) => UPGRADES[id].filter((s) => s.level > state.buildings[id]).map((s) => ({ id, n: handSteps(s) })));
  const give = (count: Count, id: string, still: number): void => { state.counts[count] = Math.max(0, goal(id).target - still); };
  give('handmade', 'master-builder', left.length);
  give('lanterns', 'light-it-up', left.reduce((n, k) => n + (k.id === 'oak' ? k.n : 0), 0));
  give('cleared', 'new-ground', state.plots.filter((own) => !own).length * TILES_PER_PLOT);
}

/** Slots of a chest, with everything dropped that does not belong there. */
function readChest(input: unknown, fits: (id: unknown) => id is string): (Stack | null)[] {
  const list: unknown[] = Array.isArray(input) ? input.slice(0, 1000) : [];
  const read = list.map((s): Stack | null => (isRecord(s) && fits(s.id) && count(s.n) > 0 ? { id: s.id, n: count(s.n) } : null));
  const size = Math.max(CHEST_COLS * CHEST_ROWS, Math.ceil(read.length / CHEST_COLS) * CHEST_COLS);
  return Array.from({ length: size }, (_, i) => read[i] ?? null);
}

/**
 * Builds a valid state from untrusted JSON (a save file or browser storage).
 * Throws when it is not a save at all, and repairs or drops single bad values.
 */
export function parseState(input: unknown, now: number): State {
  if (!isRecord(input) || !Array.isArray(input.tiles) || !Array.isArray(input.plots)) throw new Error('This is not a Yami\'s Farm save.');
  if (typeof input.version !== 'number' || input.version > SAVE_VERSION) throw new Error('This save comes from a newer version of the game.');
  const raw = upgrade(input);

  const state = newState(now), today = dayAt(now);
  state.coins = count(raw.coins);
  state.gems = count(raw.gems);
  const known = (list: unknown, of: readonly { id: string }[]): string[] => (Array.isArray(list) ? of.map((k) => k.id).filter((id) => (list as unknown[]).includes(id)) : []);
  state.taken = known(raw.taken, GOALS);
  state.reached = GOALS.map((k) => k.id).filter((id) => state.taken.includes(id) || known(raw.reached, GOALS).includes(id));
  state.grown = known(raw.grown, CROPS);
  state.dishes = known(raw.dishes, DISHES);
  if (isRecord(raw.counts)) for (const k of COUNTS) state.counts[k] = count(raw.counts[k]);
  state.savedAt = Math.min(count(raw.savedAt, now), now);

  if (isRecord(raw.buildings)) {
    const b = raw.buildings;
    for (const id of Object.keys(UPGRADES) as BuildingId[]) state.buildings[id] = Math.min(Math.max(count(b[id]), UPGRADES[id][0].level - 1), UPGRADES[id].at(-1)!.level);
  }
  state.builders = Math.min(Math.max(count(raw.builders), 1), BUILDERS.at(-1)!.n);
  if (Array.isArray(raw.builds)) for (const b of raw.builds as unknown[]) {
    if (!isRecord(b) || typeof b.id !== 'string' || !Object.hasOwn(UPGRADES, b.id)) continue;
    const id = b.id as BuildingId;
    const step = UPGRADES[id].find((s) => s.level === state.buildings[id] + 1);
    if (!step || state.builds.some((o) => o.id === id)) continue;
    // A computer clock that was set back would make the work take forever.
    const start = Math.min(count(b.start, now), now);
    const hand = Array.isArray(b.hand) ? b.hand.slice(0, handSteps(step) - 1).map((k: unknown) => (typeof k === 'number' && k >= 0 && k <= 1 ? k : 0)) : [];
    state.builds.push({ id, start, done: Math.min(count(b.done), start + step.minutes * 60_000), ...(hand.length && { hand }) });
  }
  if (isRecord(raw.yard)) for (const m of MATERIALS) state.yard[m.id] = count(raw.yard[m.id]);
  if (Array.isArray(raw.crate)) for (const m of MATERIALS) {
    const n = Math.min((raw.crate as unknown[]).reduce<number>((sum, k) => sum + (isRecord(k) && k.id === m.id ? count(k.n) : 0), 0), 500);
    if (n) state.crate.push({ id: m.id, n });
  }
  const regrow = (list: unknown, size: number): (Regrow | null)[] => Array.from({ length: size }, (_, i) => {
    const t: unknown = Array.isArray(list) ? list[i] : null;
    if (!isRecord(t)) return null;
    const from = Math.min(count(t.from, now), now);
    return { from, done: Math.min(count(t.done), from + REGROW_MS), ...(t.planted === true && { planted: true as const }) };
  });
  for (const w of WOODS) state.trees[w.id] = regrow(isRecord(raw.trees) ? raw.trees[w.id] : null, w.trees);
  state.boulders = regrow(raw.boulders, BOULDERS);
  const pit = (k: unknown, size: number): Pit => (isRecord(k) ? { day: count(k.day), gone: Array.isArray(k.gone) ? [...new Set((k.gone as unknown[]).filter((i): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < size))] : [] } : { day: 0, gone: [] });
  for (const w of WOODS) state.forage[w.id] = pit(isRecord(raw.forage) ? raw.forage[w.id] : null, SPOTS + 1);
  if (isRecord(raw.foraged)) for (const id of WILD_FOOD) if (count(raw.foraged[id]) > 0) state.foraged[id] = count(raw.foraged[id]);
  if (isRecord(raw.snacks)) for (const k of ['sweet', 'fish'] as const) if (count(raw.snacks[k]) > now) state.snacks[k] = Math.min(count(raw.snacks[k]), now + SNACK.ms * STAR_VALUE[STARS]);
  state.quarry = pit(raw.quarry, QUARRY.cols * QUARRY.rows);
  state.mine = { ...pit(raw.mine, MINE.cols * MINE.rows), lifts: 0, depth: 0 };
  if (isRecord(raw.mine)) {
    state.mine.lifts = Math.min(count(raw.mine.lifts), LIFTS);
    state.mine.depth = Math.min(count(raw.mine.depth), metres(MINE.rows - 1));
    if (raw.mine.lake === true) state.mine.lake = true;
  }
  if (isRecord(raw.finds)) for (const f of FINDS) if (count(raw.finds[f.id]) > 0) state.finds[f.id] = count(raw.finds[f.id]);
  if (isRecord(raw.bench)) for (const { id } of BENCHES) {
    const b = raw.bench[id];
    if (!isRecord(b)) continue;
    state.bench[id].from = Math.min(count(b.from, now), now);
    for (const k of Array.isArray(b.queue) ? b.queue.slice(0, 200) as unknown[] : []) if (isRecord(k) && isMaterialId(k.id) && craft(k.id)?.bench === id && count(k.n) > 0) state.bench[id].queue.push({ id: k.id, n: count(k.n) });
  }
  if (isRecord(raw.gear)) for (const { id } of GEAR) {
    const g = raw.gear[id], metal = isRecord(g) ? Math.min(count(g.metal), METALS.length - 1) : 0;
    if (metal > 0) state.gear[id] = { metal, stars: Math.min(3, Math.max(1, count((g as Record<string, unknown>).stars))) };
  }
  if (isRecord(raw.paint)) for (const id of Object.keys(UPGRADES) as BuildingId[]) {
    const k = count(raw.paint[id]);
    if (k > 0 && k < PAINTS) state.paint[id] = k;
  }
  const holds = WATER.can * CAN_FIELDS[state.gear.can.metal];
  state.can = Math.min(count(raw.can, holds), holds);
  state.weedAt = Math.min(count(raw.weedAt, now + WEED_MS), now + WEED_MS);
  state.crowAt = Math.min(count(raw.crowAt, now + CROW.every), now + CROW.every * 2);
  state.rainAt = Math.min(count(raw.rainAt, now), now);
  state.storm = Math.min(count(raw.storm, today), today);
  if (isRecord(raw.sky) && isWeatherId(raw.sky.weather) && count(raw.sky.day) >= today) state.sky = { day: count(raw.sky.day), weather: raw.sky.weather };
  state.silo = readChest(raw.silo, isCropId);
  state.barn = readChest(raw.barn, isGoodId);
  if (isRecord(raw.kitchen)) for (const { id } of STATIONS) {
    const k = raw.kitchen[id];
    if (!isRecord(k)) continue;
    const at = state.kitchen[id];
    at.places = Math.min(Math.max(count(k.places), START_PLACES), MAX_PLACES);
    let free = 0;
    for (const j of Array.isArray(k.jobs) ? k.jobs.slice(0, MAX_PLACES) as unknown[] : []) {
      if (!isRecord(j) || !isDishId(j.dish) || recipe(j.dish).station !== id) continue;
      // Jobs run one after the other, and none can start later than it was ordered.
      const start = Math.max(free, Math.min(count(j.start, now), Math.max(now, free)));
      const done = Math.min(Math.max(count(j.done), start), start + recipe(j.dish).minutes * 60_000);
      // Before version 13 there was a game of timing instead of the work by hand, also once for every dish.
      at.jobs.push({ dish: j.dish, start, done, ...((j.hand === true || j.tried === true) && { hand: true as const }), ...(count(j.more) > 0 && { more: Math.min(count(j.more), yieldOf(j.dish).n) }) });
      free = done;
    }
  }
  if (isRecord(raw.pens)) for (const p of PENS) {
    const herd = raw.pens[p.id];
    if (!isRecord(herd) || !Array.isArray(herd.animals)) continue;
    const at = state.pens[p.id], ms = p.minutes * 60_000;
    for (const a of herd.animals.slice(0, p.places(state.buildings[p.id])) as unknown[]) {
      if (!isRecord(a)) continue;
      const animal: Animal = { look: count(a.look) % LOOKS, meals: count(a.meals) };
      if (typeof a.name === 'string' && a.name.trim()) animal.name = a.name.trim().slice(0, MAX_NAME);
      // Version 12 brought hearts. Whoever has lived here for a while already likes it.
      const love = p.feed ? Math.min(MAX_LOVE, (input.version as number) < 12 ? Math.min(4, Math.floor(animal.meals / 5)) : count(a.love)) : 0;
      if (love) animal.love = love;
      for (const k of ['out', 'groomed'] as const) if (a[k] !== undefined && count(a[k]) <= today) animal[k] = count(a[k]);
      if (a.fed === true && isGrazerId(p.id)) animal.fed = true;
      if (a.done !== undefined || !p.feed) {
        animal.from = Math.min(count(a.from, now), now);
        animal.done = Math.min(count(a.done, now), animal.from + ms);
      }
      at.animals.push(animal);
    }
    if (herd.baby !== undefined && at.animals.length < p.places(state.buildings[p.id])) at.baby = Math.min(count(herd.baby, now), now + BREEDING.minutes * 60_000);
  }
  if (isRecord(raw.dog)) state.dog = { collar: count(raw.dog.collar) % COLLARS, ...(typeof raw.dog.name === 'string' && raw.dog.name.trim() && { name: raw.dog.name.trim().slice(0, MAX_NAME) }) };
  const { jetty } = state.buildings;
  if (isRecord(raw.caught)) for (const f of FISH) {
    const c = raw.caught[f.id];
    if (isRecord(c) && count(c.n) > 0) state.caught[f.id] = { n: count(c.n), best: Math.min(Math.max(count(c.best), f.grams[0]), f.grams[1]) };
  }
  if (Array.isArray(raw.traps)) for (const t of raw.traps.slice(0, TRAPS_AT[jetty]) as unknown[]) {
    if (!isRecord(t) || !isWaterId(t.water) || jetty < water(t.water).jetty) continue;
    const part = (v: unknown): number => (typeof v === 'number' && v >= 0 && v <= 1 ? v : 0.5);
    const start = Math.min(count(t.start, now), now);
    state.traps.push({ water: t.water, x: part(t.x), y: part(t.y), start, done: Math.min(count(t.done), start + TRAP_MS) });
  }
  if (Array.isArray(raw.tanks)) for (let i = 0; i < TANKS_AT[jetty]; i++) {
    const t: unknown = raw.tanks[i];
    if (!isRecord(t) || typeof t.fish !== 'string' || !canBreed(t.fish)) continue;
    const from = Math.min(count(t.from, now), now);
    state.tanks[i] = t.done === undefined ? { fish: t.fish } : { fish: t.fish, from, done: Math.min(count(t.done), from + tankMs(fish(t.fish))) };
  }
  if (isRecord(raw.bought)) for (const [id, b] of Object.entries(raw.bought)) {
    if (isCropId(id) && isRecord(b) && count(b.n) > 0) state.bought[id] = { n: Math.min(count(b.n), SUPPLY_AT[state.buildings.market]), at: Math.min(count(b.at), now) };
  }
  if (isRecord(raw.sold)) for (const [id, b] of Object.entries(raw.sold)) {
    if ((isCropId(id) || isGoodId(id)) && isRecord(b) && count(b.n) > 0) state.sold[id] = { n: Math.min(count(b.n), SUPPLY_AT[state.buildings.market] * GLUT.shelves), at: Math.min(count(b.at), now) };
  }
  if (raw.spring !== undefined) {
    state.spring = Math.min(count(raw.spring, now), now);
    state.seen = Math.min(count(raw.seen), seasonCount(state.spring, now));
  }
  if (Array.isArray(raw.orders)) for (const o of raw.orders.slice(0, ORDERS_AT.at(-1)) as unknown[]) {
    if (!isRecord(o)) continue;
    const needs = (Array.isArray(o.needs) ? o.needs.slice(0, 3) as unknown[] : []).flatMap((k) => (isRecord(k) && (isCropId(k.id) || isGoodId(k.id)) && count(k.n) > 0 ? [{ id: k.id, n: count(k.n) }] : []));
    if (needs.length) state.orders.push({ who: count(o.who) % 8, needs, coins: Math.min(count(o.coins), 20_000) });
    else state.orders.push({ until: Math.min(count(o.until), now + SWAP_MS) });
  }
  state.delivered = count(raw.delivered);
  state.presents = Math.min(count(raw.presents), Math.floor(state.delivered / PRESENT_EVERY));
  state.saplings = Math.min(count(raw.saplings), 99);
  if (Array.isArray(raw.learned)) state.learned = ACTIONS.filter((a) => (raw.learned as unknown[]).includes(a));
  if (isRecord(raw.stats)) {
    state.stats = { sown: count(raw.stats.sown), harvested: count(raw.stats.harvested), earned: count(raw.stats.earned), cooked: count(raw.stats.cooked) };
  }
  const { plots, tiles } = raw as { plots: unknown[]; tiles: unknown[] };
  state.plots = state.plots.map((start, i) => start || plots[i] === true);
  if (isRecord(raw.crow) && state.plots[count(raw.crow.plot, -1)]) state.crow = { plot: count(raw.crow.plot), until: Math.min(count(raw.crow.until), now + CROW.stay) };
  if (Array.isArray(raw.wild)) state.wild = state.wild.map((_, i) => { const k = (raw.wild as unknown[])[i]; return isWildKind(k) && state.plots[Math.floor(i / TILES_PER_PLOT)] ? k : null; });
  state.tiles = state.tiles.map((_, i) => {
    const t: unknown = tiles[i];
    if (!ownsPlot(state, Math.floor(i / TILES_PER_PLOT)) || state.wild[i] || !isRecord(t) || !isCropId(t.crop)) return null;
    const { plant } = crop(t.crop);
    // A computer clock that was set back would leave plants stuck in the future.
    // Only trees wait for a season that is still to come.
    const tile: Tile = { crop: t.crop, at: Math.min(count(t.at, now), plant === 'tree' && state.spring !== undefined && !isGlassPlot(Math.floor(i / TILES_PER_PLOT)) ? now + YEAR_MS - SEASON_MS : now) };
    if (t.regrow === true && plant === 'tree') tile.regrow = true;
    for (const k of ['meal', 'rich', 'weed'] as const) if (t[k] === true) tile[k] = true;
    const picked = count(t.picked), wet = count(t.wet);
    if (picked > 0 && picked < 2 ** HARVEST[plant].parts - 1) tile.picked = picked;
    if (wet > 0 && wet < 2 ** WATER.phases) tile.wet = wet;
    return tile;
  });
  if (Array.isArray(raw.rich)) state.rich = state.tiles.map((_, i) => i).filter((i) => (raw.rich as unknown[]).includes(i) && ownsPlot(state, Math.floor(i / TILES_PER_PLOT)) && !state.tiles[i]);
  if (input.version < 10) credit(state);
  return state;
}
