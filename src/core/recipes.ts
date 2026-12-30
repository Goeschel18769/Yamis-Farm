import { crop, isCropId } from './crops';
import { FISH, isFishId } from './fish';
import { good, isRawId } from './goods';

/** Things that do the work: most stand in the kitchen, three in the workshop behind the butcher's. */
export type StationId = 'mill' | 'oven' | 'pot' | 'board' | 'churn' | 'press' | 'skillet' | 'jar' | 'smoker' | 'tannery' | 'grinder' | 'bench';
export interface StationKind {
  id: StationId;
  name: string;
  /** Building it stands in, and the level of it that brings the station. */
  at: 'farmhouse' | 'butcher';
  house: number;
}
export const STATIONS: readonly StationKind[] = [
  { id: 'mill', name: 'Mill', at: 'farmhouse', house: 1 },
  { id: 'oven', name: 'Oven', at: 'farmhouse', house: 1 },
  { id: 'pot', name: 'Pot', at: 'farmhouse', house: 2 },
  { id: 'board', name: 'Cutting Board', at: 'farmhouse', house: 3 },
  { id: 'churn', name: 'Churn', at: 'farmhouse', house: 3 },
  { id: 'press', name: 'Cheese Press', at: 'farmhouse', house: 3 },
  { id: 'skillet', name: 'Skillet', at: 'farmhouse', house: 4 },
  { id: 'smoker', name: 'Smoker', at: 'farmhouse', house: 5 },
  { id: 'jar', name: 'Preserving Jar', at: 'farmhouse', house: 6 },
  { id: 'tannery', name: 'Tannery', at: 'butcher', house: 2 },
  { id: 'grinder', name: 'Bone Mill', at: 'butcher', house: 2 },
  { id: 'bench', name: 'Bait Bench', at: 'butcher', house: 2 },
];
export const station = (id: StationId): StationKind => STATIONS.find((s) => s.id === id)!;

/** Ingredients the cook may choose freely. */
export type Free = 'any-vegetable' | 'any-herb' | 'any-fish';
export const FREE: Record<Free, { name: string; price: number; of: readonly string[] }> = {
  'any-vegetable': {
    name: 'Any vegetable', price: 8,
    of: ['carrot', 'lettuce', 'potato', 'corn', 'tomato', 'onion', 'cucumber', 'beetroot', 'peas', 'turnip', 'cabbage', 'kale', 'leek', 'garlic', 'chili', 'bell-pepper', 'eggplant', 'pumpkin'],
  },
  'any-herb': { name: 'Any herb', price: 8, of: ['parsley', 'mint', 'basil', 'rosemary'] },
  // Rare ones are too good for a soup.
  'any-fish': { name: 'Any fish', price: 10, of: FISH.filter((f) => f.body === 'fish' && (f.rarity === 'common' || f.rarity === 'normal')).map((f) => f.id) },
};
export const isFree = (id: string): id is Free => Object.hasOwn(FREE, id);

export type DishShape = 'smoked' | 'bowl' | 'loaf' | 'plate' | 'salad' | 'pie' | 'jar' | 'bag' | 'bottle' | 'cup' | 'block' | 'wedge' | 'burger' | 'hide';

export interface Recipe {
  id: string;
  name: string;
  station: StationId;
  /** Farm level that unlocks it. */
  level: number;
  minutes: number;
  needs: readonly { id: string; n: number }[];
  /** Ingredient for other dishes rather than a meal. */
  part: boolean;
  /** Market price of one, without stars. */
  price: number;
  shape: DishShape;
  color: string;
  /** What comes out when it is not the dish itself. */
  gives?: { id: string; n: number };
}

type Row = [name: string, station: StationId, level: number, minutes: number, needs: string, shape: DishShape, color: string, part?: true];

