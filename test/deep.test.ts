import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_LEVEL, PLOT_COUNT, START_PLOT, TILES_PER_PLOT, UPGRADES, crateFor, handSteps, type BuildingId } from '../src/core/balance';
import { DAY_MS, dayAt } from '../src/core/clock';
import { crop } from '../src/core/crops';
import { Fight, GREEN, WATERS, anyBite, fish } from '../src/core/fish';
import { Game } from '../src/core/game';
import { AGAIN, GEAR, METALS, WIDE, starsFor, type GearId } from '../src/core/gear';
import { GOALS } from '../src/core/goals';
import { BENCHES, CRAFTS, MATERIALS, WATER, WOODS, craft, material, type BenchId, type MaterialId } from '../src/core/materials';
import { FINDS, FIND_GEMS, HOLLOW, LAKE, LAMP, LIFTS, MID, MINE, OIL, QUARRY, ROCKS, STOP, around, find, inCave, metres, mineOf, mineRows, openings, quarryOf, rowLevel, stopRow, type RockId } from '../src/core/rock';
import { fromText, toText } from '../src/core/save';
import { newState, store } from '../src/core/state';

const MIN = 60_000;
let clock: number;
let game: Game;
const fill = (n: number): void => { for (const m of MATERIALS) game.state.yard[m.id] = n; };
const own = (id: GearId, metal: number, stars = 1): void => { game.state.gear[id] = { metal, stars }; };
const again = (): void => game.replace(fromText(toText(game.state), clock));

beforeEach(() => {
  clock = 1_800_000_000_000;
  game = new Game(newState(clock), () => clock, () => 0.99);
});

describe('quarry', () => {
  it('opens with farm level 3, has the same rock all day and is full again the next', () => {
    game.renew('quarry');
    expect(game.quarry(0).ok).toBe(false);
    expect(game.quarryLeft).toBe(0);
    game.state.buildings.oak = QUARRY.level;
    const before = [...game.wall];
    expect(before).toHaveLength(QUARRY.cols * QUARRY.rows);
    expect(game.quarryLeft).toBe(1);
    const { gives, n } = ROCKS[before[0]!];
    expect(game.quarry(0, 3)).toEqual({ ok: true, rock: before[0], got: [{ id: gives, n }] });
    expect(game.quarry(0).ok).toBe(false);
    expect(game.state.yard[gives!]).toBe(n);
    expect(game.state.counts).toMatchObject({ dug: 1, slide: 3 });
    again();
    expect(game.wall).toEqual([undefined, ...before.slice(1)]);
    expect(game.renew('quarry')).toBe(false);
    clock += DAY_MS;
    // The rock only comes back when somebody asks for it, but the map already knows.
    expect(game.quarryLeft).toBe(1);
    expect(game.wall[0]).toBeUndefined();
    expect(game.renew('quarry')).toBe(true);
    expect(game.wall.every(Boolean)).toBe(true);
    expect(game.wall).not.toEqual(before);
  });

  it('always has the same of everything, in other places', () => {
    for (let day = 0; day < 60; day++) {
      const rock = quarryOf(day);
      expect(rock).toHaveLength(QUARRY.cols * QUARRY.rows);
      expect((['stone', 'clay', 'sand', 'coal', 'earth'] as const).map((id) => rock.filter((k) => k === id).length)).toEqual([18, 19, 15, 12, 6]);
      expect(rock.every((k) => ROCKS[k].pick === 0)).toBe(true);
      expect(rock).not.toEqual(quarryOf(day + 1));
    }
  });
});

