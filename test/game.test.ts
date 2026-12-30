import { beforeEach, describe, expect, it } from 'vitest';
import {
  GIFT, GLUT, MAX_LEVEL, ORDERS_AT, ORDERS_FARM, PRESENT_EVERY, SWAP_MS, TILE_COUNT, PLOTS_AT, PLOT_COLS, PLOT_COUNT, PLOT_ORDER, START_PLOT, STORE_AT, SUPPLY_AT, TILES_PER_PLOT, UPGRADES, plotPrice, type BuildingId,
} from '../src/core/balance';
import { BREEDING, PENS, SWING_MS, ageOf, pen, swing, worth, type PenId } from '../src/core/animals';
import { FISH, Fight, GREEN, TANK, TRAP_MS, TRAP_PRICE, WATERS, WATER_FARM, anyBite, fish, isAwake, isFishId, tankMs, trapCatch, type WaterId } from '../src/core/fish';
import { GOODS, isRawId } from '../src/core/goods';
import { CROPS, crop } from '../src/core/crops';
import { Game } from '../src/core/game';
import { GOALS, GOAL_GROUPS } from '../src/core/goals';
import { fromText, load, toText } from '../src/core/save';
import { SAVE_VERSION, isOrder, newState, store, type Stack } from '../src/core/state';
import { DISHES, FREE, RECIPES, STATIONS, basePrice, isDishId, isFree, isGoodId, levelOf, rate, recipe, yieldOf } from '../src/core/recipes';
import { CHEATS } from '../src/core/dev';
import { newOrder, wishes } from '../src/core/orders';
import { ALL_YEAR, OFF_SEASON, SEASONS_AT, SEASON_MS, type Season } from '../src/core/seasons';
import { HARVEST } from '../src/core/harvest';
import { billPrice } from '../src/core/materials';

const MIN = 60_000;
const SUPPLY = SUPPLY_AT[1];
const T = START_PLOT * TILES_PER_PLOT; // first tile you own
const stock = (g: Game) => [...g.state.silo, ...g.state.barn].filter((s): s is Stack => s !== null);
const give = (id: string, n: number) => store(isGoodId(id) ? game.state.barn : game.state.silo, id, n);
/** Enough planks and stones for anything. */
const material = (n = 1_000): void => { game.state.yard.plank = game.state.yard.stone = n; };
let clock: number;
let game: Game;

beforeEach(() => {
  clock = 1_800_000_000_000;
  game = new Game(newState(clock), () => clock);
  game.state.silo[0] = null;
});

describe('crops', () => {
  it('have unique ids, and every farm level brings new ones', () => {
    expect(new Set(CROPS.map((c) => c.id)).size).toBe(43);
    for (let l = 1; l <= MAX_LEVEL; l++) expect(CROPS.some((c) => c.level === l), `level ${l}`).toBe(true);
    for (const c of CROPS) expect(c.sapling > 0, c.name).toBe(c.plant === 'tree');
  });
});

describe('farming', () => {
  it('sows from the silo, grows while time passes, and harvests double', () => {
    give('wheat', 1);
    expect(game.sow(T, 'wheat').ok).toBe(true);
    expect(game.stored('silo')).toBe(0);
    expect(game.state.coins).toBe(50);
    clock += MIN / 2;
    expect(game.progress(game.state.tiles[T]!)).toBeCloseTo(0.5);
    expect(game.harvest(T).ok).toBe(false);
    clock += MIN / 2;
    expect(game.harvest(T)).toMatchObject({ ok: true, amount: 2 });
    expect(stock(game)).toEqual([{ id: 'wheat', n: 2 }]);
    expect(game.state.tiles[T]).toBeNull();
  });

  it('rejects foreign land, occupied tiles, locked crops and an empty silo', () => {
    give('wheat', 1);
    give('saffron', 5);
    expect(game.sow(0, 'wheat').ok).toBe(false);
    expect(game.sow(T, 'saffron').ok).toBe(false);
    expect(game.sow(T, 'wheat').ok).toBe(true);
    give('carrot', 1);
    expect(game.sow(T, 'carrot').ok).toBe(false);
    expect(game.sow(T + 1, 'wheat').ok).toBe(false);
    expect(game.amount('carrot')).toBe(1);
  });

  it('sows a whole plot at once with the seed drill', () => {
    give('wheat', 5);
    expect(game.sowPlot(START_PLOT, 'wheat').ok).toBe(false);
    game.state.buildings.toolshed = 5;
    game.sow(T + 1, 'wheat');
    expect(game.sowPlot(START_PLOT, 'wheat')).toEqual({ ok: true, tiles: [T, T + 2, T + 3, T + 4] });
    expect(game.sowPlot(START_PLOT, 'wheat').ok).toBe(false);
    give('wheat', 9);
    expect(game.sowPlot(START_PLOT, 'wheat')).toEqual({ ok: true, tiles: [T + 5] });
    expect(game.sowPlot(START_PLOT, 'wheat').ok).toBe(false);
    expect(game.sowPlot(0, 'wheat').ok).toBe(false);
    expect(game.amount('wheat')).toBe(8);
  });

  it('keeps trees after the harvest', () => {
    game.state.buildings.oak = 8;
    game.state.coins = 1000;
    game.sow(T, 'apple');
    expect(game.state.coins).toBe(680);
    clock += 180 * MIN;
    expect(game.harvest(T).ok).toBe(true);
    expect(game.state.tiles[T]).toEqual({ crop: 'apple', at: clock, regrow: true });
    expect(game.isRipe(T)).toBe(false);
  });

  it('does not harvest into a full silo', () => {
    give('wheat', 1);
    game.sow(T, 'wheat');
    clock += 2 * MIN;
    give('carrot', STORE_AT[1] - 1);
    expect(game.harvest(T).ok).toBe(false);
    expect(game.pick(T, 0).ok).toBe(false);
    expect(game.state.tiles[T]).not.toBeNull();
  });

  it('never leaves the player stuck', () => {
    expect(game.gift().ok).toBe(false); // can still buy wheat
    game.state.coins = 3;
    expect(game.gift().ok).toBe(true);
    expect(game.amount('wheat')).toBe(GIFT);
    expect(game.gift().ok).toBe(false);
  });
});

describe('harvest by hand', () => {
  it('pays out when the last part is taken', () => {
    give('wheat', 1);
    game.sow(T, 'wheat');
    expect(game.pick(T, 0).ok).toBe(false);
    clock += MIN;
    expect(game.pick(T, 2)).toEqual({ ok: true });
    expect(game.state.learned).toEqual(['cut']);
    expect(game.pick(T, 2).ok).toBe(false);
    expect(game.pick(T, 3).ok).toBe(false);
    expect(game.pick(T, 0)).toEqual({ ok: true });
    expect(game.stored('silo')).toBe(0);
    // a half harvested plant survives saving
    game.replace(fromText(toText(game.state), clock));
    expect(game.pick(T, 1)).toMatchObject({ ok: true, harvest: { amount: 2 } });
    expect(game.amount('wheat')).toBe(2);
    expect(game.state.tiles[T]).toBeNull();
  });

  it('works for every crop, and trees can be picked again', () => {
    game.state.coins = 1e6;
    Object.assign(game.state.buildings, { oak: MAX_LEVEL, silo: MAX_LEVEL });
    for (const c of CROPS) {
      game.state.tiles[T] = null;
      give(c.id, 1);
      expect(game.sow(T, c.id).ok).toBe(true);
      for (let round = 0; round < (c.plant === 'tree' ? 2 : 1); round++) {
        clock += c.minutes * MIN;
        for (let k = 0; k < HARVEST[c.plant].parts; k++) expect(game.pick(T, k).ok, c.name).toBe(true);
        expect(game.isRipe(T)).toBe(false);
      }
    }
  });
});

describe('chest', () => {
  beforeEach(() => {
    game.state.silo[0] = { id: 'wheat', n: 9 };
    game.state.silo[1] = { id: 'carrot', n: 4 };
  });

  it('splits, merges and swaps stacks without losing anything', () => {
    expect(game.moveStack('silo', 0, 5, 4)).toBe(true);
    expect(game.state.silo[0]).toEqual({ id: 'wheat', n: 5 });
    expect(game.moveStack('silo', 0, 1, 2)).toBe(false); // part of a stack onto other goods
    expect(game.moveStack('silo', 0, 1, 5)).toBe(true);
    expect(game.state.silo.slice(0, 2)).toEqual([{ id: 'carrot', n: 4 }, { id: 'wheat', n: 5 }]);
    expect(game.moveStack('silo', 1, 5, 99)).toBe(true);
    expect(game.state.silo[5]).toEqual({ id: 'wheat', n: 9 });
    expect(game.state.silo[1]).toBeNull();
    for (const [a, b, n] of [[5, 5, 1], [5, 99, 1], [5, -1, 1], [2, 3, 1], [5, 6, 0], [5, 6, NaN]]) expect(game.moveStack('silo', a, b, n)).toBe(false);
    expect(game.stored('silo')).toBe(13);
  });

  it('sorts, and grows when every slot is taken', () => {
    game.state.silo = game.state.silo.map(() => null);
    give('wheat', 1);
    game.sow(T, 'wheat');
    game.state.silo = game.state.silo.map(() => ({ id: 'carrot', n: 1 }));
    clock += MIN;
    expect(game.harvest(T).ok).toBe(true);
    expect(game.state.silo).toHaveLength(36);
    game.sortChest('silo');
    expect(game.state.silo).toHaveLength(27);
    expect(stock(game)).toEqual([{ id: 'wheat', n: 2 }, { id: 'carrot', n: 27 }]);
  });
});