const ROWS: Row[] = [
  ['Flour', 'mill', 1, 1, '2 wheat', 'bag', '#f1e6cf', true],
  ['Bread', 'oven', 1, 2, '2 flour', 'loaf', '#c98a45'],
  ['Carrot Bread', 'oven', 1, 4, '1 flour, 2 carrot', 'loaf', '#dd8a3a'],
  ['Cornmeal', 'mill', 2, 2, '2 corn', 'bag', '#f2d469', true],
  ['Garden Soup', 'pot', 2, 5, '4 any-vegetable', 'bowl', '#e0893a'],
  ['Porridge', 'pot', 2, 4, '3 oats', 'bowl', '#e6d3a8'],
  ['Baked Potato', 'oven', 2, 6, '2 potato', 'plate', '#c79a5b'],
  ['Cornbread', 'oven', 2, 6, '2 cornmeal', 'loaf', '#f0c040'],
  ['Wild Garlic Soup', 'pot', 2, 6, '3 wild-garlic, 1 potato', 'bowl', '#8fbf5a'],
  ['Boiled Eggs', 'pot', 2, 3, '2 egg', 'plate', '#f7d038'],
  ['Egg Bread', 'oven', 2, 6, '2 flour, 1 egg', 'loaf', '#e6b04a'],
  ['Garden Salad', 'board', 3, 3, '1 lettuce, 1 cucumber, 1 tomato', 'salad', '#e23b2a'],
  ['Barley Salad', 'board', 3, 5, '2 barley, 1 cucumber, 1 any-herb', 'salad', '#d9b45c'],
  ['Onion Soup', 'pot', 3, 10, '3 onion, 1 bread', 'bowl', '#b9702e'],
  ['Mint Tea', 'pot', 3, 5, '3 mint', 'cup', '#7fc89a'],
  ['Butter', 'churn', 3, 5, '1 milk', 'block', '#f7df7a', true],
  ['Cheese', 'press', 3, 12, '2 milk', 'wedge', '#f2c230', true],
  ['Goat Cheese', 'press', 3, 15, '1 goat-milk', 'wedge', '#f6efdc', true],
  ['Egg Salad', 'board', 3, 4, '2 egg, 1 lettuce', 'salad', '#f7d038'],
  ['Shepherds Salad', 'board', 3, 6, '1 goat-cheese, 1 cucumber, 1 tomato', 'salad', '#f6efdc'],
  ['Fish Soup', 'pot', 3, 12, '2 any-fish, 1 potato, 1 onion', 'bowl', '#d9b98a'],
  ['Raspberry Tart', 'oven', 3, 10, '1 flour, 1 butter, 3 raspberry', 'pie', '#e0305a'],
  ['Tomato Sauce', 'pot', 4, 10, '3 tomato, 1 onion, 1 basil', 'jar', '#d4392a', true],
  ['Garden Pan', 'skillet', 4, 10, '3 any-vegetable, 1 any-herb', 'plate', '#d98032'],
  ['Potato Rosti', 'skillet', 4, 8, '3 potato, 1 onion', 'plate', '#e0a83c'],
  ['Rye Bread', 'oven', 4, 12, '1 flour, 2 rye', 'loaf', '#8a5a35'],
  ['Borscht', 'pot', 4, 15, '3 beetroot, 1 potato, 1 onion', 'bowl', '#a3274f'],
  ['Pizza', 'oven', 4, 15, '2 flour, 1 tomato-sauce, 1 basil', 'pie', '#e2512f'],
  ['Omelette', 'skillet', 4, 8, '3 egg, 1 any-herb', 'plate', '#f3c93a'],
  ['Pancakes', 'skillet', 4, 8, '1 flour, 1 egg, 1 milk', 'plate', '#dfa050'],
  ['Beef Burger', 'skillet', 4, 18, '1 bread, 1 beef, 1 cheese, 1 lettuce', 'burger', '#8c4a2c'],
  ['Beef Stew', 'pot', 4, 20, '1 beef, 2 potato, 1 carrot', 'bowl', '#8c4a2c'],
  ['Chicken Soup', 'pot', 4, 15, '1 poultry, 1 carrot, 1 onion, 1 parsley', 'bowl', '#ecc65a'],
  ['Fried Perch', 'skillet', 4, 10, '1 perch, 2 potato', 'plate', '#cfa04a'],
  ['Baked Carp', 'oven', 4, 14, '1 carp, 1 onion, 1 any-herb', 'plate', '#b98a45'],
  ['Chanterelle Toast', 'skillet', 4, 10, '1 bread, 1 butter, 3 chanterelle', 'plate', '#f0a81f'],
  ['Hazelnut Cake', 'oven', 4, 15, '1 flour, 1 egg, 1 butter, 3 hazelnut', 'pie', '#b9803f'],
  ['Sunflower Oil', 'mill', 5, 10, '2 sunflower', 'bottle', '#f0c62e', true],
  ['Tofu', 'pot', 5, 12, '2 soybean', 'block', '#efe6cf', true],
  ['Coleslaw', 'board', 5, 8, '1 cabbage, 1 carrot, 1 onion', 'salad', '#f0801f'],
  ['Kale Chips', 'oven', 5, 15, '3 kale', 'plate', '#4c8f55'],
  ['Fries', 'skillet', 5, 12, '3 potato, 1 sunflower-oil', 'plate', '#f3c545'],
  ['Pasta Sheets', 'board', 5, 8, '1 flour, 1 egg', 'block', '#f0d78a', true],
  ['Lasagne', 'oven', 5, 35, '2 pasta-sheets, 1 tomato-sauce, 1 cheese, 1 beef', 'plate', '#c8462c'],
  ['Lamb Skewers', 'skillet', 5, 20, '1 lamb, 1 onion, 1 any-herb', 'plate', '#a8553a'],
  ['Smoked Trout', 'smoker', 5, 20, '1 trout', 'smoked', '#d08a3c'],
  ['Smoked Eel', 'smoker', 5, 30, '1 eel', 'smoked', '#7a5a34'],
  ['Trout Sandwich', 'board', 5, 8, '1 bread, 1 smoked-trout, 1 cucumber', 'burger', '#e0a060'],
  ['Fish and Chips', 'skillet', 5, 20, '1 any-fish, 1 fries, 1 peas', 'plate', '#e6b85a'],
  ['Baked Pike', 'oven', 5, 30, '1 pike, 1 butter, 1 any-herb', 'plate', '#9aa860'],
  ['Juniper Lamb', 'oven', 5, 30, '1 lamb, 3 juniper, 2 potato, 1 onion', 'plate', '#8a4a3a'],
  ['Morel Pasta', 'skillet', 5, 18, '1 pasta-sheets, 1 butter, 3 morel', 'plate', '#b98a55'],
  ['Pine Nut Pesto', 'board', 5, 10, '3 pine-nut, 2 basil, 1 sunflower-oil', 'jar', '#6f9f3c'],
  ['Sugar', 'mill', 6, 10, '1 sugar-beet', 'bag', '#ffffff', true],
  ['Garlic Bread', 'oven', 6, 15, '1 bread, 1 garlic, 1 sunflower-oil', 'loaf', '#e0b45c'],
  ['Fried Rice', 'skillet', 6, 20, '2 rice, 1 tofu, 1 any-vegetable', 'plate', '#efe0b0'],
  ['Garden Chili', 'pot', 6, 25, '2 chili, 1 tomato, 1 corn, 1 onion', 'bowl', '#b9301f'],
  ['Strawberry Jam', 'jar', 6, 20, '3 strawberry, 1 sugar', 'jar', '#e8344a'],
  ['Pickles', 'jar', 6, 30, '4 cucumber', 'jar', '#6f9f3c'],
  ['Goat Curry', 'pot', 6, 30, '1 goat-meat, 1 chili, 1 rice', 'bowl', '#d98a1f'],
  ['Pork Sausage', 'skillet', 6, 20, '1 pork, 1 garlic', 'plate', '#b5563c'],
  ['Carbonara', 'skillet', 6, 30, '1 pasta-sheets, 1 pork, 1 egg, 1 cheese', 'plate', '#f2dc9a'],
  ['Smoked Salmon', 'smoker', 6, 35, '1 salmon', 'smoked', '#e8724a'],
  ['Smoked Ham', 'smoker', 6, 45, '1 pork, 1 rosemary', 'smoked', '#c05a4a'],
  ['Salmon Bowl', 'board', 6, 10, '1 rice, 1 smoked-salmon, 1 cucumber', 'salad', '#f08a68'],
  ['Catfish Curry', 'pot', 6, 30, '1 catfish, 1 chili, 1 rice', 'bowl', '#e0a02a'],
  ['Porcini Risotto', 'pot', 6, 25, '2 rice, 3 porcini, 1 cheese', 'bowl', '#c9a070'],
  ['Roast Chestnuts', 'oven', 6, 15, '4 chestnut', 'plate', '#8a5232'],
  ['Rosehip Jam', 'jar', 6, 20, '4 rosehip, 1 sugar', 'jar', '#d8402a'],
  ['Elderflower Cordial', 'jar', 6, 25, '4 elderflower, 1 sugar', 'bottle', '#efe3a0'],
  ['Pie Crust', 'board', 7, 10, '1 flour, 1 sunflower-oil', 'pie', '#e6c07a', true],
  ['Ratatouille', 'pot', 7, 35, '1 eggplant, 1 bell-pepper, 1 tomato, 1 garlic', 'bowl', '#a8432f'],
  ['Stuffed Peppers', 'oven', 7, 40, '2 bell-pepper, 1 rice, 1 onion', 'plate', '#f0a81f'],
  ['Blueberry Jam', 'jar', 7, 40, '3 blueberry, 1 sugar', 'jar', '#4a63c9'],
  ['Cherry Pie', 'oven', 7, 45, '1 pie-crust, 2 cherry, 1 sugar', 'pie', '#c81f3a'],
  ['Truffle Pasta', 'skillet', 7, 40, '1 pasta-sheets, 1 truffle, 1 butter', 'plate', '#cbb07a'],
  ['Honey Cake', 'oven', 7, 45, '2 flour, 1 honey, 1 egg, 1 butter', 'pie', '#e09a2a'],
  ['Crayfish Pasta', 'skillet', 7, 35, '2 crayfish, 1 pasta-sheets, 1 garlic', 'plate', '#e2724a'],
  ['Blackberry Crumble', 'oven', 7, 40, '1 flour, 1 butter, 1 sugar, 4 blackberry', 'pie', '#5a3a7a'],
  ['Pumpkin Soup', 'pot', 8, 45, '1 pumpkin, 1 onion, 1 rosemary', 'bowl', '#ee7d1b'],
  ['Pumpkin Pie', 'oven', 8, 60, '1 pie-crust, 1 pumpkin, 1 sugar', 'pie', '#e0862a'],
  ['Apple Pie', 'oven', 8, 60, '1 pie-crust, 2 apple, 1 sugar', 'pie', '#d9a93c'],
  ['Melon Salad', 'board', 8, 20, '1 melon, 1 mint', 'salad', '#ef7f6a'],
  ['Grape Juice', 'jar', 8, 45, '3 grape', 'bottle', '#7a3f9e'],
  ['Liver Pate', 'pot', 8, 30, '3 chicken-liver, 1 butter, 1 onion', 'jar', '#a8604a'],
  ['Liver and Onions', 'skillet', 8, 25, '2 beef-liver, 2 onion', 'plate', '#7d3a2c'],
  ['Kidney Pie', 'oven', 8, 55, '1 pie-crust, 2 goat-kidneys, 1 onion', 'pie', '#8f4a3a'],
  ['Haggis', 'pot', 8, 50, '2 lamb-heart, 3 oats, 1 onion', 'bowl', '#7a4b3a'],
  ['Liver Sausage', 'skillet', 8, 30, '2 pork-liver, 1 pork', 'plate', '#a3564a'],
  ['Pickled Herring', 'jar', 8, 40, '2 herring, 1 onion', 'jar', '#a9c0cf'],
  ['Smoked Mackerel', 'smoker', 8, 40, '1 mackerel', 'smoked', '#a88440'],
  ['Fisherman Stew', 'pot', 8, 55, '1 cod, 2 any-fish, 1 tomato, 1 leek', 'bowl', '#d8653a'],
  ['Lemonade', 'jar', 9, 40, '2 lemon, 1 sugar, 1 mint', 'bottle', '#f4e25a'],
  ['Olive Focaccia', 'oven', 9, 70, '2 flour, 1 olive, 1 rosemary', 'loaf', '#c9a94e'],
  ['Espresso', 'pot', 9, 50, '2 coffee', 'cup', '#5a3420'],
  ['Truffle Risotto', 'pot', 9, 70, '2 rice, 1 truffle, 1 butter, 1 cheese', 'bowl', '#e6d3a8'],
  ['Fried Squid', 'skillet', 9, 40, '1 squid, 1 lemon, 1 sunflower-oil', 'plate', '#ecc07a'],
  ['Lemon Sea Bass', 'oven', 9, 50, '1 sea-bass, 1 lemon, 1 rosemary', 'plate', '#c9c9a0'],
  ['Sushi', 'board', 9, 35, '2 rice, 1 tuna, 1 cucumber', 'plate', '#e05a5a'],
  ['Hot Chocolate', 'pot', 10, 60, '2 cocoa, 1 sugar', 'cup', '#8a4b26'],
  ['Vanilla Cake', 'oven', 10, 90, '2 flour, 1 vanilla, 1 sugar, 1 sunflower-oil', 'pie', '#f3e3b0'],
  ['Saffron Risotto', 'skillet', 10, 90, '2 rice, 1 saffron, 1 onion, 1 garlic', 'plate', '#f0b52a'],
  ['Paella', 'skillet', 10, 100, '2 rice, 1 saffron, 1 squid, 1 lobster', 'plate', '#f2b02e'],
  ['Chocolate Cake', 'oven', 10, 100, '2 cocoa, 1 flour, 2 egg, 1 butter', 'pie', '#6b3a20'],
  // the workshop: what comes out is not the dish itself, see GIVES
  ['Tan Cowhide', 'tannery', 6, 40, '1 cowhide', 'hide', '#efe6d8', true],
  ['Tan Goatskin', 'tannery', 6, 30, '1 goatskin', 'hide', '#b59a78', true],
  ['Tan Sheepskin', 'tannery', 6, 30, '1 sheepskin', 'hide', '#f1ead9', true],
  ['Tan Pigskin', 'tannery', 6, 25, '1 pigskin', 'hide', '#eab0a0', true],
  ['Grind Bones', 'grinder', 6, 8, '2 bones', 'bag', '#f0e9d8', true],
  ['Tie Bait', 'bench', 6, 6, '2 feathers, 1 wheat', 'bag', '#3f8fd8', true],
];

