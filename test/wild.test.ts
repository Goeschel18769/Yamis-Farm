import { beforeEach, describe, expect, it } from 'vitest';
import { HAND, HAND_GRACE, SNACK, STORE_AT, UPGRADES } from '../src/core/balance';
import { DAY_MS, dayAt } from '../src/core/clock';
import { crop } from '../src/core/crops';
import { CHEATS } from '../src/core/dev';
import { anyBite, fish } from '../src/core/fish';
import { FORAGE, HIDDEN, MUSHROOMS, NUTS, SPOTS, WILD_FOOD, foodAt, homeOf, isWildFood, seasonOf } from '../src/core/forage';
import { Game } from '../src/core/game';
import { GOALS } from '../src/core/goals';
import { GOODS, good } from '../src/core/goods';
import { WOODS, wood, type WoodId } from '../src/core/materials';
import { canMake } from '../src/core/orders';
import { DISHES, FREE, RECIPES, STAR_VALUE, STATIONS, baseOf, fits, hasStars, isDishId, isFree, isSnack, placesOf, rate, recipe, snacksOf, starsOf, station, withStars, type StationId } from '../src/core/recipes';
import { fromText, toText } from '../src/core/save';
import { SEASON_MS, type Season } from '../src/core/seasons';
import { isOrder, newState, store } from '../src/core/state';
import type { WeatherId } from '../src/core/weather';

const MIN = 60_000, NOON = DAY_MS / 2;
let clock: number;
let luck: number;
let game: Game;
const again = (): void => game.replace(fromText(toText(game.state), clock));
const give = (id: string, n: number): void => { store(isDishId(id) || GOODS.some((g) => g.id === id) ? game.state.barn : game.state.silo, id, n); };
const cook = (id: string) => { const r = recipe(id); placesOf(r).forEach((p) => give(isFree(p) ? FREE[p].of[0] : p, 1)); const res = game.cook(id, game.fill(r)); if (!res.ok) throw new Error(`${id}: ${res.reason}`); return res.job; };
/** The next day with some weather. */
const goTo = (id: WeatherId): void => { while (game.weather !== id) clock += DAY_MS; };
const inSeason = (s: Season): void => { game.state.spring = clock - s * SEASON_MS; };

beforeEach(() => {
  clock = Math.ceil(1_800_000_000_000 / DAY_MS) * DAY_MS + NOON;
  luck = 0.99;
  game = new Game(newState(clock), () => clock, () => luck);
  Object.assign(game.state.buildings, { oak: 7, farmhouse: 6, butcher: 2, barn: 5, silo: 5 });
  inSeason(0);
  game.state.seen = 0;
});

