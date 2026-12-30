/** What buildings are made of. It lies in the yard, where there is always room, and nobody buys it back. */
export type MaterialId =
  | 'log' | 'plank' | 'hardwood' | 'beam' | 'resin' | 'stone' | 'clay' | 'brick' | 'sand' | 'glass' | 'coal'
  | 'copper-ore' | 'nails' | 'iron-ore' | 'fittings' | 'gold-ore' | 'gold-bar' | 'crystal' | 'compost';

export interface Material {
  id: MaterialId;
  name: string;
  /** Farm level that has the first use for it, or the first place to find it. */
  level: number;
  /** What the merchant asks for one. He does not have everything. */
  price?: number;
  /** Where it comes from, for the Farm Book. */
  from: string;
}

export const MATERIALS: readonly Material[] = [
  { id: 'log', name: 'Logs', level: 1, from: 'From birches and pines in the woods, and from stumps on new land.' },
  { id: 'plank', name: 'Planks', level: 2, price: 2, from: 'The saw makes two out of every log.' },
  { id: 'hardwood', name: 'Hardwood', level: 6, from: 'From the old oaks in the woods. They take an iron axe.' },
  { id: 'beam', name: 'Beams', level: 6, price: 40, from: 'The saw cuts one out of every piece of hardwood.' },
  { id: 'resin', name: 'Resin', level: 4, from: 'Drips out of pines. As lamp oil it brings more light into the mine.' },
  { id: 'stone', name: 'Stones', level: 1, price: 2, from: 'From the quarry, the mine and boulders in the woods, and from rocks on new land.' },
  { id: 'clay', name: 'Clay', level: 3, from: 'From the quarry, and from the top of the mine.' },
  { id: 'brick', name: 'Bricks', level: 3, price: 10, from: 'The kiln bakes them out of clay.' },
  { id: 'sand', name: 'Sand', level: 3, from: 'From the quarry, and from the top of the mine.' },
  { id: 'glass', name: 'Glass', level: 5, price: 40, from: 'The kiln melts it out of sand.' },
  { id: 'coal', name: 'Coal', level: 3, from: 'From the quarry and the mine. Kiln and forge burn it.' },
  { id: 'copper-ore', name: 'Copper Ore', level: 4, from: 'From the mine, below 20 m.' },
  { id: 'nails', name: 'Nails', level: 4, price: 16, from: 'The forge makes them out of copper ore.' },
  { id: 'iron-ore', name: 'Iron Ore', level: 6, from: 'From the mine, below 40 m. It takes a copper pickaxe.' },
  { id: 'fittings', name: 'Fittings', level: 6, price: 90, from: 'The forge makes them out of iron ore.' },
  { id: 'gold-ore', name: 'Gold Ore', level: 8, from: 'From the mine, below 60 m. It takes an iron pickaxe.' },
  { id: 'gold-bar', name: 'Gold Bars', level: 8, price: 600, from: 'The forge casts them out of gold ore.' },
  { id: 'crystal', name: 'Crystals', level: 10, price: 1_000, from: 'From the mine, below 80 m. It takes a gold pickaxe.' },
  { id: 'compost', name: 'Compost', level: 1, from: 'From weeds, and from bushes on new land. Works like bone meal.' },
];
const BY_ID = new Map(MATERIALS.map((m) => [m.id as string, m]));
export const isMaterialId = (id: unknown): id is MaterialId => typeof id === 'string' && BY_ID.has(id);
export const material = (id: MaterialId): Material => BY_ID.get(id)!;

export type Bill = readonly { id: MaterialId; n: number }[];
/** What the merchant asks for all of it. */
export const billPrice = (bill: Bill): number => bill.reduce((sum, m) => sum + m.n * (material(m.id).price ?? 0), 0);

// ---- woods