describe('mine', () => {
  const at = (col: number, row: number): number => row * MINE.cols + col;
  /** Digs straight down in the shaft, through whatever is there. */
  const down = (to: number): void => { for (let r = 2; r <= to; r++) if (!game.openings[at(MID, r)]) expect(game.mine(at(MID, r)).ok, `row ${r}`).toBe(true); };

  it('has every ore where it belongs, and always enough of it', () => {
    for (let day = 0; day < 40; day++) {
      const rock = mineOf(day);
      expect(rock).toHaveLength(MINE.cols * MINE.rows);
      const rows = (id: RockId): number[] => rock.flatMap((k, i) => (k === id ? [Math.floor(i / MINE.cols)] : []));
      for (const [id, from, to, least] of [['coal', 0, 50, 40], ['copper', 10, 30, 20], ['iron', 20, 50, 20], ['gold', 30, 50, 15], ['crystal', 40, 50, 12]] as const) {
        const r = rows(id);
        expect(r.length, `${id} on day ${day}`).toBeGreaterThanOrEqual(least);
        expect(Math.min(...r) >= from && Math.max(...r) < to, id).toBe(true);
      }
      expect(rows('fossil')).toHaveLength(8);
      expect(rows('chest')).toHaveLength(5);
      // Nothing that was found can lie inside of a cave.
      expect(rock.some((k, i) => (k === 'fossil' || k === 'chest') && (inCave(LAKE, i) || inCave(HOLLOW, i)))).toBe(false);
    }
  });

  it('opens block by block from the shaft, and never deeper than the farm level allows', () => {
    game.renew('mine');
    expect(game.mineBlocker(at(MID, 2))).toBe('Needs farm level 4');
    game.state.buildings.oak = 4;
    expect(game.mineBlocker(at(MID, 1))).toBe('There is no way to get there');
    expect(game.mineBlocker(at(0, 2))).toBe('There is no way to get there');
    expect(game.mineBlocker(-1)).toBe('There is no way to get there');
    expect(game.mine(at(MID, 2)).ok).toBe(true);
    expect(game.mine(at(MID, 2)).ok).toBe(false);
    down(19);
    expect(game.state.mine.depth).toBe(40);
    expect(game.mineBlocker(at(MID, 20))).toBe('Needs farm level 6');
    expect([4, 5, 6, 7, 8, 9, 10].map((l) => metres(mineRows(l) - 1))).toEqual([40, 40, 60, 60, 80, 80, 100]);
    for (let r = 0; r < MINE.rows; r++) expect(mineRows(rowLevel(r)) > r && (rowLevel(r) === 4 || mineRows(rowLevel(r) - 1) <= r), `row ${r}`).toBe(true);
    expect(mineRows(3)).toBe(0);
  });

  it('stays open for the day, and everything goes to the yard at once', () => {
    game.state.buildings.oak = 4;
    game.renew('mine');
    down(15);
    const got = Object.values(game.state.yard).reduce((a, b) => a + b, 0), { gone } = game.state.mine;
    expect(got).toBeGreaterThan(8);
    expect(game.state.counts.dug).toBe(gone.length);
    again();
    expect(game.state.mine.gone).toEqual(gone);
    clock += DAY_MS;
    expect(game.renew('mine')).toBe(true);
    expect(game.state.mine).toMatchObject({ day: dayAt(clock), gone: [], depth: 32 });
    expect(game.openings[at(MID, 2)]).toBe(0);
  });

  it('takes the right pickaxe for every ore', () => {
    game.state.buildings.oak = MAX_LEVEL;
    game.state.mine.lifts = LIFTS;
    game.renew('mine');
    const names = ['', 'Needs a copper pickaxe', 'Needs an iron pickaxe', 'Needs a gold pickaxe'];
    for (const id of ['copper', 'iron', 'gold', 'crystal'] as const) {
      const rock = mineOf(game.state.mine.day), i = rock.findIndex((k, n) => k === id && !game.openings[n]), { pick } = ROCKS[id];
      // Everything next to it is dug away, up to the shaft.
      const row = Math.floor(i / MINE.cols), col = i % MINE.cols, step = col < MID ? -1 : 1;
      game.state.mine.gone = Array.from({ length: Math.abs(col - MID) }, (_, k) => at(MID + k * step, row)).filter((n) => n !== i);
      for (let m = 0; m < pick; m++) { own('pickaxe', m); expect(game.mineBlocker(i), `${id} with ${m}`).toBe(names[pick]); }
      own('pickaxe', pick);
      expect(game.mine(i), id).toMatchObject({ ok: true, rock: id, got: [{ id: ROCKS[id].gives, n: ROCKS[id].n }] });
    }
  });

  it('has lifts to build, and the shaft stays open as far as they go', () => {
    game.state.buildings.oak = 4;
    game.renew('mine');
    fill(100);
    expect(game.nextLift).toMatchObject({ n: 1, row: STOP - 1 });
    expect(game.buildLift()).toEqual({ ok: false, reason: 'Dig down to 10 m first' });
    down(4);
    const { bill } = game.nextLift!;
    game.state.yard.nails = 0;
    expect(game.buildLift()).toEqual({ ok: false, reason: 'Not enough Nails' });
    game.state.yard.nails = 100;
    const plank = game.state.yard.plank;
    expect(game.buildLift()).toEqual({ ok: true, lifts: 1 });
    expect(game.state.yard.plank).toBe(plank - bill[0].n);
    again();
    clock += DAY_MS;
    game.renew('mine');
    expect(game.openings[at(MID, 4)]).toBe(2);
    expect(game.openings[at(MID, 5)]).toBe(0);
    game.state.mine.lifts = 4;
    // The next one would be deeper than the farm level allows.
    expect(game.nextLift).toBeUndefined();
    game.state.buildings.oak = MAX_LEVEL;
    game.state.mine.lifts = LIFTS;
    expect(game.nextLift).toBeUndefined();
    expect(metres(stopRow(LIFTS))).toBe(90);
  });

  it('hides fossils and chests, one of each kind for gems, and doubles are good for something too', () => {
    game.state.buildings.oak = MAX_LEVEL;
    game.state.mine.lifts = LIFTS;
    own('pickaxe', 4);
    let day = 0;
    while (Object.keys(game.state.finds).length < FINDS.length && day < 200) {
      day++;
      clock += DAY_MS;
      game.renew('mine');
      const rock = mineOf(game.state.mine.day);
      rock.forEach((k, i) => {
        if (k !== 'fossil' && k !== 'chest') return;
        const row = Math.floor(i / MINE.cols), col = i % MINE.cols, step = col < MID ? -1 : 1, gems = game.state.gems;
        game.state.mine.gone = [...Array.from({ length: Math.abs(col - MID) }, (_, n) => at(MID + n * step, row)), ...Array.from({ length: Math.max(0, row - 44) }, (_, n) => at(MID, 45 + n))];
        const r = game.mine(i);
        expect(r.ok && r.find !== undefined, `${k} at ${col} ${row}`).toBe(true);
        if (!r.ok || !r.find) return;
        expect(find(r.find.id)).toMatchObject({ in: k, zone: Math.floor(row / MINE.zone) });
        expect(game.state.gems - gems).toBe(r.find.first ? FIND_GEMS : 0);
        expect((r.oil ?? 0) > 0).toBe(k === 'chest');
        expect(r.got.length > 0).toBe(k === 'chest' || !r.find.first);
      });
    }
    // Every day has two fossils and a chest in every zone, so nobody has to wait for long.
    expect(day).toBeLessThan(6);
    expect(fromText(toText(game.state), clock).finds).toEqual(game.state.finds);
  });

  it('has a lake that opens new fishing once somebody gets there', () => {
    game.state.buildings.oak = 6;
    game.state.buildings.jetty = 1;
    game.renew('mine');
    own('pickaxe', 1);
    expect(game.reaches('cave')).toBe(false);
    expect(game.bite('cave', 0.5, false).ok).toBe(false);
    game.state.mine.lifts = 5;
    const row = LAKE.row + 1;
    for (let c = MID + 1; c < LAKE.col; c++) {
      if (row >= 25) game.state.mine.gone.push(...Array.from({ length: row - 24 }, (_, k) => at(MID, 25 + k)));
      const r = game.mine(at(c, row));
      if (r.ok) expect(r.lake === true).toBe(c === LAKE.col - 1);
      else game.state.mine.gone.push(at(c, row));
    }
    if (!game.state.mine.lake) game.state.mine.lake = true;
    again();
    expect(game.waters.map((w) => w.id)).toEqual(['pond', 'cave']);
    const r = game.bite('cave', 0.5, false);
    expect(r.ok && fish(r.id).water).toBe('cave');
    game.state.coins = 100;
    game.state.buildings.jetty = 2;
    expect(game.setTrap('cave', 10, 10).ok).toBe(true);
    again();
    clock += 60 * MIN;
    const r2 = game.pullTrap(game.state.traps[0]);
    expect(r2.ok && r2.got.every((g) => fish(g.id).water === 'cave')).toBe(true);
  });

  it('knows its caves and never leads out of the rock', () => {
    for (const c of [LAKE, HOLLOW]) expect(c.col >= 0 && c.col + c.cols <= MINE.cols && c.row + c.rows < MINE.rows).toBe(true);
    expect(inCave(LAKE, at(MID, LAKE.row)) || inCave(HOLLOW, at(2, HOLLOW.row))).toBe(false);
    expect(around(0)).toEqual([1, MINE.cols]);
    expect(around(at(MINE.cols - 1, MINE.rows - 1))).toEqual([at(MINE.cols - 2, MINE.rows - 1), at(MINE.cols - 1, MINE.rows - 2)]);
    // A cave without a way in is open, but nobody can get there.
    const open = openings([], 0);
    expect(open[at(LAKE.col, LAKE.row)]).toBe(1);
    expect(open[at(MID, 0)]).toBe(2);
    expect(LAMP + OIL).toBeGreaterThan(0);
  });

  it('burns resin', () => {
    expect(game.oil().ok).toBe(false);
    game.state.yard.resin = 1;
    expect(game.oil()).toEqual({ ok: true, light: OIL });
    expect(game.state.yard.resin).toBe(0);
  });
});