describe('cooking by hand', () => {
  it('saves half of the time, once per dish, and never does any harm', () => {
    const a = cook('bread'), b = cook('bread'), ms = a.done - a.start;
    expect(game.handJob('oven')).toBe(a);
    clock += ms * 0.25;
    expect(game.byHand('oven', a, 0)).toEqual({ ok: true, saved: ms / 2, stars: 0, more: 0 });
    expect([a.done - clock, b.start - clock, b.done - b.start]).toEqual([ms / 4, ms / 4, ms]);
    expect(a.dish).toBe('bread');
    expect(game.byHand('oven', a, 1).ok).toBe(false);
    expect(game.state.counts).toMatchObject({ byhand: 1, hits: 0, flawless: 0 });
    // The next one can be worked on while it still waits.
    expect(game.handJob('oven')).toBe(b);
    expect(game.byHand('oven', b, 1)).toEqual({ ok: true, saved: ms / 2, stars: 2, more: 0 });
    expect(b.done - b.start).toBe(ms / 2);
    expect(game.handJob('oven')).toBeUndefined();
    clock = b.done;
    expect(game.collect('oven')).toEqual({ ok: true, dishes: ['bread', 'bread*3'] });
  });

  it('never saves more than there is left, and counts what got ready meanwhile', () => {
    const a = cook('bread'), b = cook('bread'), ms = a.done - a.start;
    clock = a.done - 1_000;
    expect(game.byHand('oven', a, 1)).toMatchObject({ ok: true, saved: 1_000 });
    expect(b.start).toBe(clock);
    clock = b.done + HAND_GRACE - 1;
    expect(game.handJob('oven')).toBeUndefined();
    expect(game.byHand('oven', b, 0.7)).toEqual({ ok: true, saved: 0, stars: 1, more: 0 });
    expect(b.done - b.start).toBe(ms);
    game.collect('oven');
    const c = cook('bread');
    clock = c.done + HAND_GRACE;
    expect(game.byHand('oven', c, 1).ok).toBe(false);
  });

  it('gives one star for good work and two for perfect work, but never more than three', () => {
    for (const [clean, stars] of [[0, 1], [HAND.good - 0.01, 1], [HAND.good, 2], [0.99, 2], [1, 3]] as const) {
      const job = cook('bread');
      game.byHand('oven', job, clean);
      expect(starsOf(job.dish), String(clean)).toBe(stars);
      game.state.kitchen.oven.jobs = [];
    }
    for (const id of ['tomato', 'onion', 'cucumber', 'peas']) give(id, 1);
    const res = game.cook('garden-soup', ['tomato', 'onion', 'cucumber', 'peas']);
    if (!res.ok) throw new Error(res.reason);
    expect(res.job.dish).toBe('garden-soup*3');
    expect(game.byHand('pot', res.job, 1)).toMatchObject({ ok: true, stars: 0 });
    expect(res.job.dish).toBe('garden-soup*3');
  });

  it('brings a bit more of what has no stars', () => {
    const one = (id: string, clean: number, roll: number): number => {
      luck = roll;
      const job = cook(id), at = recipe(id).station;
      game.byHand(at, job, clean);
      again();
      clock = Math.max(clock, game.state.kitchen[at].jobs[0].done);
      const { id: out } = recipe(id).gives ?? { id }, had = game.amount(out);
      game.collect(at);
      return game.amount(out) - had;
    };
    expect([one('flour', 1, 0.24), one('flour', 0.6, 0.26), one('flour', 0.5, 0)]).toEqual([2, 1, 1]);
    // Three pieces of leather make three quarters of one more.
    expect([one('tan-cowhide', 1, 0.7), one('tan-cowhide', 1, 0.8), one('tie-bait', 0.6, 0.7)]).toEqual([4, 3, 4]);
    expect(game.amount('flour*2')).toBe(0);
  });

  it('works at every station and remembers which ones', () => {
    for (const s of STATIONS) {
      const r = RECIPES.find((k) => k.station === s.id)!, job = cook(r.id);
      expect(game.byHand(s.id, job, 1).ok, s.id).toBe(true);
    }
    expect(GOALS.find((g) => g.id === 'every-pot-and-pan')!.value(game)).toBe(STATIONS.filter((s) => s.at === 'farmhouse').length);
    expect(game.state.counts.byhand).toBe(STATIONS.length);
  });

  it('survives saving, and a dish from before counts as done', () => {
    const job = cook('bread');
    game.byHand('oven', job, 1);
    again();
    expect(game.state.kitchen.oven.jobs[0]).toMatchObject({ dish: 'bread*3', hand: true });
    const raw = JSON.parse(toText(game.state));
    raw.version = 12;
    raw.kitchen.oven.jobs = [{ dish: 'bread', start: clock, done: clock + MIN, tried: true }, { dish: 'bread', start: clock + MIN, done: clock + 2 * MIN, more: 99 }];
    const { jobs } = fromText(JSON.stringify(raw), clock).kitchen.oven;
    expect(jobs.map((j) => [j.hand, j.more])).toEqual([[true, undefined], [undefined, 1]]);
  });
});

describe('stars', () => {
  it('are there for every dish, but not for parts', () => {
    for (const r of DISHES) expect(hasStars(r), r.id).toBe(!r.part);
    expect([isDishId('bread*3'), isDishId('flour*2'), isDishId('tan-cowhide*2')]).toEqual([true, false, false]);
  });

  it('do not get lost in another dish', () => {
    const r = recipe('onion-soup');
    expect(fits('bread', 'bread*2')).toBe(true);
    expect([rate(r, ['onion', 'onion', 'onion', 'bread']), rate(r, ['onion', 'onion', 'onion', 'bread*3'])]).toEqual([1, 2]);
    give('onion', 6); give('bread*2', 1); give('bread', 1);
    expect(game.fill(r)).toEqual(['onion', 'onion', 'onion', 'bread']);
    expect(game.cook(r.id, game.fill(r)).ok).toBe(true);
    const res = game.cook(r.id, game.fill(r));
    expect(res.ok && res.job.dish).toBe('onion-soup*2');
    expect(game.amountAny('bread')).toBe(0);
  });
});

