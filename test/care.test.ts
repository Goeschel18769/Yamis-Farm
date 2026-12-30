import { beforeEach, describe, expect, it } from 'vitest';
import { DOG_AT, GRAZERS, HERDING, LOVE, MAX_LOVE, PENS, herdStars, herdTime, pen, type PenId } from '../src/core/animals';
import { MAX_LEVEL, PLOT_COUNT, START_PLOT, STORE_AT, TILES_PER_PLOT, YIELD } from '../src/core/balance';
import { DAY_MS, dayAt } from '../src/core/clock';
import { crop, growMs } from '../src/core/crops';
import { CHEATS } from '../src/core/dev';
import { FISH, fish } from '../src/core/fish';
import { Game } from '../src/core/game';
import { GOALS, goal } from '../src/core/goals';
import { WATER, WEED_MS } from '../src/core/materials';
import { fromText, toText } from '../src/core/save';
import { SEASON_MS, type Season } from '../src/core/seasons';
import { newState, store, type Animal } from '../src/core/state';
import { CROW, GIANT, GIANT_TILES, giantOf } from '../src/core/surprise';
import { STORM_DAYS, WEATHER, isWet, sinceBolt, stormWood, weather, weatherOf, type WeatherId } from '../src/core/weather';

const MIN = 60_000, NOON = DAY_MS / 2;
const T = START_PLOT * TILES_PER_PLOT;
let clock: number;
let game: Game;
const again = (): void => game.replace(fromText(toText(game.state), clock));
const give = (id: string, n: number): void => { store(game.contents('silo') && crop(id) ? game.state.silo : game.state.barn, id, n); };
const sow = (i: number, id: string): void => { give(id, 1); expect(game.sow(i, id).ok, id).toBe(true); };
/** The next day with some weather, seen from the present one. */
const nextDay = (id: WeatherId, from = dayAt(clock) + 1): number => { while (game.weatherOn(from) !== id) from++; return from; };
const settled = (id: PenId, n = 1): Animal[] => {
  if (!game.state.buildings[id]) game.state.buildings[id] = 3;
  while (game.state.pens[id].animals.length < n) game.state.pens[id].animals.push({ look: 0, meals: 0 });
  return game.state.pens[id].animals;
};

beforeEach(() => {
  clock = Math.ceil(1_800_000_000_000 / DAY_MS) * DAY_MS + NOON;
  game = new Game(newState(clock), () => clock, () => 0.99);
  game.state.buildings.oak = 5;
  game.state.spring = clock;
  game.state.seen = 0;
});

describe('weather', () => {
  it('brings the same in every ten days of a season, only in another order', () => {
    const orders = new Set<string>();
    for (const [season, want] of [[0, { sun: 4, rain: 4, fog: 1, storm: 1 }], [1, { sun: 5, heat: 3, rain: 1, storm: 1 }], [2, { sun: 3, rain: 2, fog: 3, storm: 2 }], [3, { sun: 4, snow: 4, fog: 1, storm: 1 }]] as const) for (let ten = 0; ten < 40; ten++) {
      const list = Array.from({ length: 10 }, (_, i) => weatherOf(ten * 10 + i, season as Season));
      expect(Object.fromEntries(Object.keys(want).map((k) => [k, list.filter((w) => w === k).length]))).toEqual(want);
      orders.add(list.join());
    }
    expect(orders.size).toBeGreaterThan(150);
    expect(new Set(WEATHER.map((w) => w.id)).size).toBe(WEATHER.length);
  });

  it('starts with the first spring, can be told a day before, and stays as it is all day', () => {
    game.state.spring = undefined;
    expect([game.weather, game.forecast]).toEqual(['sun', 'sun']);
    game.state.spring = clock;
    const seen = new Set<WeatherId>();
    for (let k = 0; k < 480; k++) {
      const next = game.forecast;
      clock += DAY_MS;
      expect(game.weather).toBe(next);
      clock += NOON - 1;
      expect(game.weather).toBe(next);
      clock -= NOON - 1;
      seen.add(next);
    }
    // There are no hives yet, so nobody needs the heat.
    expect([...seen].sort()).toEqual(['fog', 'rain', 'snow', 'storm', 'sun']);
    game.state.buildings.oak = weather('heat').level;
    game.state.spring = clock - SEASON_MS;
    expect(game.weatherOn(nextDay('heat'))).toBe('heat');
  });

  it('has lightning that never comes twice in a row', () => {
    const bolts: number[] = [];
    let before = Infinity;
    for (let ms = 20_000; ms < 1_220_000; ms += 50) {
      const ago = sinceBolt(ms);
      expect(ago).toBeGreaterThanOrEqual(0);
      if (ago < before) bolts.push(ms);
      before = ago;
    }
    const gaps = bolts.slice(1).map((b, i) => b - bolts[i]);
    expect(bolts.length).toBeGreaterThan(65);
    expect(Math.min(...gaps)).toBeGreaterThan(5_000);
    expect(Math.max(...gaps)).toBeLessThan(28_000);
  });
});

