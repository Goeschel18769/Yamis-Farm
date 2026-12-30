import {
  BONE_MEAL, BUILDERS, BUILDING_NAMES, BUY_FACTOR, DISH_BONUS, DISH_BONUS_AT, FASTER, GIFT, GLUT, HAND, HAND_GRACE, LEFTOVER, ORDERS_AT, PAINTS, PRESENT_EVERY, RICH_SOIL, SNACK, SWAP_MS, HELPER_AT, PLACES, PLOTS_AT, PLOT_ORDER, RESTOCK_MS,
  STORE_AT, SUPPLY_AT, TILES_PER_PLOT, UPGRADES, YIELD, handJobs, handSteps, isGlassPlot, plotPrice, type BuildingId, type SiteJob, type Step,
} from './balance';
import { BREEDING, COLLARS, DOG_AT, LOVE, MAX_LOVE, MAX_NAME, PENS, PUP, anyLook, herdStars, isGrazerId, pen, penSpeed, swing, worth, type GrazerId, type Pen, type PenId } from './animals';
import { DAY_MS, dayAt, hourAt, isDark } from './clock';
import { CROPS, crop, growMs, isCropId, type Crop } from './crops';
import { STRONG_TRAPS_AT, TANK, TANKS_AT, TRAPS_AT, TRAP_MS, TRAP_PRICE, WATERS, anyBite, canBreed, fish, tankMs, trapCatch, water, type Water, type WaterId } from './fish';
import { HIDDEN, MUSHROOMS, SPOTS, foodAt, nutsAt } from './forage';
import { AGAIN, CAN_FIELDS, METALS, MORE, MORE_AT, WIDE, gear, type GearId } from './gear';
import { GOALS, type Goal } from './goals';
import { GOODS } from './goods';
import {
  BENCHES, CRAFTS, LEGUMES, MATERIALS, REGROW_MS, SAPLING_MS, STONES, WATER, WEED_MS, WILD, WOODS, WOODS_AT, bench, billPrice, craft, material, overgrown, wood, type BenchId, type Bill, type Craft, type Material, type MaterialId,
  type WildKind, type Wood, type WoodId,
} from './materials';
import { hasBoard, newOrder } from './orders';
import { OFF_SEASON, SEASONS_AT, SEASON_MS, seasonCount, seasonsText, type Season } from './seasons';
import { HARVEST, TOOLS, type Action, type ToolId } from './harvest';
import {
  DISHES, FREE, STARS, STAR_VALUE, baseOf, basePrice, fits, hasStars, isDishId, isFree, isSnack, nameOf, placesOf, rate, recipe, starsOf, station, withStars, yieldOf, type Recipe, type Snack, type StationId,
} from './recipes';
import {
  CHEST, DOUBLE, FINDS, FIND_GEMS, LAKE, LIFTS, MID, MINE, OIL, QUARRY, ROCKS, around, inCave, liftBill, metres, mineOf, mineRows, openings, quarryOf, rowLevel, stopRow, type Find, type RockId,
} from './rock';
import { CROW, GIANT, GIANT_TILES, giantOf } from './surprise';
import { FOGGY, STORM_DAYS, WARM, isWet, stormWood, weather, weatherOf, type WeatherId } from './weather';
import { emptyChest, isOrder, ownsPlot, store, type Animal, type Build, type Job, type Order, type Regrow, type State, type Tank, type Tile, type Trap } from './state';

export type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: string };
/** Everything the player can do. The game tells about it, so it can be heard. */
export type Act =
  | 'sow' | 'meal' | 'uproot' | 'cut' | 'pick' | 'pull' | 'chop' | 'harvest' | 'plot' | 'buy' | 'sell' | 'deliver' | 'send' | 'present' | 'build' | 'hire' | 'place' | 'move'
  | 'cook' | 'hit' | 'miss' | 'collect' | 'feed' | 'gather' | 'animal' | 'butcher' | 'breed' | 'bite' | 'land' | 'trap' | 'haul' | 'stock' | 'net' | 'claim'
  | 'water' | 'fill' | 'weed' | 'clear' | 'fell' | 'replant' | 'crack' | 'load' | 'made' | 'craft' | 'crate' | 'dig' | 'find' | 'oil' | 'lift' | 'gear'
  | 'dog' | 'graze' | 'herd' | 'groom' | 'wood' | 'crow' | 'giant' | 'forage' | 'snack';
/** Upgrades finish by themselves or by hand. Then some of the material may be left over. */
export interface Built { id: BuildingId; level: number; hand: boolean; back: Bill }
export type GameEvent = { type: 'change' } | { type: 'did'; act: Act; id?: string } | { type: 'goals'; ids: string[] } | ({ type: 'built' } & Built) | { type: 'season'; season: Season; first: boolean };

export interface Harvest {
  crop: Crop;
  amount: number;
}

/** What a block gave. `oil` is light for so many more strokes, and `lake` is true for the block that opened the way there. */
export interface Dug { rock: RockId; got: Bill; find?: { id: string; first: boolean }; oil?: number; lake?: true }

/** Something on the ground in the woods. What an animal has buried under the snow has to be dug out first. */
export interface Wild { id: string; n: number; hidden?: true }

/** Where goods are kept. */
export type ChestId = 'silo' | 'barn';
const chestOf = (id: string): ChestId => (isCropId(id) ? 'silo' : 'barn');
const FULL: Record<ChestId, string> = { silo: 'Your silo is full', barn: 'Your barn is full' };
const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
/** How much further out a good rod casts. */
const LONG_CAST = 1.3;
const CRAFTS_OF = Object.fromEntries(BENCHES.map((b) => [b.id, CRAFTS.filter((c) => c.bench === b.id)])) as unknown as Record<BenchId, readonly Craft[]>;

/** All rules of the game. Knows nothing about graphics, storage or the DOM. */
export class Game {
  private listeners = new Set<(e: GameEvent) => void>();

  constructor(public state: State, readonly now: () => number = Date.now, private random: () => number = Math.random) {}

  on(fn: (e: GameEvent) => void): void {
    this.listeners.add(fn);
  }

  private emit(e: GameEvent): void {
    for (const fn of this.listeners) fn(e);
  }

  private did(act: Act, id?: string): void {
    this.emit({ type: 'did', act, ...(id !== undefined && { id }) });
  }

  /** Swaps in another state, for example an imported save. */
  replace(state: State): void {
    this.state = state;
    this.emit({ type: 'change' });
  }

  /** Changes the state past the rules. Only for the test farm. */
  edit(change: (state: State) => void): void {
    change(this.state);
    this.emit({ type: 'change' });
  }

  // ---- buildings

  /** Farm level, raised at the oak. It decides about land, crops, recipes and how far the rest can be upgraded. */
  get level(): number {
    return this.state.buildings.oak;
  }

  /** The next builder to hire, if there is one. */
  get nextBuilder(): (typeof BUILDERS)[number] | undefined {
    return BUILDERS.find((b) => b.n > this.state.builders);
  }

  hireBuilder(): Result {
    const next = this.nextBuilder;
    if (!next) return fail('No more builders around');
    if (this.level < next.farm) return fail(`Needs farm level ${next.farm}`);
    if (this.state.coins < next.coins) return fail('Not enough coins');
    this.state.coins -= next.coins;
    this.state.builders = next.n;
    this.emit({ type: 'change' });
    this.did('hire');
    return { ok: true };
  }

  buildOf(id: BuildingId): Build | undefined {
    return this.state.builds.find((b) => b.id === id);
  }

  /** How much of a building is done, by the builders and by hand, from 0 to 1. */
  builtPart(id: BuildingId): number {
    const b = this.buildOf(id), step = this.nextStep(id);
    return b && step ? Math.min(1, Math.max(0, 1 - (b.done - this.now()) / (step.minutes * 60_000))) : 0;
  }

  /** The next upgrade of a building, whether or not it can be paid yet. */
  nextStep(id: BuildingId): Step | undefined {
    return UPGRADES[id].find((s) => s.level === this.state.buildings[id] + 1);
  }

  /** Why an upgrade cannot start right now, if so. */
  blocker(id: BuildingId): string | undefined {
    const step = this.nextStep(id);
    if (!step) return 'Highest level reached';
    if (this.buildOf(id)) return 'Already being built';
    if (this.level < step.farm) return `Needs farm level ${step.farm}`;
    if (this.state.builds.length >= this.state.builders) return this.state.builders > 1 ? 'Your builders are busy' : 'Your builder is busy';
    if (this.state.coins < step.coins) return 'Not enough coins';
    const short = step.goods.find((g) => this.amountAny(g.id) < g.n);
    if (short) return `Not enough ${nameOf(short.id)}`;
    const lack = this.missing(id)[0];
    return lack && `Not enough ${material(lack.id).name}`;
  }

  startUpgrade(id: BuildingId): Result<Build> {
    const reason = this.blocker(id);
    if (reason) return fail(reason);
    const step = this.nextStep(id)!;
    this.state.coins -= step.coins;
    for (const g of step.goods) this.takeAny(g.id, g.n);
    for (const m of step.material) this.state.yard[m.id] -= m.n;
    const start = this.now();
    const build: Build = { id, start, done: start + step.minutes * 60_000 };
    this.state.builds.push(build);
    this.emit({ type: 'change' });
    this.did('build', id);
    return { ok: true, ...build };
  }

  /** How many steps the work on a building has, and which one comes next, from 0. */
  handWork(id: BuildingId): { steps: number; next: number } | undefined {
    const b = this.buildOf(id), step = this.nextStep(id);
    return b && step && { steps: this.stepsOf(b, step), next: b.hand?.length ?? 0 };
  }

  /** A crystal hammer saves a step, but none that was done already. */
  private stepsOf(b: Build, step: Step): number {
    return Math.max((b.hand?.length ?? 0) + 1, handSteps(step) - +(this.metal('hammer') >= 4));
  }

  /** What there is to do on a building site, one job after the other. */
  jobsOf(id: BuildingId): readonly SiteJob[] {
    const step = this.nextStep(id);
    return step ? handJobs(id, step, this.handWork(id)?.steps) : [];
  }

  /**
   * One step on the building site was done by hand. Its share comes off the time that the builders still
   * need, and the last one finishes everything. `clean` goes from 0 to 1.
   */
  craft(id: BuildingId, clean: number): Result<{ built?: Built }> {
    const b = this.buildOf(id), step = this.nextStep(id);
    if (!b || !step) return fail('Nothing is being built here');
    const steps = this.stepsOf(b, step);
    b.hand = [...(b.hand ?? []), Math.min(1, Math.max(0, clean))];
    b.done = b.hand.length < steps ? b.done - (step.minutes * 60_000) / steps : this.now();
    if (id === 'oak') this.state.counts.lanterns++;
    this.did('craft', id);
    if (b.done > this.now()) {
      this.emit({ type: 'change' });
      return { ok: true };
    }
    this.state.counts.handmade++;
    return { ok: true, built: this.finish(b, true) };
  }

  /** The building stands. What was not needed goes back to the yard. */
  private finish(b: Build, hand: boolean): Built {
    const { state } = this, step = this.nextStep(b.id)!, done = b.hand ?? [], clean = done.reduce((sum, k) => sum + k, 0) / (hand ? done.length : handSteps(step));
    // A tiny bit more, so that three times a third is a whole again.
    const back = step.material.map((m) => ({ id: m.id, n: Math.floor(m.n * LEFTOVER * (1 + this.more('hammer')) * clean + 1e-6) })).filter((m) => m.n > 0);
    for (const m of back) state.yard[m.id] += m.n;
    state.builds = state.builds.filter((o) => o !== b);
    const built: Built = { id: b.id, level: ++state.buildings[b.id], hand, back };
    this.emit({ type: 'change' });
    this.emit({ type: 'built', ...built });
    return built;
  }