describe('things from the woods', () => {
  it('grow four to a clearing, and every one has its season', () => {
    expect(WILD_FOOD).toHaveLength(12);
    expect(new Set(WILD_FOOD).size).toBe(12);
    for (const w of WOODS) FORAGE[w.id].forEach((id, s) => {
      expect([homeOf(id), seasonOf(id), good(id).level, good(id).wild], id).toEqual([w.id, s, w.level, true]);
    });
    expect(GOODS.filter((g) => g.wild).map((g) => g.id).sort()).toEqual([...WILD_FOOD].sort());
    for (const id of [...MUSHROOMS, ...NUTS]) expect(isWildFood(id)).toBe(true);
  });

  it('lie there every day until somebody comes', () => {
    const before = game.ground('birch');
    expect(before).toHaveLength(SPOTS);
    const got = game.forage('birch', 0);
    expect(got).toEqual({ ok: true, id: before[0]!.id, n: before[0]!.n, first: true });
    expect(game.amount(before[0]!.id)).toBe(before[0]!.n);
    expect(game.forage('birch', 0).ok).toBe(false);
    expect(game.ground('birch').map((k) => k === undefined)).toEqual([true, false, false, false, false]);
    expect(game.ground('pine').every(Boolean)).toBe(true);
    again();
    expect(game.ground('birch')[0]).toBeUndefined();
    clock += DAY_MS;
    expect(game.ground('birch').every(Boolean)).toBe(true);
    expect(game.state.counts.foraged).toBe(before[0]!.n);
  });

  it('are what the season and the clearing have, with some variety', () => {
    for (const s of [0, 1, 2, 3] as const) for (const w of WOODS) {
      const n = new Map<string, number>();
      for (let day = 0; day < 400; day++) for (let i = 0; i < SPOTS; i++) { const id = foodAt(w.id, i, day, s, 10); n.set(id, (n.get(id) ?? 0) + 1); }
      expect([...n.keys()].sort()).toEqual(WOODS.map((k) => FORAGE[k.id][s]).sort());
      expect(n.get(FORAGE[w.id][s])! / (400 * SPOTS)).toBeGreaterThan(0.65);
    }
    // Nothing from a clearing that is not open yet, and anything of the own one while there are no seasons.
    for (let day = 0; day < 50; day++) expect(foodAt('birch', 1, day, 2, 3)).toBe('hazelnut');
    expect(new Set(Array.from({ length: 60 }, (_, d) => foodAt('birch', 0, d, undefined, 3))).size).toBe(4);
    game.state.buildings.oak = 3;
    game.state.spring = undefined;
    expect([game.ground('pine'), game.ground('birch').length]).toEqual([[], SPOTS]);
    expect(game.forage('pine', 0).ok).toBe(false);
  });

  it('come in pairs in the fog, and lie hidden under the snow', () => {
    for (const s of [0, 2, 3] as const) {
      inSeason(s);
      goTo('fog');
      const pines = game.ground('pine');
      expect(pines).toHaveLength(SPOTS);
      for (const k of pines) expect(k!.n, k!.id).toBe(MUSHROOMS.includes(k!.id) ? 2 : 1);
    }
    inSeason(3);
    goTo('snow');
    for (const w of WOODS) {
      const list = game.ground(w.id), nest = list[SPOTS]!;
      expect(list).toHaveLength(SPOTS + 1);
      expect([nest.n, nest.hidden, NUTS.includes(nest.id)]).toEqual([HIDDEN, true, true]);
      expect(game.forage(w.id, SPOTS)).toMatchObject({ ok: true, n: HIDDEN });
    }
    expect(game.state.counts.tracks).toBe(3);
    again();
    expect(game.ground('oak')[SPOTS]).toBeUndefined();
  });

  it('need room in the barn', () => {
    game.state.buildings.barn = 1;
    give('bread', STORE_AT[1]);
    expect(game.forage('birch', 0)).toEqual({ ok: false, reason: 'Your barn is full' });
    expect(game.ground('birch')[0]).toBeDefined();
  });

  it('are wanted by the village only while they are there', () => {
    for (const id of WILD_FOOD) for (const s of [0, 1, 2, 3] as const) {
      inSeason(s);
      expect(canMake(game, id), `${id} ${s}`).toBe(seasonOf(id) === s && (homeOf(id) !== 'oak' || game.level >= 6));
    }
    inSeason(1);
    for (const id of ['coop', 'cowbarn'] as const) { game.state.buildings[id] = 2; game.state.pens[id].animals.push({ look: 0, meals: 0 }); }
    const wants = new Set<string>();
    luck = 0.5;
    let seed = 7, most = 0;
    game = new Game(game.state, () => clock, () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647);
    for (let k = 0; k < 400; k++) {
      game.state.orders.forEach((o, i) => { if (isOrder(o)) { o.needs.forEach((n) => { wants.add(n.id); if (isDishId(n.id) && recipe(n.id).needs.some((k) => isWildFood(k.id))) most = Math.max(most, n.n); }); game.swapOrder(i); } });
      clock += 40 * MIN;
      inSeason(1);
      game.settle();
    }
    for (const id of wants) if (isDishId(id)) for (const k of recipe(id).needs) if (isWildFood(k.id)) expect(seasonOf(k.id), id).toBe(1);
    expect(most, 'never more than a walk or two brings in').toBe(2);
  });

  it('all have a dish of their own, as soon as they can be found', () => {
    for (const id of WILD_FOOD) {
      const list = DISHES.filter((r) => r.needs.some((k) => k.id === id));
      expect(list, id).toHaveLength(1);
      const [r] = list, s = station(r.station), open = wood(homeOf(id)).level;
      expect(r.level, r.id).toBeGreaterThanOrEqual(Math.max(open, UPGRADES[s.at].find((k) => k.level === s.house)?.farm ?? 1));
      expect(r.level - open, r.id).toBeLessThanOrEqual(3);
      const deep = (k: string): number => (isDishId(k) ? Math.max(recipe(k).level, ...recipe(k).needs.map((n) => deep(n.id))) : isFree(k) ? 1 : GOODS.some((g) => g.id === k) ? good(k).level : crop(k).level);
      for (const k of r.needs) expect(deep(k.id), `${r.id} needs ${k.id}`).toBeLessThanOrEqual(r.level);
      // Worth more than selling what goes into it.
      expect(r.price, r.id).toBeGreaterThan(r.needs.reduce((n, k) => n + k.n * (isDishId(k.id) ? recipe(k.id).price : isFree(k.id) ? 8 : GOODS.some((g) => g.id === k.id) ? good(k.id).price : crop(k.id).price), 0));
    }
  });
});