describe('rain', () => {
  /** A day of rain that lies between two dry ones, and the clock at its first moment. */
  const rainy = (): number => { let day = nextDay('rain'); while (isWet(game.weatherOn(day - 1)) || isWet(game.weatherOn(day + 1))) day = nextDay('rain', day + 1); clock = day * DAY_MS; game.state.rainAt = clock; return day; };

  it('waters every plant outside, without the can', () => {
    game.state.buildings.greenhouse = 1;
    rainy();
    const g = PLOT_COUNT * TILES_PER_PLOT, ms = growMs(crop('potato'));
    sow(T, 'potato');
    sow(g, 'potato');
    game.state.tiles[T]!.weed = true;
    game.state.weedAt = clock + DAY_MS;
    clock += 1;
    game.settle();
    expect(game.msLeft(game.state.tiles[T]!)).toBe(ms * (1 - WATER.saves) - 1);
    expect(game.msLeft(game.state.tiles[g]!)).toBe(ms - 1);
    expect(game.state).toMatchObject({ can: WATER.can, counts: { rained: 1, watered: 0 } });
    delete game.state.tiles[T]!.weed;
    expect(game.isThirsty(T)).toBe(false);
    game.settle();
    expect(game.state.counts.rained).toBe(1);
    while (!game.isRipe(T)) { clock += 1_000; game.settle(); }
    expect(game.state.counts.rained).toBe(WATER.phases);
  });

  it('comes to the same whether somebody watches or not', () => {
    for (const id of ['wheat', 'tomato', 'strawberry', 'cabbage']) for (const at of [0.2, 0.9, 0.98]) {
      game.state.spring = clock - 0.1 * SEASON_MS;
      game.state.tiles = game.state.tiles.map(() => null);
      const start = rainy() * DAY_MS + at * DAY_MS;
      clock = start;
      game.state.rainAt = clock;
      game.state.tiles[T] = { crop: id, at: clock - 0.12 * growMs(crop(id)) };
      const copy = toText(game.state);
      for (let k = 0; k < 400; k++) { clock += DAY_MS / 400; game.state.weedAt = clock + MIN; game.settle(); }
      const live = game.state.tiles[T]!, end = clock;
      game.replace(fromText(copy, end));
      game.state.weedAt = end + MIN;
      game.settle();
      expect(game.state.tiles[T], `${id} ${at}`).toMatchObject({ wet: live.wet });
      expect(Math.abs(game.state.tiles[T]!.at - live.at), `${id} ${at}`).toBeLessThan(2);
    }
  });

  it('is made up for after a break, but not on farms from before', () => {
    const day = rainy();
    sow(T, 'strawberry');
    const before = game.state.tiles[T]!.at, copy = JSON.parse(toText(game.state));
    clock = (day + 1) * DAY_MS;
    again();
    expect(game.state.rainAt).toBe(day * DAY_MS);
    game.settle();
    expect(game.state.tiles[T]!.at).toBeLessThan(before);
    game.replace(fromText(JSON.stringify({ ...copy, version: 11, rainAt: undefined }), clock));
    game.settle();
    expect(game.state.tiles[T]!.at).toBe(before);
    // Even when nobody was here for years, it only takes a moment.
    game.state.rainAt = 0;
    const t = performance.now();
    game.settle();
    expect(performance.now() - t).toBeLessThan(500);
  });

  it('is of no use for ripe plants and for trees that rest', () => {
    game.state.buildings.oak = 8;
    game.state.coins = 1_000;
    rainy();
    game.sow(T, 'apple');
    sow(T + 1, 'wheat');
    const wheat = game.state.tiles[T + 1]!;
    wheat.at -= growMs(crop('wheat'));
    clock += 5_000;
    game.settle();
    expect(game.state.tiles[T]!.wet).toBeUndefined();
    expect(wheat.wet).toBeUndefined();
  });
});