  /** Another colour for a building. 0 is the one it always had. */
  paint(id: BuildingId, color: number): void {
    if (color > 0 && color < PAINTS) this.state.paint[id] = Math.floor(color);
    else delete this.state.paint[id];
    this.emit({ type: 'change' });
  }

  // ---- material

  /** What the next upgrade of a building still needs from the yard. */
  missing(id: BuildingId): Bill {
    return (this.nextStep(id)?.material ?? []).map((m) => ({ id: m.id, n: m.n - this.state.yard[m.id] })).filter((m) => m.n > 0);
  }

  /** What the merchant has on his shelf by now. */
  get wares(): readonly Material[] {
    return this.hasWoods ? MATERIALS.filter((m) => m.price && m.level <= this.level) : [];
  }

  private lacks(bill: Bill): string | undefined {
    const short = bill.find((m) => this.state.yard[m.id] < m.n);
    return short && `Not enough ${material(short.id).name}`;
  }

  private pay(bill: Bill, sign = -1): void {
    for (const m of bill) this.state.yard[m.id] += sign * m.n;
  }

  /** The merchant sells as much as anybody likes, for as long as the woods are open. */
  buyMaterial(bill: Bill): Result<{ coins: number }> {
    if (!this.hasWoods) return fail(`Needs farm level ${WOODS_AT}`);
    if (!bill.length || bill.some((m) => !this.wares.includes(material(m.id)) || !(m.n >= 1))) return fail('The merchant does not have this');
    const coins = billPrice(bill);
    if (this.state.coins < coins) return fail('Not enough coins');
    this.state.coins -= coins;
    for (const m of bill) this.state.yard[m.id] += m.n;
    this.emit({ type: 'change' });
    this.did('buy');
    return { ok: true, coins };
  }

  /** Opens the crate that waits on farms from before the woods. */
  openCrate(): Result<{ bill: Bill }> {
    const bill = this.state.crate;
    if (!bill.length) return fail('No crate here');
    this.state.crate = [];
    for (const m of bill) this.state.yard[m.id] += m.n;
    this.emit({ type: 'change' });
    this.did('crate');
    return { ok: true, bill };
  }

  // ---- own tools

  /** What a tool is made of, from 0 for the old one to 4 for crystal. */
  metal(id: GearId): number {
    return this.state.gear[id].metal;
  }

  /** Good tools forgive more: every green zone grows by this much. */
  wide(id: GearId): number {
    return WIDE[this.state.gear[id].stars];
  }

  /** The part that comes on top with three stars. */
  more(id: GearId): number {
    return this.state.gear[id].stars >= MORE_AT ? MORE : 0;
  }

  /** Something extra now and then, so that it is a tenth more on the whole. */
  private extra(id: GearId, n: number): number {
    const more = n * this.more(id);
    return more > 0 && this.random() < more ? n + 1 : n;
  }

  /** "Needs an iron axe", if the one there is does not do. */
  private tooWeak(id: GearId, metal: number): string | undefined {
    const name = METALS[metal].name.toLowerCase();
    return this.metal(id) < metal ? `Needs ${name === 'iron' ? 'an' : 'a'} ${name} ${gear(id).name.toLowerCase()}` : undefined;
  }

  /** What it takes to forge a tool, or to go over the same one again. */
  gearBill(id: GearId, metal: number): Bill {
    return metal === this.metal(id) ? AGAIN : METALS[metal].bill;
  }

  /** Why a tool cannot be forged right now, if so. */
  gearBlocker(id: GearId, metal: number): string | undefined {
    if (!this.hasBench('forge')) return `Needs farm level ${bench('forge').level}`;
    if (metal < 1 || metal >= METALS.length || metal < this.metal(id)) return 'You have a better one';
    if (this.level < METALS[metal].level) return `Needs farm level ${METALS[metal].level}`;
    if (metal === this.metal(id) && this.state.gear[id].stars >= MORE_AT) return 'It could not be any better';
    return this.lacks(this.gearBill(id, metal));
  }

  /** The tool is finished. Going over one again never makes it worse. */
  forgeGear(id: GearId, metal: number, stars: number): Result<{ stars: number; better: boolean }> {
    const reason = this.gearBlocker(id, metal);
    if (reason) return fail(reason);
    this.pay(this.gearBill(id, metal));
    const old = this.state.gear[id], got = Math.min(MORE_AT, Math.max(1, Math.floor(stars))), best = metal === old.metal ? Math.max(got, old.stars) : got;
    this.state.gear[id] = { metal, stars: best };
    // It went into the water at the end.
    if (id === 'can') this.state.can = this.canHolds;
    this.state.counts.forged++;
    this.emit({ type: 'change' });
    this.did('gear', id);
    return { ok: true, stars: best, better: metal > old.metal || best > old.stars };
  }

  // ---- woods

  get hasWoods(): boolean {
    return this.level >= WOODS_AT;
  }

  /** Clearings the farm is big enough for. */
  get woods(): readonly Wood[] {
    return WOODS.filter((w) => w.level <= this.level);
  }

  /** Why no tree can be felled in a clearing yet, if so. */
  woodBlocker(id: WoodId): string | undefined {
    const w = wood(id);
    return this.level < w.level ? `Needs farm level ${w.level}` : this.tooWeak('axe', w.axe);
  }

  /** How far a tree or a boulder is on its way back. 1 means it stands there. */
  grownBack(r: Regrow | null | undefined): number {
    const now = this.now();
    return !r || r.done <= now ? 1 : Math.max(0, (now - r.from) / (r.done - r.from));
  }

  /** A felled tree without its boughs goes to the yard. `row` is how many came down together. */
  fell(id: WoodId, i: number, row = 1): Result<{ got: Bill }> {
    const { yard, counts } = this.state, trees = this.state.trees[id], w = wood(id), reason = this.woodBlocker(id);
    if (reason) return fail(reason);
    if (i < 0 || i >= trees.length || this.grownBack(trees[i]) < 1) return fail('There is no tree here');
    const now = this.now(), got: Bill = [{ id: w.gives, n: this.extra('axe', row > 1 ? w.chain : w.n) }, ...(w.resin ? [{ id: 'resin' as const, n: w.resin }] : [])];
    trees[i] = { from: now, done: now + REGROW_MS };
    for (const m of got) yard[m.id] += m.n;
    counts.felled++;
    counts.row = Math.max(counts.row, row);
    this.learn('trim');
    this.emit({ type: 'change' });
    this.did('fell');
    return { ok: true, got };
  }

  /** A sapling next to the stump grows five times as fast. */
  replant(id: WoodId, i: number): Result {
    const trees = this.state.trees[id], t = trees[i];
    if (!t || t.planted || this.grownBack(t) >= 1) return fail('There is no stump here');
    const left = 1 - this.grownBack(t), now = this.now();
    trees[i] = { from: now - (1 - left) * SAPLING_MS, done: now + left * SAPLING_MS, planted: true };
    this.learn('replant');
    this.emit({ type: 'change' });
    this.did('replant');
    return { ok: true };
  }

  /** Breaks a boulder. */
  crack(i: number): Result<{ stones: number }> {
    const { boulders, yard } = this.state;
    if (!this.hasWoods || i < 0 || i >= boulders.length || this.grownBack(boulders[i]) < 1) return fail('There is no boulder here');
    const now = this.now(), stones = this.extra('pickaxe', STONES);
    boulders[i] = { from: now, done: now + SAPLING_MS };
    yard.stone += stones;
    this.learn('crack');
    this.emit({ type: 'change' });
    this.did('crack');
    return { ok: true, stones };
  }

  /** Trees that could be felled right now, in one clearing or in all of them. */
  standing(id?: WoodId): number {
    return WOODS.filter((w) => (!id || w.id === id) && !this.woodBlocker(w.id)).reduce((n, w) => n + this.state.trees[w.id].filter((t) => this.grownBack(t) >= 1).length, 0);
  }

  /** What lies on the ground of a clearing today, spot by spot. Undefined where somebody was already. */
  ground(id: WoodId): readonly (Wild | undefined)[] {
    const day = dayAt(this.now()), { day: last, gone } = this.state.forage[id], sky = this.weather;
    if (this.level < wood(id).level) return [];
    const list: Wild[] = Array.from({ length: SPOTS }, (_, i) => { const food = foodAt(id, i, day, this.season, this.level); return { id: food, n: sky === 'fog' && MUSHROOMS.includes(food) ? FOGGY : 1 }; });
    if (sky === 'snow') list.push({ id: nutsAt(id, day, this.level), n: HIDDEN, hidden: true });
    return list.map((k, i) => (last === day && gone.includes(i) ? undefined : k));
  }

  /** How much of it still lies there, in all clearings together. */
  get lying(): number {
    return this.woods.reduce((n, w) => n + this.ground(w.id).filter(Boolean).length, 0);
  }

  /** Picks something up from the ground and brings it to the barn. On the next farm day there is more. */
  forage(id: WoodId, i: number): Result<{ id: string; n: number; first: boolean }> {
    const got = this.ground(id)[i], { state } = this, day = dayAt(this.now());
    if (!got) return fail('Nothing lies here');
    if (this.room('barn') < got.n) return fail(FULL.barn);
    if (state.forage[id].day !== day) state.forage[id] = { day, gone: [] };
    state.forage[id].gone.push(i);
    store(state.barn, got.id, got.n);
    const first = !(got.id in state.foraged);
    state.foraged[got.id] = (state.foraged[got.id] ?? 0) + got.n;
    state.counts.foraged += got.n;
    if (got.hidden) state.counts.tracks++;
    this.learn('forage');
    this.emit({ type: 'change' });
    this.did('forage', got.id);
    return { ok: true, id: got.id, n: got.n, first };
  }

  // ---- provisions

  /** Dishes in the barn that are good for something on the way, the plainest first. */
  snacks(kind: Snack): string[] {
    return this.contents('barn').filter((id) => isDishId(id) && isSnack(kind, id)).sort((a, b) => basePrice(a) - basePrice(b));
  }

  /** How long something sweet or some fish still helps. */
  snackLeft(kind: Snack): number {
    return Math.max(0, (this.state.snacks[kind] ?? 0) - this.now());
  }

  /** What a dish does on the way: a stew is light for the lamp, everything else helps for a while. */
  snackOf(kind: Snack, id: string): { light: number; ms: number } {
    const good = STAR_VALUE[starsOf(id)];
    return kind === 'stew' ? { light: Math.round(SNACK.light * good), ms: 0 } : { light: 0, ms: Math.round(SNACK.ms * good) };
  }

  /** Eats a dish on the way. */
  eat(kind: Snack, id: string): Result<{ light: number; ms: number }> {
    if (!isDishId(id) || !isSnack(kind, id)) return fail('This is no help here');
    if (!this.amount(id)) return fail(`No ${nameOf(id)} left`);
    if (this.snackLeft(kind)) return fail('You are still full');
    const { light, ms } = this.snackOf(kind, id);
    this.take(id, 1);
    if (ms) this.state.snacks[kind] = this.now() + ms;
    this.state.counts.snacks++;
    this.learn('snack');
    this.emit({ type: 'change' });
    this.did('snack', kind);
    return { ok: true, light, ms };
  }

  /** How much wider the green zones in the woods are after something sweet. */
  get patience(): number {
    return this.snackLeft('sweet') ? SNACK.wide : 1;
  }