const GIVES: Record<string, { id: string; n: number }> = {
  'tan-cowhide': { id: 'leather', n: 3 }, 'tan-goatskin': { id: 'leather', n: 2 }, 'tan-sheepskin': { id: 'leather', n: 2 }, 'tan-pigskin': { id: 'leather', n: 1 },
  'grind-bones': { id: 'bone-meal', n: 1 }, 'tie-bait': { id: 'bait', n: 3 },
};

const toId = (name: string): string => name.toLowerCase().replaceAll(' ', '-');
const BY_ID = new Map<string, Recipe>();

/** What the raw ingredients are worth, and every recipe on the way. */
function trace(id: string, steps: Set<string>): number {
  const r = BY_ID.get(id);
  // Offal and things from the woods bring little raw, but a good cook makes more of them.
  if (!r) return isFree(id) ? FREE[id].price : isRawId(id) ? good(id).price * good(id).counts : crop(id).price;
  steps.add(id);
  return r.needs.reduce((sum, k) => sum + k.n * trace(k.id, steps), 0);
}

/** Every step of work makes the ingredients 30% more valuable. */
export const RECIPES: readonly Recipe[] = ROWS.map(([name, station, level, minutes, needs, shape, color, part = false]) => {
  const r: Recipe = {
    id: toId(name), name, station, level, minutes, shape, color, part, price: 0,
    needs: needs.split(', ').map((s) => { const [n, id] = s.split(' '); return { id, n: +n }; }),
  };
  BY_ID.set(r.id, r);
  const steps = new Set<string>();
  const raw = trace(r.id, steps);
  r.price = Math.round(raw * (1 + 0.3 * steps.size));
  if (GIVES[r.id]) {
    r.gives = GIVES[r.id];
    r.price = good(r.gives.id).price * r.gives.n;
  }
  return r;
});