describe('fog, heat and storms', () => {
  it('make rare fish bite twice as often, but not below ground', () => {
    Object.assign(game.state.buildings, { oak: 10, jetty: 5 });
    const part = (w: 'river' | 'cave', kind: WeatherId): number => {
      let x = 0, n = 0;
      game.state.mine.lake = true;
      for (let k = 0; k < 400; k++) {
        game.state.barn.fill(null);
        clock = nextDay(kind) * DAY_MS + NOON;
        const r = game.bite(w, 0.5, false, () => (x = (x + 0.618034) % 1));
        if (r.ok && !['common', 'normal'].includes(fish(r.id).rarity)) n++;
      }
      return n / 400;
    };
    const [clear, foggy] = [part('river', 'sun'), part('river', 'fog')];
    expect(foggy / clear).toBeGreaterThan(1.4);
    expect(foggy / clear).toBeLessThan(2.1);
    expect(Math.abs(part('cave', 'fog') - part('cave', 'sun'))).toBeLessThan(0.03);
    expect(FISH.length).toBeGreaterThan(20);
  });

  it('bring one more honey', () => {
    Object.assign(game.state.buildings, { oak: 7, hives: 1 });
    game.state.spring = clock - SEASON_MS;
    clock = nextDay('sun') * DAY_MS;
    expect(game.productOf('hives').n).toBe(2);
    clock = nextDay('heat') * DAY_MS;
    expect(game.productOf('hives').n).toBe(3);
    expect(game.productOf('coop').n).toBe(2);
  });

  it('leave wood at the door that waits for a while, and never adds up', () => {
    expect(game.takeWindfall().ok).toBe(false);
    const day = nextDay('storm');
    clock = (day - 1) * DAY_MS;
    game.state.storm = day - 1;
    expect(game.windfall).toBeUndefined();
    clock += DAY_MS;
    expect(game.windfall).toEqual([{ id: 'log', n: 10 }]);
    clock = nextDay('storm') * DAY_MS;
    again();
    expect(game.takeWindfall()).toEqual({ ok: true, got: stormWood(5) });
    expect(game.windfall).toBeUndefined();
    expect(game.state).toMatchObject({ yard: { log: 10, hardwood: 0 }, counts: { storms: 1 } });
    game.state.buildings.oak = 6;
    clock = nextDay('storm') * DAY_MS;
    expect(game.takeWindfall()).toMatchObject({ got: [{ id: 'log', n: 10 }, { id: 'hardwood', n: 4 }] });
    // An old farm has no wood lying around, and after a long break only the last pile is there.
    expect(fromText(JSON.stringify({ ...JSON.parse(toText(game.state)), version: 11, storm: undefined }), clock).storm).toBe(dayAt(clock));
    clock += STORM_DAYS * 30 * DAY_MS;
    expect(game.takeWindfall().ok).toBe(true);
    expect(game.takeWindfall().ok).toBe(false);
  });
});

