import { beforeEach, describe, expect, it } from 'vitest';
import { LEFTOVER, MAX_LEVEL, PLOTS_AT, PLOT_COUNT, START_PLOT, TILES_PER_PLOT, UPGRADES, YIELD, PAINTS, crateFor, handJobs, handSteps, type BuildingId } from '../src/core/balance';
import { COATS, coatSwap } from '../src/art/coats';
import { crop } from '../src/core/crops';
import { CHEATS } from '../src/core/dev';
import { Game, type Built } from '../src/core/game';
import { goal } from '../src/core/goals';
import { ACTIONS } from '../src/core/harvest';
import { BOULDERS, MATERIALS, REGROW_MS, SAPLING_MS, STONES, WATER, WEED_MS, WILD, WOODS_AT, billPrice, material, overgrown, wood, type MaterialId } from '../src/core/materials';
import { fromText, toText } from '../src/core/save';
import { newState, store } from '../src/core/state';

const MIN = 60_000;
const T = START_PLOT * TILES_PER_PLOT;
let clock: number;
let game: Game;
/** Puts so much of everything in the yard. */
const fill = (n: number): void => { for (const m of MATERIALS) game.state.yard[m.id] = n; };
const nothing = Object.fromEntries(MATERIALS.map((m) => [m.id, 0])) as Record<MaterialId, number>;
const sow = (i: number, id: string): void => { store(game.state.silo, id, 1); expect(game.sow(i, id).ok, id).toBe(true); };

beforeEach(() => {
  clock = 1_800_000_000_000;
  game = new Game(newState(clock), () => clock);
});

describe('material', () => {
  const ids = Object.keys(UPGRADES) as BuildingId[];

  it('is part of every upgrade, cannot be sold, and buying it all costs as much as before', () => {
    // A few prices from before there was material.
    for (const [id, level, coins] of [['silo', 2, 100], ['coop', 1, 100], ['farmhouse', 3, 250], ['greenhouse', 1, 5_000], ['jetty', 7, 45_000]] as const) {
      const s = UPGRADES[id].find((k) => k.level === level)!;
      expect(Math.abs(s.coins + billPrice(s.material) - coins) / coins, `${id} ${level}`).toBeLessThan(0.04);
    }
    for (const id of ids) for (const s of UPGRADES[id]) {
      const name = `${id} ${s.level}`, price = billPrice(s.material);
      expect(s.material.length > 0, name).toBe(id !== 'oak' || s.level > 2);
      // The merchant has all of it by then, so nobody ever has to go below ground.
      for (const m of s.material) expect(material(m.id).price !== undefined && material(m.id).level <= s.farm && m.n > 0, `${name} ${m.id}`).toBe(true);
      expect(new Set(s.material.map((m) => m.id)).size).toBe(s.material.length);
      // About a third is material, and never much more than that.
      expect(price / (price + s.coins), name).toBeLessThan(0.36);
      if (id !== 'oak') expect(price / (price + s.coins), name).toBeGreaterThan(0.2);
    }
    expect(UPGRADES.coop[0].material).toEqual([{ id: 'plank', n: 13 }, { id: 'stone', n: 3 }]);
    expect(MATERIALS.filter((m) => m.price).map((m) => m.id)).toEqual(['plank', 'beam', 'stone', 'brick', 'glass', 'nails', 'fittings', 'gold-bar', 'crystal']);
  });

  it('comes in one after the other, and everything that can be bought gets used', () => {
    const first = (id: MaterialId): number => Math.min(...ids.flatMap((b) => UPGRADES[b].filter((s) => s.material.some((m) => m.id === id)).map((s) => s.farm)));
    for (const m of MATERIALS) if (m.price) {
      expect(first(m.id), m.id).toBeGreaterThanOrEqual(m.level);
      expect(first(m.id), m.id).toBeLessThanOrEqual(m.level + 1);
    }
    game.state.buildings.oak = 3;
    expect(game.wares.map((m) => m.id)).toEqual(['plank', 'stone', 'brick']);
    game.state.coins = 1e6;
    expect(game.buyMaterial([{ id: 'beam', n: 1 }]).ok).toBe(false);
    game.state.buildings.oak = MAX_LEVEL;
    expect(game.wares).toEqual(MATERIALS.filter((m) => m.price));
    expect(game.buyMaterial([{ id: 'beam', n: 1 }])).toEqual({ ok: true, coins: 40 });
  });

  it('has to be there before anything can be built, and the merchant sells what is missing', () => {
    game.state.coins = 1_000;
    expect(game.buyMaterial([{ id: 'plank', n: 5 }]).ok).toBe(false);
    game.state.buildings.oak = 2;
    game.state.yard.plank = 10;
    expect(game.blocker('coop')).toBe('Not enough Planks');
    expect(game.missing('coop')).toEqual([{ id: 'plank', n: 3 }, { id: 'stone', n: 3 }]);
    expect(game.buyMaterial(game.missing('coop'))).toEqual({ ok: true, coins: 12 });
    expect(game.missing('coop')).toEqual([]);
    const { coins } = UPGRADES.coop[0];
    expect(game.startUpgrade('coop').ok).toBe(true);
    expect(game.state).toMatchObject({ coins: 1_000 - 12 - coins, yard: { plank: 0, stone: 0 } });
    for (const bad of [[], [{ id: 'log', n: 1 }], [{ id: 'plank', n: 0 }], [{ id: 'plank', n: -3 }], [{ id: 'plank', n: 1e6 }]] as const) expect(game.buyMaterial(bad).ok, JSON.stringify(bad)).toBe(false);
  });
});