  // ---- workshop

  hasBench(id: BenchId): boolean {
    return this.level >= bench(id).level;
  }

  /** What a bench can make by now. */
  crafts(id: BenchId): readonly Craft[] {
    return CRAFTS_OF[id].filter((c) => c.level <= this.level);
  }

  /** How many batches the yard has enough for. */
  batches(id: MaterialId): number {
    return Math.min(...craft(id)!.needs.map((m) => Math.floor(this.state.yard[m.id] / m.n)));
  }

  /** Batches of something that lie on their bench already. */
  queued(id: MaterialId): number {
    return this.state.bench[craft(id)!.bench].queue.reduce((n, k) => n + (k.id === id ? k.n : 0), 0);
  }

  private craftBlocker(id: MaterialId): string | undefined {
    const c = craft(id);
    return !c ? 'Nobody can make this' : this.level < c.level ? `Needs farm level ${c.level}` : undefined;
  }

  /** Puts so many batches on a bench, which then works alone. */
  load(id: MaterialId, n: number): Result<{ n: number }> {
    const reason = this.craftBlocker(id);
    if (reason) return fail(reason);
    const { needs, bench: at } = craft(id)!, b = this.state.bench[at], some = Math.min(Math.floor(n), this.batches(id));
    if (!(some > 0)) return fail(this.lacks(needs) ?? 'Nothing to do');
    if (!b.queue.length) b.from = this.now();
    if (b.queue.at(-1)?.id === id) b.queue.at(-1)!.n += some;
    else b.queue.push({ id, n: some });
    this.pay(needs.map((m) => ({ id: m.id, n: m.n * some })));
    this.emit({ type: 'change' });
    this.did('load', at);
    return { ok: true, n: some };
  }

  /** Makes one batch by hand, out of the yard or with what lies on the bench. A good fire leaves its coal for the next one. */
  make(id: MaterialId, clean = false): Result<{ n: number; coal: number }> {
    const reason = this.craftBlocker(id);
    if (reason) return fail(reason);
    const { needs, n, bench: at } = craft(id)!, { yard, counts, bench: all } = this.state, b = all[at], job = b.queue.findLast((k) => k.id === id);
    if (this.batches(id) > 0) this.pay(needs);
    else if (job) {
      if (!--job.n) b.queue = b.queue.filter((k) => k !== job);
    } else return fail(this.lacks(needs)!);
    const coal = clean ? needs.find((m) => m.id === 'coal')?.n ?? 0 : 0;
    yard[id] += n;
    yard.coal += coal;
    if (at === 'saw') { counts.sawn += n; this.learn('saw'); }
    if (at === 'kiln') counts.fired += n;
    this.emit({ type: 'change' });
    this.did('made', id);
    return { ok: true, n, coal };
  }

  /** Time until a bench has done everything that lies on it. */
  benchLeft(id: BenchId): number {
    const { queue, from } = this.state.bench[id];
    return queue.length ? Math.max(0, from + queue.reduce((ms, k) => ms + k.n * craft(k.id)!.ms, 0) - this.now()) : 0;
  }

  /** What a bench is at, and how much of this batch is done, from 0 to 1. */
  benchWork(id: BenchId): { id: MaterialId; n: number; part: number } | undefined {
    const { queue: [job], from } = this.state.bench[id];
    return job && { ...job, part: Math.min(1, Math.max(0, (this.now() - from) / craft(job.id)!.ms)) };
  }

  private settleYard(): void {
    const { state } = this;
    let news = false;
    for (const { id } of BENCHES) {
      const b = state.bench[id];
      while (b.queue.length) {
        const job = b.queue[0], c = craft(job.id)!, n = Math.min(job.n, Math.floor((this.now() - b.from) / c.ms));
        if (n < 1) break;
        job.n -= n;
        b.from += n * c.ms;
        state.yard[c.id] += n * c.n;
        news = true;
        if (!job.n) b.queue.shift();
      }
    }
    for (const list of [...Object.values(state.trees), state.boulders]) list.forEach((t, i) => { if (t && this.grownBack(t) >= 1) { list[i] = null; news = true; } });
    if (news) this.emit({ type: 'change' });
  }

  // ---- quarry and mine

  get hasQuarry(): boolean {
    return this.level >= QUARRY.level;
  }

  get hasMine(): boolean {
    return this.level >= MINE.level;
  }

  /** On a new farm day all the rock is there again. It is asked for when somebody walks in, so nobody is ever shut in below ground. */
  renew(id: 'quarry' | 'mine'): boolean {
    const pit = this.state[id], day = dayAt(this.now()), dug = pit.gone.length > 0;
    if (pit.day === day) return false;
    pit.day = day;
    pit.gone = [];
    if (dug) this.emit({ type: 'change' });
    return dug;
  }

  /** The blocks of the quarry, with those that are gone already as undefined. */
  get wall(): readonly (RockId | undefined)[] {
    const { day, gone } = this.state.quarry, out = new Set(gone);
    return quarryOf(day).map((k, i) => (out.has(i) ? undefined : k));
  }

  /** How much of the quarry is still there, from 0 to 1. It counts as full when a new day has begun. */
  get quarryLeft(): number {
    const { day, gone } = this.state.quarry;
    return this.hasQuarry ? (day === dayAt(this.now()) ? 1 - gone.length / (QUARRY.cols * QUARRY.rows) : 1) : 0;
  }

  /** A block of the quarry breaks. `slide` is how many came down with one stroke. */
  quarry(i: number, slide = 1): Result<Dug> {
    const rock = this.wall[i];
    if (!this.hasQuarry) return fail(`Needs farm level ${QUARRY.level}`);
    if (!rock) return fail('Nothing left here');
    this.state.quarry.gone.push(i);
    this.state.counts.slide = Math.max(this.state.counts.slide, slide);
    this.learn('quarry');
    return this.broken(rock);
  }

  private broken(rock: RockId): { ok: true } & Dug {
    const { gives, n } = ROCKS[rock], got: Bill = gives ? [{ id: gives, n: this.extra('pickaxe', n) }] : [];
    this.pay(got, 1);
    this.state.counts.dug++;
    this.emit({ type: 'change' });
    this.did('dig', rock);
    return { ok: true, rock, got };
  }

  private shaft: { key: string; open: Uint8Array } | undefined;
  /** What is open in the mine today: 2 for every place somebody can reach, 1 for a cave without a way in. */
  get openings(): Uint8Array {
    const { day, gone, lifts } = this.state.mine, key = `${day} ${gone.length} ${gone.at(-1)} ${lifts}`;
    if (this.shaft?.key !== key) this.shaft = { key, open: openings(gone, lifts) };
    return this.shaft.open;
  }

  /** Why a block in the mine cannot be dug out, if so. */
  mineBlocker(i: number): string | undefined {
    const { openings: open } = this, row = Math.floor(i / MINE.cols);
    if (!this.hasMine) return `Needs farm level ${MINE.level}`;
    if (i < 0 || i >= open.length || open[i] || !around(i).some((k) => open[k] === 2)) return 'There is no way to get there';
    if (row >= mineRows(this.level)) return `Needs farm level ${rowLevel(row)}`;
    return this.tooWeak('pickaxe', ROCKS[mineOf(this.state.mine.day)[i]].pick);
  }

  /** A block in the mine breaks. */
  mine(i: number): Result<Dug> {
    const reason = this.mineBlocker(i);
    if (reason) return fail(reason);
    const { state } = this, { mine } = state, rock = mineOf(mine.day)[i], row = Math.floor(i / MINE.cols), zone = Math.floor(row / MINE.zone);
    mine.gone.push(i);
    mine.depth = Math.max(mine.depth, metres(row));
    this.learn('mine');
    const lake = !mine.lake && this.openings.some((k, at) => k === 2 && inCave(LAKE, at));
    if (lake) mine.lake = true;
    const found = rock === 'fossil' || rock === 'chest' ? this.found(rock, zone) : undefined;
    return { ...this.broken(rock), ...found, ...(lake && { lake }) };
  }

  /** A fossil or an old chest. The first one of each kind is worth gems, and what is there twice gets ground up. */
  private found(from: Find['in'], zone: number): Pick<Dug, 'got' | 'find' | 'oil'> {
    const { state } = this, list = FINDS.filter((f) => f.in === from && f.zone === zone), fresh = list.filter((f) => !state.finds[f.id]);
    const got: Bill[number][] = from === 'chest' ? [...CHEST.bills[zone]] : [], from1 = fresh.length ? fresh : list, one = from1[Math.min(from1.length - 1, Math.floor(this.random() * from1.length))];
    if (fresh.length) state.gems += FIND_GEMS;
    else if (from === 'fossil') got.push(...DOUBLE);
    state.finds[one.id] = (state.finds[one.id] ?? 0) + 1;
    this.pay(got, 1);
    this.did('find', one.id);
    return { got, find: { id: one.id, first: fresh.length > 0 }, ...(from === 'chest' && { oil: CHEST.oil }) };
  }

  /** Resin is as good as lamp oil. */
  oil(): Result<{ light: number }> {
    if (!this.state.yard.resin) return fail('No resin left');
    this.state.yard.resin--;
    this.emit({ type: 'change' });
    this.did('oil');
    return { ok: true, light: OIL };
  }

  /** The next lift, and how deep it would stop. */
  get nextLift(): { n: number; row: number; bill: Bill } | undefined {
    const n = this.state.mine.lifts + 1;
    return n > LIFTS || stopRow(n) >= mineRows(this.level) ? undefined : { n, row: stopRow(n), bill: liftBill(n) };
  }

  /** Why the next lift cannot be built right now, if so. */
  liftBlocker(): string | undefined {
    const next = this.nextLift;
    if (!next) return 'No more lifts to build';
    if (this.openings[next.row * MINE.cols + MID] !== 2) return `Dig down to ${metres(next.row)} m first`;
    return this.lacks(next.bill);
  }

  buildLift(): Result<{ lifts: number }> {
    const reason = this.liftBlocker();
    if (reason) return fail(reason);
    this.pay(this.nextLift!.bill);
    this.state.mine.lifts++;
    this.learn('lift');
    this.emit({ type: 'change' });
    this.did('lift');
    return { ok: true, lifts: this.state.mine.lifts };
  }

  /** Finishes every upgrade whose time has come, brings young animals into the world, lets it rain, turns the seasons, hangs up orders and checks the goals. Call it regularly. */
  settle(): void {
    this.settleWork();
    this.settleYard();
    this.settleRain();
    this.settleWeeds();
    this.settleCrow();
    this.settleSeason();
    this.settleOrders();
    this.settleGoals();
  }

  // ---- goals

  /** Writes down what was reached. It stays reached, even when the number falls again. */
  private settleGoals(): void {
    const { reached } = this.state;
    const ids = GOALS.filter((k) => !reached.includes(k.id) && k.value(this) >= k.target).map((k) => k.id);
    if (!ids.length) return;
    reached.push(...ids);
    this.emit({ type: 'change' });
    this.emit({ type: 'goals', ids });
  }

  /** Goals that still have gems to collect. */
  get claims(): readonly Goal[] {
    return GOALS.filter((k) => this.state.reached.includes(k.id) && !this.state.taken.includes(k.id));
  }

  claim(ids: readonly string[]): Result<{ gems: number }> {
    const due = this.claims.filter((k) => ids.includes(k.id));
    if (!due.length) return fail('Nothing to collect');
    const gems = due.reduce((n, k) => n + k.gems, 0);
    this.state.taken.push(...due.map((k) => k.id));
    this.state.gems += gems;
    this.emit({ type: 'change' });
    this.did('claim');
    return { ok: true, gems };
  }