describe('the farm dog', () => {
  it('waits as a puppy from farm level three, and keeps its name and collar', () => {
    game.state.buildings.oak = DOG_AT - 1;
    expect(game.puppy).toBe(false);
    expect(game.keepDog('Bello', 1).ok).toBe(false);
    game.state.buildings.oak = DOG_AT;
    expect(game.puppy).toBe(true);
    expect(game.dogName).toBe('Your dog');
    expect(game.keepDog('  Sir Barks a lot forever', 2)).toEqual({ ok: true, first: true });
    expect(game.keepDog(game.dogName, 99)).toEqual({ ok: true, first: false });
    again();
    expect(game.state.dog).toEqual({ name: 'Sir Barks a lo', collar: 5 });
    expect(game.puppy).toBe(false);
    game.keepDog(' ', -3);
    expect(game.state.dog).toEqual({ collar: 0 });
  });

  it('brings the herds out once a day, and that is as good as a meal', () => {
    const [ready, busy, hungry] = settled('fold', 3);
    Object.assign(ready, { from: clock - 200 * MIN, done: clock - MIN });
    Object.assign(busy, { from: clock, done: clock + 5 * MIN });
    expect(game.graze('fold', ready).ok).toBe(false);
    game.keepDog('Bello', 0);
    expect(game.graze('pigpen', settled('pigpen')[0]).ok).toBe(false);
    expect(game.inside('fold')).toHaveLength(3);
    for (const a of [ready, busy, hungry]) expect(game.graze('fold', a)).toEqual({ ok: true, loved: true });
    expect(game.graze('fold', hungry).ok).toBe(false);
    expect(game.inside('fold')).toEqual([]);
    expect(game.status(hungry)).toBe('busy');
    expect([ready, busy, hungry].map((a) => [a.meals, a.love, a.fed])).toEqual([[0, 1, true], [0, 1, true], [1, 1, undefined]]);
    again();
    // Whoever was full has the next meal in its belly already.
    expect(game.gather('fold', 0)).toMatchObject({ ok: true, id: 'wool' });
    const first = game.state.pens.fold.animals[0];
    expect(game.status(first)).toBe('busy');
    expect(first).toEqual({ look: 0, meals: 1, love: 1, out: dayAt(clock), from: clock, done: clock + game.penMs('fold') });
    clock += DAY_MS;
    expect(game.inside('fold')).toHaveLength(3);
    expect(game.state.counts.grazed).toBe(3);
  });

  it('gets stars for being quick, and every star leaves some compost', () => {
    for (const id of GRAZERS) {
      const n = pen(id).places(10), fast = herdTime(id, n);
      expect(HERDING[id][0]).toBeGreaterThan(0);
      expect([fast, fast + 1, fast * 2, fast * 2 + 1].map((s) => herdStars(id, n, s))).toEqual([3, 2, 2, 1]);
      expect(fast).toBeLessThan(45);
    }
    expect(game.brought('fold', 4, 10)).toEqual({ stars: 3, compost: 3 });
    expect(game.brought('fold', 4, 999)).toEqual({ stars: 1, compost: 1 });
    expect(game.state).toMatchObject({ yard: { compost: 4 }, counts: { herds: 1 }, learned: ['herd'] });
  });
});

describe('hearts', () => {
  it('come from brushing, half of one a day, and never go away', () => {
    const [cow] = settled('cowbarn');
    expect(game.isRuffled('cowbarn', cow)).toBe(true);
    expect(game.groom('cowbarn', cow)).toEqual({ ok: true, loved: true });
    expect(game.groom('cowbarn', cow)).toEqual({ ok: false, reason: 'It shines already' });
    expect(game.isRuffled('hives', settled('hives')[0])).toBe(false);
    expect(game.groom('hives', settled('hives')[0]).ok).toBe(false);
    for (let k = 0; k < 14; k++) { clock += DAY_MS; again(); game.groom('cowbarn', game.state.pens.cowbarn.animals[0]); }
    expect(game.state.pens.cowbarn.animals[0].love).toBe(MAX_LOVE);
    expect(game.state).toMatchObject({ counts: { brushed: 15 }, learned: ['brush'] });
  });

  it('bring up to half as much again, on the whole', () => {
    let x = 0;
    game = new Game(game.state, () => clock, () => (x = (x + 0.618034) % 1));
    game.state.buildings.barn = 10;
    for (const love of [0, 3, 7, MAX_LOVE]) for (const p of PENS) if (p.feed) {
      const a = settled(p.id)[0];
      a.love = love;
      let n = 0;
      for (let k = 0; k < 300; k++) {
        Object.assign(a, { from: 0, done: 0 });
        const r = game.gather(p.id, 0);
        if (r.ok) n += r.n;
        game.state.barn.fill(null);
      }
      expect(Math.abs(n / 300 - p.product.n * (1 + love * LOVE)), `${p.id} ${love}`).toBeLessThan(0.02);
    }
    expect(MAX_LOVE * LOVE).toBe(0.5);
  });

  it('need no room of their own in the barn', () => {
    const [cow] = settled('cowbarn');
    Object.assign(cow, { love: MAX_LOVE, from: 0, done: 0 });
    store(game.state.barn, 'bread', STORE_AT[1] - 3);
    expect(game.gather('cowbarn', 0)).toEqual({ ok: true, id: 'milk', n: 3 });
    Object.assign(cow, { from: 0, done: 0 });
    game.state.barn.fill(null);
    expect(game.gather('cowbarn', 0)).toEqual({ ok: true, id: 'milk', n: 4, extra: 1 });
  });
});