describe('building by hand', () => {
  const start = (id: BuildingId): void => {
    game.state.coins = 1e6;
    fill(100);
    expect(game.startUpgrade(id).ok).toBe(true);
  };

  it('has three steps for small jobs, four for new buildings and five for big ones', () => {
    for (const [id, level, n] of [['silo', 2, 3], ['coop', 1, 4], ['silo', 5, 4], ['silo', 10, 5], ['oak', 2, 3], ['oak', 10, 5]] as const) expect(handSteps(UPGRADES[id].find((s) => s.level === level)!), `${id} ${level}`).toBe(n);
  });

  it('takes time off with every step, finishes with the last one and gives clean workers material back', () => {
    const news: Built[] = [];
    game.on((e) => { if (e.type === 'built') news.push(e); });
    game.state.buildings.oak = 2;
    start('coop');
    const used = UPGRADES.coop[0].material, left = 100 - used[0].n;
    expect(game.handWork('coop')).toEqual({ steps: 4, next: 0 });
    expect(game.craft('silo', 1).ok).toBe(false);
    expect(game.craft('coop', 1)).toEqual({ ok: true });
    expect(game.buildOf('coop')!.done - clock).toBe(3 * MIN * 0.75);
    expect(game.builtPart('coop')).toBeCloseTo(0.25);
    // It goes on after a break, and half the work can be left to the builders.
    game.replace(fromText(toText(game.state), clock));
    expect(game.handWork('coop')).toEqual({ steps: 4, next: 1 });
    game.craft('coop', 1);
    game.craft('coop', 7);
    expect(news).toEqual([]);
    const r = game.craft('coop', 1);
    expect(r).toMatchObject({ ok: true, built: { id: 'coop', level: 1, hand: true, back: [{ id: 'plank', n: Math.floor(used[0].n * LEFTOVER) }] } });
    expect(news).toHaveLength(1);
    expect(game.state.buildings.coop).toBe(1);
    expect(game.state.yard.plank).toBe(left + Math.floor(used[0].n * LEFTOVER));
    expect(game.state.builds).toEqual([]);
    expect(game.state.counts.handmade).toBe(1);
    expect(game.builtPart('coop')).toBe(0);
  });

  it('can be left to the builders at any time', () => {
    const news: Built[] = [];
    game.on((e) => { if (e.type === 'built') news.push(e); });
    game.state.buildings.oak = 3;
    start('toolshed');
    game.craft('toolshed', 0.5);
    clock += 7.4 * MIN;
    game.settle();
    expect(news).toEqual([]);
    clock += 0.1 * MIN;
    game.settle();
    expect(news).toMatchObject([{ id: 'toolshed', level: 1, hand: false }]);
    expect(game.state.counts.handmade).toBe(0);
    // Two of the steps are enough once the builders have done the other half.
    start('silo');
    clock += 0.7 * MIN;
    expect(game.craft('silo', 1)).toMatchObject({ ok: true, built: { hand: true } });
  });

  it('works for every level of every building, and never takes longer than the builders alone', () => {
    game.state.buildings.oak = MAX_LEVEL;
    game.state.buildings.farmhouse = MAX_LEVEL;
    for (const id of Object.keys(UPGRADES) as BuildingId[]) if (id !== 'oak') while (game.nextStep(id)) {
      const step = game.nextStep(id)!;
      fill(1_000);
      store(game.state.barn, 'leather', 20);
      game.state.coins = 1e6;
      expect(game.startUpgrade(id).ok, `${id} ${step.level}`).toBe(true);
      const n = handSteps(step);
      let before = game.buildOf(id)!.done;
      for (let k = 1; k <= n; k++) {
        const r = game.craft(id, 0);
        expect(r.ok && r.built !== undefined, `${id} ${step.level}`).toBe(k === n);
        if (k < n) { const { done } = game.buildOf(id)!; expect(done).toBeLessThan(before); before = done; }
      }
      expect(game.state.buildings[id]).toBe(step.level);
    }
  });

  it('raises the farm at once when all lanterns hang in the oak', () => {
    for (const [id, n] of [['carrot', 6], ['lettuce', 4]] as const) store(game.state.silo, id, n);
    store(game.state.barn, 'bread', 2);
    start('oak');
    for (let k = 0; k < 3; k++) game.craft('oak', 1);
    expect(game.level).toBe(2);
    expect(game.state.counts.lanterns).toBe(3);
  });

  it('remembers the colours', () => {
    game.paint('barn', 3);
    game.paint('silo', 2);
    game.paint('silo', 0);
    game.paint('coop', 99);
    expect(fromText(toText(game.state), clock).paint).toEqual({ barn: 3 });
  });
});