describe('buildings', () => {
  const ids = Object.keys(UPGRADES) as BuildingId[];

  it('cost coins, the oak also wants goods from the level before, and nothing takes longer than 16 hours', () => {
    for (const id of ids) UPGRADES[id].forEach((s, i, all) => {
      expect(s.minutes, id).toBeLessThanOrEqual(16 * 60);
      expect(s.farm, id).toBeLessThanOrEqual(MAX_LEVEL);
      if (i) expect(s.coins, `${id} ${s.level}`).toBeGreaterThan(all[i - 1].coins);
      const leather = s.level > 5 && ['silo', 'barn', 'coop', 'cowbarn', 'goatshed', 'fold', 'pigpen'].includes(id);
      expect(s.goods.length > 0, id).toBe(id === 'oak' || leather);
      if (leather) expect(s.goods).toEqual([{ id: 'leather', n: s.level - 4 }]);
      if (id === 'oak') {
        for (const g of s.goods) {
          expect(levelOf(g.id), `${id} ${s.level}: ${g.id}`).toBe(s.level - 1);
          expect(g.n).toBeLessThanOrEqual(STORE_AT[1]);
        }
        expect(s.goods.some((g) => isDishId(g.id))).toBe(true);
      }
      if (['farmhouse', 'silo', 'barn'].includes(id)) expect(s.farm).toBe(s.level);
    });
    expect(UPGRADES.oak.at(-1)!.level).toBe(MAX_LEVEL);
  });

  it('take coins, goods and time, also while the game is closed', () => {
    const built: string[] = [];
    game.on((e) => e.type === 'built' && built.push(`${e.id} ${e.level}`));
    game.state.coins = 110;
    give('carrot', 6);
    give('lettuce', 5);
    give('bread', 1);
    expect(game.startUpgrade('oak')).toEqual({ ok: false, reason: 'Not enough Bread' });
    give('bread', 1);
    expect(game.startUpgrade('oak').ok).toBe(true);
    expect(game.state.coins).toBe(50);
    expect(stock(game)).toEqual([{ id: 'lettuce', n: 1 }]);
    game.settle();
    expect(game.level).toBe(1);
    clock += 2 * MIN;
    game.replace(fromText(toText(game.state), clock));
    game.settle();
    expect(game.level).toBe(2);
    expect(built).toEqual(['oak 2']);
    expect(game.state.builds).toEqual([]);
  });

  it('wait for the farm level and for a free builder', () => {
    game.state.coins = 1e6;
    material();
    expect(game.blocker('silo')).toBe('Needs farm level 2');
    expect(game.blocker('toolshed')).toBe('Needs farm level 3');
    game.state.buildings.oak = 2;
    expect(game.startUpgrade('silo').ok).toBe(true);
    expect(game.blocker('silo')).toBe('Already being built');
    expect(game.blocker('farmhouse')).toBe('Your builder is busy');
    clock += MIN;
    game.settle();
    expect(game.capacity('silo')).toBe(90);
    expect(game.capacity('barn')).toBe(60);
    expect(game.isFull('silo')).toBe(false);
    expect(game.blocker('farmhouse')).toBeUndefined();
  });

  it('go up side by side once more builders are hired', () => {
    game.state.coins = 70_000;
    material();
    game.state.buildings.oak = 4;
    expect(game.hireBuilder().ok).toBe(false);
    game.state.buildings.oak = 5;
    expect(game.hireBuilder().ok).toBe(true);
    expect(game.state).toMatchObject({ coins: 64_000, builders: 2 });
    expect(game.hireBuilder()).toEqual({ ok: false, reason: 'Needs farm level 8' });
    expect(game.startUpgrade('silo').ok && game.startUpgrade('barn').ok).toBe(true);
    expect(game.blocker('farmhouse')).toBe('Your builders are busy');
    game.state.buildings.oak = 8;
    expect(game.hireBuilder().ok).toBe(true);
    expect(game.hireBuilder().ok).toBe(false);
    expect(game.startUpgrade('farmhouse').ok).toBe(true);
    expect(fromText(toText(game.state), clock)).toMatchObject({ builders: 3, builds: { length: 3 } });
  });

  it('take the plainest dishes for the oak', () => {
    game.state.buildings.oak = 2;
    game.state.coins = 1e6;
    material();
    for (const [id, n] of [['potato', 10], ['tomato', 6], ['garden-soup*3', 2], ['garden-soup', 2]] as const) give(id, n);
    expect(game.startUpgrade('oak').ok).toBe(true);
    expect(stock(game)).toEqual([{ id: 'garden-soup*3', n: 1 }]);
  });
});

describe('kitchen', () => {
  const cook = (id: string) => game.cook(id, game.fill(recipe(id)));

  it('has recipes that can all be cooked at their level', () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
    for (let l = 1; l <= MAX_LEVEL; l++) expect(RECIPES.some((r) => r.level === l), `level ${l}`).toBe(true);
    for (const r of RECIPES) {
      expect(CROPS.some((c) => c.id === r.id)).toBe(false);
      const at = STATIONS.find((s) => s.id === r.station)!;
      expect(at.at === 'farmhouse' ? at.house : UPGRADES.butcher[at.house - 1].farm, r.name).toBeLessThanOrEqual(r.level);
      let raw = 0;
      for (const { id } of r.needs) {
        const level = isFree(id) ? Math.min(...FREE[id].of.map(levelOf)) : levelOf(id);
        expect(level, `${r.name}: ${id}`).toBeLessThanOrEqual(r.level);
      }
      for (const k of r.needs) raw += k.n * (isFree(k.id) ? FREE[k.id].price : basePrice(k.id));
      expect(r.gives ? basePrice(r.gives.id) * r.gives.n : r.price, r.name).toBeGreaterThan(raw);
    }
  });

  it('cooks one dish after the other, also offline, and brings them to the barn', () => {
    give('wheat', 6);
    expect(cook('flour').ok).toBe(true);
    expect(cook('flour').ok).toBe(true);
    expect(cook('flour')).toEqual({ ok: false, reason: 'No room left here' });
    expect(game.amount('wheat')).toBe(2);
    expect(game.collect('mill').ok).toBe(false);
    clock += MIN;
    expect(game.collect('mill')).toMatchObject({ dishes: ['flour'] });
    clock += MIN;
    game.replace(fromText(toText(game.state), clock));
    expect(game.collect('mill')).toMatchObject({ dishes: ['flour'] });
    expect(cook('bread').ok).toBe(true);
    clock += 2 * MIN;
    expect(game.collect('oven')).toMatchObject({ dishes: ['bread'] });
    expect(game.stored('barn')).toBe(1);
    expect(game.sell('bread', 1)).toMatchObject({ coins: recipe('bread').price });
  });

  it('refuses wrong, missing and locked things, and a full barn', () => {
    give('wheat', 1);
    expect(game.cook('flour', ['wheat', 'wheat']).ok).toBe(false);
    expect(game.cook('flour', ['wheat', 'carrot']).ok).toBe(false);
    expect(game.cook('flour', ['wheat']).ok).toBe(false);
    expect(cook('garden-soup').ok).toBe(false);
    game.state.buildings.oak = 2;
    give('carrot', 9);
    expect(cook('garden-soup')).toEqual({ ok: false, reason: 'Your kitchen cannot do this yet' });
    give('wheat', 1);
    expect(cook('flour').ok).toBe(true);
    clock += MIN;
    give('bread', STORE_AT[1]);
    expect(game.collect('mill')).toEqual({ ok: false, reason: 'Your barn is full' });
    expect(game.state.kitchen.mill.jobs).toHaveLength(1);
  });

  it('gives stars for different and fine ingredients', () => {
    expect(rate(['carrot', 'carrot'])).toBe(1);
    expect(rate(['carrot', 'lettuce'])).toBe(2);
    expect(rate(['tomato', 'onion', 'cucumber'])).toBe(3);
    Object.assign(game.state.buildings, { oak: 3, farmhouse: 2 });
    for (const id of ['tomato', 'onion', 'cucumber', 'peas']) give(id, 1);
    expect(game.cook('garden-soup', ['tomato', 'onion', 'cucumber', 'peas']).ok).toBe(true);
    clock += 5 * MIN;
    game.collect('pot');
    expect(game.amount('garden-soup*3')).toBe(1);
    expect(game.amountAny('garden-soup')).toBe(1);
    expect(game.priceOf('garden-soup*3')).toBe(Math.round(recipe('garden-soup').price * 1.5));
    for (const bad of ['bread*2', 'garden-soup*4', 'garden-soup*2*2', 'x', '__proto__']) expect(isGoodId(bad), bad).toBe(false);
  });

  it('rewards good timing once per dish, and never punishes', () => {
    give('wheat', 4);
    cook('flour');
    cook('flour');
    const [a, b] = game.state.kitchen.mill.jobs;
    expect(game.timing('mill', a, true)).toEqual({ ok: true, saved: MIN / 4 });
    expect(game.timing('mill', a, true).ok).toBe(false);
    expect([a.done - clock, b.start - clock, b.done - clock]).toEqual([0.75 * MIN, 0.75 * MIN, 1.75 * MIN]);
    clock = b.start;
    expect(game.timing('mill', b, false)).toEqual({ ok: true, saved: 0 });
    expect(b.done - b.start).toBe(MIN);
    // the try is remembered in the save
    expect(fromText(toText(game.state), clock).kitchen.mill.jobs[1].tried).toBe(true);
  });

  it('sells more places for every station on its own', () => {
    Object.assign(game.state.buildings, { oak: 5, farmhouse: 1 });
    game.state.coins = 1_500;
    expect(game.buyPlace('mill')).toEqual({ ok: false, reason: 'Needs farmhouse 2' });
    game.state.buildings.farmhouse = 5;
    expect(game.buyPlace('mill').ok && game.buyPlace('mill').ok).toBe(true);
    expect(game.buyPlace('oven').ok).toBe(true);
    expect(game.state.coins).toBe(200);
    expect(game.buyPlace('jar').ok).toBe(false); // not in the kitchen yet
    expect([game.state.kitchen.mill.places, game.state.kitchen.oven.places, game.state.kitchen.pot.places]).toEqual([4, 3, 2]);
    give('wheat', 12);
    for (let i = 0; i < 4; i++) expect(cook('flour').ok).toBe(true);
    expect(cook('flour').ok).toBe(false);
    expect(fromText(toText(game.state), clock).kitchen.mill).toMatchObject({ places: 4, jobs: { length: 4 } });
  });

  it('gets faster with the farmhouse', () => {
    const at = (house: number) => { game.state.buildings.farmhouse = house; return game.cookMs(recipe('flour')) / MIN; };
    expect([at(7), at(8), at(10)]).toEqual([1, 0.85, 0.7]);
  });
});