describe('benches', () => {
  it('have a recipe for everything that upgrades take, out of things that can be found', () => {
    const used = new Set((Object.keys(UPGRADES) as BuildingId[]).flatMap((id) => UPGRADES[id].flatMap((s) => s.material.map((m) => m.id))));
    const found = new Set<MaterialId>([...WOODS.map((w) => w.gives), 'resin', 'compost', ...Object.values(ROCKS).flatMap((r) => (r.gives ? [r.gives] : []))]);
    for (const id of used) expect(found.has(id) || craft(id) !== undefined, id).toBe(true);
    for (const c of CRAFTS) {
      for (const n of c.needs) expect(found.has(n.id) && material(n.id).level <= c.level, `${n.id} for ${c.id}`).toBe(true);
      expect(material(c.id).level).toBe(c.level);
      expect(c.level).toBeGreaterThanOrEqual(BENCHES.find((b) => b.id === c.bench)!.level);
    }
    // Nothing lies around without a use.
    for (const m of MATERIALS) expect(used.has(m.id) || CRAFTS.some((c) => c.needs.some((n) => n.id === m.id)) || ['compost', 'resin'].includes(m.id), m.id).toBe(true);
  });

  it('work alone, one batch after the other, also while the game is closed', () => {
    game.state.buildings.oak = 5;
    expect(game.load('brick', 3)).toEqual({ ok: false, reason: 'Not enough Clay' });
    fill(20);
    const { ms } = craft('brick')!;
    expect(game.load('brick', 2)).toEqual({ ok: true, n: 2 });
    expect(game.load('glass', 99)).toEqual({ ok: true, n: 5 });
    expect(game.load('brick', 1)).toEqual({ ok: true, n: 1 });
    expect(game.state.yard).toMatchObject({ clay: 20 - 12, sand: 0, coal: 20 - 8 });
    expect(game.state.bench.kiln.queue).toEqual([{ id: 'brick', n: 2 }, { id: 'glass', n: 5 }, { id: 'brick', n: 1 }]);
    expect(game.queued('brick')).toBe(3);
    expect(game.benchLeft('kiln')).toBe(3 * ms + 5 * craft('glass')!.ms);
    clock += 1.5 * ms;
    game.settle();
    expect(game.benchWork('kiln')).toEqual({ id: 'brick', n: 1, part: 0.5 });
    expect(game.state.yard.brick).toBe(24);
    again();
    clock += 60 * MIN;
    game.settle();
    expect(game.state.yard).toMatchObject({ brick: 32, glass: 30 });
    expect(game.benchLeft('kiln')).toBe(0);
    expect(game.benchWork('kiln')).toBeUndefined();
    // Other benches go on at the same time.
    game.load('nails', 1);
    game.load('plank', 4);
    clock += 4 * MIN;
    game.settle();
    expect(game.state.yard).toMatchObject({ nails: 22, plank: 28 });
  });

  it('are done at once by hand, out of the yard first and then from the bench', () => {
    game.state.buildings.oak = 6;
    expect(game.make('beam').ok).toBe(false);
    game.state.yard.log = 2;
    game.load('plank', 1);
    expect(game.make('plank')).toEqual({ ok: true, n: 2, coal: 0 });
    expect(game.make('plank')).toEqual({ ok: true, n: 2, coal: 0 });
    expect(game.make('plank')).toEqual({ ok: false, reason: 'Not enough Logs' });
    expect(game.state).toMatchObject({ yard: { log: 0, plank: 4 }, bench: { saw: { queue: [] } }, counts: { sawn: 4 } });
    // Good work leaves the coal for the next fire.
    Object.assign(game.state.yard, { clay: 4, coal: 1, 'iron-ore': 2 });
    expect(game.make('brick', true)).toEqual({ ok: true, n: 4, coal: 1 });
    expect(game.make('fittings', false)).toEqual({ ok: true, n: 1, coal: 0 });
    expect(game.state.yard).toMatchObject({ clay: 0, coal: 0, brick: 4, fittings: 1, 'iron-ore': 0 });
    expect(game.state.counts.fired).toBe(4);
    expect(game.make('gold-bar').ok).toBe(false);
    expect(game.make('log').ok).toBe(false);
  });

  it('offer more with every farm level', () => {
    const at = (level: number): Record<BenchId, MaterialId[]> => { game.state.buildings.oak = level; return Object.fromEntries(BENCHES.map((b) => [b.id, game.hasBench(b.id) ? game.crafts(b.id).map((c) => c.id) : []])) as Record<BenchId, MaterialId[]>; };
    expect(at(1)).toEqual({ saw: [], kiln: [], forge: [] });
    expect(at(4)).toEqual({ saw: ['plank'], kiln: ['brick'], forge: ['nails'] });
    expect(at(10)).toEqual({ saw: ['plank', 'beam'], kiln: ['brick', 'glass'], forge: ['nails', 'fittings', 'gold-bar'] });
  });
});