describe('the building site', () => {
  it('has a kind of work for every step, and the paint always comes last', () => {
    for (const id of Object.keys(UPGRADES) as BuildingId[]) for (const s of UPGRADES[id]) {
      const jobs = handJobs(id, s);
      expect(jobs, `${id} ${s.level}`).toHaveLength(handSteps(s));
      expect(jobs.at(-1)).toBe(id === 'oak' ? 'lantern' : 'paint');
      if (id !== 'oak' && s.level === 1) expect(jobs[0], id).toBe('stones');
    }
  });

  it('has a colour for every number the rules allow, and all but the oak can be painted', () => {
    expect(COATS).toHaveLength(PAINTS);
    for (const id of Object.keys(UPGRADES) as BuildingId[]) {
      expect(coatSwap(id, 0), id).toBeUndefined();
      expect(coatSwap(id, 5) !== undefined, id).toBe(id !== 'oak');
    }
  });
});

describe('watering', () => {
  it('saves a tenth of the time once in every phase', () => {
    sow(T, 'carrot');
    const ms = crop('carrot').minutes * MIN, t = game.state.tiles[T]!;
    expect(game.isThirsty(T)).toBe(true);
    expect(game.water(T).ok).toBe(true);
    expect(game.msLeft(t)).toBeCloseTo(ms * 0.9);
    expect(game.water(T).ok).toBe(false);
    let used = 1;
    while (!game.isRipe(T)) {
      clock += ms / 200;
      if (game.isThirsty(T)) { expect(game.water(T).ok).toBe(true); used++; }
    }
    expect(used).toBe(3);
    expect(clock - 1_800_000_000_000).toBeCloseTo(ms * 0.7, -4);
    expect(game.state.counts.watered).toBe(3);
    expect(game.water(T).ok).toBe(false);
  });

  it('needs water in the can, which holds enough for one piece of land', () => {
    expect(game.fillCan().ok).toBe(false);
    for (let i = 0; i < 6; i++) { sow(T + i, 'wheat'); expect(game.water(T + i).ok).toBe(true); }
    expect(game.state.can).toBe(WATER.can - 6);
    clock += 0.3 * MIN;
    expect(game.isThirsty(T)).toBe(true);
    expect(game.water(T)).toEqual({ ok: false, reason: 'The can is empty' });
    game.replace(fromText(toText(game.state), clock));
    expect(game.state.can).toBe(0);
    expect(game.fillCan().ok).toBe(true);
    expect(game.water(T).ok).toBe(true);
    expect(fromText(toText(game.state), clock).tiles[T]).toMatchObject({ wet: 3 });
  });

  it('does nothing for trees that rest, for ripe plants and for empty ground', () => {
    expect(game.water(T).ok).toBe(false);
    game.state.buildings.oak = 8;
    game.state.coins = 1_000;
    game.state.spring = clock; // apples are for autumn
    game.sow(T, 'apple');
    expect(game.isResting(game.state.tiles[T]!)).toBe(true);
    expect(game.isThirsty(T)).toBe(false);
    sow(T + 1, 'wheat');
    clock += MIN;
    expect(game.water(T + 1).ok).toBe(false);
  });
});