describe('animals', () => {
  const herd = (id: PenId) => game.state.pens[id].animals;
  beforeEach(() => {
    game.state.coins = 1e6;
    Object.assign(game.state.buildings, { oak: 3, coop: 1, cowbarn: 1 });
  });

  it('have goods and pens that fit together', () => {
    for (const p of PENS) {
      expect(isRawId(p.product.id), p.id).toBe(true);
      expect(UPGRADES[p.id][0].farm, p.id).toBe(levelOf(p.product.id));
      for (const l of p.loot) expect(isRawId(l.id), l.id).toBe(true);
      expect(p.places(10)).toBeLessThanOrEqual(12);
    }
    for (const g of GOODS) expect(CROPS.some((c) => c.id === g.id) || DISHES.some((d) => d.id === g.id)).toBe(false);
  });

  it('are bought young, eat, give something and grow', () => {
    expect(game.buyAnimal('fold').ok).toBe(false);
    for (let i = 0; i < 3; i++) expect(game.buyAnimal('coop').ok).toBe(true);
    expect(game.buyAnimal('coop')).toEqual({ ok: false, reason: 'This pen is full' });
    give('wheat', 5);
    give('oats', 9);
    expect(game.feed('coop', 'oats').ok).toBe(false);
    expect(game.feed('coop', 'wheat')).toEqual({ ok: true, fed: 2 });
    expect(game.feed('coop', 'wheat').ok).toBe(false);
    expect(game.amount('wheat')).toBe(1);
    expect(herd('coop').map((a) => game.status(a))).toEqual(['busy', 'busy', 'hungry']);
    expect(game.gather('coop', 0).ok).toBe(false);
    clock += 20 * MIN;
    game.replace(fromText(toText(game.state), clock));
    expect(game.gather('coop', 0)).toEqual({ ok: true, id: 'egg', n: 2 });
    expect(game.gather('coop', 0).ok).toBe(false);
    expect(herd('coop')[0]).toEqual({ look: expect.any(Number), meals: 1 });
    expect(game.amount('egg')).toBe(2);
    expect(game.state.learned).toEqual(['feed', 'gather']);
    give('bread', STORE_AT[1] - 3);
    expect(game.gather('coop', 1)).toEqual({ ok: false, reason: 'Your barn is full' });
  });

  it('eat any one vegetable if they are pigs, and nothing if they are bees', () => {
    Object.assign(game.state.buildings, { oak: 7, pigpen: 1, hives: 2 });
    game.buyAnimal('pigpen');
    game.buyAnimal('hives');
    give('carrot', 4);
    give('potato', 5);
    expect(game.feed('pigpen', 'carrot')).toEqual({ ok: false, reason: 'One meal is 5 Carrot' });
    expect(game.feed('pigpen', 'potato').ok).toBe(true);
    clock += 228 * MIN; // level two hives are 5% faster
    expect(game.gather('hives', 0)).toMatchObject({ id: 'honey', n: 2 });
    expect(game.status(herd('hives')[0])).toBe('busy');
    give('sunflower', 1);
    game.sow(T, 'sunflower');
    clock += 228 * MIN;
    expect(game.gather('hives', 0)).toMatchObject({ n: 3 });
    expect(game.gather('pigpen', 0)).toMatchObject({ id: 'truffle', n: 1 });
  });

  it('are worth more when grown and less when old, on a market that moves', () => {
    const cow = pen('cowbarn');
    expect([0, 6, 12, 24, 36, 99].map((m) => +worth(cow, m).toFixed(2))).toEqual([0.7, 1, 1.3, 1.3, 1, 1]);
    expect([0, 6, 12, 36].map((m) => ageOf(cow, m))).toEqual(['Young', 'Half grown', 'Fully grown', 'Old']);
    const moves = Array.from({ length: 400 }, (_, i) => swing('cowbarn', clock + i * SWING_MS));
    expect(Math.min(...moves)).toBeGreaterThanOrEqual(0.85);
    expect(Math.max(...moves)).toBeLessThanOrEqual(1.15);
    expect(new Set(moves).size).toBeGreaterThan(300);
    game.buyAnimal('cowbarn');
    const coins = game.state.coins, a = herd('cowbarn')[0], value = game.animalWorth('cowbarn', a);
    expect(game.sellAnimal('cowbarn', a)).toEqual({ ok: true, coins: value });
    expect(game.state.coins).toBe(coins + value);
    expect(game.sellAnimal('cowbarn', a).ok).toBe(false);
  });

  it('go to the butcher only when grown, and he uses more with every level', () => {
    game.state.buildings.oak = 8;
    game.buyAnimal('cowbarn');
    const a = herd('cowbarn')[0];
    expect(game.butcher('cowbarn', a)).toEqual({ ok: false, reason: 'You have no butcher yet' });
    game.state.buildings.butcher = 1;
    expect(game.butcher('cowbarn', a).ok).toBe(false);
    a.meals = 12;
    expect(game.lootOf('cowbarn')).toHaveLength(1);
    game.state.buildings.butcher = 3;
    expect(game.butcher('cowbarn', a).ok).toBe(true);
    expect(herd('cowbarn')).toEqual([]);
    expect([game.amount('beef'), game.amount('cowhide'), game.amount('bones'), game.amount('beef-liver')]).toEqual([8, 2, 4, 2]);
    // hides become leather, bones become bone meal
    expect(game.cook('tan-cowhide', ['cowhide']).ok && game.cook('grind-bones', ['bones', 'bones']).ok).toBe(true);
    expect(yieldOf('tan-cowhide')).toEqual({ id: 'leather', n: 3 });
    clock += 40 * MIN;
    expect(game.collect('tannery')).toMatchObject({ dishes: ['leather'] });
    game.collect('grinder');
    expect([game.amount('leather'), game.amount('bone-meal')]).toEqual([3, 1]);
    give('wheat', 1);
    game.sow(T, 'wheat');
    expect(game.fertilize(T).ok).toBe(true);
    expect(game.fertilize(T).ok).toBe(false);
    clock += MIN;
    game.replace(fromText(toText(game.state), clock));
    expect(game.harvest(T)).toMatchObject({ amount: 3 });
  });

  it('keep their names, and have young ones late in the game', () => {
    game.state.buildings.oak = 8;
    game.state.buildings.cowbarn = 3;
    game.buyAnimal('cowbarn');
    game.buyAnimal('cowbarn');
    game.rename('cowbarn', herd('cowbarn')[0], '  Berta the very great cow ');
    expect(herd('cowbarn')[0].name).toBe('Berta the very');
    expect(game.breedBlocker('cowbarn')).toBe('Needs two grown animals');
    herd('cowbarn').forEach((a) => { a.meals = 12; });
    expect(game.breedBlocker('cowbarn')).toBe('Needs 16 Oats');
    give('oats', 16);
    expect(game.breed('cowbarn').ok).toBe(true);
    expect(game.freePlaces('cowbarn')).toBe(0);
    clock += BREEDING.minutes * MIN;
    game.replace(fromText(toText(game.state), clock));
    game.settle();
    expect(herd('cowbarn').map((a) => a.meals)).toEqual([12, 12, 0]);
    expect(herd('cowbarn')[0].name).toBe('Berta the very');
    game.rename('cowbarn', herd('cowbarn')[0], ' ');
    expect(herd('cowbarn')[0].name).toBeUndefined();
  });

  it('survive a damaged save', () => {
    const raw = JSON.parse(toText(game.state));
    raw.pens = { coop: { animals: [{ meals: 3, name: 7, from: clock + 9e9, done: 9e15 }, 'x', { meals: -2 }, { meals: 1 }, { meals: 1 }], baby: 'x' }, cowbarn: 5, dragons: {} };
    expect(fromText(JSON.stringify(raw), clock).pens).toMatchObject({ coop: { animals: [{ meals: 3, from: clock, done: clock + 20 * MIN }, { meals: 0 }] }, cowbarn: { animals: [] } });
  });
});