describe('crows', () => {
  it('sit down where something grows, by day, and fly on after a while', () => {
    game = new Game(game.state, () => clock, () => 0);
    clock += CROW.every;
    game.settle();
    expect(game.state.crow).toBeUndefined();
    sow(T, 'strawberry');
    game.state.buildings.oak = CROW.farm - 1;
    game.settle();
    expect(game.state.crow).toBeUndefined();
    game.state.buildings.oak = CROW.farm;
    clock += DAY_MS / 2;
    game.settle();
    expect(game.state.crow).toBeUndefined();
    clock += DAY_MS / 2;
    game.settle();
    expect(game.state.crow).toEqual({ plot: START_PLOT, until: clock + CROW.stay });
    again();
    expect(game.state.crow).toEqual({ plot: START_PLOT, until: clock + CROW.stay });
    clock += CROW.stay;
    game.settle();
    expect(game.state.crow).toBeUndefined();
    expect(game.state.crowAt).toBeGreaterThan(clock);
    // Nothing was eaten.
    expect(game.state.tiles[T]).not.toBeNull();
    game.state.crow = { plot: START_PLOT, until: clock + MIN };
    game.uproot(T);
    game.settle();
    expect(game.state.crow).toBeUndefined();
  });

  it('sit on whatever grows there, and rather not behind a giant pumpkin', () => {
    expect(game.perches).toEqual([]);
    game.state.crow = { plot: START_PLOT, until: clock + MIN };
    expect(game.perches).toEqual([]);
    sow(T + 1, 'strawberry');
    sow(T + 5, 'strawberry');
    expect(game.perches).toEqual([T + 1, T + 5]);
    let at = clock - growMs(crop('pumpkin'));
    while (!giantOf([at, at, at, at], 0)) at--;
    for (const k of [0, 1, 3, 4]) game.state.tiles[T + k] = { crop: 'pumpkin', at };
    expect(game.perches).toEqual([T + 5]);
    game.state.tiles[T + 5] = null;
    expect(game.perches).toEqual([T, T + 1, T + 3, T + 4]);
  });

  it('leave feathers or something shiny for whoever is quick', () => {
    let roll = 0.9;
    game = new Game(game.state, () => clock, () => roll);
    expect(game.catchCrow().ok).toBe(false);
    game.state.crow = { plot: START_PLOT, until: clock + MIN };
    expect(game.catchCrow()).toEqual({ ok: true, feathers: 2, gems: 0 });
    expect(game.amount('feathers')).toBe(2);
    roll = 0.1;
    game.state.crow = { plot: START_PLOT, until: clock + MIN };
    expect(game.catchCrow()).toEqual({ ok: true, feathers: 0, gems: 1 });
    expect(game.state).toMatchObject({ gems: 1, counts: { crows: 2 }, learned: ['crow'] });
    game.state.crow = { plot: START_PLOT, until: clock + MIN };
    store(game.state.barn, 'bread', STORE_AT[1] - 2);
    expect(game.catchCrow()).toEqual({ ok: false, reason: 'Your barn is full' });
    expect(game.state.crow).toBeDefined();
  });
});