describe('weeds', () => {
  it('come up one after the other, never too many, and turn into compost', () => {
    game = new Game(newState(clock), () => clock, () => 0);
    game.state.buildings.oak = 2;
    for (let i = 0; i < 6; i++) sow(T + i, 'potato');
    game.settle();
    expect(game.state.tiles.some((t) => t?.weed)).toBe(false);
    clock += WEED_MS;
    game.settle();
    const at = game.state.tiles.findIndex((t) => t?.weed);
    expect(at).toBe(T);
    expect(game.isThirsty(at)).toBe(false);
    clock += 1_000;
    game.settle();
    expect(game.state.tiles.filter((t) => t?.weed)).toHaveLength(1);
    game.replace(fromText(toText(game.state), clock));
    expect(game.weed(at).ok).toBe(true);
    expect(game.weed(at).ok).toBe(false);
    expect(game.isThirsty(at)).toBe(true);
    expect(game.state).toMatchObject({ yard: { compost: 1 }, counts: { weeded: 1 } });
  });

  it('stay out of the greenhouse, and never stand in the way of the harvest', () => {
    game = new Game(newState(clock), () => clock, () => 0);
    game.state.buildings.oak = 6;
    game.state.buildings.greenhouse = 1;
    const g = PLOT_COUNT * TILES_PER_PLOT;
    sow(g, 'potato');
    clock += WEED_MS;
    game.settle();
    expect(game.state.tiles[g]!.weed).toBeUndefined();
    sow(T, 'potato');
    game.state.tiles[T]!.weed = true;
    clock += 60 * MIN;
    expect(game.hasWeed(T)).toBe(false);
    expect(game.harvest(T).ok).toBe(true);
  });

  it('make compost that works like bone meal and is used first', () => {
    store(game.state.barn, 'bone-meal', 1);
    game.state.yard.compost = 1;
    sow(T, 'wheat');
    sow(T + 1, 'wheat');
    expect(game.fertilizer).toEqual({ id: 'compost', n: 1 });
    expect(game.fertilize(T).ok).toBe(true);
    expect(game.amount('bone-meal')).toBe(1);
    expect(game.fertilizer).toEqual({ id: 'bone-meal', n: 1 });
    expect(game.fertilize(T + 1).ok).toBe(true);
    expect(game.fertilize(T + 1).ok).toBe(false);
    expect(game.state.counts.spread).toBe(1);
    clock += MIN;
    expect(game.harvest(T)).toMatchObject({ ok: true, amount: YIELD + 1 });
  });
});