describe('fish', () => {
  /** Always the same "random" numbers. */
  const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  beforeEach(() => {
    game.state.coins = 1000;
    Object.assign(game.state.buildings, { oak: 5, jetty: 3 });
  });

  it('live in waters that open with the jetty, and something bites at every hour', () => {
    for (const w of WATERS) {
      // The lake below ground takes a mine that is deep enough.
      if (w.id !== 'cave') expect(UPGRADES.jetty[w.jetty - 1].farm, w.id).toBe(WATER_FARM[w.id]);
      for (let hour = 0; hour < 24; hour++) expect(FISH.filter((f) => f.water === w.id && f.rarity !== 'legendary' && isAwake(f, hour)).length, `${w.id} ${hour}`).toBeGreaterThan(2);
    }
    expect(game.waters.map((w) => w.id)).toEqual(['pond', 'river']);
    expect(game.bite('sea', 1, false).ok).toBe(false);
    for (const f of FISH) expect(f.grams[0]).toBeLessThan(f.grams[1]);
  });

  it('bite by hour, the rare and heavy ones far out and on bait, the legendary ones only at the finished jetty', () => {
    const many = (w: WaterId, hour: number, jetty: number, far: number, bait: boolean) => { const r = dice(7); return Array.from({ length: 4000 }, () => anyBite(w, hour, jetty, far, bait, r)); };
    const part = (list: { id: string }[], rarity: string) => list.filter((b) => fish(b.id).rarity === rarity).length / list.length;
    const mean = (list: { id: string; grams: number }[], id: string) => { const l = list.filter((b) => b.id === id); return l.reduce((s, b) => s + b.grams, 0) / l.length; };
    const near = many('pond', 12, 1, 0, false), far = many('pond', 12, 1, 1, false), bait = many('pond', 12, 1, 1, true);
    expect(near.every((b) => isAwake(fish(b.id), 12))).toBe(true);
    expect(part(far, 'rare')).toBeGreaterThan(part(near, 'rare') * 1.5);
    expect(part(bait, 'rare')).toBeGreaterThan(part(far, 'rare') * 1.8);
    expect(part(bait, 'rare')).toBeLessThan(0.45);
    expect(mean(far, 'carp')).toBeGreaterThan(mean(near, 'carp') * 1.2);
    expect(part(many('pond', 23, 6, 1, true), 'legendary')).toBe(0);
    expect(part(many('pond', 23, 7, 1, true), 'legendary')).toBeGreaterThan(0.01);
    for (const b of [...near, ...far]) { const [a, z] = fish(b.id).grams; expect(b.grams >= a && b.grams <= z).toBe(true); }
  });

  it('use up the bait, land in the barn and in the fish book', () => {
    give('bait', 1);
    expect(game.bite('pond', 0.5, true)).toMatchObject({ ok: true, bait: true });
    expect(game.bite('pond', 0.5, true)).toMatchObject({ ok: true, bait: false });
    expect(game.land('carp', 2000)).toEqual({ ok: true, first: true, record: false, n: 1 });
    expect(game.land('carp', 1500)).toEqual({ ok: true, first: false, record: false, n: 1 });
    expect(game.land('carp', 3000)).toEqual({ ok: true, first: false, record: true, n: 1 });
    expect(game.state.caught.carp).toEqual({ n: 3, best: 3000 });
    expect(game.amount('carp')).toBe(3);
    give('flour', 60);
    expect(game.bite('pond', 0.5, false)).toEqual({ ok: false, reason: 'Your barn is full' });
  });

  it('can be won by letting go when they pull, and are lost by only holding or only waiting', () => {
    const fight = (power: number, seed: number, hold: (f: Fight) => boolean) => {
      const f = new Fight(power, dice(seed));
      for (let t = 0; t < 90; t += 1 / 60) { const r = f.step(1 / 60, hold(f)); if (r !== 'on') return { r, t }; }
      return { r: 'on', t: 90 };
    };
    // Reacts to the tension like a person would: a third of a second late.
    const player = () => { let on = true; const seen: number[] = []; return (f: Fight) => { seen.push(f.tension); const t = seen.at(-20) ?? 0.4; if (t > GREEN.to - 0.14) on = false; else if (t < GREEN.from + 0.16) on = true; return on; }; };
    const table = [1, 2, 3, 4, 5, 6].map((power) => {
      const runs = Array.from({ length: 60 }, (_, i) => fight(power, i * 97 + 5, player()));
      const won = runs.filter((r) => r.r === 'caught');
      return { power, won: won.length / runs.length, seconds: won.reduce((s, r) => s + r.t, 0) / Math.max(1, won.length) };
    });
    console.info(table.map((r) => `power ${r.power}: ${Math.round(r.won * 100)}% caught, ${r.seconds.toFixed(1)} s`).join('\n'));
    for (const r of table) {
      expect(r.won, `power ${r.power}`).toBeGreaterThan(0.8);
      expect(r.seconds, `power ${r.power}`).toBeGreaterThan(3);
      expect(r.seconds, `power ${r.power}`).toBeLessThan(30);
    }
    for (const p of [1, 3, 6]) {
      expect(fight(p, 3, () => true).r).toBe('lost');
      expect(fight(p, 3, () => false).r).toBe('lost');
    }
  });

  it('swim into traps, a few common ones each time', () => {
    const r = game.setTrap('river', 0.3, 0.6);
    if (!r.ok) throw new Error(r.reason);
    expect(game.state.coins).toBe(1000 - TRAP_PRICE);
    expect(game.setTrap('pond', 0.5, 0.5).ok).toBe(true);
    expect(game.setTrap('pond', 0.6, 0.5).ok).toBe(true);
    expect(game.setTrap('pond', 0.7, 0.5)).toEqual({ ok: false, reason: 'All your traps are out' });
    expect(game.pullTrap(r.trap).ok).toBe(false);
    clock += TRAP_MS;
    game.replace(fromText(toText(game.state), clock));
    const got = game.pullTrap(game.state.traps[0]);
    if (!got.ok) throw new Error(got.reason);
    const n = got.got.reduce((s, g) => s + g.n, 0);
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(4);
    for (const g of got.got) expect(fish(g.id)).toMatchObject({ water: 'river', rarity: 'common' });
    expect(game.state.traps).toHaveLength(2);
    const sizes = new Set(Array.from({ length: 200 }, (_, i) => trapCatch('sea', clock + i * 1713, true).reduce((s, g) => s + g.n, 0)));
    expect([...sizes].sort()).toEqual([3, 4, 5]);
  });

  it('move into ponds late in the game, eat corn and have young ones', () => {
    expect(game.stockTank(0, 'trout')).toEqual({ ok: false, reason: 'There is no pond here' });
    Object.assign(game.state.buildings, { oak: 9, jetty: 6, silo: 5, barn: 5 });
    give('trout', 1);
    expect(game.stockTank(0, 'trout').ok).toBe(false);
    give('trout', 2);
    give('moon-carp', 2);
    expect(game.stockTank(0, 'trout').ok).toBe(true);
    expect(game.stockTank(1, 'moon-carp').ok).toBe(false);
    expect(game.amount('trout')).toBe(1);
    expect(game.feedTanks()).toEqual({ ok: false, reason: 'One meal is 6 Corn' });
    give('corn', 13);
    expect(game.feedTanks()).toEqual({ ok: true, fed: 1 });
    expect(game.feedTanks()).toEqual({ ok: false, reason: 'Nobody is hungry' });
    expect(game.net(0).ok).toBe(false);
    clock += tankMs(fish('trout'));
    game.replace(fromText(toText(game.state), clock));
    expect(game.net(0)).toEqual({ ok: true, id: 'trout', n: TANK.gives });
    expect(game.amount('trout')).toBe(1 + TANK.gives);
    expect(game.tankStatus(0)).toBe('hungry');
  });

  it('survive a damaged save', () => {
    const raw = JSON.parse(toText(game.state));
    Object.assign(raw, { caught: { carp: { n: 2, best: 9e9 }, dragon: { n: 1 }, trout: 4 }, traps: [{ water: 'river', x: 7, y: 0.2, start: 9e15, done: 9e15 }, { water: 'sea' }, 'x'], tanks: [{ fish: 'trout' }] });
    expect(fromText(JSON.stringify(raw), clock)).toMatchObject({ caught: { carp: { n: 2, best: 9000 } }, traps: [{ water: 'river', x: 0.5, y: 0.2, start: clock, done: clock + TRAP_MS }], tanks: [null, null, null, null] });
  });
});

describe('test farm shortcuts', () => {
  it('raise the farm to the top, ripen plants and fill silo and barn within their limits', () => {
    const run = (name: string) => CHEATS.find((c) => c.name === name)!.run(game);
    run('All land');
    expect(game.plotsOwned).toBe(2);
    for (let i = 0; i < 12; i++) run('Farm level +1');
    expect(game.level).toBe(MAX_LEVEL);
    for (let i = 0; i < 12; i++) run('Buildings +1');
    for (const id of Object.keys(UPGRADES) as BuildingId[]) expect(game.nextStep(id), id).toBeUndefined();
    give('wheat', 1);
    game.sow(T, 'wheat');
    run('Ripen all');
    expect(game.isRipe(T)).toBe(true);
    run('Fill pens');
    run('Grow animals');
    expect(game.state.pens.coop.animals).toHaveLength(12);
    expect(game.isGrown('pigpen', game.state.pens.pigpen.animals[0])).toBe(true);
    // Everything is there, and there is still room to fish and to gather.
    for (let i = 0; i < 9; i++) run('Stock up');
    for (const k of [...CROPS, ...GOODS, ...DISHES]) expect(game.amount(k.id), k.id).toBeGreaterThan(4);
    for (const c of ['silo', 'barn'] as const) expect(game.room(c)).toBeGreaterThan(40);
    run('All land');
    expect(game.plotsOwned).toBe(PLOT_COUNT);
    expect(fromText(toText(game.state), clock).plots.every(Boolean)).toBe(true);
  });
});