describe('provisions', () => {
  it('are stews, sweet things and fish', () => {
    expect(snacksOf('beef-stew')).toEqual(['stew']);
    expect(snacksOf('fish-soup*2')).toEqual(['stew', 'fish']);
    expect(snacksOf('salmon-bowl')).toEqual(['fish']);
    expect(snacksOf('trout-sandwich')).toEqual(['fish']);
    expect(snacksOf('cherry-pie')).toEqual(['sweet']);
    expect(snacksOf('bread')).toEqual([]);
    for (const r of DISHES) if (snacksOf(r.id).length) expect(r.part, r.id).toBe(false);
    // There is something early on for every place.
    const from = (kind: 'stew' | 'sweet' | 'fish'): number => Math.min(...DISHES.filter((r) => isSnack(kind, r.id)).map((r) => r.level));
    expect([from('stew'), from('sweet'), from('fish')]).toEqual([2, 3, 3]);
  });

  it('light the lamp again', () => {
    give('garden-soup', 1); give('garden-soup*3', 1); give('bread', 1);
    expect(game.snacks('stew')).toEqual(['garden-soup', 'garden-soup*3']);
    expect(game.eat('stew', 'garden-soup')).toEqual({ ok: true, light: SNACK.light, ms: 0 });
    expect(game.eat('stew', 'garden-soup*3')).toEqual({ ok: true, light: SNACK.light * STAR_VALUE[3], ms: 0 });
    expect(game.eat('stew', 'garden-soup').ok).toBe(false);
    expect(game.eat('stew', 'bread').ok).toBe(false);
    expect(game.state.counts.snacks).toBe(2);
    expect(game.amount('bread')).toBe(1);
  });

  it('make patient, and call the rare fish, for a while', () => {
    give('raspberry-tart', 2); give('fried-perch*2', 1);
    expect(game.patience).toBe(1);
    expect(game.eat('sweet', 'raspberry-tart')).toEqual({ ok: true, light: 0, ms: SNACK.ms });
    expect(game.eat('sweet', 'raspberry-tart')).toEqual({ ok: false, reason: 'You are still full' });
    expect(game.amount('raspberry-tart')).toBe(1);
    expect(game.patience).toBe(SNACK.wide);
    expect(game.eat('fish', 'fried-perch*2')).toMatchObject({ ok: true, ms: SNACK.ms * STAR_VALUE[2] });
    again();
    clock += SNACK.ms;
    expect([game.patience, game.snackLeft('sweet'), game.snackLeft('fish')]).toEqual([1, 0, SNACK.ms * STAR_VALUE[2] - SNACK.ms]);
    // What the water does with it.
    let seed = 3;
    const r = (): number => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
    const rare = (lucky: number): number => Array.from({ length: 6_000 }, () => anyBite('river', 12, 5, 0.5, false, r, 0, lucky)).filter((b) => b && fish(b.id).rarity === 'rare').length;
    expect(rare(SNACK.rare) / rare(1)).toBeGreaterThan(1.6);
  });

  it('do not last longer than they should, whatever a save says', () => {
    const raw = JSON.parse(toText(game.state));
    raw.snacks = { sweet: clock + 1e12, fish: 'x', stew: 5, more: 1 };
    raw.forage = { birch: { day: dayAt(clock), gone: [0, 0, 99, -1, 'x'] }, pine: 7 };
    raw.foraged = { raspberry: 3, gold: 9, morel: -2 };
    const s = fromText(JSON.stringify(raw), clock);
    expect(s.snacks).toEqual({ sweet: clock + SNACK.ms * STAR_VALUE[3] });
    expect(s.foraged).toEqual({ raspberry: 3 });
    expect(s.forage).toMatchObject({ birch: { gone: [0] }, pine: { gone: [] }, oak: { gone: [] } });
    const { snacks: _a, forage: _b, foraged: _c, ...old } = JSON.parse(toText(game.state));
    expect(fromText(JSON.stringify({ ...old, version: 12 }), clock)).toMatchObject({ snacks: {}, foraged: {}, forage: { birch: { gone: [] } } });
  });
});