describe('rich soil', () => {
  it('stays after peas and soybeans, for the next other plant on the same tile', () => {
    game.state.buildings.oak = 5;
    sow(T, 'peas');
    clock += 60 * MIN;
    expect(game.harvest(T)).toMatchObject({ ok: true, amount: YIELD });
    expect(game.state.rich).toEqual([T]);
    // Beans do not use it up.
    sow(T, 'soybean');
    expect(game.yieldAt(T)).toBe(YIELD);
    clock += 60 * MIN;
    game.harvest(T);
    game.replace(fromText(toText(game.state), clock));
    expect(game.state.rich).toEqual([T]);
    sow(T, 'wheat');
    game.state.yard.compost = 1;
    game.fertilize(T);
    expect(game.state.rich).toEqual([]);
    game.replace(fromText(toText(game.state), clock));
    clock += MIN;
    expect(game.harvest(T)).toMatchObject({ ok: true, amount: YIELD + 2 });
    sow(T, 'wheat');
    expect(game.yieldAt(T)).toBe(YIELD);
  });
});

describe('new land', () => {
  it('has to be cleared, and leaves the first wood and stone', () => {
    game.state.coins = 100;
    const r = game.buyPlot(), first = r.ok ? r.plot * TILES_PER_PLOT : -1;
    const land = game.state.wild.slice(first, first + 6);
    expect([...land].sort()).toEqual(['bush', 'bush', 'rock', 'rock', 'stump', 'stump']);
    store(game.state.silo, 'wheat', 5);
    expect(game.sow(first, 'wheat')).toEqual({ ok: false, reason: 'Clear this away first' });
    game.replace(fromText(toText(game.state), clock));
    expect(game.state.wild.slice(first, first + 6)).toEqual(land);
    for (let i = 0; i < 6; i++) expect(game.clear(first + i)).toMatchObject({ ok: true, kind: land[i], n: WILD[land[i]!].n });
    expect(game.clear(first).ok).toBe(false);
    expect(game.state.yard).toEqual({ ...nothing, log: 4, stone: 8, compost: 2 });
    expect(game.sow(first, 'wheat').ok).toBe(true);
    // The first piece of land is ready from the start.
    expect(newState(clock).wild.every((k) => k === null)).toBe(true);
  });

  it('never looks the same twice in a row, and the seed drill leaves out what is not cleared', () => {
    const looks = Array.from({ length: PLOT_COUNT }, (_, p) => overgrown(p).join(' '));
    expect(new Set(looks).size).toBeGreaterThan(8);
    Object.assign(game.state.buildings, { toolshed: 5 });
    game.state.wild[T + 2] = 'rock';
    store(game.state.silo, 'wheat', 9);
    expect(game.sowPlot(START_PLOT, 'wheat')).toEqual({ ok: true, tiles: [T, T + 1, T + 3, T + 4, T + 5] });
  });
});