describe('economy', () => {
  it('sells at most what is in stock', () => {
    game.state.silo[0] = { id: 'wheat', n: 2 };
    game.state.silo[5] = { id: 'wheat', n: 3 };
    expect(game.sell('wheat', 3)).toMatchObject({ sold: 3, coins: 6 });
    expect(game.sell('wheat', 99)).toMatchObject({ sold: 2, coins: 4 });
    expect(game.sell('wheat', 1).ok).toBe(false);
    expect(game.sell('wheat', -5).ok).toBe(false);
    expect(stock(game)).toEqual([]);
    expect(game.state.coins).toBe(60);
  });

  it('buys for double, from a supply that comes back over time', () => {
    game.state.coins = 1000;
    const wheat = crop('wheat');
    expect(game.buy('wheat', 5)).toEqual({ ok: true, bought: 5, coins: 20 });
    expect(game.supply(wheat)).toBe(SUPPLY - 5);
    clock += 13 * MIN;
    expect(game.supply(wheat)).toBe(SUPPLY - 3);
    expect(game.buy('wheat', 99)).toMatchObject({ bought: SUPPLY - 3 });
    expect(game.buy('wheat', 1).ok).toBe(false);
    clock += 5 * MIN; // 18 minutes after the first purchase: the running wait was not lost
    expect(game.supply(wheat)).toBe(1);
    clock += 999 * MIN;
    expect(game.supply(wheat)).toBe(SUPPLY);
    expect(game.buy('wheat', 99)).toMatchObject({ bought: SUPPLY });
    expect(game.supply(wheat)).toBe(0);
  });

  it('buys no more than money and silo allow, and nothing locked', () => {
    game.state.coins = 10;
    expect(game.buy('wheat', 5)).toMatchObject({ bought: 2 });
    game.state.coins = 1e6;
    give('carrot', 57);
    expect(game.buy('wheat', 5)).toMatchObject({ bought: 1 });
    expect(game.buy('wheat', 1).ok).toBe(false);
    expect(game.buy('tomato', 1).ok).toBe(false);
    for (const bad of [0, -1, NaN]) expect(game.buy('carrot', bad).ok).toBe(false);
    // Fruit from trees is there as well, so no dish and no gift for the oak ever has to wait for a season.
    game.state.buildings.oak = MAX_LEVEL;
    game.state.silo = [];
    expect(game.buy('apple', 1)).toMatchObject({ bought: 1, coins: 56 });
  });

  it('sells one plot at a time, up to what the farm level allows', () => {
    game.state.coins = 1_000_000;
    let last = 0;
    for (let l = 1; l <= MAX_LEVEL; l++) {
      game.state.buildings.oak = l;
      while (game.nextPlot !== undefined) {
        const r = game.buyPlot();
        expect(r.ok && r.price).toBeGreaterThan(last);
        if (r.ok) last = r.price;
      }
      expect(game.plotsOwned).toBe(PLOTS_AT[l]);
      expect(game.buyPlot().ok).toBe(false);
    }
    expect(plotPrice(1)).toBe(40);
  });

  it('opens land so that every plot can be walked to', () => {
    expect([...PLOT_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: PLOT_COUNT }, (_, i) => i));
    PLOT_ORDER.slice(1).forEach((p, i) => {
      const near = PLOT_ORDER.slice(0, i + 1).some((o) => Math.abs((o % PLOT_COLS) - (p % PLOT_COLS)) + Math.abs(Math.floor(o / PLOT_COLS) - Math.floor(p / PLOT_COLS)) === 1);
      expect(near, `plot ${p}`).toBe(true);
    });
  });
});

describe('saves', () => {
  const memory = (init: Record<string, string> = {}) => {
    const m = new Map(Object.entries(init));
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m } as unknown as Storage & { m: Map<string, string> };
  };

  it('survive a round trip, and plants grow offline', () => {
    give('wheat', 1);
    game.sow(T, 'wheat');
    const text = toText(game.state);
    const left = clock;
    clock += 60 * MIN;
    const back = new Game(fromText(text, clock), () => clock);
    expect(back.isRipe(T)).toBe(true);
    expect(back.ripenedSince(left)).toBe(1);
  });

  it('are repaired when single values are bad', () => {
    const raw = JSON.parse(toText(game.state));
    Object.assign(raw, { coins: -5, buildings: { oak: 'x', silo: 99, toolshed: -3 }, builds: [{ id: 'silo' }, { id: 'oak', start: clock + 9e9, done: 9e15 }, { id: 'constructor' }, 7], bought: { wheat: { n: 1e9, at: clock }, dragon: 1 }, learned: ['pull', 'fly'], kitchen: { mill: { jobs: [{ dish: 'flour', start: clock + 9e9, done: 9e15 }, { dish: 'bread', start: 0, done: 1 }, 5], repeat: 'pizza' }, oven: 3 }, barn: [{ id: 'bread', n: 2 }, { id: 'wheat', n: 2 }], silo: [{ id: 'wheat', n: 3 }, { id: 'dragon', n: 7 }, { id: 'carrot', n: -1 }, 'x'] });
    raw.tiles[0] = { crop: 'wheat', at: clock }; // on land that is not owned
    raw.tiles[T] = { crop: 'wheat', at: clock + 999 * MIN }; // from the future
    raw.tiles[T + 1] = { crop: '__proto__', at: 0 };
    const s = fromText(JSON.stringify(raw), clock);
    expect(s).toMatchObject({ coins: 0, buildings: { oak: 1, silo: MAX_LEVEL, toolshed: 0 }, learned: ['pull'], bought: { wheat: { n: SUPPLY, at: clock } } });
    expect(s.builds).toEqual([{ id: 'oak', start: clock, done: clock + 2 * MIN }]);
    expect(s.kitchen.mill).toEqual({ jobs: [{ dish: 'flour', start: clock, done: clock + MIN }], places: 2 });
    expect(s.barn.filter(Boolean)).toEqual([{ id: 'bread', n: 2 }]);
    expect(s.silo).toHaveLength(27);
    expect(s.silo.filter(Boolean)).toEqual([{ id: 'wheat', n: 3 }]);
    expect(s.tiles[0]).toBeNull();
    expect(s.tiles[T]).toEqual({ crop: 'wheat', at: clock });
    expect(s.tiles[T + 1]).toBeNull();
  });

  it('from earlier versions keep goods, land, crops and tools', () => {
    const { silo: _, buildings: _b, builds: _c, barn: _d, kitchen: _e, builders: _f, pens: _g, traps: _h, tanks: _i, caught: _j, ...rest } = game.state;
    const v1 = fromText(JSON.stringify({ ...rest, version: 1, xp: 185, coins: 77, barn: 0, stock: { wheat: 12, carrot: 3 } }), clock);
    expect(v1).toMatchObject({ version: SAVE_VERSION, coins: 77, builders: 1, buildings: { oak: 2, farmhouse: 2, silo: 1, barn: 1, toolshed: 0, butcher: 0, coop: 0 } });
    expect(v1.silo.slice(0, 3)).toEqual([{ id: 'wheat', n: 12 }, { id: 'carrot', n: 3 }, null]);
    // level 14 with ten plots and the third barn
    const plots = game.state.plots.map((_, i) => i < 10);
    const v2 = fromText(JSON.stringify({ ...rest, version: 2, xp: 2 * Math.round(12 * 13 ** 1.8), barn: 2, plots, slots: [{ crop: 'peas', n: 140 }] }), clock);
    expect(v2.buildings).toMatchObject({ oak: 7, farmhouse: 7, silo: 4, barn: 1, market: 1, toolshed: 2 });
    expect(v2.silo[0]).toEqual({ id: 'peas', n: 140 });
    const v3 = fromText(JSON.stringify({ ...rest, version: 3, buildings: { farmhouse: 4, silo: 3, market: 2, toolshed: 1 }, builds: [{ id: 'farmhouse', start: clock, done: clock + 60 * MIN }], slots: [null, { crop: 'corn', n: 8 }] }), clock);
    expect(v3.buildings).toMatchObject({ oak: 4, farmhouse: 4, silo: 3, barn: 1, market: 2, toolshed: 1 });
    expect(v3.builds).toEqual([{ id: 'oak', start: clock, done: clock + 60 * MIN }]);
    expect(v3.silo.slice(0, 2)).toEqual([null, { id: 'corn', n: 8 }]);
    // the kitchen gave its places away with the farmhouse, and farm level 5 a second builder
    const v4 = fromText(JSON.stringify({ ...rest, version: 4, buildings: { oak: 6, farmhouse: 5, silo: 3, barn: 2, market: 2, toolshed: 1 }, builds: [], silo: [], barn: [], kitchen: { mill: { jobs: [], repeat: 'flour' } } }), clock);
    expect(v4.builders).toBe(2);
    expect(v4.kitchen.mill).toEqual({ jobs: [], places: 4 });
    expect(v4.kitchen.skillet.places).toBe(4);
    expect(v4.kitchen.jar.places).toBe(2);
    expect(v2.plots.filter(Boolean)).toHaveLength(10);
    expect(STORE_AT[v2.buildings.silo]).toBeGreaterThanOrEqual(150);
  });

  it('reject anything that is not a save', () => {
    for (const bad of ['', 'hello', '42', '{}', '[]', JSON.stringify({ ...game.state, version: 999 })]) {
      expect(() => fromText(bad, clock), bad).toThrow();
    }
  });

  it('are backed up when unreadable', () => {
    const store = memory({ 'yamis-farm.save': 'broken{' });
    const r = load(clock, 'farm', store);
    expect(r.problem).toBeTruthy();
    expect(r.state.coins).toBe(50);
    expect([...store.m.values()]).toEqual(['broken{', 'broken{']);
  });
});

