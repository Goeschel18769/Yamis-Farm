import { FISH, type FishBody } from './fish';

/** Things in the barn that come from animals and from the water rather than from the stove. */
export type GoodShape = FishBody | 'lure' | 'egg' | 'milk' | 'wool' | 'truffle' | 'honey' | 'meat' | 'drumstick' | 'hide' | 'feather' | 'bone' | 'organ' | 'leather' | 'meal';

export interface Good {
  id: string;
  name: string;
  price: number;
  /** Farm level from which it can be had. */
  level: number;
  shape: GoodShape;
  color: string;
  /** Almost worthless raw, but counts fourfold in a dish. */
  offal: boolean;
}

type Row = [name: string, price: number, level: number, shape: GoodShape, color: string, offal?: true];
const ROWS: Row[] = [
  ['Egg', 9, 2, 'egg', '#f2dfc0'],
  ['Milk', 16, 3, 'milk', '#f7f9fb'],
  ['Goat Milk', 26, 3, 'milk', '#f3ead2'],
  ['Wool', 38, 5, 'wool', '#f1ead9'],
  ['Truffle', 90, 6, 'truffle', '#5a4030'],
  ['Honey', 40, 7, 'honey', '#f0a81f'],
  ['Poultry', 35, 4, 'drumstick', '#e8a98c'],
  ['Beef', 70, 4, 'meat', '#c23a33'],
  ['Goat Meat', 65, 4, 'meat', '#b5463c'],
  ['Lamb', 78, 5, 'meat', '#cf5a52'],
  ['Pork', 55, 6, 'meat', '#e08078'],
  ['Feathers', 3, 6, 'feather', '#d9d4cc'],
  ['Cowhide', 40, 6, 'hide', '#efe6d8'],
  ['Goatskin', 35, 6, 'hide', '#b59a78'],
  ['Sheepskin', 40, 6, 'hide', '#f1ead9'],
  ['Pigskin', 30, 6, 'hide', '#eab0a0'],
  ['Bones', 5, 6, 'bone', '#e8dfca'],
  ['Leather', 45, 6, 'leather', '#a9683a'],
  ['Bone Meal', 18, 6, 'meal', '#f0e9d8'],
  ['Bait', 6, 6, 'lure', '#3f8fd8'],
  ['Chicken Liver', 5, 8, 'organ', '#9c3b32', true],
  ['Beef Liver', 12, 8, 'organ', '#7d2a2a', true],
  ['Goat Kidneys', 8, 8, 'organ', '#8f3d3a', true],
  ['Lamb Heart', 10, 8, 'organ', '#b03a3a', true],
  ['Pork Liver', 11, 8, 'organ', '#8a3230', true],
];

const FROM_FARM: readonly Good[] = ROWS.map(([name, price, level, shape, color, offal = false]) => ({ id: name.toLowerCase().replaceAll(' ', '-'), name, price, level, shape, color, offal }));
export const GOODS: readonly Good[] = [...FROM_FARM, ...FISH.map((f) => ({ id: f.id, name: f.name, price: f.price, level: f.level, shape: f.body, color: f.color, offal: false }))];
const BY_ID = new Map(GOODS.map((g) => [g.id, g]));

export const isRawId = (id: unknown): id is string => typeof id === 'string' && BY_ID.has(id);
export function good(id: string): Good {
  const g = BY_ID.get(id);
  if (!g) throw new Error(`Unknown good: ${id}`);
  return g;
}