  private settleSeason(): void {
    const { state } = this;
    if (state.spring === undefined) {
      if (this.level < SEASONS_AT) return;
      state.spring = this.now();
      state.seen = 0;
      this.emit({ type: 'change' });
      this.emit({ type: 'season', season: 0, first: true });
      return;
    }
    const count = seasonCount(state.spring, this.now());
    if (count === state.seen) return;
    state.seen = count;
    this.emit({ type: 'change' });
    this.emit({ type: 'season', season: (count % 4) as Season, first: false });
  }

  private settleOrders(): void {
    if (!hasBoard(this.level)) return;
    const { orders } = this.state;
    let news = false;
    for (let i = 0; i < ORDERS_AT[this.state.buildings.market]; i++) {
      const o = orders[i];
      if (isOrder(o) || (o && o.until > this.now())) continue;
      orders[i] = newOrder(this, orders.filter(isOrder), this.random);
      news = true;
    }
    if (news) this.emit({ type: 'change' });
  }

  private settleWork(): void {
    for (const p of PENS) {
      const herd = this.state.pens[p.id];
      if (herd.baby === undefined || herd.baby > this.now()) continue;
      delete herd.baby;
      herd.animals.push({ look: anyLook(), meals: 0 });
      this.emit({ type: 'change' });
    }
    for (;;) {
      const due = this.state.builds.filter((b) => b.done <= this.now()).sort((a, b) => a.done - b.done)[0];
      if (!due) return;
      this.finish(due, false);
    }
  }

  nameOf(id: BuildingId): string {
    return `${BUILDING_NAMES[id]} ${this.state.buildings[id] || ''}`.trim();
  }

  isUnlocked(c: Crop): boolean {
    return c.level <= this.level;
  }

  hasTool(id: ToolId): boolean {
    return this.state.buildings.toolshed >= TOOLS.find((t) => t.id === id)!.shed;
  }

  // ---- seasons

  /** Undefined until the farm is big enough for seasons. */
  get season(): Season | undefined {
    return this.state.spring === undefined ? undefined : (seasonCount(this.state.spring, this.now()) % 4) as Season;
  }

  /** Time until the next season. */
  get seasonLeft(): number {
    return this.state.spring === undefined ? 0 : SEASON_MS - (Math.max(0, this.now() - this.state.spring) % SEASON_MS);
  }

  /** Whether a crop can be sown outside right now, or a tree bears fruit there. */
  inSeason(c: Crop): boolean {
    return this.season === undefined || c.seasons.includes(this.season);
  }

  /** Whether a crop grows in a plot right now. In the greenhouse everything always does, and trees simply wait. */
  growsIn(plot: number, c: Crop): boolean {
    return isGlassPlot(plot) || c.plant === 'tree' || this.inSeason(c);
  }

  /** When a tree on a tile starts with its next fruit: now, or as soon as its season comes. */
  private fruitFrom(i: number, c: Crop): number {
    const { spring } = this.state;
    if (spring === undefined || isGlassPlot(Math.floor(i / TILES_PER_PLOT)) || this.inSeason(c)) return this.now();
    let count = seasonCount(spring, this.now()) + 1;
    while (!c.seasons.includes((count % 4) as Season)) count++;
    return spring + count * SEASON_MS;
  }

  /** Whether a tree rests until its season comes. */
  isResting(t: Tile): boolean {
    return t.at > this.now();
  }

  // ---- weather

  /** The weather of a farm day. It starts with the first spring, and what the farm has no use for yet is a sunny day. */
  weatherOn(day: number): WeatherId {
    const { spring, sky } = this.state, start = day * DAY_MS;
    if (sky?.day === day) return sky.weather;
    if (spring === undefined || start + DAY_MS <= spring) return 'sun';
    const id = weatherOf(day, (seasonCount(spring, start) % 4) as Season);
    return weather(id).level <= this.level ? id : 'sun';
  }

  get weather(): WeatherId {
    return this.weatherOn(dayAt(this.now()));
  }

  /** What tomorrow will be like. */
  get forecast(): WeatherId {
    return this.weatherOn(dayAt(this.now()) + 1);
  }

  /** Lets it rain on the fields. That works like the can, also while nobody was here. */
  private settleRain(): void {
    const { state } = this, now = this.now(), from = Math.max(state.rainAt, now - SEASON_MS * 8);
    if (now <= state.rainAt) return;
    state.rainAt = now;
    let n = 0;
    for (let day = dayAt(from); day <= dayAt(now); day++) {
      if (!isWet(this.weatherOn(day))) continue;
      const a = Math.max(from, day * DAY_MS), b = Math.min(now, (day + 1) * DAY_MS);
      state.tiles.forEach((t, i) => { if (t && !isGlassPlot(Math.floor(i / TILES_PER_PLOT))) n += this.rainOn(t, a, b); });
    }
    if (!n) return;
    state.counts.rained += n;
    this.emit({ type: 'change' });
  }

  /** Rain on one plant from `a` to `b`. Every part of growing that is dry gets its water as soon as it begins. */
  private rainOn(t: Tile, a: number, b: number): number {
    const ms = growMs(crop(t.crop));
    let n = 0;
    for (let at = Math.max(a, t.at); at < b;) {
      const part = (at - t.at) / ms, phase = Math.floor(part * WATER.phases);
      if (part >= 1 || phase >= WATER.phases) break;
      if ((t.wet ?? 0) & (1 << phase)) at = Math.max(at + 1, Math.ceil(t.at + ((phase + 1) / WATER.phases) * ms));
      else {
        t.wet = (t.wet ?? 0) | (1 << phase);
        t.at -= Math.round(ms * WATER.saves);
        n++;
      }
    }
    return n;
  }

  /** Wood that the last storm left in front of the farmhouse. */
  get windfall(): Bill | undefined {
    const today = dayAt(this.now());
    for (let day = today; day > Math.max(this.state.storm, today - STORM_DAYS); day--) if (this.weatherOn(day) === 'storm') return stormWood(this.level);
    return undefined;
  }

  /** Carries it to the yard. */
  takeWindfall(): Result<{ got: Bill }> {
    const got = this.windfall;
    if (!got) return fail('Nothing lies here');
    this.pay(got, 1);
    this.state.storm = dayAt(this.now());
    this.state.counts.storms++;
    this.emit({ type: 'change' });
    this.did('wood');
    return { ok: true, got };
  }

  // ---- silo and barn

  stored(chest: ChestId): number {
    return this.state[chest].reduce((sum, s) => sum + (s?.n ?? 0), 0);
  }

  capacity(chest: ChestId): number {
    return STORE_AT[this.state.buildings[chest]];
  }

  /** Whether the next harvest or product would not fit any more. */
  isFull(chest: ChestId): boolean {
    return this.room(chest) < (chest === 'silo' ? YIELD : 1);
  }

  /** Free places. */
  room(chest: ChestId): number {
    return Math.max(0, this.capacity(chest) - this.stored(chest));
  }

  /** How many units there are of exactly this. */
  amount(id: string): number {
    return this.state[chestOf(id)].reduce((sum, s) => sum + (s?.id === id ? s.n : 0), 0);
  }

  /** How many units there are, no matter how many stars. */
  amountAny(id: string): number {
    return this.state[chestOf(id)].reduce((sum, s) => sum + (s && baseOf(s.id) === id ? s.n : 0), 0);
  }

  /** Removes goods, last stacks first, so the player's tidy front row empties last. */
  private take(id: string, n: number): void {
    const slots = this.state[chestOf(id)];
    for (let i = slots.length - 1; i >= 0 && n > 0; i--) {
      const s = slots[i];
      if (s?.id !== id) continue;
      const taken = Math.min(s.n, n);
      n -= taken;
      s.n -= taken;
      if (!s.n) slots[i] = null;
    }
  }

  /** Removes the plainest ones first. */
  private takeAny(id: string, n: number): void {
    for (const stars of [1, 2, 3]) {
      const one = withStars(id, stars);
      const taken = Math.min(n, this.amount(one));
      this.take(one, taken);
      n -= taken;
    }
  }

  /**
   * Moves part of a stack to another slot of a chest. Same goods are merged,
   * and a whole stack trades places with different goods.
   */
  moveStack(chest: ChestId, from: number, to: number, n: number): boolean {
    const slots = this.state[chest];
    const a = slots[from], b = slots[to];
    if (!a || from === to || to < 0 || to >= slots.length || !(n >= 1)) return false;
    const amount = Math.min(Math.floor(n), a.n);
    if (b && b.id !== a.id) {
      if (amount < a.n) return false;
      slots[from] = b;
      slots[to] = a;
    } else {
      if (b) b.n += amount;
      else slots[to] = { id: a.id, n: amount };
      a.n -= amount;
      if (!a.n) slots[from] = null;
    }
    this.emit({ type: 'change' });
    this.did('move');
    return true;
  }

  /** Everything in a chest, in the order of the Farm Book. */
  contents(chest: ChestId): string[] {
    const order = chest === 'silo' ? CROPS.map((c) => c.id) : [...GOODS.map((g) => g.id), ...DISHES.flatMap((r) => [3, 2, 1].map((k) => withStars(r.id, k)))];
    return order.filter((id) => this.amount(id) > 0);
  }

  /** Merges all stacks and lines them up. */
  sortChest(chest: ChestId): void {
    const totals = this.contents(chest).map((id) => [id, this.amount(id)] as const);
    this.state[chest] = emptyChest();
    for (const [id, n] of totals) store(this.state[chest], id, n);
    this.emit({ type: 'change' });
    this.did('move');
  }

  // ---- kitchen

  hasStation(id: StationId): boolean {
    const k = station(id);
    return this.state.buildings[k.at] >= k.house;
  }

  get hasHelper(): boolean {
    return this.state.buildings.farmhouse >= HELPER_AT;
  }

  /** The next place to buy for a station, if there is one. */
  nextPlace(id: StationId): (typeof PLACES)[number] | undefined {
    return PLACES.find((p) => p.n > this.state.kitchen[id].places);
  }

  /** What the next place still needs, if anything. The workshop goes by the farm level. */
  placeWait(id: StationId): string | undefined {
    const next = this.nextPlace(id), kitchen = station(id).at === 'farmhouse';
    return next && (kitchen ? this.state.buildings.farmhouse : this.level) < next.house ? `${kitchen ? 'Farmhouse' : 'Farm level'} ${next.house}` : undefined;
  }

  /** One more dish at a time, for this station only. */
  buyPlace(id: StationId): Result {
    const next = this.nextPlace(id);
    if (!next || !this.hasStation(id)) return fail('No more places here');
    const wait = this.placeWait(id);
    if (wait) return fail(`Needs ${wait.toLowerCase()}`);
    if (this.state.coins < next.coins) return fail('Not enough coins');
    this.state.coins -= next.coins;
    this.state.kitchen[id].places = next.n;
    this.emit({ type: 'change' });
    this.did('place');
    return { ok: true };
  }

  knows(r: Recipe): boolean {
    return r.level <= this.level;
  }

  cookMs(r: Recipe): number {
    return Math.round(r.minutes * 60_000 * (station(r.station).at === 'farmhouse' ? FASTER.find((f) => this.state.buildings.farmhouse >= f.house)?.time ?? 1 : 1));
  }