/** A farm of a level, some hours into a season. */
const inYear = (season: Season, level = MAX_LEVEL): void => {
  game.state.buildings.oak = level;
  game.state.spring = clock - season * SEASON_MS - 3_600_000;
  game.state.seen = season;
};

describe('seasons', () => {
  it('begin with spring at farm level 4, last two days and come round again', () => {
    const seen: string[] = [];
    game.on((e) => e.type === 'season' && seen.push(`${e.season}${e.first ? '!' : ''}`));
    game.state.buildings.oak = SEASONS_AT - 1;
    game.settle();
    expect(game.season).toBeUndefined();
    expect(CROPS.every((c) => game.inSeason(c))).toBe(true);
    game.state.buildings.oak = SEASONS_AT;
    game.settle();
    expect(game.season).toBe(0);
    expect(game.seasonLeft).toBe(SEASON_MS);
    for (let i = 0; i < 4; i++) { clock += SEASON_MS; game.settle(); game.settle(); }
    expect(seen).toEqual(['0!', '1', '2', '3', '0']);
    // somebody who was away for long hears about the season it is now, once
    clock += 6 * SEASON_MS;
    game.settle();
    expect(seen.slice(5)).toEqual(['2']);
  });

  it('decide what can be sown outside, but what already grows still ripens', () => {
    inYear(1);
    give('tomato', 3);
    give('kale', 3);
    expect(game.sow(T, 'tomato').ok).toBe(true);
    expect(game.sow(T + 1, 'kale')).toEqual({ ok: false, reason: 'Kale grows in autumn and winter' });
    expect(game.sowPlot(START_PLOT, 'kale').ok).toBe(false);
    expect(game.amount('kale')).toBe(3);
    clock += 2 * SEASON_MS;
    expect(game.season).toBe(3);
    expect(game.harvest(T).ok).toBe(true);
  });

  it('leave enough to grow at every farm level, and wheat always', () => {
    expect(crop('wheat').seasons).toEqual(ALL_YEAR);
    for (const c of CROPS) expect(c.seasons.length, c.name).toBeGreaterThan(0);
    for (const s of ALL_YEAR) for (let l = SEASONS_AT; l <= MAX_LEVEL; l++) expect(CROPS.filter((c) => c.level <= l && c.plant !== 'tree' && c.seasons.includes(s)).length, `level ${l}, season ${s}`).toBeGreaterThanOrEqual(4);
  });

  it('let trees rest until their fruit is in season', () => {
    inYear(0);
    game.state.coins = 10_000;
    expect(game.sow(T, 'apple')).toEqual({ ok: true, rests: true });
    const tree = game.state.tiles[T]!;
    expect(game.isResting(tree)).toBe(true);
    expect(tree.at).toBe(game.state.spring! + 2 * SEASON_MS);
    // the save keeps that time, and still repairs one too far away
    expect(fromText(toText(game.state), clock).tiles[T]!.at).toBe(tree.at);
    expect(fromText(toText({ ...game.state, tiles: game.state.tiles.map((t) => t && { ...t, at: clock + 99 * SEASON_MS }) }), clock).tiles[T]!.at).toBeLessThanOrEqual(clock + 3 * SEASON_MS);
    clock = tree.at + 24 * 60 * MIN;
    expect(game.isRipe(T)).toBe(true);
    clock = tree.at + SEASON_MS + MIN;
    expect(game.harvest(T).ok).toBe(true);
    // picked in winter, so it rests until the next autumn
    expect(game.state.tiles[T]!.at).toBe(game.state.spring! + 6 * SEASON_MS);
  });

  it('do not touch fish that are always there, and something bites in every season', () => {
    for (const w of WATERS) for (const s of ALL_YEAR) for (const hour of [1, 6, 12, 19]) {
      for (let i = 0; i < 60; i++) {
        const f = fish(anyBite(w.id, hour, 7, i / 60, true, Math.random, s).id);
        expect(f.seasons).toContain(s);
        expect(isAwake(f, hour)).toBe(true);
      }
    }
    for (const f of FISH) if (f.rarity === 'common' || f.rarity === 'legendary') expect(f.seasons, f.name).toHaveLength(4);
  });
});

describe('greenhouse', () => {
  const G = PLOT_COUNT * TILES_PER_PLOT;
  it('has six beds more with every level', () => {
    for (let l = 0; l <= 4; l++) {
      game.state.buildings.greenhouse = l;
      expect(game.state.tiles.filter((_, i) => i >= G && game.ownsTile(i))).toHaveLength(l * 6);
    }
    expect(game.state.tiles).toHaveLength(TILE_COUNT);
    expect(UPGRADES.greenhouse.map((s) => s.farm)).toEqual([6, 7, 8, 9]);
  });

  it('grows everything all year, trees as well', () => {
    inYear(3);
    game.state.buildings.greenhouse = 1;
    game.state.coins = 10_000;
    give('tomato', 6);
    expect(game.sow(G, 'tomato').ok).toBe(true);
    expect(game.sow(G + 1, 'apple')).toEqual({ ok: true, rests: false });
    clock += 24 * 60 * MIN;
    expect(game.harvest(G).ok).toBe(true);
    expect(game.harvest(G + 1).ok).toBe(true);
    expect(game.state.tiles[G + 1]!.at).toBe(clock);
    expect(fromText(toText(game.state), clock).tiles[G + 1]).toMatchObject({ crop: 'apple' });
  });

  it('does not count as land that can be bought', () => {
    game.state.buildings.oak = MAX_LEVEL;
    game.state.coins = 1e7;
    while (game.nextPlot !== undefined) expect(game.buyPlot().ok).toBe(true);
    expect(game.plotsOwned).toBe(PLOT_COUNT);
    expect(game.ownsTile(G)).toBe(false);
  });
});

describe('prices', () => {
  it('always make buying dearer than selling, whatever the season, the stock and the market', () => {
    for (const season of [undefined, ...ALL_YEAR]) for (let market = 1; market <= 5; market++) {
      if (season === undefined) game.state.spring = undefined;
      else inYear(season);
      game.state.buildings.market = market;
      for (const c of CROPS) {
        game.state.sold = {};
        const buy = game.buyPriceOf(c);
        expect(buy, `${c.name} in ${season}`).toBeGreaterThan(game.priceOf(c.id));
        // not even bought in one season and sold in the best other one
        if (season !== undefined) expect(buy, c.name).toBeGreaterThan(Math.round(c.price * OFF_SEASON));
        for (const n of [1, 7, 90]) expect(buy * n, c.name).toBeGreaterThan(game.quote(c.id, n));
      }
    }
  });

  it('never let an order pay more for crops than the market asks for them', () => {
    for (const season of ALL_YEAR) for (const level of [2, 4, 7, MAX_LEVEL]) {
      if (level < SEASONS_AT) game.state.spring = undefined;
      inYear(season, level);
      if (level < SEASONS_AT) game.state.spring = undefined;
      for (let i = 0; i < 300; i++) {
        const o = newOrder(game, [], Math.random);
        if (o.needs.every((k) => CROPS.some((c) => c.id === k.id))) expect(o.coins).toBeLessThan(o.needs.reduce((sum, k) => sum + k.n * game.buyPriceOf(crop(k.id)), 0));
      }
    }
  });

  it('fall when a lot of the same is sold, and come back', () => {
    inYear(1);
    const full = game.priceOf('tomato'), most = SUPPLY_AT[game.state.buildings.market] * GLUT.shelves;
    give('tomato', most);
    const quote = game.quote('tomato', most);
    expect(quote).toBeLessThan(full * most);
    expect(quote).toBeGreaterThan(full * most * (1 - GLUT.drop));
    expect(game.sell('tomato', most)).toMatchObject({ sold: most, coins: quote });
    expect(game.drop('tomato')).toBeCloseTo(GLUT.drop);
    expect(game.priceOf('potato')).toBe(crop('potato').price);
    clock += GLUT.ms;
    expect(game.priceOf('tomato')).toBe(full);
  });

  it('stay the same for dishes, and for everything on a small farm', () => {
    give('tomato', 100);
    game.sell('tomato', 100);
    expect(game.drop('tomato')).toBe(0);
    inYear(3);
    give('bread', 200);
    const before = game.priceOf('bread');
    game.sell('bread', 200);
    expect(game.priceOf('bread')).toBe(before);
  });
});