describe('giant pumpkins', () => {
  const grow = (at: (k: number) => number): void => { for (let k = 0; k < TILES_PER_PLOT; k++) game.state.tiles[T + k] = { crop: 'pumpkin', at: at(k) }; };
  const ms = growMs(crop('pumpkin'));
  /** A moment to sow them at that makes one, or that makes none at all. */
  const moment = (giant: boolean): number => { let at = clock - ms; while (Boolean(giantOf([at, at, at, at], 0)) !== giant) at--; return at; };

  it('come from four ripe ones next to each other, now and then', () => {
    expect(GIANT_TILES).toEqual([[0, 1, 3, 4], [1, 2, 4, 5]]);
    let n = 0;
    const kg: number[] = [];
    for (let k = 0; k < 4_000; k++) {
      const g = giantOf([0, 1, 2, 3].map((i) => clock + k * 977 + i * 313), 0);
      if (g) { n++; kg.push(g.kg); }
    }
    expect(n / 4_000).toBeGreaterThan(GIANT.chance - 0.04);
    expect(n / 4_000).toBeLessThan(GIANT.chance + 0.04);
    expect(Math.min(...kg)).toBeGreaterThanOrEqual(GIANT.kg[0]);
    expect(Math.max(...kg)).toBeLessThanOrEqual(GIANT.kg[1]);
    const at = moment(true);
    grow(() => at);
    const g = game.giantAt(T)!;
    expect(g.tiles).toEqual([T, T + 1, T + 3, T + 4]);
    expect(game.giantAt(T + 4)).toEqual(g);
    expect([T + 2, T + 5, T + 6, -1].map((i) => game.giantAt(i))).toEqual([undefined, undefined, undefined, undefined]);
    game.state.tiles[T]!.at += ms / 2;
    expect(game.giantAt(T + 1)?.tiles).toEqual([T + 1, T + 2, T + 4, T + 5]);
    const none = moment(false);
    grow(() => none);
    expect(game.giantAt(T)).toBeUndefined();
  });

  it('take fewer strokes with a better axe', () => {
    expect(game.giantHits).toBe(GIANT.hits);
    game.state.gear.axe = { metal: 3, stars: 0 };
    expect(game.giantHits).toBe(GIANT.hits - 3);
  });

  it('take an axe, and hold twice as much', () => {
    const at = moment(true);
    grow(() => at);
    game.state.buildings.silo = 3;
    game.state.tiles[T]!.meal = true;
    game.state.tiles[T]!.at = at;
    while (!game.giantAt(T)) for (const k of [0, 1, 3, 4]) game.state.tiles[T + k]!.at--;
    expect(game.pick(T, 0)).toEqual({ ok: false, reason: 'This one takes an axe' });
    expect(game.harvest(T).ok || game.uproot(T).ok).toBe(false);
    expect(game.openGiant(T + 2).ok).toBe(false);
    const { kg } = game.giantAt(T)!;
    expect(game.openGiant(T + 3)).toEqual({ ok: true, amount: (4 * YIELD + 1) * GIANT.more, kg, record: true });
    expect(game.state.tiles.slice(T, T + 6).map((t) => t?.crop)).toEqual([undefined, undefined, 'pumpkin', undefined, undefined, 'pumpkin']);
    expect(game.state).toMatchObject({ counts: { giants: 1, heaviest: kg }, stats: { harvested: 4 }, grown: ['pumpkin'], learned: ['giant'] });
    expect(game.harvest(T + 2).ok).toBe(true);
    grow(() => moment(true));
    store(game.state.silo, 'wheat', game.room('silo') - 3);
    expect(game.openGiant(T)).toEqual({ ok: false, reason: 'Your silo is full' });
  });
});