/** Better dishes carry their stars in the id: "garden-soup*3". One star is the plain id. */
export const withStars = (id: string, stars: number): string => (stars > 1 ? `${id}*${stars}` : id);
export const starsOf = (id: string): number => +(id.split('*')[1] ?? 1);
export const baseOf = (id: string): string => id.split('*')[0];
/** Only meals have stars. What goes into other dishes, and what the workshop makes, has none. */
export const hasStars = (r: Recipe): boolean => !r.part;
export const STARS = 3;
/** What so many stars are worth, a fifth more for each. Provisions are better by the same measure. */
export const STAR_VALUE = [0, 1, 1.2, 1.4];

export function recipe(id: string): Recipe {
  const r = BY_ID.get(baseOf(id));
  if (!r) throw new Error(`Unknown recipe: ${id}`);
  return r;
}

/** What a finished job puts into the barn. */
export const yieldOf = (dish: string): { id: string; n: number } => recipe(dish).gives ?? { id: dish, n: 1 };
/** Dishes proper, as listed in the Farm Book. */
export const DISHES: readonly Recipe[] = RECIPES.filter((r) => !r.gives);

/** Anything that can lie in the barn. */
export const isGoodId = (id: unknown): id is string => isRawId(id) || (isDishId(id) && !recipe(id).gives);