describe('woods', () => {
  const { trees: TREES, row: ROW, n: LOGS, chain: CHAIN } = wood('birch');

  it('open with farm level 2 and give more when trees come down together', () => {
    expect(game.fell('birch', 0).ok).toBe(false);
    expect(game.crack(0).ok).toBe(false);
    game.state.buildings.oak = WOODS_AT;
    expect(game.standing('birch')).toBe(TREES);
    expect(game.fell('birch', 0)).toEqual({ ok: true, got: [{ id: 'log', n: LOGS }] });
    expect(game.fell('birch', 0).ok).toBe(false);
    expect(game.fell('birch', 1, ROW)).toEqual({ ok: true, got: [{ id: 'log', n: CHAIN }] });
    expect(game.fell('birch', TREES).ok).toBe(false);
    expect(game.crack(0)).toEqual({ ok: true, stones: STONES });
    expect(game.crack(BOULDERS).ok).toBe(false);
    expect(game.state).toMatchObject({ yard: { log: LOGS + CHAIN, stone: STONES }, counts: { felled: 2, row: ROW } });
    expect(game.standing()).toBe(TREES - 2);
  });

  it('grow back, much faster with a sapling, also while the game is closed', () => {
    game.state.buildings.oak = WOODS_AT;
    game.fell('birch', 0);
    game.fell('birch', 1);
    expect(game.replant('birch', 2).ok).toBe(false);
    expect(game.replant('birch', 1).ok).toBe(true);
    expect(game.replant('birch', 1).ok).toBe(false);
    clock += SAPLING_MS / 2;
    game.replace(fromText(toText(game.state), clock));
    expect(game.grownBack(game.state.trees.birch[1])).toBeCloseTo(0.5);
    // A late sapling keeps what has grown so far.
    expect(game.replant('birch', 0).ok).toBe(true);
    expect(game.grownBack(game.state.trees.birch[0])).toBeCloseTo(SAPLING_MS / 2 / REGROW_MS);
    clock += SAPLING_MS / 2;
    game.settle();
    expect(game.state.trees.birch[1]).toBeNull();
    expect(game.fell('birch', 1).ok).toBe(true);
    clock += REGROW_MS;
    game.settle();
    expect(game.standing('birch')).toBe(TREES);
  });

  it('go on with pines and old oaks for those who have the axe for it', () => {
    game.state.buildings.oak = 5;
    expect(game.fell('pine', 0)).toEqual({ ok: false, reason: 'Needs a copper axe' });
    expect(game.standing()).toBe(TREES);
    game.state.gear.axe = { metal: 1, stars: 1 };
    expect(game.fell('pine', 0)).toEqual({ ok: true, got: [{ id: 'log', n: 3 }, { id: 'resin', n: 1 }] });
    expect(game.fell('oak', 0)).toEqual({ ok: false, reason: 'Needs farm level 6' });
    game.state.buildings.oak = 6;
    expect(game.fell('oak', 0)).toEqual({ ok: false, reason: 'Needs an iron axe' });
    game.state.gear.axe = { metal: 2, stars: 1 };
    expect(game.fell('oak', 0, 2)).toEqual({ ok: true, got: [{ id: 'hardwood', n: wood('oak').chain }] });
    expect(game.replant('oak', 0).ok).toBe(true);
    expect(game.woods.map((w) => w.id)).toEqual(['birch', 'pine', 'oak']);
    expect(fromText(toText(game.state), clock).trees).toEqual(game.state.trees);
  });
});