describe('own tools', () => {
  it('are forged in better and better metals, and going over one again never makes it worse', () => {
    game.state.buildings.oak = 3;
    fill(100);
    expect(game.forgeGear('axe', 1, 3)).toEqual({ ok: false, reason: 'Needs farm level 4' });
    game.state.buildings.oak = 6;
    expect(game.forgeGear('axe', 3, 3)).toEqual({ ok: false, reason: 'Needs farm level 8' });
    expect(game.forgeGear('axe', 1, 1)).toEqual({ ok: true, stars: 1, better: true });
    expect(game.state.yard).toMatchObject({ 'copper-ore': 94, coal: 97 });
    expect(game.gearBill('axe', 1)).toBe(AGAIN);
    expect(game.forgeGear('axe', 1, 2)).toEqual({ ok: true, stars: 2, better: true });
    expect(game.forgeGear('axe', 1, 1)).toEqual({ ok: true, stars: 2, better: false });
    expect(game.state.yard.coal).toBe(93);
    // Steps can be skipped, but nobody goes back.
    expect(game.forgeGear('axe', 2, 1)).toEqual({ ok: true, stars: 1, better: true });
    expect(game.forgeGear('axe', 1, 3).ok).toBe(false);
    game.forgeGear('axe', 2, 9);
    expect(game.gearBlocker('axe', 2)).toBe('It could not be any better');
    expect(fromText(toText(game.state), clock).gear.axe).toEqual({ metal: 2, stars: 3 });
    expect(game.state.counts.forged).toBe(5);
    // A new can comes out of the water, so it is full.
    game.state.can = 0;
    game.forgeGear('can', 2, 1);
    expect(game.state.can).toBe(24);
    game.state.yard.coal = 0;
    expect(game.forgeGear('can', 2, 2)).toEqual({ ok: false, reason: 'Not enough Coal' });
  });

  it('have something new for every metal, and can be paid for by the level that opens it', () => {
    for (const g of GEAR) expect(g.does, g.id).toHaveLength(METALS.length - 1);
    for (const m of METALS) for (const b of m.bill) expect(material(b.id).level, `${b.id} for ${m.name}`).toBeLessThanOrEqual(m.level);
    expect([starsFor(7, 7, false), starsFor(6, 7, false), starsFor(7, 7, true), starsFor(3, 7, false), starsFor(2, 7, false), starsFor(0, 7, false)]).toEqual([3, 3, 2, 2, 1, 1]);
    expect(WIDE).toHaveLength(4);
  });

  it('bring a tenth more with three stars', () => {
    let sum = 0, k = 0;
    game = new Game(newState(clock), () => clock, () => (k++ % 100) / 100);
    game.state.buildings.oak = QUARRY.level;
    own('pickaxe', 1, 3);
    for (let day = 0; day < 30; day++) {
      clock += DAY_MS;
      game.renew('quarry');
      const rock = game.wall;
      rock.forEach((id, i) => { const r = game.quarry(i); if (r.ok && id && ROCKS[id].gives) sum += r.got[0].n / ROCKS[id].n; });
    }
    const blocks = Array.from({ length: 30 }, (_, d) => quarryOf(dayAt(1_800_000_000_000) + 1 + d).filter((id) => ROCKS[id].gives).length).reduce((a, b) => a + b, 0);
    expect(sum / blocks).toBeGreaterThan(1.07);
    expect(sum / blocks).toBeLessThan(1.13);
  });

  it('water more with a better can', () => {
    const T = START_PLOT * TILES_PER_PLOT;
    for (const [metal, holds, reach] of [[0, 6, 1], [1, 12, 1], [2, 24, 1], [3, 24, 6]] as const) {
      own('can', metal);
      game.state.can = 0;
      game.fillCan();
      expect([game.state.can, game.waterFrom(T + 2).length], `metal ${metal}`).toEqual([holds, reach]);
      again();
      expect(game.state.can).toBe(holds);
    }
    store(game.state.silo, 'wheat', 6);
    for (let i = 0; i < 6; i++) game.sow(T + i, 'wheat');
    for (const i of game.waterFrom(T + 5)) game.water(i);
    expect(game.state.tiles.slice(T, T + 6).every((t) => t!.wet === 1)).toBe(true);
    expect(game.state.can).toBe(18);
    // The crystal one never runs dry, and three stars save a bit more time.
    own('can', 4, 3);
    clock += 0.3 * MIN;
    const before = game.msLeft(game.state.tiles[T]!);
    game.water(T);
    expect(game.state.can).toBe(18);
    expect(before - game.msLeft(game.state.tiles[T]!)).toBe(Math.round(crop('wheat').minutes * MIN * WATER.saves * 1.1));
    // A smaller can in an old save never holds more than it could.
    game.state.gear.can = { metal: 0, stars: 0 };
    expect(fromText(toText(game.state), clock).can).toBe(6);
  });

  it('save a step on the building site with the crystal hammer, also in the middle of it', () => {
    game.state.buildings.oak = MAX_LEVEL;
    game.state.buildings.farmhouse = MAX_LEVEL;
    game.state.coins = 1e6;
    fill(1_000);
    game.startUpgrade('coop');
    expect(game.handWork('coop')).toEqual({ steps: 4, next: 0 });
    game.craft('coop', 1);
    own('hammer', 4, 3);
    expect(game.handWork('coop')).toEqual({ steps: 3, next: 1 });
    expect(game.jobsOf('coop')).toEqual(['boards', 'roof', 'paint']);
    game.craft('coop', 1);
    const plank = game.state.yard.plank, r = game.craft('coop', 1);
    expect(r).toMatchObject({ ok: true, built: { hand: true } });
    // All of it was good work, so nothing is lost by leaving a step out.
    expect(game.state.yard.plank - plank).toBe(Math.floor(UPGRADES.coop[0].material[0].n * 0.2 * 1.1));
    // Whoever gets the hammer before the last step still has that one to do.
    own('hammer', 3);
    game.startUpgrade('silo');
    game.craft('silo', 1);
    game.craft('silo', 1);
    own('hammer', 4);
    expect(game.handWork('silo')).toEqual({ steps: 3, next: 2 });
    expect(handSteps(game.nextStep('silo')!)).toBe(3);
  });

  it('make fishing easier and rarer fish more common', () => {
    const plain = new Fight(3, () => 0.5), good = new Fight(3, () => 0.5, { wide: 1.25, tight: 0.75 });
    plain.step(0.2, true);
    good.step(0.2, true);
    expect(good.tension).toBeLessThan(plain.tension);
    expect(plain.green.from).toBeCloseTo(GREEN.from);
    expect(good.green.to - good.green.from).toBeCloseTo((GREEN.to - GREEN.from) * 1.25);
    let k = 0;
    const dice = (): number => (k = (k * 7 + 3) % 1_009) / 1_009;
    const rare = (lucky: number): number => { k = 0; return Array.from({ length: 1_000 }, () => fish(anyBite('sea', 21, 7, 0.5, false, dice, 1, lucky).id)).filter((f) => f.rarity === 'rare' || f.rarity === 'legendary').length; };
    expect(rare(2)).toBeGreaterThan(rare(1) * 1.4);
    game.state.buildings.jetty = 1;
    own('rod', 4, 3);
    game = new Game(game.state, () => clock, () => 0);
    expect(game.land('roach', 200)).toEqual({ ok: true, first: true, record: false, n: 2 });
    expect(game.state.caught.roach).toEqual({ n: 2, best: 200 });
  });
});

