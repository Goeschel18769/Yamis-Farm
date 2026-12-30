import type { Action } from './harvest';

/** Every kind of animal has a pen of its own. */
export type PenId = 'coop' | 'cowbarn' | 'goatshed' | 'fold' | 'pigpen' | 'hives';

export interface Pen {
  id: PenId;
  /** One animal. */
  animal: string;
  /** Price of a young one, before the livestock market moves. */
  price: number;
  /** What one meal is: units of a crop, or of any one vegetable. Bees find their own. */
  feed?: { id: string; n: number };
  minutes: number;
  product: { id: string; n: number };
  /** Meals until it is fully grown. */
  grown: number;
  /** How the product is taken by hand, and how many times. */
  action: Action;
  parts: number;
  /** What the butcher charges, and what he makes of it at which level. */
  fee: number;
  loot: readonly { stage: number; id: string; n: number }[];
  /** Animals it holds at a level. */
  places: (level: number) => number;
}

const bigPen = (start: number) => (level: number): number => (level ? start + Math.floor((level - 1) / 2) : 0);
const loot = (text: string): Pen['loot'] => text.split(', ').map((s) => { const [stage, n, id] = s.split(' '); return { stage: +stage, n: +n, id }; });

export const PENS: readonly Pen[] = [
  { id: 'coop', animal: 'Chicken', price: 60, feed: { id: 'wheat', n: 2 }, minutes: 20, product: { id: 'egg', n: 2 }, grown: 10, action: 'gather', parts: 2, fee: 5, loot: loot('1 2 poultry, 2 3 feathers, 2 1 bones, 3 1 chicken-liver'), places: (l) => (l ? l + 2 : 0) },
  { id: 'cowbarn', animal: 'Cow', price: 400, feed: { id: 'oats', n: 4 }, minutes: 60, product: { id: 'milk', n: 3 }, grown: 12, action: 'milk', parts: 3, fee: 50, loot: loot('1 8 beef, 2 2 cowhide, 2 4 bones, 3 2 beef-liver'), places: bigPen(2) },
  { id: 'goatshed', animal: 'Goat', price: 300, feed: { id: 'barley', n: 3 }, minutes: 90, product: { id: 'goat-milk', n: 2 }, grown: 10, action: 'milk', parts: 2, fee: 35, loot: loot('1 6 goat-meat, 2 1 goatskin, 2 2 bones, 3 2 goat-kidneys'), places: bigPen(2) },
  { id: 'fold', animal: 'Sheep', price: 350, feed: { id: 'oats', n: 4 }, minutes: 180, product: { id: 'wool', n: 2 }, grown: 10, action: 'shear', parts: 6, fee: 40, loot: loot('1 6 lamb, 2 1 sheepskin, 2 2 bones, 3 2 lamb-heart'), places: bigPen(2) },
  { id: 'pigpen', animal: 'Pig', price: 500, feed: { id: 'any-vegetable', n: 5 }, minutes: 240, product: { id: 'truffle', n: 1 }, grown: 8, action: 'dig', parts: 3, fee: 55, loot: loot('1 12 pork, 2 2 pigskin, 2 3 bones, 3 2 pork-liver'), places: bigPen(2) },
  { id: 'hives', animal: 'Bees', price: 250, minutes: 240, product: { id: 'honey', n: 2 }, grown: 0, action: 'draw', parts: 2, fee: 0, loot: [], places: bigPen(1) },
];

const BY_ID = new Map(PENS.map((p) => [p.id as string, p]));
export const isPenId = (id: unknown): id is PenId => typeof id === 'string' && BY_ID.has(id);
export const pen = (id: PenId): Pen => BY_ID.get(id)!;

/** Every second level makes the big animals (and the bees) 5% faster. Chickens get another place instead. */
export const penSpeed = (id: PenId, level: number): number => (id === 'coop' ? 1 : 1 - 0.05 * Math.floor(level / 2));

/** Prices on the livestock market change every six hours, by up to 15%. */
export const SWING = 0.15;
export const SWING_MS = 6 * 3_600_000;
export function swing(id: PenId, now: number): number {
  const window = Math.floor(now / SWING_MS);
  const x = Math.sin(window * 12.9898 + PENS.findIndex((p) => p.id === id) * 78.233) * 43758.5453;
  return 1 - SWING + (x - Math.floor(x)) * SWING * 2;
}

export type Age = 'Young' | 'Half grown' | 'Fully grown' | 'Old';
export function ageOf(p: Pen, meals: number): Age {
  return meals >= p.grown * 3 ? 'Old' : meals >= p.grown ? 'Fully grown' : meals >= p.grown / 2 ? 'Half grown' : 'Young';
}

export const sizeOf = (p: Pen, meals: number): 'young' | 'half' | 'grown' => (meals >= p.grown ? 'grown' : meals >= p.grown / 2 ? 'half' : 'young');

/** Part of the young price an animal sells for: more while it grows, less again when it gets old. */
export function worth(p: Pen, meals: number): number {
  if (!p.grown) return 0.7;
  if (meals < p.grown) return 0.7 + (0.6 * meals) / p.grown;
  return 1.3 - 0.3 * Math.min(1, Math.max(0, meals / p.grown - 2));
}

/** Every heart is worth a tenth more milk, eggs or wool. They are counted in halves, and nobody ever loses one. */
export const MAX_LOVE = 10, LOVE = 0.05;
/** Once a farm day the dog brings them out to the pasture, where they look for food on their own. Pigs and bees stay at home. */
export type GrazerId = 'coop' | 'cowbarn' | 'goatshed' | 'fold';
export const GRAZERS: readonly GrazerId[] = ['coop', 'cowbarn', 'goatshed', 'fold'];
export const isGrazerId = (id: unknown): id is GrazerId => (GRAZERS as readonly unknown[]).includes(id);
/** The puppy comes with this farm level. */
export const DOG_AT = 3;
/** It is grown up after it has brought so many animals out. */
export const PUP = 20;
/** Colours to choose from for its collar. */
export const COLLARS = 6;
/** Seconds for three stars: some to begin with, and some for every animal. Twice as many are still good for two. Every star leaves a bit of compost behind. */
export const HERDING: Record<GrazerId, readonly [start: number, each: number]> = { coop: [9, 1.4], cowbarn: [8, 2], goatshed: [8, 1.6], fold: [8, 1.2] };
export const herdTime = (id: GrazerId, n: number): number => HERDING[id][0] + HERDING[id][1] * n;
export const herdStars = (id: GrazerId, n: number, seconds: number): number => (seconds <= herdTime(id, n) ? 3 : seconds <= herdTime(id, n) * 2 ? 2 : 1);

/** Two grown animals can have a young one from this farm level. It takes four extra meals and some time. */
export const BREEDING = { farm: 8, meals: 4, minutes: 480 };
export const MAX_NAME = 14;
/** Every kind comes in three coats. */
export const LOOKS = 3;
export const anyLook = (): number => Math.floor(Math.random() * LOOKS);