describe('orders', () => {
  it('come from farm level 2 on, more at once with a bigger market, and only ask for what the farm can make', () => {
    game.settle();
    expect(game.state.orders).toEqual([]);
    game.state.buildings.oak = ORDERS_FARM;
    game.settle();
    expect(game.state.orders).toHaveLength(ORDERS_AT[1]);
    for (let level = ORDERS_FARM; level <= MAX_LEVEL; level++) {
      inYear((level % 4) as Season, level);
      const can = new Set(wishes(game).map((w) => w.id));
      for (let i = 0; i < 100; i++) {
        const o = newOrder(game, [], Math.random);
        expect(o.needs.length).toBeGreaterThan(0);
        expect(new Set(o.needs.map((k) => k.id)).size).toBe(o.needs.length);
        for (const k of o.needs) { expect(can.has(k.id), k.id).toBe(true); expect(levelOf(k.id)).toBeLessThanOrEqual(level); expect(k.n).toBeGreaterThan(0); }
        expect(o.coins).toBeGreaterThanOrEqual(Math.floor(o.needs.reduce((sum, k) => sum + k.n * basePrice(k.id), 0) * 1.2));
      }
    }
    game.state.buildings.market = 5;
    game.settle();
    expect(game.state.orders).toHaveLength(5);
  });

  it('never ask for a dish that needs an animal or a fish the farm does not have', () => {
    game.state.buildings.oak = 5;
    game.state.buildings.farmhouse = 5;
    const ids = (): string[] => wishes(game).map((w) => w.id);
    expect(ids()).toContain('bread');
    for (const id of ['egg', 'egg-bread', 'fish-soup']) expect(ids()).not.toContain(id);
    game.state.buildings.coop = 1;
    game.state.pens.coop.animals.push({ look: 0, meals: 0 });
    game.state.buildings.jetty = 1;
    for (const id of ['egg', 'egg-bread', 'fish-soup']) expect(ids()).toContain(id);
  });

  it('are delivered from silo and barn, and the next one comes at once', () => {
    game.state.buildings.oak = ORDERS_FARM;
    game.state.orders = [{ who: 0, needs: [{ id: 'wheat', n: 5 }, { id: 'bread', n: 2 }], coins: 60 }];
    give('wheat', 6);
    give('bread', 1);
    expect(game.deliver(0)).toEqual({ ok: false, reason: 'Not enough Bread' });
    expect(game.amount('wheat')).toBe(6);
    give('bread', 1);
    expect(game.ordersReady).toBe(1);
    const { coins } = game.state;
    expect(game.deliver(0)).toEqual({ ok: true, coins: 60, present: false });
    expect(game.state.coins).toBe(coins + 60);
    expect([game.amount('wheat'), game.amount('bread')]).toEqual([1, 0]);
    expect(isOrder(game.state.orders[0])).toBe(true);
  });

  it('can be sent away, then the hook stays empty for a while', () => {
    game.state.buildings.oak = ORDERS_FARM;
    game.settle();
    expect(game.swapOrder(0).ok).toBe(true);
    game.settle();
    expect(isOrder(game.state.orders[0])).toBe(false);
    expect(game.deliver(0).ok).toBe(false);
    clock += SWAP_MS;
    game.settle();
    expect(isOrder(game.state.orders[0])).toBe(true);
  });

  it('bring a present every tenth time, which waits until there is room for it', () => {
    game.state.buildings.oak = MAX_LEVEL;
    give('wheat', 100);
    for (let i = 1; i <= PRESENT_EVERY; i++) {
      game.state.orders = [{ who: 0, needs: [{ id: 'wheat', n: 1 }], coins: 3 }];
      expect(game.deliver(0)).toMatchObject({ present: i === PRESENT_EVERY });
    }
    expect(game.state.presents).toBe(1);
    const barn = game.state.barn;
    const lucky = (r: number): Game => new Game(structuredClone(game.state), () => clock, () => r);
    // a sapling needs no room and makes the next tree free
    const g = lucky(0.99);
    g.state.barn = barn.map(() => ({ id: 'bread', n: 99 }));
    expect(g.openPresent()).toMatchObject({ ok: true, id: 'sapling' });
    g.state.coins = 0;
    expect(g.sow(T, 'cherry').ok).toBe(true);
    expect([g.state.saplings, g.state.presents, g.state.coins]).toEqual([0, 0, 0]);
    expect(g.openPresent().ok).toBe(false);
    const full = lucky(0);
    full.state.barn = barn.map(() => ({ id: 'bread', n: 99 }));
    expect(full.openPresent().ok).toBe(false);
    expect(full.state.presents).toBe(1);
    expect(lucky(0).openPresent()).toMatchObject({ ok: true, id: 'bone-meal' });
  });
});

describe('saves of the seasons', () => {
  it('keep the calendar, orders and presents, and older farms start with spring', () => {
    inYear(2);
    game.state.buildings.greenhouse = 2;
    game.settle();
    game.state.sold = { wheat: { n: 5, at: clock } };
    game.state.delivered = 23;
    game.state.presents = 2;
    game.state.saplings = 1;
    expect(fromText(toText(game.state), clock)).toMatchObject({ spring: game.state.spring, seen: 2, orders: game.state.orders, sold: game.state.sold, delivered: 23, presents: 2, saplings: 1 });
    const { spring: _, seen: _a, orders: _b, sold: _c, delivered: _d, presents: _e, saplings: _f, ...old } = game.state;
    const { greenhouse: _g, ...buildings } = old.buildings;
    const g = new Game(fromText(JSON.stringify({ ...old, version: 7, buildings, tiles: old.tiles.slice(0, 96) }), clock), () => clock);
    g.settle();
    expect(g.season).toBe(0);
    expect(g.state.buildings.greenhouse).toBe(0);
    expect(g.state.tiles).toHaveLength(TILE_COUNT);
    expect(g.state.orders).toHaveLength(ORDERS_AT[g.state.buildings.market]);
  });

  it('are repaired when somebody changed them', () => {
    inYear(1);
    const s = fromText(JSON.stringify({ ...game.state, spring: 'x', seen: 99, orders: [null, 5, { who: -3, needs: [{ id: 'gold', n: 9 }], until: clock + 1e12 }, { who: 2, needs: [{ id: 'wheat', n: 2 }], coins: 1e9 }], presents: 50, delivered: 12, saplings: -1, sold: { wheat: { n: 1e9, at: clock + 1e9 }, gold: {} } }), clock);
    expect(s.spring).toBe(clock);
    expect(s.seen).toBe(0);
    expect(s.orders).toEqual([{ until: clock + SWAP_MS }, { who: 2, needs: [{ id: 'wheat', n: 2 }], coins: 20_000 }]);
    expect([s.presents, s.saplings]).toEqual([1, 0]);
    expect(Object.keys(s.sold)).toEqual(['wheat']);
  });
});

describe('goals', () => {
  it('pay gems once, and stay reached', () => {
    expect(game.state.gems).toBe(0);
    const news: string[][] = [];
    game.on((e) => { if (e.type === 'goals') news.push(e.ids); });
    game.edit((s) => { s.stats.harvested = 10; s.pens.coop.animals.push({ look: 0, meals: 0 }); });
    game.settle();
    game.settle();
    expect(news).toEqual([['first-sheaf', 'new-friend']]);
    game.edit((s) => { s.pens.coop.animals = []; });
    game.settle();
    expect(game.claims.map((k) => k.id)).toEqual(['first-sheaf', 'new-friend']);
    expect(game.claim(['new-friend', 'mighty-oak'])).toEqual({ ok: true, gems: 5 });
    expect(game.claim(['new-friend']).ok).toBe(false);
    expect(game.claim(['first-sheaf']).ok).toBe(true);
    expect(game.state.gems).toBe(10);
  });

  it('have names of their own, nine in every group, and none is reached at the start', () => {
    expect(new Set(GOALS.map((k) => k.id)).size).toBe(GOALS.length);
    for (const [group] of GOAL_GROUPS) expect(GOALS.filter((k) => k.group === group), group).toHaveLength(9);
    for (const k of GOALS) {
      expect(k.value(game), k.id).toBeLessThan(k.target);
      expect(k.gems).toBeGreaterThan(0);
      expect(k.text).not.toContain('#');
    }
  });

  it('count what is harvested, cooked and gathered', () => {
    game.edit((s) => { s.coins = 1e6; });
    give('wheat', 20);
    for (let i = 0; i < 2; i++) game.sow(T + i, 'wheat');
    clock += 10 * MIN;
    for (let i = 0; i < 2; i++) game.harvest(T + i);
    expect(game.state.grown).toEqual(['wheat']);
    game.edit((s) => { s.buildings.coop = 1; });
    game.buyAnimal('coop');
    game.feed('coop', 'wheat');
    clock += 30 * MIN;
    game.gather('coop', 0);
    expect(game.state.counts.gathered).toBe(1);
  });

  it('survive saving, and old saves count what lies in the stores', () => {
    game.edit((s) => { s.gems = 25; s.reached = ['first-sheaf', 'green-thumb']; s.taken = ['first-sheaf']; s.grown = ['wheat']; s.dishes = ['bread']; s.counts.hits = 3; });
    const back = fromText(toText(game.state), clock);
    expect(back).toMatchObject({ gems: 25, reached: ['first-sheaf', 'green-thumb'], taken: ['first-sheaf'], grown: ['wheat'], dishes: ['bread'], counts: { hits: 3, traps: 0 } });
    const raw = JSON.parse(toText(game.state));
    raw.reached = ['nonsense', 7]; raw.taken = 'x'; raw.gems = -4;
    expect(fromText(JSON.stringify(raw), clock)).toMatchObject({ gems: 0, reached: [], taken: [] });
    const { gems: _a, reached: _b, taken: _c, grown: _d, dishes: _e, counts: _f, ...old } = JSON.parse(toText(game.state));
    old.version = 8;
    store(old.silo, 'corn', 3);
    store(old.barn, 'garden-soup*3', 1);
    expect(fromText(JSON.stringify(old), clock)).toMatchObject({ gems: 0, reached: [], grown: ['corn'], dishes: ['garden-soup'] });
  });

  it('can be heard: every deed is told', () => {
    const acts: string[] = [];
    game.on((e) => { if (e.type === 'did') acts.push(e.act); });
    give('wheat', 2);
    game.sow(T, 'wheat');
    clock += 10 * MIN;
    for (let k = 0; k < HARVEST.grain.parts; k++) game.pick(T, k);
    game.sell('wheat', 1);
    game.sell('wheat', 999_999);
    game.sell('wheat', 1);
    expect(acts).toEqual(['sow', ...Array.from({ length: HARVEST.grain.parts - 1 }, () => 'cut'), 'cut', 'harvest', 'sell', 'sell']);
  });
});