export function isDishId(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  const [base, stars, more] = id.split('*');
  const r = BY_ID.get(base);
  return r !== undefined && more === undefined && (stars === undefined || (hasStars(r) && (stars === '2' || stars === '3')));
}

/** Name of anything that can lie in the silo or the barn. */
export const nameOf = (id: string): string => (isFree(id) ? FREE[id].name : isCropId(id) ? crop(id).name : isRawId(id) ? good(id).name : recipe(id).name);
/** Farm level that brings a crop or a recipe. */
export const levelOf = (id: string): number => (isCropId(id) ? crop(id).level : isRawId(id) ? good(id).level : recipe(id).level);
export const basePrice = (id: string): number => (isCropId(id) ? crop(id).price : isRawId(id) ? good(id).price : Math.round(recipe(id).price * STAR_VALUE[starsOf(id)]));

/** The places of a recipe, one per unit. */
export const placesOf = (r: Recipe): string[] => r.needs.flatMap((k) => Array.from({ length: k.n }, () => k.id));
/** Whether an ingredient fits a place of a recipe. It may have more stars than needed. */
export const fits = (place: string, id: string): boolean => (isFree(place) ? FREE[place].of.includes(id) : place === baseOf(id));

/**
 * Stars for what goes into a dish: one more when the ingredients that anybody can choose all differ, one more
 * when they are worth something, and one more when there is something in it that has stars of its own.
 */
