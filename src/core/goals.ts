import { MAX_LOVE, PENS } from './animals';
import { CROPS } from './crops';
import { FISH, fish } from './fish';
import type { Game } from './game';
import { GEAR, METALS, MORE_AT } from './gear';
import { WILD_FOOD } from './forage';
import { WOODS } from './materials';
import { DISHES, STATIONS, starsOf } from './recipes';
import { FINDS, MINE, metres } from './rock';

export type GoalGroup = 'field' | 'kitchen' | 'animals' | 'water' | 'village' | 'craft' | 'deep' | 'care' | 'wild';
export const GOAL_GROUPS: readonly (readonly [GoalGroup, string])[] = [
  ['field', 'Field'], ['kitchen', 'Kitchen'], ['animals', 'Animals'], ['water', 'Water'], ['village', 'Village'], ['craft', 'Handiwork'], ['deep', 'Below Ground'], ['care', 'Care and Weather'],
  ['wild', 'Wild Kitchen'],
];

/** Something to reach once. It pays gems, the second currency. */
export interface Goal {
  id: string;
  group: GoalGroup;
  name: string;
  text: string;
  /** Picture: an item or a material, or "building:oak", "animal:coop", "fish:trout", "tool:axe", "find:trilobite", "station:pot", or one of a few symbols. */
  icon: string;
  target: number;
  gems: number;
  /** How far the player is. */
  value: (g: Game) => number;
}

const num = (n: number): string => n.toLocaleString('en-US');
const herd = (g: Game): number => PENS.reduce((n, p) => n + g.state.pens[p.id].animals.length, 0);
const caught = (g: Game): number => Object.values(g.state.caught).reduce((n, c) => n + c.n, 0);

const OF_KITCHEN = STATIONS.filter((s) => s.at === 'farmhouse');