describe('pace', () => {
  /** Buys what is missing from the yard, like somebody who never goes to the woods. */
  const raise = (id: BuildingId): void => {
    const step = game.nextStep(id), bill = game.missing(id);
    if (step && !game.buildOf(id) && game.state.coins >= step.coins + billPrice(bill)) game.buyMaterial(bill);
    game.startUpgrade(id);
  };

  /** Plays in two sittings of an hour a day: keeps and cooks what the oak wants next, sells the rest, and grows what is missing. */
  function play(until: number): { minutes: number; days: number; house: number }[] {
    const reached: { minutes: number; days: number; house: number }[] = [];
    const start = clock;
    let active = 0;
    game = new Game(newState(clock), () => clock);
    game.on((e) => e.type === 'built' && e.id === 'oak' && reached.push({ minutes: active, days: Math.round((clock - start) / 864e4) / 10, house: game.state.buildings.farmhouse }));
    while (game.level < until && active < 250 * 60) {
      game.settle();
      STATIONS.forEach((s) => game.collect(s.id));
      // What the oak still needs, broken down into parts and crops.
      const want = new Map<string, number>(), dishes: [string, number][] = [];
      const pens = new Set<PenId>();
      let fishing = false;
      const plan = (id: string, n: number): void => {
        want.set(id, (want.get(id) ?? 0) + n);
        if (id === 'leather') {
          const short = n - game.amount('leather') - game.state.kitchen.tannery.jobs.length * 3;
          if (short > 0) {
            plan('cowhide', Math.ceil(short / 3));
            if (game.amount('cowhide')) dishes.unshift(['tan-cowhide', Math.ceil(short / 3)]);
          }
          return;
        }
        if (isFishId(id)) {
          fishing = game.amount(id) < n;
          return;
        }
        if (isRawId(id)) {
          const p = PENS.find((k) => k.product.id === id || k.loot.some((l) => l.id === id))!;
          if (game.amount(id) < n) pens.add(p.id);
          return;
        }
        if (!isDishId(id)) return;
        const cooking = game.state.kitchen[recipe(id).station].jobs.filter((j) => j.dish.startsWith(id)).length;
        const more = Math.max(0, n - game.amountAny(id) - cooking);
        if (more) dishes.unshift([id, more]);
        for (const k of recipe(id).needs) plan(isFree(k.id) ? FREE[k.id].of[0] : k.id, k.n * more);
      };
      const step = game.buildOf('oak') ? undefined : game.nextStep('oak');
      step?.goods.forEach((g) => plan(g.id, g.n));
      const need = (id: string): number => want.get(id) ?? 0;
      for (const [id, n] of dishes) for (let i = 0; i < n; i++) {
        const r = recipe(id);
        const picks = game.placesOf(r).map((p) => (isFree(p) ? FREE[p].of.find((f) => game.amount(f)) ?? FREE[p].of[0] : p));
        if (!game.cook(id, picks).ok) break;
      }
      const open = CROPS.filter((c) => game.isUnlocked(c) && (c.plant !== 'tree' || need(c.id) > 0));
      const house = Math.max(0, ...dishes.map(([id]) => STATIONS.find((s) => s.id === recipe(id).station)!).map((s) => (s.at === 'farmhouse' ? s.house : 0)));
      // Like a sensible player it saves for a missing station or a crowded silo before it buys more land.
      const needPen = [...pens].find((id) => !game.state.buildings[id]);
      const needButcher = [...pens].some((id) => pen(id).loot.some((l) => need(l.id) > game.amount(l.id) && l.stage > game.state.buildings.butcher));
      const needJetty = fishing && !game.waters.some((w) => w.id === 'river');
      const urgent = needPen ?? (needJetty ? 'jetty' as const : undefined) ?? (needButcher ? 'butcher' as const : undefined) ?? (game.state.buildings.farmhouse < house ? 'farmhouse' : game.room('silo') < game.capacity('silo') / 2 && (game.nextStep('silo')?.farm ?? 99) <= game.level ? 'silo' : undefined);
      const wallet = game.state.coins;
      // Two minutes at the river: four casts or so.
      if (fishing && !needJetty) for (let i = 0; i < 4; i++) { const b = game.bite('river', 0.5, false); if (b.ok) game.land(b.id, b.grams); }
      for (const f of FISH) game.sell(f.id, game.amount(f.id) - need(f.id));
      for (const p of PENS) herdWork(p.id, need, pens.has(p.id), wallet, step?.coins ?? 0);
      if (urgent) raise(urgent);
      raise('oak');
      if (!urgent && (!step || game.state.coins > step.coins)) for (const id of ['farmhouse', 'silo', 'toolshed', 'barn', 'market', 'greenhouse', 'coop', 'cowbarn'] as const) raise(id);
      // What does not grow right now comes from the market, as soon as there is money for it.
      for (const c of open) if (!game.inSeason(c) && need(c.id) > game.amount(c.id)) {
        const spare = game.state.coins - (step ? step.coins * 0.3 : 0);
        game.buy(c.id, Math.min(need(c.id) - game.amount(c.id), Math.floor(spare / game.buyPriceOf(c))));
      }
      const tiles = game.state.tiles.map((_, i) => i).filter((i) => game.ownsTile(i));
      // Orders only get what the oak does not need.
      game.state.orders.forEach((o, i) => { if (isOrder(o) && o.needs.every((k) => game.amountAny(k.id) >= k.n + need(k.id))) game.deliver(i); });
      for (const i of tiles) if (!game.harvest(i).ok && game.isRipe(i)) game.sell('wheat', 10);
      for (const i of tiles) if (game.state.tiles[i]?.regrow && !need(game.state.tiles[i]!.crop)) game.uproot(i);
      if (game.nextPlot !== undefined && !urgent && game.buyPlot().ok) game.state.wild.forEach((_, i) => game.clear(i));
      if (!urgent) for (const [id] of dishes) if (game.state.coins > (step?.coins ?? 0) + (game.nextPlace(recipe(id).station)?.coins ?? 0)) game.buyPlace(recipe(id).station);
      if (!urgent) game.hireBuilder();
      // feed for the pens
      for (const p of PENS) if (p.feed && game.state.pens[p.id].animals.length) {
        const f = isFree(p.feed.id) ? 'carrot' : p.feed.id;
        want.set(f, (want.get(f) ?? 0) + p.feed.n * Math.min(6, game.state.pens[p.id].animals.length));
      }
      const last = active % 60 >= 56;
      const value = (c: typeof CROPS[number]) => game.priceOf(c.id) / Math.max(c.minutes, last ? 480 : 4);
      const main = open.filter((c) => c.plant !== 'tree' && game.inSeason(c)).sort((a, b) => value(b) - value(a))[0];
      const growing = (id: string) => game.state.tiles.filter((t) => t?.crop === id).length;
      for (const i of tiles.filter((i) => !game.state.tiles[i])) {
        const c = open.find((c) => game.growsIn(Math.floor(i / TILES_PER_PLOT), c) && need(c.id) && game.amount(c.id) + growing(c.id) < need(c.id) + 2) ?? main;
        if (c.plant !== 'tree' && !game.amount(c.id)) game.buy(c.id, 4);
        if (!game.sow(i, c.id).ok) for (const o of open) if (o.plant !== 'tree' && game.sow(i, o.id).ok) break;
      }
      const asked = (id: string) => game.state.orders.reduce((n, o) => n + (isOrder(o) ? o.needs.find((k) => k.id === id)?.n ?? 0 : 0), 0);
      for (const c of open) game.sell(c.id, game.amount(c.id) - need(c.id) - asked(c.id) - (c === main ? tiles.length : 2));
      active += 2;
      clock += (last && active % 60 === 0 ? 11 * 60 : 2) * MIN;
    }
    return reached;
  }

  /** Feeds and gathers everywhere, keeps the pens full, and brings grown animals to the butcher when their goods are needed. */
  function herdWork(id: PenId, need: (id: string) => number, wanted: boolean, wallet: number, saving: number): void {
    const p = pen(id), herd = game.state.pens[id].animals;
    if (!game.state.buildings[id]) return;
    herd.forEach((_, i) => game.gather(id, i));
    for (const f of game.feedsOf(p)) if (herd.some((a) => a.done === undefined)) {
      if (!wanted && need(f) > game.amount(f) - p.feed!.n) continue;
      game.feed(id, f);
    }
    for (const a of [...herd]) if (game.isGrown(id, a) && p.loot.some((l) => l.stage <= game.state.buildings.butcher && need(l.id) > game.amount(l.id))) game.butcher(id, a);
    while (game.freePlaces(id) && (wanted || wallet > saving * 1.5 + p.price) && game.buyAnimal(id).ok);
    game.sell(p.product.id, game.amount(p.product.id) - need(p.product.id) - 2);
    for (const l of p.loot) game.sell(l.id, game.amount(l.id) - need(l.id));
  }

  it('reaches the second farm level in the first half hour or so, then keeps going for days', () => {
    const at = play(MAX_LEVEL);
    console.info(`earned ${game.state.stats.earned}, goals ${game.state.reached.length}: ${game.state.reached.join(' ')}`);
    console.info(at.map((r, i) => `farm level ${i + 2}: ${r.minutes} min of play, day ${r.days}, farmhouse ${r.house}`).join('\n'));
    expect(at[0].minutes).toBeGreaterThan(5);
    expect(at[0].minutes).toBeLessThan(40);
    expect(at).toHaveLength(MAX_LEVEL - 1);
  });
});