describe('saves with material', () => {
  it('from before start with a crate for their level, cleared land and a full forest', () => {
    const { yard: _y, trees: _t, boulders: _b, bench: _s, paint: _p, crate: _c, wild: _w, rich: _r, can: _n, weedAt: _a, quarry: _q, mine: _m, finds: _f, gear: _g, ...old } = game.state;
    old.buildings.oak = 4;
    old.plots = old.plots.map((_, i) => i < 5);
    const s = fromText(JSON.stringify({ ...old, version: 9, learned: ['cut'] }), clock);
    expect(s.crate).toEqual(crateFor(4, 9));
    expect(s).toMatchObject({ can: WATER.can, yard: { plank: 0 }, bench: { saw: { queue: [] } }, paint: {}, rich: [], learned: ['cut'] });
    expect(s.wild.every((k) => k === null) && s.trees.birch.every((t) => t === null)).toBe(true);
    game.replace(s);
    expect(game.openCrate().ok).toBe(true);
    expect(game.openCrate().ok).toBe(false);
    expect(game.state.yard.plank).toBe(crateFor(4, 9)[0].n);
    // It only comes once.
    expect(fromText(toText(game.state), clock).crate).toEqual([]);
    // Whoever has just begun needs no material yet.
    expect(fromText(JSON.stringify({ ...old, buildings: { oak: 1 }, version: 9 }), clock).crate).toEqual([]);
  });

  it('keep an upgrade that is under way', () => {
    const { yard: _y, crate: _c, ...old } = game.state;
    old.buildings.oak = 3;
    const s = fromText(JSON.stringify({ ...old, version: 9, builds: [{ id: 'barn', start: clock - MIN, done: clock }] }), clock);
    expect(s.builds).toEqual([{ id: 'barn', start: clock - MIN, done: clock }]);
  });

  it('leave every goal about handiwork within reach, however much stands there already', () => {
    const all = Object.keys(UPGRADES) as BuildingId[], { yard: _y, ...old } = game.state;
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const plots = PLOTS_AT[level], built = (id: BuildingId): number => Math.min(level, UPGRADES[id].at(-1)!.level);
      const { counts } = fromText(JSON.stringify({ ...old, version: 9, buildings: Object.fromEntries(all.map((id) => [id, built(id)])), plots: old.plots.map((_, i) => i < plots) }), clock);
      const left = all.flatMap((id) => UPGRADES[id].filter((s) => s.level > built(id))), can = {
        handmade: left.length, lanterns: UPGRADES.oak.filter((s) => s.level > level).reduce((n, s) => n + handSteps(s), 0), cleared: (PLOT_COUNT - plots) * TILES_PER_PLOT,
      };
      for (const [id, k] of [['master-builder', 'handmade'], ['light-it-up', 'lanterns'], ['new-ground', 'cleared']] as const) {
        expect(counts[k] + can[k], `${id} at ${level}`).toBeGreaterThanOrEqual(goal(id).target);
        // Nothing is given away as long as there is enough left to do.
        expect(counts[k], `${id} at ${level}`).toBe(Math.max(0, goal(id).target - can[k]));
      }
    }
    // A farm that knows the woods has to do it all.
    expect(fromText(toText(game.state), clock).counts).toMatchObject({ handmade: 0, lanterns: 0, cleared: 0 });
  });

  it('are repaired when somebody changed them', () => {
    const raw = JSON.parse(toText(game.state));
    Object.assign(raw, {
      yard: { plank: -4, stone: 7, gold: 9 }, trees: { birch: [{ from: clock + 9e9, done: 9e15 }, 5, 'x'], oak: 3, palm: [null] }, boulders: 'no', bench: { saw: { queue: [{ id: 'plank', n: 'many' }, { id: 'brick', n: 3 }, { id: 'plank', n: 2 }], from: 9e15 }, oven: 1 }, paint: { barn: 99, silo: -1, coop: 2, castle: 1 }, crate: [{ id: 'plank', n: 1e9 }, { id: 'gem', n: 5 }, 3],
      wild: ['rock', ...Array(5).fill(null), 'dragon', 'stump'], rich: [T, T, 0, 'x'], can: 99, weedAt: 9e15, builds: [{ id: 'oak', start: clock, done: clock + MIN, hand: [1, 'x', 5, 1, 1, 1] }], learned: ['water', 'fly'],
    });
    const s = fromText(JSON.stringify(raw), clock);
    expect(s).toMatchObject({ yard: { ...nothing, stone: 7 }, bench: { saw: { queue: [{ id: 'plank', n: 2 }], from: clock }, kiln: { queue: [] } }, paint: { coop: 2 }, crate: [{ id: 'plank', n: 500 }], rich: [T], can: WATER.can, weedAt: clock + WEED_MS, learned: ['water'] });
    expect(s.trees).toEqual({ birch: [{ from: clock, done: clock + REGROW_MS }, ...Array(9).fill(null)], pine: Array(10).fill(null), oak: Array(6).fill(null) });
    expect(s.boulders).toEqual(Array(BOULDERS).fill(null));
    // The first plot is not owned, and a dragon is not a stump.
    expect(s.wild.filter(Boolean)).toEqual(['stump']);
    expect(s.builds[0].hand).toEqual([1, 0]);
    expect(new Set(ACTIONS).size).toBe(ACTIONS.length);
  });
});

describe('test farm shortcuts for material', () => {
  it('fill the yard and let the woods grow back', () => {
    const run = (name: string) => CHEATS.find((c) => c.name === name)!.run(game);
    run('Farm level +1');
    run('+100 material');
    expect(Object.values(game.state.yard)).toEqual(MATERIALS.map(() => 100));
    game.fell('birch', 0);
    game.crack(0);
    game.load('plank', 10);
    run('Finish all');
    expect(game.standing()).toBe(wood('birch').trees);
    expect(game.state.boulders.every((b) => b === null)).toBe(true);
    expect(game.state.yard.plank).toBe(120);
  });
});