type Row = [name: string, text: string, icon: string, target: number, gems: number, value: Goal['value']];
const ROWS: Record<GoalGroup, Row[]> = {
  field: [
    ['First Sheaf', 'Harvest # plants', 'wheat', 10, 5, (g) => g.state.stats.harvested],
    ['Green Thumb', 'Harvest # plants', 'carrot', 250, 10, (g) => g.state.stats.harvested],
    ['Harvest Hero', 'Harvest # plants', 'corn', 2_500, 20, (g) => g.state.stats.harvested],
    ['Golden Fields', 'Harvest # plants', 'sunflower', 15_000, 50, (g) => g.state.stats.harvested],
    ['Colorful Fields', 'Harvest # different crops', 'tomato', 10, 10, (g) => g.state.grown.length],
    ['Seed Keeper', 'Harvest # different crops', 'eggplant', 25, 20, (g) => g.state.grown.length],
    ['Every Seed', 'Harvest every crop there is', 'saffron', CROPS.length, 50, (g) => g.state.grown.length],
    ['Wide Open Land', 'Own # pieces of land', 'land', 10, 20, (g) => g.plotsOwned],
    ['Under Glass', 'Build the greenhouse', 'building:greenhouse', 1, 10, (g) => g.state.buildings.greenhouse],
  ],
  kitchen: [
    ['First Loaf', 'Cook something', 'bread', 1, 5, (g) => g.state.stats.cooked],
    ['Home Cook', 'Cook # dishes', 'garden-soup', 50, 10, (g) => g.state.stats.cooked],
    ['Village Chef', 'Cook # dishes', 'hat', 500, 20, (g) => g.state.stats.cooked],
    ['Master Chef', 'Cook # dishes', 'building:farmhouse', 2_500, 50, (g) => g.state.stats.cooked],
    ['Recipe Hunter', 'Cook # different dishes', 'pancakes', 15, 10, (g) => g.state.dishes.length],
    ['Open Cookbook', 'Cook # different dishes', 'lasagne', 45, 20, (g) => g.state.dishes.length],
    ['Every Page', 'Cook every dish there is', 'book', DISHES.length, 100, (g) => g.state.dishes.length],
    ['Three Stars', 'Cook a dish with three stars', 'star', 1, 10, (g) => +(Object.values(g.state.kitchen).some((k) => k.jobs.some((j) => starsOf(j.dish) === 3)) || g.state.barn.some((s) => s !== null && starsOf(s.id) === 3))],
    ['Right on Time', 'Cook # dishes by hand and do it well', 'clock', 25, 10, (g) => g.state.counts.hits],
  ],
  animals: [
    ['New Friend', 'Bring an animal home', 'animal:coop', 1, 5, herd],
    ['Given Name', 'Give an animal a name', 'animal:goatshed', 1, 5, (g) => +PENS.some((p) => g.state.pens[p.id].animals.some((a) => a.name))],
    ['Fresh Every Day', 'Collect from your animals # times', 'egg', 100, 10, (g) => g.state.counts.gathered],
    ['Busy Barns', 'Collect from your animals # times', 'milk', 1_000, 50, (g) => g.state.counts.gathered],
    ['Full Barnyard', 'Have all # kinds at the same time', 'animal:fold', PENS.length, 20, (g) => PENS.filter((p) => g.state.pens[p.id].animals.length > 0).length],
    ['Large Herd', 'Have # animals at the same time', 'animal:cowbarn', 20, 20, herd],
    ['Little One', 'Have a young one on its way', 'animal:pigpen', 1, 20, (g) => +PENS.some((p) => g.state.pens[p.id].baby !== undefined)],
    ['Nothing Wasted', 'Spread # bone meal', 'bone-meal', 50, 10, (g) => g.state.counts.spread],
    ['Fine Cuts', 'Raise the butcher to level #', 'building:butcher', 3, 20, (g) => g.state.buildings.butcher],
  ],
  water: [
    ['First Catch', 'Catch a fish', 'fish:roach', 1, 5, caught],
    ['Patient Hands', 'Catch # fish', 'fish:trout', 100, 20, caught],
    ['Calm Waters', 'Catch # fish', 'building:jetty', 500, 50, caught],
    ['Angler', 'Catch # different fish', 'fish:perch', 8, 10, (g) => Object.keys(g.state.caught).length],
    ['Fish Book', 'Catch every fish there is', 'fish:koi', FISH.length, 100, (g) => Object.keys(g.state.caught).length],
    ['Big One', 'Catch a fish of # kg', 'fish:sturgeon', 50, 20, (g) => Math.floor(Math.max(0, ...Object.values(g.state.caught).map((c) => c.best)) / 1000)],
    ['Living Legend', 'Catch a legendary fish', 'fish:moon-carp', 1, 50, (g) => Object.keys(g.state.caught).filter((id) => fish(id).rarity === 'legendary').length],
    ['Trap Setter', 'Pull up # fish traps', 'trap', 25, 10, (g) => g.state.counts.traps],
    ['Pond Keeper', 'Net your fish ponds # times', 'fish:carp', 20, 20, (g) => g.state.counts.netted],
  ],
  village: [
    ['First Savings', 'Earn # coins', 'coin', 1_000, 5, (g) => g.state.stats.earned],
    ['Merchant', 'Earn # coins', 'building:market', 50_000, 20, (g) => g.state.stats.earned],
    ['Tycoon', 'Earn # coins', 'coin', 500_000, 50, (g) => g.state.stats.earned],
    ['Good Neighbor', 'Deliver # orders', 'note', 10, 10, (g) => g.state.delivered],
    ['Talk of the Village', 'Deliver # orders', 'present', 100, 50, (g) => g.state.delivered],
    ['Growing Up', 'Reach farm level #', 'building:oak:3', 3, 5, (g) => g.level],
    ['Big Farm', 'Reach farm level #', 'building:oak:6', 6, 20, (g) => g.level],
    ['Mighty Oak', 'Reach farm level #', 'building:oak:10', 10, 100, (g) => g.level],
    ['Full Circle', 'Live through all # seasons', 'season', 4, 20, (g) => (g.season === undefined ? 0 : Math.min(4, g.state.seen + 1))],
  ],
  craft: [
    ['Rainmaker', 'Water # plants', 'tool:can', 200, 10, (g) => g.state.counts.watered],
    ['Tidy Rows', 'Pull # weeds', 'compost', 30, 10, (g) => g.state.counts.weeded],
    ['New Ground', 'Clear away # stumps, rocks and bushes', 'stone', 30, 10, (g) => g.state.counts.cleared],
    ['First Swing', 'Fell a tree', 'log', 1, 5, (g) => g.state.counts.felled],
    ['Timber', 'Fell # trees', 'tool:axe', 250, 20, (g) => g.state.counts.felled],
    ['Domino', 'Bring down a whole row of # trees with one of them', 'building:woods', WOODS[0].row, 20, (g) => g.state.counts.row],
    ['Do It Yourself', 'Finish a building by hand', 'tool:hammer', 1, 5, (g) => g.state.counts.handmade],
    ['Master Builder', 'Finish # buildings by hand', 'plank', 30, 50, (g) => g.state.counts.handmade],
    ['Light It Up', 'Hang # lanterns in the old oak', 'lantern', 10, 10, (g) => g.state.counts.lanterns],
  ],
  deep: [
    ['First Block', 'Dig out a block of rock', 'tool:pickaxe', 1, 5, (g) => g.state.counts.dug],
    ['Through Thick Rock', 'Dig out # blocks of rock', 'stone', 1_000, 20, (g) => g.state.counts.dug],
    ['Rockslide', 'Bring down # blocks of the quarry in one go', 'sand', 5, 10, (g) => g.state.counts.slide],
    ['Going Down', 'Get # m deep', 'copper-ore', 40, 10, (g) => g.state.mine.depth],
    ['Rock Bottom', 'Get # m deep', 'crystal', metres(MINE.rows - 1), 50, (g) => g.state.mine.depth],
    ['Old Bones', 'Find # different things in the mine', 'find:trilobite', 6, 20, (g) => Object.keys(g.state.finds).length],
    ['Museum Piece', 'Find everything that is lost in the mine', 'find:lost-crown', FINDS.length, 100, (g) => Object.keys(g.state.finds).length],
    ['Masterpiece', 'Forge a tool with three stars', 'tool:hammer', 1, 20, (g) => +Object.values(g.state.gear).some((k) => k.stars >= MORE_AT)],
    ['Clear as Crystal', 'Own all # tools in crystal', 'tool:axe:4', GEAR.length, 100, (g) => Object.values(g.state.gear).filter((k) => k.metal === METALS.length - 1).length],
  ],
  care: [
    ['Wet Nose', 'Give the puppy a home', 'dog', 1, 5, (g) => +(g.state.dog !== undefined)],
    ['Fresh Air', 'Bring animals to the pasture # times', 'animal:fold', 100, 10, (g) => g.state.counts.grazed],
    ['Shepherd', 'Bring a herd in with three stars # times', 'whistle', 15, 20, (g) => g.state.counts.herds],
    ['Shiny Coats', 'Brush your animals # times', 'brush', 100, 10, (g) => g.state.counts.brushed],
    ['Best Friends', 'Have # animals with five hearts', 'heart', 8, 50, (g) => PENS.reduce((n, p) => n + g.state.pens[p.id].animals.filter((a) => a.love === MAX_LOVE).length, 0)],
    ['Let It Rain', 'Let the rain water # plants', 'weather:rain', 150, 10, (g) => g.state.counts.rained],
    ['After the Storm', 'Carry away the wood of # storms', 'weather:storm', 6, 20, (g) => g.state.counts.storms],
    ['Quick Hands', 'Catch # crows', 'crow', 15, 20, (g) => g.state.counts.crows],
    ['Too Big for the Cart', 'Open # giant pumpkins', 'giant', 3, 50, (g) => g.state.counts.giants],
  ],
  wild: [
    ['Hands On', 'Cook a dish by hand', 'station:mill', 1, 5, (g) => g.state.counts.byhand],
    ['Flour on Your Nose', 'Cook # dishes by hand', 'flour', 150, 20, (g) => g.state.counts.byhand],
    ['Every Pot and Pan', 'Cook by hand at all # stations of the kitchen', 'station:skillet', OF_KITCHEN.length, 20, (g) => OF_KITCHEN.filter((s) => g.state.learned.includes(`cook-${s.id}`)).length],
    ['Not One Slip', 'Cook # dishes by hand without a single mistake', 'station:pot', 25, 20, (g) => g.state.counts.flawless],
    ['Look What I Found', 'Pick something up in the woods', 'wild-garlic', 1, 5, (g) => g.state.counts.foraged],
    ['Full Basket', 'Pick up # things in the woods', 'porcini', 200, 20, (g) => g.state.counts.foraged],
    ['Forest Pantry', 'Find all # things that grow on the ground', 'raspberry', WILD_FOOD.length, 50, (g) => Object.keys(g.state.foraged).length],
    ['Tracks in the Snow', 'Dig up # hidden stores of a squirrel', 'hazelnut', 5, 20, (g) => g.state.counts.tracks],
    ['Packed Lunch', 'Eat # dishes on the way', 'beef-stew', 20, 10, (g) => g.state.counts.snacks],
  ],
};

export const GOALS: readonly Goal[] = GOAL_GROUPS.flatMap(([group]) => ROWS[group].map(([name, text, icon, target, gems, value]) => ({
  id: name.toLowerCase().replaceAll(' ', '-'), group, name, text: text.replace('#', num(target)), icon, target, gems, value,
})));
export const goal = (id: string): Goal => GOALS.find((g) => g.id === id)!;

/** What is counted only for goals. "row" is the longest row of trees that came down in one go, "slide" the same for blocks in the quarry, and "heaviest" the best giant pumpkin in kg. */
export const COUNTS = ['hits', 'gathered', 'spread', 'traps', 'netted', 'watered', 'weeded', 'cleared', 'felled', 'row', 'sawn', 'handmade', 'lanterns', 'dug', 'slide', 'fired', 'forged', 'grazed', 'herds', 'brushed', 'rained', 'storms', 'crows', 'giants', 'heaviest', 'byhand', 'flawless', 'foraged', 'tracks', 'snacks'] as const;
export type Count = (typeof COUNTS)[number];