  /**
   * One ingredient for every place in a recipe, as far as the stores allow. Free places get
   * different things if possible, cheap ones first. Undefined where something is missing.
   */
  fill(r: Recipe): (string | undefined)[] {
    const used = new Map<string, number>();
    const left = (id: string): number => this.amount(id) - (used.get(id) ?? 0);
    const use = (id: string | undefined): string | undefined => {
      if (id === undefined || left(id) < 1) return undefined;
      used.set(id, (used.get(id) ?? 0) + 1);
      return id;
    };
    const places = placesOf(r);
    // A dish that goes into another one can have stars. The plainest goes first.
    const plain = (id: string): string | undefined => (isDishId(id) && hasStars(recipe(id)) ? [1, 2, 3].map((k) => withStars(id, k)) : [id]).find((k) => left(k) > 0);
    const picks: (string | undefined)[] = places.map((id) => (isFree(id) ? undefined : use(plain(id))));
    places.forEach((id, i) => {
      if (!isFree(id)) return;
      const list = FREE[id].of.filter((k) => left(k) > 0).sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0) || basePrice(a) - basePrice(b));
      picks[i] = use(list[0]);
    });
    return picks;
  }

  /** Puts a dish on its station. `picks` has one ingredient for every place of the recipe. */
  cook(id: string, picks: readonly (string | undefined)[]): Result<{ job: Job }> {
    const r = recipe(id);
    const at = this.state.kitchen[r.station];
    if (!this.knows(r)) return fail(`Needs farm level ${r.level}`);
    if (!this.hasStation(r.station)) return fail('Your kitchen cannot do this yet');
    if (at.jobs.length >= at.places) return fail('No room left here');
    const places = placesOf(r);
    if (picks.length !== places.length || picks.some((p, i) => p === undefined || !fits(places[i], p))) return fail('Something is missing');
    const chosen = picks as readonly string[];
    for (const p of new Set(chosen)) if (this.amount(p) < chosen.filter((k) => k === p).length) return fail(`Not enough ${nameOf(p)}`);
    const start = Math.max(this.now(), at.jobs.at(-1)?.done ?? 0);
    const job = this.put(r, chosen, start);
    this.emit({ type: 'change' });
    this.did('cook', id);
    return { ok: true, job };
  }

  private put(r: Recipe, picks: readonly string[], start: number): Job {
    for (const p of picks) this.take(p, 1);
    const job: Job = { dish: withStars(r.id, rate(r, picks)), start, done: start + this.cookMs(r) };
    this.state.kitchen[r.station].jobs.push(job);
    this.state.stats.cooked++;
    if (!r.gives && !this.state.dishes.includes(r.id)) this.state.dishes.push(r.id);
    return job;
  }

  /** The first dish on a station that nobody has worked on by hand yet. */
  handJob(id: StationId): Job | undefined {
    return this.state.kitchen[id].jobs.find((j) => !j.hand && j.done > this.now());
  }

  /**
   * A dish was worked on by hand, once. `clean` is the part of the moves that was good, from 0 to 1.
   * Whatever it was, half of the time is saved. Good work also brings stars, or a bit more of what has none.
   */
  byHand(id: StationId, job: Job, clean: number): Result<{ saved: number; stars: number; more: number }> {
    const { state } = this, { jobs } = state.kitchen[id], i = jobs.indexOf(job), now = this.now(), r = recipe(job.dish);
    if (i < 0 || job.hand || job.done + HAND_GRACE <= now) return fail('Too late for this one');
    job.hand = true;
    const saved = Math.max(0, Math.min(Math.round((job.done - job.start) * HAND.saves), job.done - Math.max(now, job.start)));
    job.done -= saved;
    for (const later of jobs.slice(i + 1)) {
      later.start -= saved;
      later.done -= saved;
    }
    const good = clean >= HAND.good, had = starsOf(job.dish), stars = hasStars(r) ? Math.min(STARS, had + +good + +(clean >= 1)) : 0;
    if (stars > had) job.dish = withStars(r.id, stars);
    const part = good && !stars ? yieldOf(r.id).n * HAND.more : 0, more = Math.floor(part) + +(this.random() < part % 1);
    if (more) job.more = more;
    state.counts.byhand++;
    if (good) state.counts.hits++;
    if (clean >= 1) state.counts.flawless++;
    this.learn(`cook-${id}`);
    this.emit({ type: 'change' });
    this.did(good ? 'hit' : 'miss');
    return { ok: true, saved, stars: stars && stars - had, more };
  }

  /** Brings finished dishes to the barn. */
  collect(id: StationId): Result<{ dishes: string[] }> {
    const { jobs } = this.state.kitchen[id];
    const dishes: string[] = [];
    while (jobs[0]?.done <= this.now() && this.room('barn') >= yieldOf(jobs[0].dish).n) {
      const { dish, more = 0 } = jobs.shift()!, got = yieldOf(dish);
      store(this.state.barn, got.id, got.n + Math.min(more, this.room('barn') - got.n));
      dishes.push(got.id);
    }
    if (!dishes.length) return fail(jobs[0]?.done <= this.now() ? FULL.barn : 'Nothing is ready');
    this.emit({ type: 'change' });
    this.did('collect');
    return { ok: true, dishes };
  }

  // ---- animals

  places(id: PenId): number {
    return pen(id).places(this.state.buildings[id]);
  }

  /** Free places, one kept for a young one on its way. */
  freePlaces(id: PenId): number {
    const herd = this.state.pens[id];
    return Math.max(0, this.places(id) - herd.animals.length - +(herd.baby !== undefined));
  }

  penMs(id: PenId): number {
    return Math.round(pen(id).minutes * 60_000 * penSpeed(id, this.state.buildings[id]));
  }

  /** What a young one costs on the livestock market right now. */
  animalPrice(id: PenId): number {
    return Math.round(pen(id).price * swing(id, this.now()));
  }

  /** What the livestock market pays for this one right now. */
  animalWorth(id: PenId, a: Animal): number {
    return Math.round(pen(id).price * swing(id, this.now()) * worth(pen(id), a.meals));
  }

  buyAnimal(id: PenId): Result<{ price: number }> {
    if (!this.state.buildings[id]) return fail('Build the pen first');
    if (this.freePlaces(id) < 1) return fail('This pen is full');
    const price = this.animalPrice(id);
    if (this.state.coins < price) return fail('Not enough coins');
    this.state.coins -= price;
    const now = this.now();
    this.state.pens[id].animals.push(pen(id).feed ? { look: anyLook(), meals: 0 } : { look: anyLook(), meals: 0, from: now, done: now + this.penMs(id) });
    this.emit({ type: 'change' });
    this.did('animal', id);
    return { ok: true, price };
  }

  status(a: Animal): 'hungry' | 'busy' | 'ready' {
    return a.done === undefined ? 'hungry' : a.done > this.now() ? 'busy' : 'ready';
  }

  /** Crops that fit into the trough of a pen. */
  feedsOf(p: Pen): readonly string[] {
    return !p.feed ? [] : isFree(p.feed.id) ? FREE[p.feed.id].of : [p.feed.id];
  }

  /** Fills the trough: every hungry animal gets a meal, as far as the crop reaches. */
  feed(id: PenId, food: string): Result<{ fed: number }> {
    const p = pen(id);
    if (!p.feed || !this.feedsOf(p).includes(food)) return fail(`${p.animal === 'Sheep' ? 'Sheep do' : `A ${p.animal.toLowerCase()} does`} not eat this`);
    const hungry = this.state.pens[id].animals.filter((a) => this.status(a) === 'hungry');
    if (!hungry.length) return fail('Nobody is hungry');
    let fed = 0;
    for (const a of hungry) {
      if (this.amount(food) < p.feed.n) break;
      this.take(food, p.feed.n);
      this.meal(id, a);
      fed++;
    }
    if (!fed) return fail(`One meal is ${p.feed.n} ${nameOf(food)}`);
    this.learn('feed');
    this.emit({ type: 'change' });
    this.did('feed', id);
    return { ok: true, fed };
  }

  /** An animal has eaten, and starts with its next milk, eggs or wool. */
  private meal(id: PenId, a: Animal): void {
    a.meals++;
    a.from = this.now();
    a.done = a.from + this.penMs(id);
  }

  /** Bees bring a little more while flowers or fruit trees grow on the field. */
  get blossoms(): boolean {
    return this.state.tiles.some((t) => t && ['flower', 'tree'].includes(crop(t.crop).plant));
  }

  productOf(id: PenId): { id: string; n: number } {
    const { product } = pen(id);
    return id === 'hives' ? { ...product, n: product.n + +this.blossoms + (this.weather === 'heat' ? WARM : 0) } : product;
  }

  /** Takes the product of one animal. Afterwards it is hungry again, or it has found its next meal on the pasture. `extra` is what came from its hearts. */
  gather(id: PenId, i: number): Result<{ id: string; n: number; extra?: number }> {
    const p = pen(id), a = this.state.pens[id].animals[i];
    if (!a || this.status(a) !== 'ready') return fail('Not ready yet');
    const got = this.productOf(id), room = this.room('barn');
    if (room < got.n) return fail(FULL.barn);
    const more = got.n * LOVE * (a.love ?? 0), extra = Math.min(room - got.n, Math.floor(more) + +(this.random() < more % 1)), n = got.n + extra;
    store(this.state.barn, got.id, n);
    if (p.feed) {
      delete a.done;
      delete a.from;
      if (a.fed) this.meal(id, a);
      delete a.fed;
    } else {
      a.from = this.now();
      a.done = a.from + this.penMs(id);
    }
    this.state.counts.gathered++;
    this.learn(p.action);
    this.emit({ type: 'change' });
    this.did('gather', id);
    return { ok: true, id: got.id, n, ...(extra && { extra }) };
  }

  // ---- care

  /** A puppy waits on the farm until somebody takes it in. */
  get puppy(): boolean {
    return this.level >= DOG_AT && !this.state.dog;
  }

  /** Whether the dog is still small. */
  get isPup(): boolean {
    return this.state.counts.grazed < PUP;
  }

  get dogName(): string {
    return this.state.dog?.name ?? 'Your dog';
  }

  /** Takes the puppy in, or gives the dog another name or collar. */
  keepDog(name: string, collar: number): Result<{ first: boolean }> {
    if (this.level < DOG_AT) return fail(`Needs farm level ${DOG_AT}`);
    const first = !this.state.dog, clean = name.trim().slice(0, MAX_NAME);
    this.state.dog = { collar: Math.min(COLLARS - 1, Math.max(0, Math.floor(collar))), ...(clean && { name: clean }) };
    this.emit({ type: 'change' });
    this.did('dog');
    return { ok: true, first };
  }

  /** Half a heart more, for as long as there is room for it. */
  private love(a: Animal): boolean {
    if ((a.love ?? 0) >= MAX_LOVE) return false;
    a.love = (a.love ?? 0) + 1;
    return true;
  }

  /** Animals of a pen that were not out on the pasture today. */
  inside(id: GrazerId): readonly Animal[] {
    const today = dayAt(this.now());
    return this.state.pens[id].animals.filter((a) => a.out !== today);
  }

  /** An animal went through the gate to the pasture. It finds its next meal there. */
  graze(id: PenId, a: Animal): Result<{ loved: boolean }> {
    if (!isGrazerId(id)) return fail('They would rather stay at home');
    if (!this.state.dog) return fail('You have no dog yet');
    if (!this.inside(id).includes(a)) return fail('It was out today already');
    a.out = dayAt(this.now());
    if (this.status(a) === 'hungry') this.meal(id, a);
    else a.fed = true;
    const loved = this.love(a);
    this.state.counts.grazed++;
    this.emit({ type: 'change' });
    this.did('graze', id);
    return { ok: true, loved };
  }

  /** All `n` of a herd are out. The quicker, the more stars, and every star leaves some compost behind. */
  brought(id: GrazerId, n: number, seconds: number): { stars: number; compost: number } {
    const stars = herdStars(id, n, seconds);
    this.state.yard.compost += stars;
    if (stars > 2) this.state.counts.herds++;
    this.learn('herd');
    this.emit({ type: 'change' });
    this.did('herd', id);
    return { stars, compost: stars };
  }

  /** Whether somebody could brush an animal today. */
  isRuffled(id: PenId, a: Animal): boolean {
    return pen(id).feed !== undefined && a.groomed !== dayAt(this.now());
  }

  /** An animal shines after brushing, once every farm day. */
  groom(id: PenId, a: Animal): Result<{ loved: boolean }> {
    if (!this.state.pens[id].animals.includes(a)) return fail('It is not here anymore');
    if (!this.isRuffled(id, a)) return fail(pen(id).feed ? 'It shines already' : 'Better not');
    a.groomed = dayAt(this.now());
    const loved = this.love(a);
    this.state.counts.brushed++;
    this.learn('brush');
    this.emit({ type: 'change' });
    this.did('groom', id);
    return { ok: true, loved };
  }

  isGrown(id: PenId, a: Animal): boolean {
    return a.meals >= pen(id).grown;
  }

  rename(id: PenId, a: Animal, name: string): void {
    const clean = name.trim().slice(0, MAX_NAME);
    if (clean) a.name = clean;
    else delete a.name;
    if (this.state.pens[id].animals.includes(a)) this.emit({ type: 'change' });
  }

  sellAnimal(id: PenId, a: Animal): Result<{ coins: number }> {
    const { animals } = this.state.pens[id];
    if (!animals.includes(a)) return fail('It is not here anymore');
    const coins = this.animalWorth(id, a);
    animals.splice(animals.indexOf(a), 1);
    this.state.coins += coins;
    this.state.stats.earned += coins;
    this.emit({ type: 'change' });
    this.did('sell');
    return { ok: true, coins };
  }

  /** What the butcher makes of an animal at his present level, or at least at his first. */
  lootOf(id: PenId, stage = Math.max(1, this.state.buildings.butcher)): readonly { id: string; n: number }[] {
    return pen(id).loot.filter((l) => l.stage <= stage);
  }

  /** Why the butcher does not take an animal, if so. */
  butcherBlocker(id: PenId, a: Animal): string | undefined {
    if (!pen(id).loot.length) return 'Bees are not for the butcher';
    if (!this.state.buildings.butcher) return 'You have no butcher yet';
    if (!this.isGrown(id, a)) return 'Not fully grown yet';
    if (this.state.coins < pen(id).fee) return 'Not enough coins';
    return this.room('barn') < this.lootOf(id).reduce((sum, l) => sum + l.n, 0) ? FULL.barn : undefined;
  }

  butcher(id: PenId, a: Animal): Result<{ loot: readonly { id: string; n: number }[] }> {
    const { animals } = this.state.pens[id];
    if (!animals.includes(a)) return fail('It is not here anymore');
    const reason = this.butcherBlocker(id, a);
    if (reason) return fail(reason);
    const loot = this.lootOf(id);
    this.state.coins -= pen(id).fee;
    animals.splice(animals.indexOf(a), 1);
    for (const l of loot) store(this.state.barn, l.id, l.n);
    this.emit({ type: 'change' });
    this.did('butcher');
    return { ok: true, loot };
  }

  /** Why no young one can come right now, if so. */
  breedBlocker(id: PenId): string | undefined {
    const p = pen(id), herd = this.state.pens[id];
    if (!p.feed) return 'Bees do this on their own';
    if (this.level < BREEDING.farm) return `Needs farm level ${BREEDING.farm}`;
    if (herd.baby !== undefined) return 'A young one is on its way';
    if (herd.animals.filter((a) => this.isGrown(id, a)).length < 2) return 'Needs two grown animals';
    if (this.freePlaces(id) < 1) return 'This pen is full';
    return this.breedFeed(id) ? undefined : `Needs ${p.feed.n * BREEDING.meals} ${nameOf(p.feed.id)}`;
  }

  /** The crop there is enough of for breeding. */
  breedFeed(id: PenId): string | undefined {
    const p = pen(id);
    return this.feedsOf(p).find((f) => this.amount(f) >= p.feed!.n * BREEDING.meals);
  }

  breed(id: PenId): Result {
    const reason = this.breedBlocker(id);
    if (reason) return fail(reason);
    this.take(this.breedFeed(id)!, pen(id).feed!.n * BREEDING.meals);
    this.state.pens[id].baby = this.now() + BREEDING.minutes * 60_000;
    this.emit({ type: 'change' });
    this.did('breed', id);
    return { ok: true };
  }

  learn(action: Action): void {
    if (!this.state.learned.includes(action)) this.state.learned.push(action);
  }

  // ---- fish

  /** Waters the jetty leads to. */
  get waters(): readonly Water[] {
    return WATERS.filter((w) => this.reaches(w.id));
  }

  /** The lake below ground has to be found first. */
  reaches(w: WaterId): boolean {
    return this.state.buildings.jetty >= water(w).jetty && (w !== 'cave' || this.state.mine.lake === true);
  }

  /** Something takes the hook. That costs the bait, if there is any on it. */
  bite(w: WaterId, far: number, bait: boolean, random?: () => number): Result<{ id: string; grams: number; bait: boolean }> {
    if (!this.reaches(w)) return fail('Your jetty does not reach there yet');
    if (this.room('barn') < 1) return fail(FULL.barn);
    const used = bait && this.amount('bait') > 0, rod = this.metal('rod');
    if (used) this.take('bait', 1);
    const got = anyBite(w, hourAt(this.now()), this.state.buildings.jetty, far * (rod > 0 ? LONG_CAST : 1), used, random, this.season, (rod >= 4 ? 2 : 1) * (this.weather === 'fog' && w !== 'cave' ? FOGGY : 1) * (this.snackLeft('fish') ? SNACK.rare : 1));
    this.emit({ type: 'change' });
    this.did('bite');
    return { ok: true, ...got, bait: used };
  }

  /** A fish that was wound in goes to the barn and into the fish book. With a very good rod there are two on the line now and then. */
  land(id: string, grams: number): Result<{ first: boolean; record: boolean; n: number }> {
    if (this.room('barn') < 1) return fail(FULL.barn);
    const old = this.state.caught[id], n = Math.min(this.room('barn'), this.extra('rod', 1));
    store(this.state.barn, id, n);
    this.state.caught[id] = { n: (old?.n ?? 0) + n, best: Math.max(old?.best ?? 0, grams) };
    this.emit({ type: 'change' });
    this.did('land', id);
    return { ok: true, first: !old, record: old !== undefined && grams > old.best, n };
  }

  get trapsMax(): number {
    return TRAPS_AT[this.state.buildings.jetty];
  }

  setTrap(w: WaterId, x: number, y: number): Result<{ trap: Trap }> {
    if (!this.reaches(w)) return fail('Your jetty does not reach there yet');
    if (this.state.traps.length >= this.trapsMax) return fail(this.trapsMax ? 'All your traps are out' : 'Needs jetty 2');
    if (this.state.coins < TRAP_PRICE) return fail('Not enough coins');
    this.state.coins -= TRAP_PRICE;
    // Two traps never start at the same moment, so they never hold the same.
    let start = this.now();
    while (this.state.traps.some((t) => t.start === start)) start--;
    const trap: Trap = { water: w, x, y, start, done: start + TRAP_MS };
    this.state.traps.push(trap);
    this.learn('trap');
    this.emit({ type: 'change' });
    this.did('trap');
    return { ok: true, trap };
  }

  /** Pulls a trap up. It is worn out afterwards. */
  pullTrap(trap: Trap): Result<{ got: { id: string; n: number }[] }> {
    if (!this.state.traps.includes(trap)) return fail('It is not here anymore');
    if (trap.done > this.now()) return fail('Nothing in it yet');
    const got = trapCatch(trap.water, trap.start, this.state.buildings.jetty >= STRONG_TRAPS_AT);
    if (this.room('barn') < got.reduce((sum, g) => sum + g.n, 0)) return fail(FULL.barn);
    this.state.traps = this.state.traps.filter((t) => t !== trap);
    this.state.counts.traps++;
    for (const g of got) store(this.state.barn, g.id, g.n);
    this.emit({ type: 'change' });
    this.did('haul');
    return { ok: true, got };
  }

  get tankCount(): number {
    return TANKS_AT[this.state.buildings.jetty];
  }

  tankStatus(i: number): 'empty' | 'hungry' | 'busy' | 'ready' {
    const t = this.state.tanks[i];
    return !t ? 'empty' : t.done === undefined ? 'hungry' : t.done > this.now() ? 'busy' : 'ready';
  }

  /** Two of a kind move into a fish pond. Others that lived there leave for the wild. */
  stockTank(i: number, id: string): Result<{ tank: Tank }> {
    if (i < 0 || i >= this.tankCount) return fail('There is no pond here');
    if (!canBreed(id)) return fail(fish(id).water === 'cave' ? 'This one only lives below ground' : 'This one needs the open water');
    if (this.state.tanks[i]?.fish === id) return fail(`${fish(id).name} already lives here`);
    if (this.amount(id) < TANK.stock) return fail(`Needs ${TANK.stock} ${fish(id).name}`);
    this.take(id, TANK.stock);
    const tank: Tank = { fish: id };
    this.state.tanks[i] = tank;
    this.learn('stock');
    this.emit({ type: 'change' });
    this.did('stock');
    return { ok: true, tank };
  }

  /** Feeds every hungry pond, as far as the corn reaches. */
  feedTanks(): Result<{ fed: number }> {
    const hungry = this.state.tanks.slice(0, this.tankCount).filter((t): t is Tank => t !== null && t.done === undefined);
    if (!hungry.length) return fail('Nobody is hungry');
    let fed = 0;
    for (const t of hungry) {
      if (this.amount(TANK.feed.id) < TANK.feed.n) break;
      this.take(TANK.feed.id, TANK.feed.n);
      t.from = this.now();
      t.done = t.from + tankMs(fish(t.fish));
      fed++;
    }
    if (!fed) return fail(`One meal is ${TANK.feed.n} ${nameOf(TANK.feed.id)}`);
    this.learn('feed');
    this.emit({ type: 'change' });
    this.did('feed', 'tanks');
    return { ok: true, fed };
  }

  /** Nets the young ones. The two old ones stay. */
  net(i: number): Result<{ id: string; n: number }> {
    const t = this.state.tanks[i];
    if (!t || this.tankStatus(i) !== 'ready') return fail('Not ready yet');
    if (this.room('barn') < TANK.gives) return fail(FULL.barn);
    store(this.state.barn, t.fish, TANK.gives);
    this.state.counts.netted++;
    delete t.done;
    delete t.from;
    this.learn('net');
    this.emit({ type: 'change' });
    this.did('net');
    return { ok: true, id: t.fish, n: TANK.gives };
  }

  // ---- market

  /** How the season moves the price of a crop. */
  private seasonFactor(id: string, season = this.season): number {
    return season === undefined || !isCropId(id) || crop(id).seasons.includes(season) ? 1 : OFF_SEASON;
  }

  /** What a unit sells for when nobody has sold any lately. */
  fullPrice(id: string, season = this.season): number {
    return basePrice(id) * this.seasonFactor(id, season) * (isDishId(id) && this.state.buildings.market >= DISH_BONUS_AT ? DISH_BONUS : 1);
  }

  /** Units it takes to push a price all the way down. */
  private get glut(): number {
    return this.shelf * GLUT.shelves;
  }

  /** Units sold lately that still keep the price down. Dishes and small farms are spared. */
  private pressure(id: string): number {
    const s = this.season === undefined || isDishId(id) ? undefined : this.state.sold[id];
    return s ? Math.max(0, Math.min(s.n, this.glut) - ((this.now() - s.at) / GLUT.ms) * this.glut) : 0;
  }

  /** Part of the price that is missing because a lot was sold, from 0 to 0.3. */
  drop(id: string): number {
    return (this.pressure(id) / this.glut) * GLUT.drop;
  }

  /** What the next unit sells for. */
  priceOf(id: string): number {
    return Math.max(1, Math.round(this.fullPrice(id) * (1 - this.drop(id))));
  }

  /** What a number of units brings all together. Each one lowers the price of the next a little. */
  quote(id: string, n: number): number {
    const full = this.fullPrice(id), start = this.pressure(id);
    if (this.season === undefined || isDishId(id)) return n * Math.max(1, Math.round(full));
    let sum = 0;
    for (let k = 0; k < n; k++) sum += full * (1 - (Math.min(this.glut, start + k) / this.glut) * GLUT.drop);
    return Math.max(n ? 1 : 0, Math.round(sum));
  }

  /** Double the price in season, and dearer out of it. So buying always costs more than selling ever brings. */
  buyPriceOf(c: Crop): number {
    return Math.round(c.price * BUY_FACTOR * this.seasonFactor(c.id));
  }

  /** Units of each crop the market keeps when nobody buys. */
  get shelf(): number {
    return SUPPLY_AT[this.state.buildings.market];
  }

  private get restockMs(): number {
    return RESTOCK_MS / this.shelf;
  }

  /** Units the market has left of a crop. */
  supply(c: Crop): number {
    const b = this.state.bought[c.id];
    return b ? Math.min(this.shelf, Math.max(0, this.shelf - b.n + Math.floor((this.now() - b.at) / this.restockMs))) : this.shelf;
  }

  /** Time until the market gets another unit, 0 when the shelf is full. */
  nextDelivery(c: Crop): number {
    const b = this.state.bought[c.id];
    return b && this.supply(c) < this.shelf ? this.restockMs - ((this.now() - b.at) % this.restockMs) : 0;
  }

  buy(id: string, amount: number): Result<{ bought: number; coins: number }> {
    const c = crop(id);
    if (!this.isUnlocked(c)) return fail('The market does not sell this');
    const price = this.buyPriceOf(c);
    const n = Math.min(Math.floor(amount), this.supply(c), this.room('silo'), Math.floor(this.state.coins / price));
    if (!(n > 0)) return fail(this.room('silo') < 1 ? FULL.silo : this.supply(c) < 1 ? `No ${c.name} left` : 'Not enough coins');
    const old = this.state.bought[id];
    const back = old ? Math.floor((this.now() - old.at) / this.restockMs) : 0;
    this.state.bought[id] = old && back < old.n ? { n: old.n - back + n, at: old.at + back * this.restockMs } : { n, at: this.now() };
    this.state.coins -= n * price;
    store(this.state.silo, id, n);
    this.emit({ type: 'change' });
    this.did('buy');
    return { ok: true, bought: n, coins: n * price };
  }

  sell(id: string, amount: number): Result<{ sold: number; coins: number }> {
    const sold = Math.min(Math.floor(amount), this.amount(id));
    if (!(sold > 0)) return fail('Nothing to sell');
    const coins = this.quote(id, sold);
    if (this.season !== undefined && !isDishId(id)) this.state.sold[id] = { n: Math.min(this.glut, this.pressure(id) + sold), at: this.now() };
    this.take(id, sold);
    this.state.coins += coins;
    this.state.stats.earned += coins;
    this.emit({ type: 'change' });
    this.did('sell');
    return { ok: true, sold, coins };
  }

  // ---- orders

  /** Why an order cannot be delivered yet, if so. */
  orderBlocker(o: Order): string | undefined {
    const short = o.needs.find((k) => this.amountAny(k.id) < k.n);
    return short && `Not enough ${nameOf(short.id)}`;
  }

  /** Orders that could be delivered right now. */
  get ordersReady(): number {
    return this.state.orders.filter((o) => isOrder(o) && !this.orderBlocker(o)).length;
  }

  /** Hands everything over. The next order comes at once, and every tenth one brings a present. */
  deliver(i: number): Result<{ coins: number; present: boolean }> {
    const { state } = this, o = state.orders[i];
    if (!isOrder(o)) return fail('There is no order here');
    const reason = this.orderBlocker(o);
    if (reason) return fail(reason);
    for (const k of o.needs) this.takeAny(k.id, k.n);
    state.coins += o.coins;
    state.stats.earned += o.coins;
    state.delivered++;
    const present = state.delivered % PRESENT_EVERY === 0;
    if (present) state.presents++;
    state.orders[i] = newOrder(this, state.orders.filter(isOrder), this.random);
    this.emit({ type: 'change' });
    this.did('deliver');
    return { ok: true, coins: o.coins, present };
  }

  /** Sends an order away. Another one comes after a while. */
  swapOrder(i: number): Result {
    if (!isOrder(this.state.orders[i])) return fail('There is no order here');
    this.state.orders[i] = { until: this.now() + SWAP_MS };
    this.emit({ type: 'change' });
    this.did('send');
    return { ok: true };
  }

  /** A sapling, bait or bone meal, whatever the farm can use. */
  openPresent(): Result<{ id: 'sapling' | 'bait' | 'bone-meal'; n: number }> {
    const { state } = this;
    if (!state.presents) return fail('No present here');
    const gifts = [{ id: 'bone-meal', n: 6 } as const, ...(state.buildings.jetty ? [{ id: 'bait', n: 8 } as const] : []), ...(CROPS.some((c) => c.plant === 'tree' && this.isUnlocked(c)) ? [{ id: 'sapling', n: 1 } as const] : [])];
    const gift = gifts[Math.min(gifts.length - 1, Math.floor(this.random() * gifts.length))];
    if (gift.id === 'sapling') state.saplings++;
    else if (this.room('barn') < gift.n) return fail(FULL.barn);
    else store(state.barn, gift.id, gift.n);
    state.presents--;
    this.emit({ type: 'change' });
    this.did('present');
    return { ok: true, ...gift };
  }

  /** True when there is nothing to sow, nothing growing and no money for more. */
  get isStuck(): boolean {
    return this.stored('silo') + this.stored('barn') === 0 && this.state.coins < this.buyPriceOf(CROPS[0])
      && this.state.tiles.every((t) => !t) && Object.values(this.state.kitchen).every((k) => !k.jobs.length)
      && Object.values(this.state.pens).every((h) => !h.animals.length) && !this.state.traps.length;
  }

  /** The market helps out a player who has nothing left. */
  gift(): Result {
    if (!this.isStuck) return fail('You still have something to work with');
    store(this.state.silo, CROPS[0].id, GIFT);
    this.emit({ type: 'change' });
    this.did('present');
    return { ok: true };
  }

  // ---- land

  get plotsOwned(): number {
    return this.state.plots.filter(Boolean).length;
  }

  /** The one plot that can be bought next. */
  get nextPlot(): number | undefined {
    return this.plotsOwned < PLOTS_AT[this.level] ? PLOT_ORDER.find((p) => !this.state.plots[p]) : undefined;
  }

  get nextPlotPrice(): number {
    return plotPrice(this.plotsOwned);
  }

  buyPlot(): Result<{ plot: number; price: number }> {
    const plot = this.nextPlot;
    if (plot === undefined) return fail('Your farm has to grow first');
    const price = this.nextPlotPrice;
    if (this.state.coins < price) return fail('Not enough coins');
    this.state.coins -= price;
    this.state.plots[plot] = true;
    overgrown(plot).forEach((k, j) => { this.state.wild[plot * TILES_PER_PLOT + j] = k; });
    this.emit({ type: 'change' });
    this.did('plot');
    return { ok: true, plot, price };
  }

  /** The last swing: a stump, a rock or a bush is gone, and something of it is left. */
  clear(i: number): Result<{ kind: WildKind; id: MaterialId; n: number }> {
    const kind = this.state.wild[i];
    if (!kind) return fail('Nothing is in the way here');
    const { gives, n } = WILD[kind];
    this.state.wild[i] = null;
    this.state.yard[gives] += n;
    this.state.counts.cleared++;
    this.learn('clear');
    this.emit({ type: 'change' });
    this.did('clear', kind);
    return { ok: true, kind, id: gives, n };
  }

  // ---- field

  ownsTile(i: number): boolean {
    return ownsPlot(this.state, Math.floor(i / TILES_PER_PLOT));
  }

  /** 0 = just sown, 1 = ripe. */
  progress(t: Tile): number {
    return Math.min(1, Math.max(0, (this.now() - t.at) / growMs(crop(t.crop))));
  }

  msLeft(t: Tile): number {
    return Math.max(0, t.at + growMs(crop(t.crop)) - this.now());
  }

  isRipe(i: number): boolean {
    const t = this.state.tiles[i];
    return t !== null && this.progress(t) >= 1;
  }

  /** Puts one unit from the silo into the ground. Trees are bought as saplings instead. */
  sow(i: number, id: string): Result<{ rests: boolean }> {
    const c = crop(id);
    if (!this.ownsTile(i)) return fail('This land is not yours yet');
    if (this.state.wild[i]) return fail('Clear this away first');
    if (this.state.tiles[i]) return fail('Something is already growing here');
    if (!this.isUnlocked(c)) return fail(`${c.name} needs farm level ${c.level}`);
    if (!this.growsIn(Math.floor(i / TILES_PER_PLOT), c)) return fail(`${c.name} grows in ${seasonsText(c.seasons)}`);
    if (c.plant === 'tree') {
      if (this.state.saplings) this.state.saplings--;
      else if (this.state.coins < c.sapling) return fail('Not enough coins');
      else this.state.coins -= c.sapling;
    } else {
      if (!this.amount(id)) return fail(`No ${c.name} left`);
      this.take(id, 1);
    }
    const at = c.plant === 'tree' ? this.fruitFrom(i, c) : this.now();
    // Peas and soybeans do not need the good soil. It stays there for whatever comes after them.
    const rich = !LEGUMES.includes(id) && this.state.rich.includes(i);
    if (rich) this.state.rich = this.state.rich.filter((k) => k !== i);
    this.state.tiles[i] = { crop: id, at, ...(rich && { rich }) };
    this.state.stats.sown++;
    this.emit({ type: 'change' });
    this.did('sow');
    return { ok: true, rests: at > this.now() };
  }

  /** The seed drill: one kind on every empty tile of a plot, as far as the silo reaches. */
  sowPlot(plot: number, id: string): Result<{ tiles: number[] }> {
    if (!this.hasTool('drill') || crop(id).plant === 'tree') return fail('The seed drill cannot do this');
    const tiles: number[] = [];
    for (let i = plot * TILES_PER_PLOT; i < (plot + 1) * TILES_PER_PLOT; i++) {
      if (this.state.tiles[i] || this.state.wild[i]) continue;
      const r = this.sow(i, id);
      if (r.ok) tiles.push(i);
      else if (!tiles.length) return r;
    }
    return tiles.length ? { ok: true, tiles } : fail(this.state.wild.slice(plot * TILES_PER_PLOT, (plot + 1) * TILES_PER_PLOT).some(Boolean) ? 'Clear the land first' : 'Something is already growing here');
  }

  /** Takes one part off a ripe plant. The harvest counts once the last part is gone. */
  pick(i: number, part: number): Result<{ harvest?: Harvest }> {
    const t = this.state.tiles[i];
    if (!t || !this.isRipe(i)) return fail('Not ripe yet');
    if (this.giantAt(i)) return fail('This one takes an axe');
    const { parts, action } = HARVEST[crop(t.crop).plant];
    const bit = 1 << part;
    if (part < 0 || part >= parts || (t.picked ?? 0) & bit) return fail('Already taken');
    if (this.room('silo') < this.yieldAt(i)) return fail(FULL.silo);
    this.learn(action);
    this.did(action);
    const picked = (t.picked ?? 0) | bit;
    if (picked === (1 << parts) - 1) {
      const r = this.harvest(i);
      return r.ok ? { ok: true, harvest: r } : r;
    }
    t.picked = picked;
    this.emit({ type: 'change' });
    return { ok: true };
  }

  yieldAt(i: number): number {
    const t = this.state.tiles[i];
    return YIELD + (t?.meal ? BONE_MEAL : 0) + (t?.rich ? RICH_SOIL : 0);
  }

  /** What makes a plant bring more: compost first, because it costs nothing, then bone meal. */
  get fertilizer(): { id: 'compost' | 'bone-meal'; n: number } {
    const { compost } = this.state.yard;
    return compost ? { id: 'compost', n: compost } : { id: 'bone-meal', n: this.amount('bone-meal') };
  }

  /** Spreads compost or bone meal on a growing plant. Its next harvest brings one more. */
  fertilize(i: number): Result {
    const t = this.state.tiles[i], { id, n } = this.fertilizer, name = id === 'compost' ? 'Compost' : 'Bone meal';
    if (!t) return fail(`${name} goes on growing plants`);
    if (t.meal || this.isRipe(i)) return fail(t.meal ? 'It already has some' : 'It is ripe already');
    if (!n) return fail('No Bone Meal left');
    if (id === 'compost') this.state.yard.compost--;
    else {
      this.take(id, 1);
      this.state.counts.spread++;
    }
    t.meal = true;
    this.emit({ type: 'change' });
    this.did('meal');
    return { ok: true };
  }

  /** Which part of growing a plant is in, from 0 to 2. */
  phase(t: Tile): number {
    return Math.min(WATER.phases - 1, Math.floor(this.progress(t) * WATER.phases));
  }

  /** A weed next to a plant that still grows. It has to go before the plant can be watered. */
  hasWeed(i: number): boolean {
    const t = this.state.tiles[i];
    return t?.weed === true && this.progress(t) < 1;
  }

  /** Whether a plant would grow faster with some water. */
  isThirsty(i: number): boolean {
    const t = this.state.tiles[i];
    return !!t && !this.isResting(t) && this.progress(t) < 1 && !this.hasWeed(i) && !((t.wet ?? 0) & (1 << this.phase(t)));
  }

  /** One can of water for one plant. It saves a tenth of the time, once in every phase of growing. */
  water(i: number): Result {
    const t = this.state.tiles[i];
    if (!t || !this.isThirsty(i)) return fail('Nobody is thirsty here');
    if (!this.state.can) return fail('The can is empty');
    // The one of crystal never runs dry.
    if (this.metal('can') < 4) this.state.can--;
    t.wet = (t.wet ?? 0) | (1 << this.phase(t));
    t.at -= Math.round(growMs(crop(t.crop)) * WATER.saves * (1 + this.more('can')));
    this.state.counts.watered++;
    this.learn('water');
    this.emit({ type: 'change' });
    this.did('water');
    return { ok: true };
  }

  /** What one click waters: a plant, or everything on its piece of land with a gold can. */
  waterFrom(i: number): readonly number[] {
    const plot = Math.floor(i / TILES_PER_PLOT) * TILES_PER_PLOT;
    return this.metal('can') < 3 ? [i] : Array.from({ length: TILES_PER_PLOT }, (_, k) => plot + k);
  }

  /** How much water the can holds. */
  get canHolds(): number {
    return WATER.can * CAN_FIELDS[this.metal('can')];
  }

  fillCan(): Result {
    if (this.state.can >= this.canHolds) return fail('The can is full');
    this.state.can = this.canHolds;
    this.learn('fill');
    this.emit({ type: 'change' });
    this.did('fill');
    return { ok: true };
  }

  /** Pulls a weed. It turns into compost. */
  weed(i: number): Result {
    if (!this.hasWeed(i)) return fail('There is no weed here');
    delete this.state.tiles[i]!.weed;
    this.state.yard.compost++;
    this.state.counts.weeded++;
    this.learn('weed');
    this.emit({ type: 'change' });
    this.did('weed');
    return { ok: true };
  }

  /** Lets weeds come up between young plants outside. A bigger farm has more of them, but never more than pieces of land. */
  private settleWeeds(): void {
    const { state } = this, now = this.now();
    if (state.weedAt > now) return;
    const gap = WEED_MS / Math.sqrt(this.plotsOwned), young: Tile[] = [];
    let room = this.plotsOwned;
    state.tiles.forEach((t, i) => {
      if (!t || isGlassPlot(Math.floor(i / TILES_PER_PLOT)) || this.isResting(t)) return;
      if (this.hasWeed(i)) room--;
      else if (this.progress(t) < 0.7) young.push(t);
    });
    for (let n = Math.min(room, 1 + Math.floor((now - state.weedAt) / gap)); n > 0 && young.length; n--) young.splice(Math.floor(this.random() * young.length), 1)[0].weed = true;
    state.weedAt = now + gap;
    this.emit({ type: 'change' });
  }

  /** Harvests a whole tile at once. */
  harvest(i: number): Result<Harvest> {
    const t = this.state.tiles[i];
    if (!t) return fail('Nothing grows here');
    if (!this.isRipe(i)) return fail('Not ripe yet');
    if (this.giantAt(i)) return fail('This one takes an axe');
    const amount = this.yieldAt(i);
    if (this.room('silo') < amount) return fail(FULL.silo);
    const c = crop(t.crop);
    store(this.state.silo, c.id, amount);
    this.state.tiles[i] = c.plant === 'tree' ? { crop: c.id, at: this.fruitFrom(i, c), regrow: true } : null;
    if (LEGUMES.includes(c.id)) this.state.rich = [...new Set([...this.state.rich, i])];
    this.state.stats.harvested++;
    if (!this.state.grown.includes(c.id)) this.state.grown.push(c.id);
    this.emit({ type: 'change' });
    this.did('harvest', c.id);
    return { ok: true, crop: c, amount };
  }

  /** Clears a tile. Nothing comes back. */
  uproot(i: number): Result {
    if (!this.state.tiles[i]) return fail('Nothing to dig up here');
    if (this.giantAt(i)) return fail('This one takes an axe');
    this.state.tiles[i] = null;
    this.emit({ type: 'change' });
    this.did('uproot');
    return { ok: true };
  }

  /** The giant pumpkin a tile is part of, if there is one. */
  giantAt(i: number): { tiles: readonly number[]; kg: number } | undefined {
    const { tiles } = this.state, first = Math.floor(i / TILES_PER_PLOT) * TILES_PER_PLOT;
    if (tiles[i]?.crop !== GIANT.crop) return undefined;
    for (const block of GIANT_TILES) {
      const four = block.map((k) => first + k), all = four.flatMap((k) => (tiles[k]?.crop === GIANT.crop && this.isRipe(k) ? [tiles[k]] : []));
      const giant = all.length === four.length ? giantOf(all.map((t) => t.at), all.filter((t) => t.meal).length) : undefined;
      if (giant) return four.includes(i) ? { tiles: four, ...giant } : undefined;
    }
    return undefined;
  }

  /** Strokes of the axe a giant pumpkin takes. A good axe needs fewer. */
  get giantHits(): number {
    return GIANT.hits - this.metal('axe');
  }

  /** The axe is through. There is more in a giant pumpkin than in four small ones. */
  openGiant(i: number): Result<{ amount: number; kg: number; record: boolean }> {
    const giant = this.giantAt(i), { state } = this, { counts } = state;
    if (!giant) return fail('There is no giant pumpkin here');
    const { tiles, kg } = giant, amount = GIANT.more * tiles.reduce((n, k) => n + this.yieldAt(k), 0), record = kg > counts.heaviest;
    if (this.room('silo') < amount) return fail(FULL.silo);
    store(state.silo, GIANT.crop, amount);
    for (const k of tiles) state.tiles[k] = null;
    state.stats.harvested += tiles.length;
    if (!state.grown.includes(GIANT.crop)) state.grown.push(GIANT.crop);
    counts.giants++;
    counts.heaviest = Math.max(counts.heaviest, kg);
    this.learn('giant');
    this.emit({ type: 'change' });
    this.did('giant');
    return { ok: true, amount, kg, record };
  }

  // ---- crows

  /** They come by day, one after the other, and sit down where something grows. */
  private settleCrow(): void {
    const { state } = this, { crow } = state, now = this.now();
    const plots = crow || (state.crowAt <= now && this.level >= CROW.farm && !isDark(hourAt(now)))
      ? state.plots.flatMap((own, p) => (own && state.tiles.slice(p * TILES_PER_PLOT, (p + 1) * TILES_PER_PLOT).some(Boolean) ? [p] : [])) : [];
    if (crow) {
      if (crow.until <= now || !plots.includes(crow.plot)) this.shooCrow();
    } else if (plots.length) {
      state.crow = { plot: plots[Math.floor(this.random() * plots.length)], until: now + CROW.stay };
      this.emit({ type: 'change' });
    }
  }

  /** Tiles where the crow can sit, if there is one: next to a plant, if possible not on a giant pumpkin. */
  get perches(): number[] {
    const { crow, tiles } = this.state, first = (crow?.plot ?? 0) * TILES_PER_PLOT, all = crow ? Array.from({ length: TILES_PER_PLOT }, (_, k) => first + k).filter((i) => tiles[i]) : [], free = all.filter((i) => !this.giantAt(i));
    return free.length ? free : all;
  }

  /** The crow has had enough and flies away. Another one comes later. */
  shooCrow(): void {
    if (!this.state.crow) return;
    delete this.state.crow;
    this.state.crowAt = this.now() + CROW.every * (0.6 + 0.8 * this.random());
    this.emit({ type: 'change' });
  }

  /** Somebody was quick enough. A crow leaves some feathers, or something shiny. */
  catchCrow(): Result<{ feathers: number; gems: number }> {
    if (!this.state.crow) return fail('It is gone');
    if (this.room('barn') < CROW.feathers) return fail(FULL.barn);
    const shiny = this.random() < CROW.shiny, got = { feathers: shiny ? 0 : CROW.feathers, gems: shiny ? CROW.gems : 0 };
    if (got.feathers) store(this.state.barn, 'feathers', got.feathers);
    this.state.gems += got.gems;
    this.state.counts.crows++;
    this.learn('crow');
    this.shooCrow();
    this.did('crow');
    return { ok: true, ...got };
  }

  /** How many plants became ripe between the last save and now. */
  ripenedSince(then: number): number {
    return this.state.tiles.filter((t) => {
      if (!t) return false;
      const ripeAt = t.at + growMs(crop(t.crop));
      return ripeAt > then && ripeAt <= this.now();
    }).length;
  }
}