describe('saves from below ground', () => {
  it('of version 10 bring a crate with everything that is new, and keep the woods and the saw', () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const { trees, bench: _b, quarry: _q, mine: _m, finds: _f, gear: _g, ...old } = structuredClone(newState(clock));
      old.buildings.oak = level;
      const raw = { ...old, version: 10, yard: { log: 1, plank: 2, stone: 3, compost: 4 }, trees: trees.birch.map((_, i) => (i ? null : { from: clock - MIN, done: clock + MIN })), saw: { logs: 5, from: clock - MIN / 2 } };
      const s = fromText(JSON.stringify(raw), clock);
      expect(s.crate, `level ${level}`).toEqual(crateFor(level, 10));
      expect(s.crate.some((k) => k.id === 'plank' || k.id === 'stone')).toBe(false);
      expect(s.crate.every((k) => material(k.id).level <= level)).toBe(true);
      expect(s.trees.birch[0]).toEqual({ from: clock - MIN, done: clock + MIN });
      expect(s.bench.saw).toEqual({ queue: [{ id: 'plank', n: 5 }], from: clock - MIN / 2 });
      expect(s.yard).toMatchObject({ log: 1, plank: 2, stone: 3, compost: 4, clay: 0 });
      expect(s.gear.axe).toEqual({ metal: 0, stars: 0 });
      // From level 4 there is ore for the first two tools.
      const ore = s.crate.find((k) => k.id === 'copper-ore')?.n ?? 0;
      expect(ore).toBe(level > 3 ? 12 : 0);
    }
    // A crate that was not opened yet stays, and gets more in it.
    const { bench: _b, ...old } = structuredClone(newState(clock));
    old.buildings.oak = 4;
    const s = fromText(JSON.stringify({ ...old, version: 10, trees: [], crate: [{ id: 'plank', n: 7 }] }), clock);
    expect(s.crate).toEqual([{ id: 'plank', n: 7 }, ...crateFor(4, 10)]);
  });

  it('are repaired when somebody changed them', () => {
    const raw = JSON.parse(toText(game.state));
    Object.assign(raw, { quarry: { day: 'x', gone: [1, 1, -3, 1.5, 999, 'a', 2] }, mine: { day: 5, gone: 'all', lifts: 99, depth: 1e9, lake: 'yes' }, finds: { trilobite: 2, unicorn: 1, compass: -4 }, gear: { axe: { metal: 99, stars: 99 }, can: { metal: 1, stars: 'x' }, rod: 'gold', wand: { metal: 1 } } });
    const s = fromText(JSON.stringify(raw), clock);
    expect(s.quarry).toEqual({ day: 0, gone: [1, 2] });
    expect(s.mine).toEqual({ day: 5, gone: [], lifts: LIFTS, depth: 100 });
    expect(s.finds).toEqual({ trilobite: 2 });
    expect(s.gear).toMatchObject({ axe: { metal: 4, stars: 3 }, can: { metal: 1, stars: 1 }, rod: { metal: 0, stars: 0 } });
  });
});

describe('goals below ground', () => {
  it('are there for everybody', () => {
    const deep = GOALS.filter((g) => g.group === 'deep');
    expect(deep).toHaveLength(9);
    for (const g of deep) expect(g.value(game), g.id).toBe(0);
    Object.assign(game.state.counts, { dug: 1_000, slide: 6 });
    game.state.mine.depth = 100;
    for (const f of FINDS) game.state.finds[f.id] = 1;
    for (const g of GEAR) own(g.id, 4, 3);
    for (const g of deep) expect(g.value(game), g.id).toBeGreaterThanOrEqual(g.target);
    expect(WATERS.map((w) => w.id)).toEqual(['pond', 'river', 'sea', 'cave']);
    expect(PLOT_COUNT).toBeGreaterThan(0);
  });
});