describe('saves with care and weather', () => {
  it('keep everything, and farms from before start fresh', () => {
    const [cow] = settled('cowbarn');
    Object.assign(cow, { meals: 12, love: 7, out: dayAt(clock), groomed: dayAt(clock) - 1, fed: true });
    game.keepDog('Bello', 3);
    game.state.sky = { day: dayAt(clock), weather: 'fog' };
    game.state.crow = { plot: START_PLOT, until: clock + MIN };
    game.state.counts.heaviest = 211;
    const { dog, sky, crow, crowAt, rainAt, storm } = game.state;
    expect(fromText(toText(game.state), clock)).toMatchObject({ dog, sky, crow, crowAt, rainAt, storm, counts: { heaviest: 211 }, pens: { cowbarn: { animals: [cow] } } });
    const { dog: _, sky: _a, crow: _b, crowAt: _c, rainAt: _d, storm: _e, ...old } = JSON.parse(toText(game.state));
    old.pens.cowbarn.animals = [{ look: 1, meals: 12 }, { look: 0, meals: 99 }];
    old.pens.hives.animals = [{ look: 0, meals: 0, from: clock, done: clock + MIN }];
    const g = new Game(fromText(JSON.stringify({ ...old, version: 11 }), clock), () => clock);
    // Animals that have been here for a while like it already.
    expect(g.state.pens.cowbarn.animals).toEqual([{ look: 1, meals: 12, love: 2 }, { look: 0, meals: 99, love: 4 }]);
    expect(g.state).toMatchObject({ rainAt: clock, storm: dayAt(clock), crowAt: clock + CROW.every });
    expect([g.state.dog, g.state.crow, g.state.sky, g.windfall]).toEqual([undefined, undefined, undefined, undefined]);
    expect(g.puppy).toBe(true);
  });

  it('are repaired when somebody changed them', () => {
    const raw = JSON.parse(toText(game.state));
    raw.buildings.cowbarn = 1;
    raw.pens.cowbarn = { animals: [{ look: 0, meals: 1, love: 400, out: 1e12, groomed: 'x', fed: 7 }] };
    Object.assign(raw, { dog: { name: 7, collar: 900 }, crow: { plot: 11, until: clock + 1e12 }, crowAt: clock + 1e12, rainAt: clock + 1e12, storm: 1e12, sky: { day: 4, weather: 'frogs' } });
    const s = fromText(JSON.stringify(raw), clock);
    expect(s.pens.cowbarn.animals).toEqual([{ look: 0, meals: 1, love: MAX_LOVE, groomed: 0 }]);
    expect(s.dog).toEqual({ collar: 0 });
    expect([s.crow, s.sky]).toEqual([undefined, undefined]);
    expect(s).toMatchObject({ rainAt: clock, storm: dayAt(clock) });
    expect(s.crowAt).toBeLessThanOrEqual(clock + CROW.every * 2);
  });
});

describe('goals for care', () => {
  it('can all be reached on any farm', () => {
    const care = GOALS.filter((k) => k.group === 'care');
    expect(care).toHaveLength(9);
    game.edit((s) => { for (const p of PENS) s.buildings[p.id] = 10; s.dog = { collar: 0 }; });
    Object.assign(game.state.counts, { grazed: 1e3, herds: 1e3, brushed: 1e3, storms: 1e3, rained: 1e3, crows: 1e3, giants: 1e3 });
    for (const a of settled('coop', 12)) a.love = MAX_LOVE;
    game.settle();
    expect(care.filter((k) => !game.state.reached.includes(k.id)).map((k) => k.name)).toEqual([]);
    expect(goal('best-friends').value(game)).toBe(12);
  });
});

describe('test farm shortcuts for care', () => {
  const run = (name: string): void => CHEATS.find((c) => c.name === name)!.run(game);
  it('change the weather, call a crow and grow giants', () => {
    game.state.sky = { day: dayAt(clock), weather: 'sun' };
    const seen = WEATHER.map(() => { run('Next weather'); return game.weather; });
    expect(new Set(seen).size).toBe(WEATHER.length);
    clock += DAY_MS;
    expect(game.weather).toBe(game.weatherOn(dayAt(clock)));
    game.state.weedAt = clock + WEED_MS;
    game.state.buildings.oak = MAX_LEVEL;
    run('Giant pumpkins');
    expect(game.giantAt(T)).toBeDefined();
    run('Crow');
    expect(game.state.crow).toMatchObject({ plot: START_PLOT });
    settled('coop', 3);
    settled('hives', 1);
    run('Full hearts');
    expect(game.state.pens.coop.animals.map((a) => a.love)).toEqual([MAX_LOVE, MAX_LOVE, MAX_LOVE]);
    expect(game.state.pens.hives.animals[0].love).toBeUndefined();
    game.keepDog('', 0);
    game.graze('coop', game.state.pens.coop.animals[0]);
    run('New day for animals');
    expect(game.inside('coop')).toHaveLength(3);
  });
});