export function rate(r: Recipe, picks: readonly (string | undefined)[]): number {
  if (!hasStars(r)) return 1;
  const places = placesOf(r), free = picks.filter((p, i): p is string => p !== undefined && isFree(places[i]));
  const varied = free.length > 1 && new Set(free).size === free.length, fine = free.length > 0 && free.reduce((sum, id) => sum + basePrice(id), 0) / free.length >= 10;
  return Math.min(STARS, 1 + +varied + +fine + +picks.some((p) => p !== undefined && starsOf(p) > 1));
}

// ---- provisions

/** Dishes to take along: a stew keeps you going below ground, something sweet makes you patient in the woods, and fish knows where its big brothers are. */
export type Snack = 'stew' | 'sweet' | 'fish';
const SWEETS: readonly string[] = [
  'pancakes', 'strawberry-jam', 'blueberry-jam', 'cherry-pie', 'honey-cake', 'pumpkin-pie', 'apple-pie', 'melon-salad', 'grape-juice', 'lemonade', 'hot-chocolate', 'vanilla-cake', 'chocolate-cake',
  'raspberry-tart', 'hazelnut-cake', 'rosehip-jam', 'elderflower-cordial', 'blackberry-crumble',
];
const hasFish = (r: Recipe): boolean => r.needs.some((k) => k.id === 'any-fish' || isFishId(k.id) || (BY_ID.has(k.id) && hasFish(BY_ID.get(k.id)!)));
const SNACKS: Record<Snack, ReadonlySet<string>> = {
  stew: new Set(DISHES.filter((r) => r.shape === 'bowl').map((r) => r.id)), sweet: new Set(SWEETS), fish: new Set(DISHES.filter(hasFish).map((r) => r.id)),
};
export const isSnack = (kind: Snack, id: string): boolean => SNACKS[kind].has(baseOf(id));
/** What a dish is good for on the way. */
export const snacksOf = (id: string): Snack[] => (['stew', 'sweet', 'fish'] as const).filter((k) => isSnack(k, id));
