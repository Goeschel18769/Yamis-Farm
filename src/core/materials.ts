/** What buildings are made of. It lies in the yard, where there is always room, and nobody buys it back. */
export type MaterialId = 'log' | 'plank' | 'stone' | 'compost';

export interface Material {
  id: MaterialId;
  name: string;
  /** What the merchant asks for one. He does not have everything. */
  price?: number;
  /** Where it comes from, for the Farm Book. */
  from: string;
}

export const MATERIALS: readonly Material[] = [
  { id: 'log', name: 'Logs', from: 'From birches in the woods, and from stumps on new land.' },
  { id: 'plank', name: 'Planks', price: 2, from: 'The saw makes two out of every log. The merchant has some too.' },
  { id: 'stone', name: 'Stones', price: 2, from: 'From boulders in the woods, and from rocks on new land. The merchant has some too.' },
  { id: 'compost', name: 'Compost', from: 'From weeds, and from bushes on new land. Works like bone meal.' },
];
const BY_ID = new Map(MATERIALS.map((m) => [m.id as string, m]));
export const isMaterialId = (id: unknown): id is MaterialId => typeof id === 'string' && BY_ID.has(id);
export const material = (id: MaterialId): Material => BY_ID.get(id)!;

export type Bill = readonly { id: MaterialId; n: number }[];
/** What the merchant asks for all of it. */
export const billPrice = (bill: Bill): number => bill.reduce((sum, m) => sum + m.n * (material(m.id).price ?? 0), 0);

/** The saw cuts a log into this many planks. Alone it takes a minute for each log. */
export const PLANKS_PER_LOG = 2;
export const SAW_MS = 60_000;

/** The woods have two rows of birches and a few boulders. */
export const WOODS_AT = 2;
export const ROWS = 2, ROW = 5, TREES = ROWS * ROW, BOULDERS = 4;
/** Points of the notch that bring a tree down. A good hit counts double. */
export const NOTCH = 4;
/** Logs of a birch, and one more when it came down together with another one. */
export const LOGS = 2, CHAIN_LOGS = 3;
export const STONES = 6;
/** Until the woods have grown back: a few hours on their own, two farm days with a sapling. Boulders turn up again after the same time. */
export const REGROW_MS = 240 * 60_000, SAPLING_MS = 48 * 60_000;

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

/** Every phase of growing can be watered once. The can holds water for one piece of land. */
export const WATER = { phases: 3, saves: 0.1, can: 6 };
/** Weeds come up between plants, one after the other, and never more than there are pieces of land. */
export const WEED_MS = 5 * 60_000;
/** Whatever grows after these gives one more. */
export const LEGUMES: readonly string[] = ['peas', 'soybean'];