/** Three clearings in the woods. The better the axe, the further in it goes. */
export type WoodId = 'birch' | 'pine' | 'oak';
export interface Wood {
  id: WoodId;
  name: string;
  level: number;
  /** Metal of the axe it takes, 0 for the old one. */
  axe: number;
  /** Trees in a row, and how many there are. */
  row: number;
  trees: number;
  /** Points of the notch that bring a tree down. A good hit counts double. */
  notch: number;
  /** What a tree is good for, and how much of it when it came down together with another one. */
  gives: MaterialId;
  n: number;
  chain: number;
  resin?: number;
}
export const WOODS: readonly Wood[] = [
  { id: 'birch', name: 'Birches', level: 2, axe: 0, row: 5, trees: 10, notch: 4, gives: 'log', n: 2, chain: 3 },
  { id: 'pine', name: 'Pines', level: 4, axe: 1, row: 5, trees: 10, notch: 6, gives: 'log', n: 3, chain: 4, resin: 1 },
  { id: 'oak', name: 'Old Oaks', level: 6, axe: 2, row: 3, trees: 6, notch: 8, gives: 'hardwood', n: 4, chain: 5 },
];
export const wood = (id: WoodId): Wood => WOODS.find((w) => w.id === id)!;
/** Farm level that opens the woods, and with them the saw and the merchant's shelf. */
export const WOODS_AT = WOODS[0].level;
/** Boulders lie between the birches. */
export const BOULDERS = 4, STONES = 6;
/** Until the woods have grown back: a few hours on their own, two farm days with a sapling. Boulders turn up again after the same time. */
export const REGROW_MS = 240 * 60_000, SAPLING_MS = 48 * 60_000;

// ---- workshop

/** Benches in the workshop. Each one works alone, or somebody does it by hand and it is done at once. */
export type BenchId = 'saw' | 'kiln' | 'forge';
export const BENCHES: readonly { id: BenchId; name: string; level: number }[] = [{ id: 'saw', name: 'Saw', level: 2 }, { id: 'kiln', name: 'Kiln', level: 3 }, { id: 'forge', name: 'Forge', level: 4 }];
export const bench = (id: BenchId): (typeof BENCHES)[number] => BENCHES.find((b) => b.id === id)!;
/** One batch of something: what goes in, how many come out, and how long the bench takes for it on its own. */
export interface Craft { id: MaterialId; bench: BenchId; level: number; needs: Bill; n: number; ms: number }
const batch = (id: MaterialId, at: BenchId, level: number, n: number, minutes: number, from: MaterialId, k: number, coal = 1): Craft =>
  ({ id, bench: at, level, n, ms: minutes * 60_000, needs: [{ id: from, n: k }, ...(coal ? [{ id: 'coal' as const, n: coal }] : [])] });
export const CRAFTS: readonly Craft[] = [
  batch('plank', 'saw', 2, 2, 1, 'log', 1, 0),
  batch('beam', 'saw', 6, 1, 1, 'hardwood', 1, 0),
  batch('brick', 'kiln', 3, 4, 2, 'clay', 4),
  batch('glass', 'kiln', 5, 2, 2, 'sand', 4),
  batch('nails', 'forge', 4, 2, 2, 'copper-ore', 2),
  batch('fittings', 'forge', 6, 1, 2, 'iron-ore', 2),
  batch('gold-bar', 'forge', 8, 1, 4, 'gold-ore', 2),
];
export const craft = (id: MaterialId): Craft | undefined => CRAFTS.find((c) => c.id === id);

// ---- land and field

/** What stands on new land, the swings it takes, and what it leaves behind. */
export type WildKind = 'stump' | 'rock' | 'bush';
export const WILD: Record<WildKind, { hits: number; gives: MaterialId; n: number }> = {
  stump: { hits: 3, gives: 'log', n: 2 },
  rock: { hits: 3, gives: 'stone', n: 4 },
  bush: { hits: 2, gives: 'compost', n: 1 },
};
export const isWildKind = (id: unknown): id is WildKind => typeof id === 'string' && Object.hasOwn(WILD, id);
/** Every new piece of land has two of each, never in the same order as the one before. */
export function overgrown(plot: number): WildKind[] {
  const list: WildKind[] = ['stump', 'rock', 'bush', 'stump', 'rock', 'bush'];
  for (let i = list.length - 1, k = plot * 7 + 3; i > 0; i--, k = (k * 5 + 1) % 97) [list[i], list[k % (i + 1)]] = [list[k % (i + 1)], list[i]];
  return list;
}

/** Every phase of growing can be watered once. The old can holds water for one piece of land. */
export const WATER = { phases: 3, saves: 0.1, can: 6 };
/** Weeds come up between plants, one after the other, and never more than there are pieces of land. */
export const WEED_MS = 5 * 60_000;
/** Whatever grows after these gives one more. */
export const LEGUMES: readonly string[] = ['peas', 'soybean'];