describe('the rest of it', () => {
  it('has names for goals that can all be reached', () => {
    const wild = GOALS.filter((g) => g.group === 'wild');
    expect(wild).toHaveLength(9);
    game.edit((s) => {
      Object.assign(s.counts, { byhand: 150, flawless: 25, foraged: 200, tracks: 5, snacks: 20 });
      s.learned = STATIONS.map((k) => `cook-${k.id}` as const);
      for (const id of WILD_FOOD) s.foraged[id] = 1;
    });
    for (const g of wild) expect(g.value(game), g.id).toBeGreaterThanOrEqual(g.target);
    again();
    for (const g of wild) expect(g.value(game), g.id).toBeGreaterThanOrEqual(g.target);
  });

  it('has shortcuts on the test farm', () => {
    game.forage('birch', 0);
    CHEATS.find((c) => c.name === 'Finish all')!.run(game);
    expect(game.ground('birch').every(Boolean)).toBe(true);
    CHEATS.find((c) => c.name === 'Stock up')!.run(game);
    for (const id of WILD_FOOD) if (good(id).level <= game.level) expect(game.amount(id), id).toBeGreaterThan(0);
  });

  it('keeps every picked thing apart from the plain names', () => {
    const at = (id: StationId): string[] => RECIPES.filter((r) => r.station === id).map((r) => r.id);
    expect(at('board')).toContain('pine-nut-pesto');
    expect(baseOf(withStars('raspberry-tart', 3))).toBe('raspberry-tart');
    for (const w of WOODS) expect(game.ground(w.id as WoodId).length).toBeGreaterThanOrEqual(game.level >= w.level ? SPOTS : 0);
  });
});
