import { BREEDING, DOG_AT, LOVE, MAX_NAME, PENS, SWING_MS, ageOf, isGrazerId, isPenId, pen, penSpeed, sizeOf, type GrazerId, type PenId } from '../core/animals';
import { BUILDERS, BUILDING_NAMES, CHEST_COLS, DISH_BONUS, DISH_BONUS_AT, FASTER, FORECAST_AT, HELPER_AT, ORDERS_AT, ORDERS_FARM, PLACES, PLOTS_AT, PLOT_COUNT, PRESENT_EVERY, SWAP_MS, TILES_PER_PLOT, STORE_AT, SUPPLY_AT, UPGRADES, isGlassPlot, type BuildingId, type SiteJob } from '../core/balance';
import { CROPS, crop, growMs, type Crop } from '../core/crops';
import { FISH, HOURS_TEXT, LEGENDS_AT, isFishId, STRONG_TRAPS_AT, TANK, TANKS_AT, TRAPS_AT, TRAP_MS, TRAP_PRICE, WATERS, canBreed, fish, isWaterId, water, weightText, type WaterId } from '../core/fish';
import { FORAGE, WILD_FOOD, isWildFood } from '../core/forage';
import type { Built, ChestId, Game } from '../core/game';
import { dayAt, hourAt } from '../core/clock';
import { METALS } from '../core/gear';
import { GOALS, GOAL_GROUPS, goal, type Goal, type GoalGroup } from '../core/goals';
import { HARVEST, TOOLS } from '../core/harvest';
import { Sound, type Channel } from '../audio/sound';
import type { Scene } from '../audio/nature';
import { CHEATS } from '../core/dev';
import { CUSTOMERS, hasBoard } from '../core/orders';
import { ALL_YEAR, SEASONS, SEASONS_AT, SEASON_MS, type Season } from '../core/seasons';
import { DISHES, STATIONS, basePrice, isDishId, isFree, levelOf, nameOf, recipe, snacksOf, type StationId } from '../core/recipes';
import { freshState, type AutoSave, fromText, toText } from '../core/save';
import { BENCHES, CRAFTS, WATER, WOODS, WOODS_AT, bench, isMaterialId, material, wood, type BenchId, type MaterialId, type WoodId } from '../core/materials';
import { FINDS, MINE, QUARRY, metres, mineRows } from '../core/rock';
import { isOrder, type Animal, type Tile, type Trap } from '../core/state';
import { CROW } from '../core/surprise';
import { weather, type WeatherId } from '../core/weather';
import { animalImage } from '../art/animals';
import { buildingImage } from '../art/buildings';
import { cursorImage } from '../art/cursors';
import { dogFace, dogImage } from '../art/dog';
import { FISH_PIC, fishImage } from '../art/fish';
import { wildImage } from '../art/forage';
import { trapImage } from '../art/water';
import { forgeImage } from '../art/forge';
import { bookIcon, bristleIcon, checkIcon, clockIcon, coinIcon, cropIcon, dropIcon, findImage, gearIcon, gemIcon, hammerIcon, hatIcon, heartIcon, itemIcon, jobIcon, landIcon, lanternIcon, menuIcon, noteIcon, placeIcon, presentIcon, seasonIcon, shovelIcon, speakerIcon, starIcon, toolPicture, weatherIcon, whistleIcon, type ToolPicture } from '../art/icons';
import { kilnImage } from '../art/kiln';
import { dishIcon, stationImage } from '../art/kitchen';
import { personImage } from '../art/people';
import { mineImage, quarryImage } from '../art/rock';
import { roomImage, type RoomId } from '../art/rooms';
import { crowImage, giantImage } from '../art/surprise';
import { woodsImage } from '../art/woods';
import { crateImage } from '../art/workshop';
import { TOUCH, hinted, duration, h, icon, num } from './dom';
import { HOW, howTo, type HowGroup } from './howto';
import { Kitchen, starRow } from './kitchen';
import { Lunch, lunchFacts } from './lunch';
import { Care } from './care';
import { Yard } from './yard';

/** The name of a good or of a material. */
const itemName = (id: string): string => (isMaterialId(id) ? material(id).name : nameOf(id));
/** "2 Eggs". Most goods are counted like the market does it, without a plural. */
const units = (n: number, id: string): string => `${n} ${nameOf(id)}${n > 1 && (id === 'egg' || id === 'truffle') ? 's' : ''}`;

/** The drill sows a whole plot with one click. */
export type Tool = { type: 'seed'; id: string } | { type: 'shovel' } | { type: 'meal' };
/** A building site where somebody lends a hand. */
export type SiteId = `site-${BuildingId}`;
/** What is dug out: a wall in the daylight, and a shaft below ground. */
export type PitId = 'quarry' | 'mine';
/** Places for work that is done by hand. */
export type CraftId = WoodId | BenchId | PitId | SiteId | 'pasture';
const isWoodId = (v: unknown): v is WoodId => WOODS.some((w) => w.id === v), isBenchId = (v: unknown): v is BenchId => BENCHES.some((b) => b.id === v), isPitId = (v: unknown): v is PitId => v === 'quarry' || v === 'mine';
const isSiteId = (v: unknown): v is SiteId => typeof v === 'string' && v.startsWith('site-');
export const isCraftId = (v: unknown): v is CraftId => isWoodId(v) || isBenchId(v) || isPitId(v) || isSiteId(v) || v === 'pasture';
/** Where the player stands: over the farm, in one plot of the field, in a pen, at the water, at the fish ponds, or somewhere to work by hand. */
export type View = number | PenId | WaterId | CraftId | 'tanks' | null;
export type Child = Node | string | false | null | undefined;
type Point = { x: number; y: number };
export type Guide = Point & { kind: 'tap' | 'hold' | 'pull' | 'sow'; via?: Point; to?: Point };
type MarketTab = 'buy' | 'sell' | 'animals' | 'orders' | 'upgrade';
/** Shelves of the market, so a full barn still fits on the screen. */
type Shelf = 'crops' | 'farm' | 'wild' | 'fish' | 'parts' | 'dishes' | 'yard';
const SHELVES: readonly (readonly [Shelf, string])[] = [['crops', 'Crops'], ['farm', 'Farm'], ['wild', 'Woods'], ['fish', 'Fish'], ['parts', 'Kitchen'], ['dishes', 'Dishes'], ['yard', 'Material']];
/** Four rows of cards. More than that get pages, so nothing has to scroll. */
const PER_PAGE = 44;
const shelfOf = (id: string): Shelf => (isMaterialId(id) ? 'yard' : isDishId(id) ? (recipe(id).part ? 'parts' : 'dishes') : isFishId(id) ? 'fish' : isWildFood(id) ? 'wild' : CROPS.some((c) => c.id === id) ? 'crops' : 'farm');
/** Rows that can be pushed sideways on a small screen. */
const STRIPS = '.tabs, .stations, .recipes, .pantry, .goods';
/** A phone on its side: there is no height to give away. */
const LOW = window.matchMedia('(max-height: 520px)');
/** Wide enough for tabs next to the title, and not high enough to give them a row of their own in the kitchen. */
const FLAT = window.matchMedia('(min-width: 700px) and (max-height: 860px)');
const JOBS: Record<SiteJob, string> = { stones: 'Stones', beams: 'Beams', boards: 'Boards', roof: 'Roof', paint: 'Paint', lantern: 'Lantern' };
type BookPage = 'howto' | 'sky' | 'goals' | 'crops' | 'animals' | 'fish' | 'dishes' | 'material' | 'tools' | 'finds';

/** Heads-up display, seed bar, messages and dialogs. All plain DOM on top of the canvas. */
export class Ui {
  tool: Tool = { type: 'seed', id: CROPS[0].id };
  private drillOn = false;
  /** Set by the field: called while a seed is dragged out of the bar. */
  onSeedDrag: (x: number, y: number) => void = () => {};
  /** Set by pens and waters: called while something is dragged out of the bar, and once more when it is let go. The keyboard has no place, so it gives -1. */
  onDrag: (x: number, y: number, what: string, drop: boolean) => void = () => {};
  /** Set at start: changes between the farm, a plot of the field and a pen. */
  onView: (view: View) => void = () => {};
  /** Set at start: switches between the real farm and the test farm. */
  saves!: Pick<AutoSave, 'account' | 'switchTo'>;

  /** Everything that can be heard. */
  readonly sound = new Sound(() => this.scene());
  readonly gem = gemIcon();
  private gems = h('b');
  private gemChip = h('button', { className: 'chip gem-chip', title: 'Achievements (T)', onclick: () => this.openBook('goals') }, icon(this.gem, 20), this.gems);
  /** What is left in the silo or the barn, whichever this place needs. */
  private store = h('button', { className: 'chip store', hidden: true, onclick: () => this.openBuilding(this.storeOf ?? 'silo') });
  private storeKey = '';
  private goalGroup: GoalGroup = 'field';
  /** The room that is open, for what is heard in there. */
  private room: RoomId | undefined;
  private coins = h('b');
  private purse = h('div', { className: 'chip' });
  private clock = h('span');
  private header: HTMLElement;
  private seeds = h('div', { className: 'seeds', hidden: true, role: 'toolbar', aria: { label: 'Seeds and tools' } });
  private toasts = h('div', { className: 'toasts', role: 'status' });
  private tip = h('div', { className: 'tip', hidden: true });
  private hand = h('div', { className: 'hand', hidden: true, aria: { hidden: 'true' } });
  private handKey = '';
  private dialog = h('dialog');
  private back = h('button', { hidden: true, className: 'home', onclick: () => this.leave(), aria: { label: 'Back to the farm' } }, '‹', h('span', {}, 'Farm'));
  /** Only changes when somebody goes somewhere else. */
  view: View = null;
  /** Leads to places of the same kind: other clearings, other benches, further down. */
  private signs = h('nav', { className: 'signs', hidden: true, aria: { label: 'Signs' } });
  /** The last place of each kind, for the way back there. */
  private last: { wood: WoodId; bench: BenchId; pit: PitId } = { wood: 'birch', bench: 'saw', pit: 'quarry' };
  /** Leads to the other waters. */
  private post = h('nav', { className: 'post', hidden: true, aria: { label: 'Signpost' } });
  private water: WaterId = 'pond';
  private baitOn = true;
  private bookFish = FISH[0].id;
  /** The bar at the bottom of a pen, and at the water. */
  private penBar = h('div', { className: 'seeds', hidden: true });
  private penKey = '';
  private dev = h('div', { className: 'dev', hidden: true });
  private redraw: (() => void) | undefined;
  /** Parts of the open dialog that change with the clock. */
  live: (() => void)[] = [];
  private seedsKey = '';
  private tipKey = '';
  private coin = coinIcon();
  private time = clockIcon();
  private seasonSign = h('span', { className: 'sign-of' }, icon(clockIcon(), 24));
  private seasonChip = h('button', { className: 'chip when', onclick: () => { if (this.game.season === undefined) this.toast(`Seasons begin at farm level ${SEASONS_AT}`); else this.openBook('sky'); } }, this.seasonSign, this.clock);
  private seasonKey = '';
  private marketTab: MarketTab = 'buy';
  private yardPick: MaterialId = 'plank';
  private shelf: Shelf = 'crops';
  private shelfPage = 0;
  private calendar: Season = 0;
  /** Big cards waiting for their turn. */
  private news: HTMLElement[] = [];
  private marketPen: PenId = 'coop';
  private shopTab: 'animals' | 'workshop' | 'upgrade' = 'animals';
  private bookPen: PenId = 'coop';
  private workshop: Kitchen;
  private marketPick: string = CROPS[0].id;
  private page: BookPage = 'howto';
  private how: HowGroup = 'field';
  private bookPick: string = CROPS[0].id;
  private dishPick: string = DISHES[0].id;
  private houseTab: 'cook' | 'upgrade' = 'cook';
  private kitchen: Kitchen;
  /** Everything about material, tools and the mine. */
  readonly yard: Yard;
  /** Everything about the dog, the pasture and hearts. */
  readonly care: Care;
  /** Something to eat on the way. */
  readonly lunch: Lunch;

  constructor(private game: Game, root: HTMLElement, private saveNow: () => void) {
    this.purse.append(icon(this.coin, 20), this.coins);
    this.kitchen = new Kitchen(game, this, 'farmhouse');
    this.workshop = new Kitchen(game, this, 'butcher');
    this.yard = new Yard(game, this);
    this.care = new Care(game, this);
    this.lunch = new Lunch(game, this);
    this.header = h('header', {},
      this.back,
      h('div', { className: 'money' }, this.purse, this.gemChip),
      this.store,
      this.signs,
      h('span', { className: 'grow' }),
      this.seasonChip,
      h('button', { className: 'chip bookish', onclick: () => this.openBook(), title: 'Farm Book (H)', aria: { label: 'Farm Book' } }, icon(bookIcon(), 26)),
      h('button', { className: 'chip', onclick: () => this.openMenu(), title: 'Menu', aria: { label: 'Menu' } }, icon(menuIcon(), 24)));
    document.documentElement.classList.toggle('touch', TOUCH);
    root.append(this.header,
      this.dev, this.toasts, this.tip, this.seeds, this.penBar, this.post, this.hand, this.dialog);

    this.dialog.addEventListener('close', () => {
      if (this.dialog.open) return; // opened again before the event arrived
      this.redraw = undefined;
      this.live = [];
      this.room = undefined;
      this.sound.play('shut');
      root.append(this.toasts, ...this.dialog.querySelectorAll('.built'));
      const { shut } = this;
      this.shut = undefined;
      shut?.();
    });
    // Escape first puts down what is in the hands.
    this.dialog.addEventListener('cancel', (e) => { if (this.atWork) { e.preventDefault(); this.atWork.stop(); } });
    this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.dialog.close(); });
    for (const bar of [this.seeds, this.penBar]) bar.addEventListener('wheel', (e) => { bar.scrollLeft += e.deltaY || e.deltaX; e.preventDefault(); }, { passive: false });
    this.seeds.addEventListener('pointerdown', (e) => this.dragSeed(e));
    this.penBar.addEventListener('pointerdown', (e) => this.dragFeed(e));
    window.addEventListener('keydown', (e) => this.onKey(e));

    // Every button can be heard. What it does has a sound of its own.
    root.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('button')) this.sound.play('tap'); }, { capture: true });
    this.listenBack();

    game.on((e) => {
      if (e.type === 'did') return this.sound.did(e.act, e.id);
      this.update();
      if (e.type === 'built') this.showBuilt(e);
      else if (e.type === 'season') this.showSeason(e.season, e.first);
      else if (e.type === 'goals') this.showGoals(e.ids);
    });
    window.setInterval(() => {
      game.settle();
      this.live.forEach((fn) => fn());
      this.updateSeason();
      this.updatePenBar();
      if (game.state.crate.length && this.view === null && !this.dialog.open && !this.news.length) this.showCrate();
    }, 500);
    this.update();
  }

  /** What there is to hear right now. */
  private scene(): Scene {
    const { game, view } = this, inside = this.inside;
    return {
      spot: this.room === 'farmhouse' ? 'kitchen' : view === null ? 'farm' : view === 'pasture' ? this.care.herd ?? 'farm' : typeof view === 'number' ? (inside ? 'glass' : 'field') : isWoodId(view) ? 'woods' : view === 'saw' || view === 'quarry' || isSiteId(view) ? 'farm' : view,
      hour: hourAt(game.now()),
      season: game.season ?? 0,
      herd: isPenId(view) ? game.state.pens[view].animals.length : view === 'pasture' && this.care.herd ? game.state.pens[this.care.herd].animals.length : 0,
      weather: game.weather,
      crow: game.perches.length > 0,
    };
  }

  get busy(): boolean {
    return this.dialog.open;
  }

  /** Where a dish is being made by hand. */
  private get atWork(): Kitchen | undefined {
    return [this.kitchen, this.workshop].find((k) => k.work);
  }

  /** Whether a click sows a whole plot right now. */
  get drill(): boolean {
    return this.drillOn && this.game.hasTool('drill') && this.tool.type === 'seed' && crop(this.tool.id).plant !== 'tree';
  }

  // ---- views

  enterField(plot: number): void {
    this.go(plot);
  }

  enterWater(id: WaterId | 'tanks'): void {
    if (id !== 'tanks') this.water = id;
    this.go(id);
  }

  /** One of the clearings, the one from last time if nobody says which. */
  enterWoods(id = this.last.wood): void {
    if (this.open(wood(id).level)) this.go(this.last.wood = id);
  }

  enterWorkshop(id = this.last.bench): void {
    if (this.open(bench(id).level)) this.go(this.last.bench = id);
  }

  enterPit(id = this.last.pit): void {
    if (this.open((id === 'mine' ? MINE : QUARRY).level)) this.go(this.last.pit = id);
  }

  /** Out to the pasture, with one herd or with the next one that has not been there today. */
  enterPasture(id?: GrazerId): void {
    if (!this.open(DOG_AT)) return;
    if (this.game.puppy) return this.care.openDog();
    this.care.choose(id);
    this.go('pasture');
  }

  private open(level: number): boolean {
    if (this.game.level < level) this.toast(`Needs farm level ${level}`);
    return this.game.level >= level;
  }

  /** To lend a hand where something is being built. */
  enterSite(id: BuildingId): void {
    if (this.game.buildOf(id)) this.go(`site-${id}`);
  }

  /** Whether there is bait on the hook. */
  get hasBait(): boolean {
    return this.baitOn && this.game.amount('bait') > 0;
  }

  enterPen(id: PenId): void {
    this.go(id);
  }

  leave(): void {
    this.go(null);
  }

  private go(view: View): void {
    if (this.dialog.open) this.dialog.close();
    if (view !== this.view) this.sound.play('step');
    this.view = view;
    this.back.hidden = view === null;
    this.seeds.hidden = typeof view !== 'number';
    this.penBar.hidden = typeof view !== 'string';
    this.post.hidden = this.signs.hidden = true;
    this.penKey = this.signKey = '';
    this.penBar.scrollLeft = 0;
    if (view !== null) this.arm();
    // The bars come first, the picture fits between them.
    this.update();
    this.onView(view);
    this.later?.();
    this.later = undefined;
  }

  /** On a phone the back button closes what is open, instead of leaving the game. */
  private armed = false;

  private arm(): void {
    if (!TOUCH || this.armed) return;
    this.armed = true;
    history.pushState({ inside: true }, '');
  }

  private listenBack(): void {
    if (!TOUCH) return;
    window.addEventListener('popstate', () => {
      this.armed = false;
      if (this.atWork) this.atWork.stop();
      else if (this.dialog.open) this.dialog.close();
      else if (this.view !== null) this.leave();
      if (this.view !== null || this.dialog.open) this.arm();
    });
  }

  /** Drags feed, traps or fish from the bar to where they belong. */
  private dragFeed(e: PointerEvent): void {
    this.slide(this.penBar, e);
    const from = (e.target as HTMLElement).closest<HTMLElement>('[data-feed]'), id = from?.dataset.feed;
    if (!id || e.button !== 0) return;
    e.preventDefault();
    const { hint = '' } = from.dataset, touch = e.pointerType === 'touch';
    const ghost = h('div', { className: 'ghost', hidden: true }, icon(id === 'trap' ? trapImage() : itemIcon(id), 44));
    this.penBar.after(ghost);
    const move = (m: PointerEvent): void => {
      if (m.pointerId !== e.pointerId) return;
      // A finger first pushes the bar sideways. It has the thing once it leaves the bar.
      const near = touch ? m.clientY > this.penBar.getBoundingClientRect().top : Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6;
      // The bar may be drawn again while something is in the hand. It keeps the finger, not the button.
      if (ghost.hidden && !near && touch) this.penBar.setPointerCapture(e.pointerId);
      if (!near) ghost.hidden = false;
      ghost.style.left = `${m.clientX}px`;
      ghost.style.top = `${m.clientY}px`;
      this.onDrag(m.clientX, m.clientY, id, false);
    };
    const end = (m: PointerEvent): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (ghost.hidden) { if (m.type === 'pointerup') this.toast(hint); }
      else this.onDrag(m.clientX, m.clientY, id, m.type === 'pointerup');
      ghost.remove();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  /** Pushes a bar sideways with a finger. The browser would take a slanted move out of the bar for scrolling, too. */
  private slide(bar: HTMLElement, e: PointerEvent): void {
    cancelAnimationFrame(this.gliding);
    if (e.pointerType !== 'touch') return;
    let x = e.clientX, at = e.timeStamp, speed = 0, on = false;
    const move = (m: PointerEvent): void => {
      if (m.pointerId !== e.pointerId || m.clientY < bar.getBoundingClientRect().top) return;
      const dx = m.clientX - x;
      if (!on && Math.abs(dx) < 8) return;
      if (on) {
        bar.scrollLeft -= dx;
        speed = 0.6 * speed + (0.4 * dx) / Math.max(8, m.timeStamp - at);
      }
      on = true;
      x = m.clientX;
      at = m.timeStamp;
    };
    const end = (m: PointerEvent): void => {
      if (m.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (m.timeStamp - at > 80) return;
      let last = performance.now();
      const glide = (now: number): void => {
        const ms = now - last;
        last = now;
        bar.scrollLeft -= speed * ms;
        speed *= Math.exp(-ms / 260);
        if (Math.abs(speed) > 0.03) this.gliding = requestAnimationFrame(glide);
      };
      this.gliding = requestAnimationFrame(glide);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  private gliding = 0;

  /** Press a seed and drag it over the field to sow, all in one go. */
  private dragSeed(e: PointerEvent): void {
    this.slide(this.seeds, e);
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-tool]')?.dataset.tool;
    if (!id || e.button !== 0) return;
    e.preventDefault();
    // The click that follows picks these two.
    if (id === 'shovel' || id === 'drill' || id === 'meal') return;
    // A finger may only want to scroll the bar. It has the seed once it leaves the bar.
    const touch = e.pointerType === 'touch';
    let taken = !touch;
    if (taken) this.pick(id);
    const ghost = h('div', { className: 'ghost', hidden: true }, icon(cropIcon(crop(id)), 40));
    this.seeds.after(ghost);
    const move = (m: PointerEvent): void => {
      const { top } = this.seeds.getBoundingClientRect();
      if (m.pointerId !== e.pointerId) return;
      ghost.hidden = m.clientY > top;
      if (!ghost.hidden && !taken) {
        taken = true;
        this.seeds.setPointerCapture(e.pointerId);
        this.pick(id);
      }
      ghost.style.left = `${m.clientX}px`;
      ghost.style.top = `${m.clientY}px`;
      if (!ghost.hidden) this.onSeedDrag(m.clientX, m.clientY);
    };
    const end = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      ghost.remove();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  // ---- heads-up display

  private update(): void {
    const { game } = this;
    this.coins.textContent = num(game.state.coins);
    this.gems.textContent = num(game.state.gems);
    this.gemChip.classList.toggle('due', game.claims.length > 0);
    this.gemChip.setAttribute('aria-label', `${game.state.gems} gems, achievements${game.claims.length ? `, ${game.claims.length} to collect` : ''}`);
    this.updateStore();
    this.updateSeason();
    this.updateSeeds();
    this.updatePenBar();
    this.redraw?.();
  }

  /** A field needs the silo, animals and fish the barn. On the farm both buildings are in sight. */
  private get storeOf(): 'silo' | 'barn' | undefined {
    return this.view === null || isCraftId(this.view) ? undefined : typeof this.view === 'number' ? 'silo' : 'barn';
  }

  private updateStore(): void {
    const { game, storeOf: id } = this;
    this.store.hidden = !id;
    if (!id) return;
    const have = game.stored(id), max = game.capacity(id), key = `${id}${have}/${max}`;
    if (key === this.storeKey) return;
    this.storeKey = key;
    this.store.title = BUILDING_NAMES[id];
    this.store.setAttribute('aria-label', `${BUILDING_NAMES[id]}, ${num(have)} of ${num(max)}`);
    this.store.classList.toggle('full', game.isFull(id));
    this.store.replaceChildren(icon(buildingImage(id, 1), 26), h('b', {}, `${num(have)}/${num(max)}`), this.meter(have / max));
  }

  /** How much of the screen the bars at the top and the bottom take, in CSS pixels, and how wide the one at the bottom is. */
  get space(): { top: number; bottom: number; bar: number } {
    const field = typeof this.view === 'number', bar = field ? this.seeds : this.penBar;
    const { top, width } = bar.getBoundingClientRect(), high = window.innerHeight - top;
    // Upright, the arrows to the next field stand in a row above the bar, and signs in one below the header.
    return { top: this.signs.hidden ? this.header.offsetHeight : Math.max(this.header.offsetHeight, this.signs.getBoundingClientRect().bottom + 4), bottom: high + 6 + (field && window.innerWidth < 520 ? 50 : 0), bar: width };
  }

  /** Whether signs stand in the middle at the top. */
  get signed(): boolean {
    return !this.signs.hidden;
  }

  private updateSeason(): void {
    const { season, seasonLeft, weather: sky } = this.game;
    const key = season === undefined ? '' : `${season}${sky}${Math.ceil(seasonLeft / 60_000)}`;
    if (key === this.seasonKey) return;
    this.seasonKey = key;
    if (season === undefined) return this.seasonSign.replaceChildren(icon(clockIcon(), 24));
    this.seasonChip.title = `${SEASONS[season]}, ${weather(sky).name.toLowerCase()}. ${SEASONS[(season + 1) % 4]} in ${duration(Math.ceil(seasonLeft / 60_000) * 60_000)}`;
    // A sunny day is nothing to talk about.
    this.seasonSign.replaceChildren(icon(seasonIcon(season), 24), ...(sky === 'sun' ? [] : [icon(weatherIcon(sky), 20)]));
  }

  /** What can be sown right now: goods from the silo, and trees. */
  private get sowable(): Crop[] {
    const { game, tool } = this;
    const list = CROPS.filter((c) => game.isUnlocked(c) && (c.plant === 'tree' || game.amount(c.id) > 0 || (tool.type === 'seed' && tool.id === c.id)));
    // What grows here right now comes first.
    return [...list.filter((c) => this.growsHere(c)), ...list.filter((c) => !this.growsHere(c))];
  }

  private get inside(): boolean {
    return typeof this.view === 'number' && isGlassPlot(this.view);
  }

  private growsHere(c: Crop): boolean {
    return this.inside || this.game.inSeason(c);
  }

  private updateSeeds(): void {
    const { game } = this;
    const list = this.sowable, meal = game.fertilizer;
    const key = `${game.season}${+this.inside}${game.state.saplings}${game.state.buildings.greenhouse}${this.tool.type === 'seed' ? this.tool.id : '-'}${this.tool.type}${meal.id}${meal.n}${game.hasTool('drill') ? +this.drillOn : ''}|${list.map((c) => `${c.id}${+this.growsHere(c)}${c.sapling ? +(game.state.coins >= c.sapling) : game.amount(c.id)}`).join()}`;
    if (key === this.seedsKey) return;
    this.seedsKey = key;
    const scroll = this.seeds.scrollLeft;
    const focus = (document.activeElement as HTMLElement | null)?.dataset.tool;
    const slot = (id: string, name: string, img: string, sub: Node | string, on: boolean, poor = false): HTMLButtonElement => {
      const b = h('button', { className: poor ? 'slot poor' : 'slot', onclick: () => this.pick(id), aria: { pressed: String(on) } }, icon(img), h('span', {}, name), h('small', {}, sub));
      b.dataset.tool = id;
      return b;
    };
    this.seeds.replaceChildren(
      ...(this.inside ? [h('button', { className: 'slot', onclick: () => this.openGreenhouse() }, icon(this.house('greenhouse'), 34), h('span', {}, 'Upgrade'), h('small', {}, `Level ${game.state.buildings.greenhouse}`))] : []),
      slot('shovel', 'Shovel', shovelIcon(), '', this.tool.type === 'shovel'),
      ...(game.hasTool('drill') ? [slot('drill', 'Seed Drill', cursorImage('drill'), this.drillOn ? 'On' : 'Off', this.drillOn)] : []),
      ...(meal.n || this.tool.type === 'meal' ? [slot('meal', itemName(meal.id), itemIcon(meal.id), num(meal.n), this.tool.type === 'meal', !meal.n)] : []),
      ...list.map((c) => {
        const on = this.tool.type === 'seed' && this.tool.id === c.id;
        const free = game.state.saplings > 0;
        const b = c.sapling ? slot(c.id, c.name, cropIcon(c), free ? 'Free' : this.price(c.sapling, 12), on, !free && game.state.coins < c.sapling) : slot(c.id, c.name, cropIcon(c), num(game.amount(c.id)), on, !game.amount(c.id));
        if (!this.growsHere(c)) {
          b.classList.add('off');
          b.title = c.sapling ? `Rests until ${this.nextSeason(c)}` : `Grows again in ${this.nextSeason(c)}`;
          b.append(icon(seasonIcon(this.seasonAfter(c)), 16));
        }
        return b;
      }),
      h('button', { className: 'slot', onclick: () => { this.marketTab = 'buy'; this.shelf = 'crops'; this.openBuilding('market'); } }, icon(buildingImage('market', 1), 34), h('span', {}, 'Buy'), h('small', {}, '')));
    this.seeds.scrollLeft = scroll;
    if (focus) this.seeds.querySelector<HTMLElement>(`[data-tool="${focus}"]`)?.focus();
  }

  /** The season in which a crop grows outside again. */
  private seasonAfter(c: Crop): Season {
    const now = this.game.season ?? 0;
    return ALL_YEAR.map((k) => ((now + 1 + k) % 4) as Season).find((k) => c.seasons.includes(k)) ?? now;
  }

  private nextSeason(c: Crop): string {
    return SEASONS[this.seasonAfter(c)].toLowerCase();
  }

  /** Four small pictures, faded where nothing happens. */
  private seasonRow(list: readonly Season[]): HTMLElement {
    return h('span', { className: 'year', title: list.map((k) => SEASONS[k]).join(', '), role: 'img', aria: { label: list.map((k) => SEASONS[k]).join(', ') } }, ...ALL_YEAR.map((k) => {
      const i = icon(seasonIcon(k), 24);
      i.classList.toggle('faded', !list.includes(k));
      return i;
    }));
  }

  /** Draws the bar again, but only when something in it has changed. */
  private fill(key: string, slots: () => Node[]): void {
    if (key === this.penKey) return this.ticks.forEach((t) => t());
    this.penKey = key;
    this.ticks = [];
    const focus = (document.activeElement as HTMLElement | null)?.dataset.bar;
    this.penBar.replaceChildren(...slots());
    if (focus) this.penBar.querySelector<HTMLElement>(`[data-bar="${focus}"]`)?.focus();
  }

  /** The bar at the bottom of a pen, of the water, and of everywhere else but the field. */
  updatePenBar(): void {
    const { game, view: id } = this;
    if (isCraftId(id)) return this.updateCraftBar(id);
    if (id === 'tanks' || isWaterId(id)) return this.updateFishBar(id);
    if (typeof id !== 'string') return;
    const p = pen(id), { feed } = p;
    const all = game.feedsOf(p), have = all.filter((f) => game.amount(f) > 0);
    const foods = have.length ? have : all.slice(0, 1);
    const free = game.freePlaces(id), price = game.animalPrice(id), herd = game.state.pens[id].animals.length;
    // How many could go out to the pasture today.
    const out = isGrazerId(id) && herd && game.level >= DOG_AT ? game.inside(id).length : undefined;
    const { slot } = this;
    // Feed on the left, then a new animal and the stable.
    this.fill([id, game.state.buildings[id], herd, free, price, +(game.state.coins >= price), out, game.state.dog?.collar, ...foods.map((f) => f + game.amount(f))].join(), () => [
      ...foods.map((f, i) => {
        const b = this.dragSlot(i ? `feed${i}` : 'feed', f, cropIcon(crop(f)), nameOf(f), num(game.amount(f)), 'Drag it into the trough', game.amount(f) < feed!.n);
        b.title = `One meal is ${feed!.n} ${nameOf(f)}`;
        return b;
      }),
      ...(feed ? [slot('buy', buildingImage('market', 1), 'Buy feed', '', () => this.shop(have[0] ?? all[0]))] : []),
      slot('animal', animalImage(id, 'young'), p.animal, free ? this.price(price, 12) : 'Full', () => this.openLivestock(id), free > 0 && game.state.coins < price),
      ...(out === undefined ? [] : [slot('pasture', dogFace(game.state.dog?.collar, game.isPup), 'Pasture', out ? `${out} inside` : this.barText(() => `in ${this.care.tomorrow()}`), () => this.enterPasture(id as GrazerId))]),
      slot('stable', this.house(id), 'Upgrade', `${herd}/${game.places(id)}`, () => this.openPen(id))]);
  }

  slot = (k: string, img: string, name: string, sub: Node | string, go: () => void, poor = false): HTMLButtonElement => {
    const b = h('button', { className: poor ? 'slot poor' : 'slot', onclick: go }, icon(img, 34), h('span', {}, name), h('small', {}, sub));
    b.dataset.bar = k;
    return b;
  };

  /** A button that is dragged by mouse. The keyboard clicks it. */
  private dragSlot(k: string, what: string, img: string, name: string, sub: Node | string, hint: string, poor = false): HTMLButtonElement {
    const b = this.slot(k, img, name, sub, () => {}, poor);
    b.dataset.feed = what;
    b.dataset.hint = hint;
    b.onclick = (e) => { if (!e.detail) this.onDrag(-1, -1, what, true); };
    return b;
  }

  /** A building of this farm, in the colour somebody has painted it. */
  house = (id: BuildingId, level = this.game.state.buildings[id]): string => buildingImage(id, level, this.game.state.paint[id]);

  /** Texts in the bar that go on by themselves. A button that is drawn again would lose the click it is just getting. */
  private ticks: (() => void)[] = [];
  barText(text: () => string): Text {
    const node = document.createTextNode(text());
    this.ticks.push(() => { const t = text(); if (node.data !== t) node.data = t; });
    return node;
  }

  /** The steps of a building site, and how long the builders would still need. */
  private updateSiteBar(id: BuildingId): void {
    const { game } = this, step = game.nextStep(id), work = game.handWork(id);
    if (!step || !work) {
      // Done, whoever finished it.
      this.penBar.lastElementChild?.classList.contains('job-step') || this.penBar.lastElementChild?.remove();
      this.penBar.querySelectorAll('.job-step:not(.done)').forEach((b) => { b.className = 'slot info job-step done'; b.removeAttribute('aria-current'); (b.firstChild as HTMLImageElement).src = checkIcon(); });
      return;
    }
    this.fill([id, step.level, work.next].join(), () => [...game.jobsOf(id).map((job, i) => {
      const done = i < work.next, b = h('span', { className: `slot info job-step${done ? ' done' : i === work.next ? ' now' : ''}` }, icon(done ? checkIcon() : jobIcon(job), 34), h('span', {}, job === 'lantern' ? `${i + 1}` : JOBS[job]));
      if (i === work.next) b.setAttribute('aria-current', 'step');
      return b;
    }), h('span', { className: 'slot info', title: 'What the builders still need for the rest' }, icon(this.time, 34), h('span', {}, 'Builders'), h('small', {}, this.barText(() => duration(Math.max(0, (game.buildOf(id)?.done ?? 0) - game.now())))))]);
  }

  private updateCraftBar(view: CraftId): void {
    if (isSiteId(view)) return this.updateSiteBar(view.slice(5) as BuildingId);
    const { game } = this, { key, slots } = view === 'pasture' ? this.care.bar() : this.yard.bar(view);
    this.fill(key, slots);
    if (view === 'pasture') return;
    this.updateSigns(isWoodId(view) ? game.woods.map((w) => [w.id, w.name, () => this.enterWoods(w.id)] as const)
      : isBenchId(view) ? BENCHES.filter((b) => game.hasBench(b.id)).map((b) => [b.id, b.name, () => this.enterWorkshop(b.id)] as const)
        : [['quarry', 'Quarry', () => this.enterPit('quarry')], ...(game.hasMine ? [['mine', 'Mine', () => this.enterPit('mine')] as const] : []), ...(game.reaches('cave') ? [['cave', 'Cave Lake', () => this.enterWater('cave')] as const] : [])]);
  }

  private signKey = '';
  /** One sign for every place, unless there is only one. */
  private updateSigns(list: readonly (readonly [id: View & string, name: string, go: () => void])[]): void {
    const key = [this.view, ...list.map(([id]) => id)].join();
    if (key === this.signKey) return;
    this.signKey = key;
    this.signs.hidden = list.length < 2;
    this.signs.replaceChildren(...list.map(([id, name, go]) => {
      const b = h('button', { className: 'sign', onclick: () => { if (id !== this.view) go(); } }, name);
      if (id === this.view) b.setAttribute('aria-current', 'true');
      return b;
    }));
  }

  /** At the water: bait, traps and the rod. At the fish ponds: corn, and fish that could move in. */
  private updateFishBar(view: WaterId | 'tanks'): void {
    const { game, slot } = this, { jetty } = game.state.buildings, { rod } = game.state.gear;
    const bait = game.amount('bait'), corn = game.amount(TANK.feed.id), out = game.state.traps.length, max = game.trapsMax;
    const pairs = view === 'tanks' ? game.contents('barn').filter((id) => canBreed(id)) : [];
    const poor = game.state.coins < TRAP_PRICE;
    this.fill([view, jetty, bait, +this.baitOn, corn, out, +poor, game.level, rod.metal, rod.stars, this.lunch.key('fish'), ...pairs.map((id) => id + game.amount(id))].join(), () => {
      const upgrade = slot('jetty', this.house('jetty'), 'Upgrade', `Level ${jetty}`, () => this.openJetty());
      if (view === 'tanks') {
        const meal = this.dragSlot('feed', TANK.feed.id, itemIcon(TANK.feed.id), nameOf(TANK.feed.id), num(corn), 'Drag it into a pond', corn < TANK.feed.n);
        meal.title = `One meal is ${TANK.feed.n} ${nameOf(TANK.feed.id)}`;
        return [meal,
          slot('buy', buildingImage('market', 1), 'Buy feed', '', () => this.shop(TANK.feed.id)),
          upgrade,
          ...pairs.map((id, i) => this.dragSlot(i ? `fish${i}` : 'fish', id, itemIcon(id), nameOf(id), num(game.amount(id)), `Drag ${TANK.stock} of them into a pond`, game.amount(id) < TANK.stock))];
      }
      const hook = slot('bait', itemIcon('bait'), 'Bait', num(bait), () => {
        if (!game.amount('bait')) return this.toast('Tie some at the Bait Bench of the butcher');
        this.baitOn = !this.baitOn;
        this.updatePenBar();
      }, !bait);
      hook.setAttribute('aria-pressed', String(this.hasBait));
      const trap = this.dragSlot('trap', 'trap', trapImage(), `Trap ${max - out}/${max}`, this.price(TRAP_PRICE, 12), out < max ? 'Drag it into the water' : 'All your traps are out', poor || out >= max);
      return [...(bait || game.level >= levelOf('bait') ? [hook] : []), ...(max ? [trap] : []), ...this.yard.toolSlots('rod'), ...this.lunch.slot('fish'), view === 'cave' ? slot('mine', mineImage(), 'Mine', '', () => this.enterPit('mine')) : upgrade];
    });
    const places = [...game.waters.map((w) => [w.id, w.name] as const), ...(game.tankCount ? [['tanks', 'Fish Ponds'] as const] : [])], key = [view, ...places.map(([id]) => id)].join();
    if (key === this.signKey) return;
    this.signKey = key;
    this.post.hidden = places.length < 2;
    this.post.replaceChildren(...places.map(([id, name]) => {
      const b = h('button', { className: 'sign', onclick: () => { if (id !== this.view) this.enterWater(id); } }, name);
      if (id === view) b.setAttribute('aria-current', 'true');
      return b;
    }));
  }

  /** Middle of a button in the bar of a pen or a water. */
  barPoint(key: 'feed' | 'animal' | 'trap' | 'fish'): Point | undefined {
    const b = this.penBar.querySelector(`[data-bar=${key}]:not(.poor)`)?.getBoundingClientRect();
    return b && { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }

  price(n: number, size = 16): HTMLElement {
    return h('span', { className: 'price' }, icon(this.coin, size), num(n));
  }

  pick(id: string): void {
    if (id === 'drill') {
      this.drillOn = !this.drillOn;
      if (this.drillOn && this.tool.type !== 'seed') this.tool = { type: 'seed', id: CROPS[0].id };
      return this.updateSeeds();
    }
    this.tool = id === 'shovel' ? { type: 'shovel' } : id === 'meal' ? { type: 'meal' } : { type: 'seed', id };
    this.updateSeeds();
    this.seeds.querySelector('[aria-pressed=true]:not([data-tool=drill])')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  private onKey(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || this.busy) return;
    const key = e.key.toLowerCase();
    if (key === 'm') this.openBuilding('market');
    else if (key === 'i') this.openBuilding('silo');
    else if (key === 'b') this.openBuilding('barn');
    else if (key === 'o') this.openBuilding('oak');
    else if (key === 'f') this.openBuilding('farmhouse');
    else if (key === 'j') this.openBuilding('jetty');
    else if (key === 'g') this.openBuilding('greenhouse');
    // W, A, S and D push the farm around.
    else if (key === 'l') this.enterWoods();
    else if (key === 'p') this.enterWorkshop();
    else if (key === 'q') this.enterPit();
    else if (key === 'k') this.enterPasture();
    else if (key === 'r') this.openOrders();
    else if (key === 'h') this.openBook();
    else if (key === 't') this.openBook('goals');
    else if (key === 'n') this.mute();
    else if (typeof this.view !== 'number') return;
    else if (key === '0') this.pick('shovel');
    else if (key === 'e' && this.game.hasTool('drill')) this.pick('drill');
    else if (/^[1-9]$/.test(key)) {
      const c = this.sowable[+key - 1];
      if (c) this.pick(c.id);
    }
  }

  setClock(text: string): void {
    if (this.clock.textContent !== text) this.clock.textContent = text;
  }

  // ---- short messages

  /** `heard` is true when something else already sounds for it. */
  toast(text: string, tone: 'info' | 'good' = 'info', heard = false): void {
    if ([...this.toasts.children].some((t) => t.textContent === text)) return;
    const t = h('div', { className: `toast ${tone}` }, text);
    if (tone === 'info' && !heard) this.sound.play('no', 0.4);
    // An open dialog covers everything else, so messages have to move into it.
    (this.dialog.open ? this.dialog : this.dialog.parentElement!).append(this.toasts);
    this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstChild!.remove();
    setTimeout(() => t.remove(), tone === 'good' ? 6000 : 3000);
  }

  /** A little "+2" that rises from a point on the screen. */
  float(x: number, y: number, img: string, text: string): void {
    const f = h('div', { className: 'float', style: `left:${x}px;top:${y}px`, aria: { hidden: 'true' } }, icon(img, 20), text);
    this.hand.before(f);
    const half = f.offsetWidth / 2 + 6;
    f.style.left = `${Math.max(half, Math.min(window.innerWidth - half, x))}px`;
    setTimeout(() => f.remove(), 900);
  }

  /** Coins that fly from a button into the purse. */
  private flyCoins(a: DOMRect, coins: number, img = this.coin, to: HTMLElement = this.purse): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const b = to.getBoundingClientRect();
    const n = Math.min(10, Math.max(3, Math.round(Math.log2(coins + 1))));
    for (let i = 0; i < n; i++) {
      const c = icon(img, 24);
      c.className = 'px coin';
      this.dialog.append(c);
      const x = a.left + a.width / 2, y = a.top;
      c.animate([
        { transform: `translate(${x}px, ${y}px)` },
        { transform: `translate(${x + (i - n / 2) * 16}px, ${y - 40 - (i % 3) * 16}px)`, offset: 0.35, easing: 'ease-in' },
        { transform: `translate(${b.left + 12}px, ${b.top + 10}px)` },
      ], { duration: 520 + i * 45, easing: 'ease-out', fill: 'both' }).onfinish = () => c.remove();
    }
  }

  /** Farms that are older than some of the material find a crate of it, next to what is new. Whoever gets planks has never seen the woods. */
  private showCrate(): void {
    const { game } = this, bill = game.state.crate, { level } = game;
    let open = false;
    const all: readonly (readonly [boolean, () => string, string])[] = [
      ...(bill.some((m) => m.id === 'plank') ? [[true, woodsImage, 'Woods'], [true, () => toolPicture('saw'), 'Saw'], [true, () => toolPicture('can'), 'Watering'], [true, () => toolPicture('hammer'), 'Build it yourself']] as const : []),
      [level >= QUARRY.level, quarryImage, 'Quarry'], [level >= bench('kiln').level, kilnImage, 'Kiln'], [level >= MINE.level, mineImage, 'Mine'], [level >= bench('forge').level, forgeImage, 'Forge'], [level >= METALS[1].level, () => gearIcon('axe', 1), 'Better tools'],
    ];
    const news = all.filter(([on]) => on).map(([, img, name]) => h('span', { className: 'gain' }, icon(img(), 34), h('small', {}, name)));
    this.show(() => 'New on your farm', () => {
      const lift = (): void => { open = true; game.openCrate(); this.redraw?.(); };
      const box = this.button('crate', icon(crateImage(open), 0), () => { if (open) this.dialog.close(); else lift(); }, false, open ? 'crate open' : 'crate');
      box.setAttribute('aria-label', open ? 'Close' : 'Open the crate');
      return [
        h('div', { className: 'gains news' }, ...news),
        box,
        h('div', { className: 'row between foot' },
          h('div', { className: 'row' }, ...(open ? bill.map((m) => h('span', { className: 'cost' }, icon(itemIcon(m.id), 26), `+${num(m.n)} ${material(m.id).name}`)) : [])),
          this.button('crate-go', open ? 'Thank you' : 'Open it', () => { if (open) this.dialog.close(); else lift(); }, false, 'ways')),
      ];
    }, undefined, () => {
      // Nobody leaves the crate behind.
      const left = game.openCrate();
      if (left.ok) this.toast(left.bill.map((m) => `+${num(m.n)} ${itemName(m.id)}`).join(', '), 'good');
    });
    this.narrow();
  }

  /** Presents what an upgrade brought. */
  private showBuilt({ id, level, back }: Built): void {
    const box = h('div', { className: 'built', role: 'status' }, icon(this.house(id, level), 0), h('h2', {}, `${BUILDING_NAMES[id]} ${level}`), h('div', { className: 'gains' }, ...this.gains(id, level, true)),
      back.length > 0 && h('div', { className: 'row left-over' }, 'Left over', ...back.map((m) => h('span', { className: 'cost' }, icon(itemIcon(m.id), 26), `+${num(m.n)}`))));
    box.querySelector('img')!.removeAttribute('width');
    box.querySelector('img')!.removeAttribute('height');
    // Whoever built it sees it from close by first. The card comes on the way out.
    if (this.view === `site-${id}`) this.later = () => this.present(box, 5000);
    else this.present(box, 5000, 'built');
  }

  /** What the new season brings. The first one ever also says what seasons are. */
  private showSeason(season: Season, first: boolean): void {
    const { game } = this;
    const all = CROPS.filter((c) => game.isUnlocked(c) && c.seasons.includes(season) && c.seasons.length < 4), list = all.slice(-10);
    const trees = game.state.tiles.some((t, i) => t && !isGlassPlot(Math.floor(i / TILES_PER_PLOT)) && crop(t.crop).plant === 'tree' && crop(t.crop).seasons.includes(season));
    this.present(h('div', { className: 'built season', role: 'status' }, icon(seasonIcon(season), 60), h('h2', {}, first ? 'The seasons begin' : SEASONS[season]),
      first && h('p', {}, `It is spring. Every season lasts ${duration(SEASON_MS)}, and most crops grow outside only in some of them.`),
      h('div', { className: 'gains' }, ...list.map((c) => h('span', { className: 'gain' }, icon(cropIcon(c), 34), h('small', {}, c.name)))),
      trees && h('p', {}, 'Some of your trees bear fruit again.')), first ? 9000 : 6000, 'season');
  }

  private goalImage(k: Goal): string {
    const [kind, id, level] = k.icon.split(':');
    if (kind === 'building') return id === 'woods' ? woodsImage() : buildingImage(id as BuildingId, Number(level ?? 3));
    if (kind === 'tool') return toolPicture(id as ToolPicture, Number(level ?? 0));
    if (kind === 'find') return findImage(id);
    if (kind === 'lantern') return lanternIcon();
    if (kind === 'animal') return animalImage(id as PenId);
    if (kind === 'fish') return fishImage(id);
    if (kind === 'weather') return weatherIcon(id as WeatherId);
    if (kind === 'station') return stationImage(id as StationId, true);
    const signs: Record<string, () => string> = { dog: () => dogFace(this.game.state.dog?.collar, this.game.isPup), whistle: whistleIcon, brush: bristleIcon, heart: heartIcon, crow: crowImage, giant: giantImage, land: landIcon, hat: hatIcon, book: bookIcon, star: starIcon, clock: () => this.time, trap: trapImage, coin: () => this.coin, note: noteIcon, present: presentIcon, season: () => seasonIcon(2) };
    return (signs[kind] ?? (() => itemIcon(kind)))();
  }

  /** Tells what was reached. An old farm that reaches many at once hears about it once. */
  private showGoals(ids: string[]): void {
    const list = ids.map(goal), gems = list.reduce((n, k) => n + k.gems, 0);
    this.goalGroup = list[0].group;
    this.present(h('div', { className: 'built goal', role: 'status' }, ...list.slice(0, 5).map((k) => icon(this.goalImage(k), 44)),
      h('div', {}, h('small', {}, list.length > 1 ? 'Achievements' : 'Achievement'), h('h2', {}, list.length > 1 ? `${list.length} at once` : list[0].name)),
      h('span', { className: 'cost' }, icon(this.gem, 24), num(gems))), 3500, 'goal');
  }

  /** What to tell once the building site is left. */
  private later: (() => void) | undefined;

  /** Shows a big card. When one is up already, the next waits for its turn. A catch is looked at first, and nothing gets in the way of busy hands. */
  present(box: HTMLElement, ms: number, heard?: 'built' | 'season' | 'goal'): void {
    const next = (): void => {
      const card = this.news[0];
      if (!card) return;
      if (this.card?.isConnected || this.atWork) { setTimeout(next, 300); return; }
      (this.dialog.open ? this.dialog : this.dialog.parentElement!).append(card);
      // A lot of news on a small screen: everything a bit closer together.
      void Promise.all([...card.querySelectorAll('img')].map((img) => img.decode().catch(() => {}))).then(() => card.classList.toggle('tight', card.offsetTop + card.offsetHeight > window.innerHeight - 8));
      if (card.dataset.heard) this.sound.play(card.dataset.heard as NonNullable<typeof heard>);
      setTimeout(() => { card.remove(); this.news.shift(); next(); }, Number(card.dataset.ms));
    };
    box.dataset.ms = String(ms);
    if (heard) box.dataset.heard = heard;
    this.news.push(box);
    if (this.news.length === 1) next();
  }

  private card: HTMLElement | undefined;

  /** What was just caught. A very good rod brings two at once now and then. */
  showCatch(id: string, grams: number, first: boolean, record: boolean, n = 1): void {
    const img = h('img', { src: fishImage(id), alt: '', width: FISH_PIC.w * 3, height: FISH_PIC.h * 3, className: 'px', draggable: false });
    this.showCard(img, n > 1 ? `${n} ${fish(id).name}` : fish(id).name, h('b', {}, weightText(grams)), (first || record) && h('span', { className: 'news' }, first ? 'New in your Farm Book' : 'New record'));
    if (fish(id).rarity === 'legendary') this.sound.play('rare');
  }

  /** A giant pumpkin was opened. */
  showGiant(kg: number, record: boolean): void {
    this.showCard(h('img', { src: giantImage(), alt: '', width: 140, height: 132, className: 'px', draggable: false }), 'Giant pumpkin', h('b', {}, `${kg} kg`), record && h('span', { className: 'news' }, 'New record'));
  }

  /** A card about something that turned up. Goes away by itself, or with the next one. */
  showCard(img: HTMLElement, name: string, ...more: Child[]): void {
    this.clearCatch();
    const card = h('div', { className: 'built catch', role: 'status' }, img, h('h2', {}, name), ...more);
    this.card = card;
    this.hand.before(card);
    setTimeout(() => card.remove(), 4500);
  }

  clearCatch(): void {
    this.card?.remove();
    this.card = undefined;
  }

  // ---- next to the mouse

  private openTip(x: number, y: number, key: string, body: () => Child[]): void {
    if (key !== this.tipKey) {
      this.tipKey = key;
      this.tip.replaceChildren(...body().filter((c): c is Node | string => !!c));
    }
    this.tip.hidden = false;
    this.tip.style.left = `${Math.min(x + 18, window.innerWidth - this.tip.offsetWidth - 8)}px`;
    this.tip.style.top = `${Math.max(8, y - this.tip.offsetHeight - 12)}px`;
  }

  private meter(part: number): HTMLElement {
    return h('div', { className: 'xp' }, h('i', { style: `width:${Math.min(100, part * 100)}%` }));
  }

  /** How far a plant is, and which phases of growing had water. */
  showPlantTip(x: number, y: number, t: Tile): void {
    const { game } = this, c = crop(t.crop), text = duration(game.msLeft(t)), wet = t.wet ?? 0;
    if (game.isResting(t)) return this.openTip(x, y, `${c.id}rests${text}`, () => [h('div', { className: 'grows' }, icon(cropIcon(c), 24), icon(seasonIcon(this.seasonAfter(c)), 20), h('span', {}, `Rests until ${this.nextSeason(c)}`))]);
    this.openTip(x, y, `${c.id}${text}${wet}`, () => [h('div', { className: 'grows' }, icon(cropIcon(c), 24), this.meter(game.progress(t)), h('b', {}, text),
      h('span', { className: 'drops' }, ...Array.from({ length: WATER.phases }, (_, k) => icon(dropIcon(!!(wet & (1 << k))), 14))))]);
  }

  /** All plants of a plot at a glance, the next ripe ones first. */
  showPlotTip(x: number, y: number, tiles: number[]): void {
    const { game } = this;
    const groups = new Map<string, { c: Crop; n: number; left: number; progress: number }>();
    for (const i of tiles) {
      const t = game.state.tiles[i];
      if (!t) continue;
      const left = game.msLeft(t);
      const key = left ? `${t.crop}${Math.round(left / 5000)}` : t.crop;
      const g = groups.get(key);
      if (g) g.n++;
      else groups.set(key, { c: crop(t.crop), n: 1, left, progress: game.progress(t) });
    }
    if (!groups.size) return this.hideTip();
    const list = [...groups.values()].sort((a, b) => a.left - b.left);
    this.openTip(x, y, list.map((g) => `${g.c.id}${g.n}${duration(g.left)}`).join(), () =>
      list.map((g) => h('div', { className: 'grows' }, icon(cropIcon(g.c), 24), h('span', {}, `×${g.n}`), this.meter(g.progress), h('b', {}, g.left ? duration(g.left) : 'Ripe'))));
  }

  /** Who it is, how old, and how long it still takes. */
  showAnimalTip(x: number, y: number, id: PenId, a: Animal): void {
    const { game } = this, p = pen(id);
    const status = game.status(a), left = status === 'busy' ? duration(a.done! - game.now()) : status === 'ready' ? 'Ready' : 'Hungry';
    this.openTip(x, y, `${id}${a.name}${a.meals}${left}${p.grown ? '' : a.from}${a.love}${game.isRuffled(id, a)}`, () => [
      h('b', {}, a.name ?? p.animal),
      h('div', { className: 'grows' }, icon(itemIcon(p.product.id), 24), status === 'busy' && this.meter((game.now() - a.from!) / (a.done! - a.from!)), h('b', {}, left)),
      p.grown > 0 && h('span', {}, a.meals < p.grown ? `${ageOf(p, a.meals)}, ${a.meals}/${p.grown} meals` : ageOf(p, a.meals)),
      p.feed && h('div', { className: 'grows' }, this.care.hearts(a.love, 16), game.isRuffled(id, a) && icon(bristleIcon(), 18)),
    ]);
  }

  showTrapTip(x: number, y: number, t: Trap): void {
    const { game } = this, left = Math.max(0, t.done - game.now()), text = left ? duration(left) : 'Full';
    this.openTip(x, y, `trap${text}`, () => [h('b', {}, 'Fish Trap'), h('div', { className: 'grows' }, left > 0 && this.meter(1 - left / TRAP_MS), h('b', {}, text))]);
  }

  /** Something on its way back, or almost done. */
  showTimeTip(x: number, y: number, img: string, part: number, left: number): void {
    const text = duration(left);
    this.openTip(x, y, `time${text}`, () => [h('div', { className: 'grows' }, icon(img, 20), this.meter(part), h('b', {}, text))]);
  }

  showTankTip(x: number, y: number, i: number): void {
    const { game } = this, t = game.state.tanks[i], status = game.tankStatus(i);
    const text = !t ? 'Empty' : status === 'busy' ? duration(t.done! - game.now()) : status === 'ready' ? 'Ready' : 'Hungry';
    this.openTip(x, y, `tank${i}${t?.fish ?? ''}${text}`, () => [
      h('b', {}, t ? fish(t.fish).name : 'Fish Pond'),
      h('div', { className: 'grows' }, t && icon(itemIcon(t.fish), 24), t && status === 'busy' && this.meter((game.now() - t.from!) / (t.done! - t.from!)), h('b', {}, text)),
    ]);
  }

  showBuildingTip(x: number, y: number, id: BuildingId): void {
    const build = this.game.buildOf(id);
    const left = build && duration(Math.max(0, build.done - this.game.now()));
    this.openTip(x, y, `${id}${this.game.state.buildings[id]}${left ?? ''}`, () => [
      h('b', {}, this.game.nameOf(id)),
      build && h('div', { className: 'grows' }, this.meter(this.game.builtPart(id)), h('span', {}, left)),
    ]);
  }

  showNameTip(x: number, y: number, name: string): void {
    this.openTip(x, y, name, () => [h('b', {}, name)]);
  }

  hideTip(): void {
    this.tip.hidden = true;
  }

  /** The hand that shows a gesture. Called on every frame, without a guide it goes away. */
  guide(g?: Guide): void {
    const key = g ? [g.kind, g.x, g.y, g.via?.x, g.via?.y, g.to?.x, g.to?.y].map((v) => (typeof v === 'number' ? Math.round(v) : v)).join() : '';
    if (key === this.handKey) return;
    const kind = this.handKey.split(',')[0];
    this.handKey = key;
    this.hand.hidden = !g;
    if (!g) return;
    if (kind !== g.kind) this.hand.style.backgroundImage = `url(${cursorImage(g.kind === 'tap' || g.kind === 'hold' ? 'hand' : 'grab')})`;
    this.hand.className = `hand ${g.kind}`;
    const { via = g, to = g } = g;
    for (const [name, v] of Object.entries({ x: g.x, y: g.y, vx: via.x, vy: via.y, tx: to.x, ty: to.y })) this.hand.style.setProperty(`--${name}`, `${Math.round(v)}px`);
  }

  /** Middle of the chosen seed in the bar. */
  seedPoint(): Point | undefined {
    const r = this.seeds.querySelector('[aria-pressed=true]:not([data-tool=drill])')?.getBoundingClientRect();
    return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // ---- dialogs

  /** Called when the open dialog goes away. */
  private shut: (() => void) | undefined;

  /** Opens a dialog. `shut` is what to do when it is closed again, however that happens. */
  show(title: () => string, body: () => Child[], room?: RoomId, shut?: () => void): void {
    if (!this.dialog.open) this.sound.play('open');
    this.shut = shut;
    this.room = room;
    this.hideTip();
    this.guide();
    const content = h('div', { className: 'content' });
    const heading = h('h2', { id: 'dialog-title' }), head = h('div', { className: 'head' });
    let chosen = '';
    const draw = (): void => {
      const focus = (document.activeElement as HTMLElement | null)?.dataset.key;
      const { scrollTop } = content, strips = [...this.dialog.querySelectorAll(STRIPS)].map((e) => ({ left: e.scrollLeft, top: e.scrollTop, n: e.childElementCount }));
      this.live = [];
      heading.textContent = title();
      const now = body().filter((c): c is Node | string => !!c), old = content.childNodes;
      // What is still the same stays where it is, a finger may be on it.
      if (now.length !== old.length || now.some((c, i) => c !== old[i])) content.replaceChildren(...now);
      content.scrollTop = scrollTop;
      const tabs = content.querySelector<HTMLElement>(':scope > .tabs');
      head.replaceChildren(...((LOW.matches || (FLAT.matches && (room === 'farmhouse' || room === 'butcher'))) && tabs ? [tabs] : []));
      this.dialog.dataset.page = content.querySelector('.stations') ? 'kitchen' : content.querySelector('.goods') ? 'goods' : '';
      const after = [...this.dialog.querySelectorAll(STRIPS)];
      if (after.length === strips.length) after.forEach((e, i) => { if (e.childElementCount === strips[i].n) e.scrollTo(strips[i]); });
      // On a small screen rows run off the side, so what is chosen has to come into sight.
      const picks = [...this.dialog.querySelectorAll<HTMLElement>('.tabs [aria-pressed=true], .stations [aria-pressed=true]')], pick = picks.map((e) => e.dataset.key).join();
      if (TOUCH && pick !== chosen) requestAnimationFrame(() => picks.forEach((e) => {
        const row = e.parentElement!, a = e.getBoundingClientRect(), b = row.getBoundingClientRect();
        if (a.left < b.left || a.right > b.right) row.scrollBy({ left: a.left - b.left - (b.width - a.width) / 2, behavior: 'smooth' });
      }));
      chosen = pick;
      if (focus) {
        const same = this.dialog.querySelector<HTMLButtonElement>(`[data-key="${focus}"]`);
        (same && !same.disabled ? same : this.dialog.querySelector<HTMLElement>('.close'))?.focus();
      }
    };
    this.dialog.replaceChildren(
      h('div', { className: 'bar' }, heading, head, room && h('span', { className: 'chip' }, icon(this.coin, 20), this.liveText(() => num(this.game.state.coins))), h('button', { className: 'close', onclick: () => this.dialog.close(), aria: { label: 'Close' } }, '×')),
      content);
    this.dialog.className = room ? 'room' : '';
    this.dialog.style.backgroundImage = room ? `url(${roomImage(room)})` : '';
    this.dialog.setAttribute('aria-labelledby', 'dialog-title');
    draw();
    this.redraw = () => {
      draw();
      this.dialog.querySelectorAll<HTMLElement>('.bar [data-live]').forEach((e) => { e.textContent = num(this.game.state.coins); });
    };
    if (!this.dialog.open) this.dialog.showModal();
    this.arm();
  }

  refresh(): void {
    this.redraw?.();
  }

  close(): void {
    this.dialog.close();
  }

  /** Puts the focus on the first of these buttons that is there. */
  focus(...keys: string[]): void {
    for (const key of keys) {
      const b = this.dialog.querySelector<HTMLButtonElement>(`[data-key="${key}"]:not(:disabled)`);
      if (b) return b.focus({ preventScroll: true });
    }
  }

  /** For a dialog with little in it. */
  narrow(): void {
    this.dialog.classList.add('narrow');
  }

  /** Text that follows the clock while a dialog is open. */
  liveText(text: () => string): HTMLElement {
    const el = h('span', {}, text());
    el.dataset.live = '';
    this.live.push(() => { const t = text(); if (el.textContent !== t) el.textContent = t; });
    return el;
  }

  button(key: string, label: Child, onclick: (b: HTMLButtonElement) => void, disabled = false, className = ''): HTMLButtonElement {
    const b = h('button', { onclick: () => onclick(b), disabled, className }, label);
    b.dataset.key = key;
    return b;
  }

  /** The open one also tells how many of its things are there already. */
  tabs<T extends string>(list: readonly (readonly [id: T, name: string, count?: string])[], now: T, go: (t: T) => void, key = 'tab'): HTMLElement {
    return h('div', { className: 'tabs' }, ...list.map(([id, name, count]) => {
      const b = this.button(`${key}-${id}`, id === now && count ? `${name} ${count}` : name, () => { go(id); this.redraw?.(); });
      b.setAttribute('aria-pressed', String(id === now));
      return b;
    }));
  }

  openBuilding(id: BuildingId): void {
    if (isPenId(id)) return this.game.state.buildings[id] ? this.enterPen(id) : this.openPen(id);
    ({
      oak: () => this.openOak(), farmhouse: () => this.openFarmhouse(), silo: () => this.openChest('silo'), barn: () => this.openChest('barn'),
      market: () => this.openMarket(), toolshed: () => this.enterWorkshop(), butcher: () => this.openButcher(),
      greenhouse: () => { if (this.game.state.buildings.greenhouse) this.enterField(PLOT_COUNT); else if (this.game.level >= UPGRADES.greenhouse[0].farm) this.openGreenhouse(); },
      jetty: () => { if (!this.game.state.buildings.jetty) this.openJetty(); else if (!isWaterId(this.view) && this.view !== 'tanks') this.enterWater(this.game.waters.some((w) => w.id === this.water) ? this.water : 'pond'); },
    })[id]();
  }

  // ---- upgrades

  /** Pictures of everything a level brings. In brief, a lot of new dishes are only one of them. */
  private gains(id: BuildingId, level: number, brief = false): HTMLElement[] {
    const gain = (img: string, text: string): HTMLElement => h('span', { className: 'gain' }, icon(img, 34), h('small', {}, text));
    if (id === 'silo' || id === 'barn') return [gain(this.house(id, level), `${num(STORE_AT[level])} places`)];
    if (id === 'market') return [
      gain(this.house('market', level), `${SUPPLY_AT[level]} of each`),
      ...(level > 1 && ORDERS_AT[level] > ORDERS_AT[level - 1] ? [gain(noteIcon(), `${ORDERS_AT[level]} orders at once`)] : []),
      ...(level === FORECAST_AT ? [gain(seasonIcon(1), 'Prices of the next season')] : []),
      ...(level === DISH_BONUS_AT ? [gain(this.coin, `Dishes +${Math.round((DISH_BONUS - 1) * 100)}%`)] : []),
    ];
    if (id === 'greenhouse') return [gain(cropIcon(crop('tomato')), `${level * TILES_PER_PLOT} beds`)];
    if (isPenId(id)) {
      const p = pen(id), more = p.places(level) - p.places(level - 1), speed = penSpeed(id, level);
      return [
        ...(level === 1 ? [gain(itemIcon(p.product.id), nameOf(p.product.id))] : []),
        ...(more ? [gain(animalImage(id), `${p.places(level)} ${p.places(level) === 1 ? 'place' : 'places'}`)] : []),
        ...(speed < penSpeed(id, level - 1) ? [gain(this.time, `${Math.round((1 - speed) * 100)}% faster`)] : []),
      ];
    }
    if (id === 'butcher') return [
      ...[...new Set(PENS.flatMap((p) => p.loot.filter((l) => l.stage === level).map((l) => l.id)))].map((k) => gain(itemIcon(k), nameOf(k))),
      ...STATIONS.filter((s) => s.at === 'butcher' && s.house === level).map((s) => gain(stationImage(s.id), s.name)),
    ];
    if (id === 'jetty') return [
      ...WATERS.filter((w) => w.jetty === level && w.id !== 'cave').map((w) => gain(itemIcon(FISH.find((f) => f.water === w.id)!.id), w.name)),
      ...(TRAPS_AT[level] > TRAPS_AT[level - 1] ? [gain(trapImage(), `${TRAPS_AT[level]} traps at once`)] : []),
      ...(level === STRONG_TRAPS_AT ? [gain(trapImage(), '+1 fish in a trap')] : []),
      ...(TANKS_AT[level] > TANKS_AT[level - 1] ? [gain(itemIcon('koi'), `${TANKS_AT[level]} fish ponds`)] : []),
      ...(level === LEGENDS_AT ? [gain(itemIcon('moon-carp'), 'Legendary fish')] : []),
    ];
    if (id === 'toolshed') return TOOLS.filter((t) => t.shed === level).map((t) => gain(cursorImage(t.id), t.name));
    if (id === 'farmhouse') return [
      ...STATIONS.filter((s) => s.at === 'farmhouse' && s.house === level).map((s) => gain(stationImage(s.id), s.name)),
      ...PLACES.filter((p) => p.house === level).map((p) => gain(placeIcon(), `Up to ${p.n} places`)),
      ...(level === HELPER_AT ? [gain(hatIcon(), 'Kitchen Helper')] : []),
      ...FASTER.filter((f) => f.house === level).map((f) => gain(this.time, `${Math.round((1 - f.time) * 100)}% faster`)),
    ];
    const land = PLOTS_AT[level] - PLOTS_AT[level - 1], dishes = DISHES.filter((r) => r.level === level);
    return [
      ...CROPS.filter((c) => c.level === level).map((c) => gain(cropIcon(c), c.name)),
      ...(brief && dishes.length > 4 ? [h('span', { className: 'gain' }, h('span', { className: 'pile' }, ...dishes.slice(0, 3).map((r) => icon(dishIcon(r), 34))), h('small', {}, `${dishes.length} dishes`))] : dishes.map((r) => gain(dishIcon(r), r.name))),
      gain(landIcon(), `+${land} land`),
      ...(level === QUARRY.level ? [gain(quarryImage(), 'Quarry')] : []),
      ...(level === MINE.level ? [gain(mineImage(), 'Mine')] : level > MINE.level && mineRows(level) > mineRows(level - 1) ? [gain(mineImage(), `Mine, down to ${metres(mineRows(level) - 1)} m`)] : []),
      ...WOODS.filter((w) => w.level === level).map((w) => gain(woodsImage(w.id), level === WOODS_AT ? 'Woods' : w.name)),
      ...BENCHES.filter((b) => b.level === level).map((b) => gain({ saw: () => toolPicture('saw'), kiln: kilnImage, forge: forgeImage }[b.id](), b.name)),
      ...CRAFTS.filter((c) => c.level === level && c.level > bench(c.bench).level).map((c) => gain(itemIcon(c.id), material(c.id).name)),
      ...METALS.filter((m, i) => i && m.level === level).map((m) => gain(gearIcon('pickaxe', METALS.indexOf(m)), `${m.name} tools`)),
      ...(level === ORDERS_FARM ? [gain(noteIcon(), 'Orders')] : []),
      ...(level === DOG_AT ? [gain(dogImage(0, { puppy: true, sit: true }), 'Dog and pasture')] : []),
      ...(level === SEASONS_AT ? [gain(seasonIcon(0), 'Seasons'), gain(weatherIcon('rain'), 'Weather')] : []),
      ...(level === CROW.farm ? [gain(crowImage(), 'Crows')] : []),
      ...(Object.keys(BUILDING_NAMES) as BuildingId[]).filter((b) => UPGRADES[b][0].level === 1 && UPGRADES[b][0].farm === level).map((b) => gain(buildingImage(b, 1), BUILDING_NAMES[b])),
      ...BUILDERS.filter((b) => b.farm === level).map(() => gain(hammerIcon(), 'Builder for hire')),
    ];
  }

  /** What the next level brings and costs, or how far the work is. */
  private upgradePanel(id: BuildingId): HTMLElement {
    const { game } = this;
    const step = game.nextStep(id), build = game.buildOf(id);
    if (!step) return h('div', { className: 'upgrade' }, h('b', {}, 'Highest level'));
    const head = h('div', { className: 'row between' }, h('h3', {}, `Level ${step.level}`), h('span', { className: 'price' }, icon(this.time, 18), build ? this.liveText(() => duration(Math.max(0, build.done - game.now()))) : duration(step.minutes * 60_000)));
    const gains = h('div', { className: 'gains' }, ...this.gains(id, step.level));
    if (build) {
      const bar = h('i');
      const fill = (): void => { bar.style.width = `${game.builtPart(id) * 100}%`; };
      fill();
      this.live.push(fill);
      const { next, steps } = game.handWork(id)!;
      return h('div', { className: 'upgrade' }, head, gains, h('div', { className: 'xp big' }, bar),
        h('div', { className: 'row between foot' },
          h('div', { className: 'row jobs', title: `${next} of ${steps} steps done by hand` }, ...game.jobsOf(id).map((job, i) => icon(i < next ? checkIcon() : jobIcon(job), 26))),
          this.button('hand', id === 'oak' ? 'Hang the lanterns' : 'Lend a hand', () => this.enterSite(id))));
    }
    const cost = (img: string, have: number, need: number, name: string): HTMLElement =>
      h('span', { className: have >= need ? 'cost' : 'cost short', title: name, aria: { label: `${name}: ${num(have)} of ${num(need)}` } }, icon(img, 26), h('span', {}, name ? `${num(Math.min(have, need))}/${num(need)}` : num(need)));
    const reason = game.blocker(id), lack = game.missing(id);
    const start = (hand: boolean): void => {
      const r = game.startUpgrade(id);
      if (!r.ok) this.toast(r.reason);
      else if (hand) this.enterSite(id);
    };
    const buttons = !reason
      ? [this.button('up', 'Send the builders', () => start(false), false, 'second'), this.button('hand', id === 'oak' ? 'Hang the lanterns' : 'Build it yourself', () => start(true))]
      // The yard is short: go and get it, or pay for it with coins that are not needed for the upgrade itself.
      : lack.length && reason.startsWith('Not enough')
        ? this.yard.lack(step.material, step.coins)
        // Costs already say what is missing. Only other reasons need words.
        : [this.button('up', !reason.startsWith('Not enough') ? reason : step.level === 1 ? 'Build' : 'Upgrade', () => {}, true)];
    return h('div', { className: 'upgrade' }, head, gains,
      h('div', { className: 'row between foot' },
        h('div', { className: 'row' }, cost(this.coin, game.state.coins, step.coins, ''), ...step.goods.map((g) => cost(itemIcon(g.id), game.amountAny(g.id), g.n, nameOf(g.id))), ...step.material.map((m) => cost(itemIcon(m.id), game.state.yard[m.id], m.n, material(m.id).name))),
        h('div', { className: 'row ways' }, ...buttons)));
  }

  private openOak(): void {
    const { game } = this;
    this.show(() => `${BUILDING_NAMES.oak}, farm level ${game.level}`, () => {
      const builders = Array.from({ length: game.state.builders }, (_, i) => {
        const b = game.state.builds[i];
        return h('span', { className: b ? 'cost' : 'cost free' }, icon(hammerIcon(), 26), b ? h('span', {}, `${BUILDING_NAMES[b.id]} `, this.liveText(() => duration(Math.max(0, b.done - game.now())))) : 'Free');
      });
      const next = game.nextBuilder;
      const hire = next && this.button('hire', game.level < next.farm ? `Next builder at farm level ${next.farm}` : h('span', {}, 'Hire a builder ', this.price(next.coins)), () => {
        const r = game.hireBuilder();
        if (!r.ok) this.toast(r.reason);
        else this.toast('A new builder joins your farm', 'good');
      }, game.level < next.farm || game.state.coins < next.coins);
      return [this.upgradePanel('oak'), h('div', { className: 'row builders' }, ...builders, h('span', { className: 'grow' }), hire)];
    }, 'oak');
  }

  private openJetty(): void {
    const { game } = this;
    this.show(() => game.nameOf('jetty'), () => [
      !game.state.buildings.jetty && h('div', { className: 'page' }, icon(fishImage('carp'), 96), h('p', {}, 'A place to fish at your pond. Later it leads on to the river and the sea.')),
      this.upgradePanel('jetty'),
    ]);
  }

  private openGreenhouse(): void {
    const { game } = this;
    this.show(() => game.nameOf('greenhouse'), () => [
      !game.state.buildings.greenhouse && h('div', { className: 'page' }, icon(cropIcon(crop('tomato')), 96), h('p', {}, 'Everything grows in here, in every season. Trees never rest.')),
      this.upgradePanel('greenhouse'),
    ]);
  }

  /** What grows and what bites in each season. */
  private skyPages(): Child[] {
    const { game } = this, s = this.calendar, today = dayAt(game.now());
    const crops = CROPS.filter((c) => game.isUnlocked(c) && c.seasons.includes(s)), fishes = FISH.filter((f) => f.id in game.state.caught && f.seasons.includes(s) && f.seasons.length < 4);
    const list = (all: readonly { id: string }[]): HTMLElement => h('div', { className: 'cards small' }, ...all.map((k) => h('div', { className: 'card', title: nameOf(k.id) }, icon(itemIcon(k.id), 40))));
    const sky = (id: WeatherId, ...when: Child[]): HTMLElement => h('div', { className: 'entry' }, icon(weatherIcon(id), 50), h('div', {}, h('small', {}, ...when), h('b', {}, weather(id).name), h('p', {}, weather(id).text)));
    this.live.push(() => { if (dayAt(game.now()) !== today) this.redraw?.(); });
    return [
      h('div', { className: 'entries skies' }, sky(game.weather, 'Today'), sky(game.forecast, 'Tomorrow, in ', this.liveText(this.care.tomorrow))),
      h('div', { className: 'tabs' }, ...ALL_YEAR.map((k) => {
        const b = this.button(`season-${k}`, null, () => { this.calendar = k; this.redraw?.(); });
        b.append(icon(seasonIcon(k), 24), h('span', {}, SEASONS[k]));
        b.setAttribute('aria-pressed', String(k === s));
        return b;
      })),
      h('div', { className: 'row between' }, h('h3', {}, 'Grows outside'), h('span', { className: 'price' }, icon(this.time, 18), s === game.season ? this.liveText(() => `${duration(Math.ceil(game.seasonLeft / 60_000) * 60_000)} left`) : this.liveText(() => `in ${duration(Math.ceil((game.seasonLeft + ((s - game.season! + 3) % 4) * SEASON_MS) / 60_000) * 60_000)}`))),
      list(crops),
      h('h3', {}, 'Found in the woods'),
      h('div', { className: 'cards small' }, ...game.woods.map((w) => { const id = FORAGE[w.id][s], known = id in game.state.foraged; return h('div', { className: known ? 'card' : 'card dark', title: known ? nameOf(id) : 'Not found yet' }, icon(wildImage(id, known), 40)); })),
      fishes.length > 0 && h('h3', {}, 'Bites now, but not all year'),
      fishes.length > 0 && list(fishes),
    ];
  }

  private openFarmhouse(): void {
    this.show(() => this.kitchen.work ?? this.game.nameOf('farmhouse'), () => (this.kitchen.work ? this.kitchen.body() : [
      this.tabs([['cook', 'Kitchen'], ['upgrade', 'Upgrade']], this.houseTab, (t) => { this.houseTab = t; }),
      ...(this.houseTab === 'cook' ? this.kitchen.body() : [this.upgradePanel('farmhouse')]),
    ]), 'farmhouse', () => this.kitchen.stop());
  }

  // ---- animals

  /** The stable: build it, make it bigger, and let animals have young ones. */
  openPen(id: PenId): void {
    const { game } = this, p = pen(id);
    this.show(() => game.nameOf(id), () => {
      const built = game.state.buildings[id] > 0, herd = game.state.pens[id];
      const young = p.feed && built && game.level >= BREEDING.farm;
      const reason = game.breedBlocker(id);
      const wait = herd.baby !== undefined && h('span', { className: 'price' }, icon(this.time, 18), this.liveText(() => duration(Math.max(0, herd.baby! - game.now()))));
      return [
        !built && h('div', { className: 'page' }, icon(animalImage(id), 96), h('div', {}, h('div', { className: 'facts' }, ...this.penFacts(id)))),
        this.upgradePanel(id),
        young && h('div', { className: 'upgrade' },
          h('div', { className: 'row between' }, h('h3', {}, 'A young one'), wait || h('span', { className: 'price' }, icon(this.time, 18), duration(BREEDING.minutes * 60_000))),
          h('div', { className: 'row between foot' },
            h('span', { className: 'cost' }, icon(animalImage(id, 'young'), 34), icon(itemIcon(game.breedFeed(id) ?? p.feed!.id), 26), h('span', {}, num(p.feed!.n * BREEDING.meals))),
            this.button('breed', reason ?? 'Feed two grown ones', () => {
              const res = game.breed(id);
              if (!res.ok) this.toast(res.reason);
            }, reason !== undefined))),
      ];
    });
  }

  private penFacts(id: PenId): HTMLElement[] {
    const { fact } = this, p = pen(id), got = this.game.productOf(id);
    return [
      p.feed ? fact('Eats', h('span', { className: 'cost' }, icon(itemIcon(p.feed.id), 24), `${p.feed.n} ${isFree(p.feed.id) ? nameOf(p.feed.id).toLowerCase() : nameOf(p.feed.id)}`)) : fact('Eats', 'Nothing. Flowers and fruit trees on your field bring one more'),
      fact('Gives', h('span', { className: 'cost' }, icon(itemIcon(got.id), 24), units(got.n, got.id))),
      fact('Takes', duration(this.game.penMs(id))),
      fact('Costs', this.price(this.game.animalPrice(id))),
      ...(p.grown ? [fact('Grown up after', `${p.grown} meals`)] : []),
    ];
  }

  private lootRow(list: readonly { id: string; n: number }[]): HTMLElement {
    return h('div', { className: 'row' }, ...list.map((l) => h('span', { className: 'cost', title: nameOf(l.id) }, icon(itemIcon(l.id), 26), h('span', {}, units(l.n, l.id)))));
  }

  /** One animal: give it a name, keep it, sell it or bring it to the butcher. */
  openAnimal(id: PenId, a: Animal): void {
    const { game, fact } = this, p = pen(id);
    let name = a.name ?? '';
    let sure: 'sell' | 'butcher' | undefined;
    const gone = (): void => { this.dialog.close(); };
    // An animal with a name is asked about twice.
    const really = (what: 'sell' | 'butcher'): boolean => {
      if (!a.name || sure === what) return true;
      sure = what;
      this.redraw?.();
      return false;
    };
    this.show(() => a.name ?? p.animal, () => {
      const got = game.productOf(id), reason = game.butcherBlocker(id, a);
      const field = h('input', { type: 'text', value: name, maxLength: MAX_NAME, placeholder: 'No name yet', spellcheck: false, aria: { label: 'Name' }, oninput: () => { name = field.value; }, onchange: () => game.rename(id, a, field.value) });
      field.dataset.key = 'name';
      const status = game.status(a);
      return [
        h('div', { className: 'page' }, icon(animalImage(id, sizeOf(p, a.meals), a.look), 96), h('div', {},
          field,
          h('div', { className: 'facts' },
            ...(p.grown ? [fact('Age', h('span', { className: 'row' }, ageOf(p, a.meals), a.meals < p.grown && this.meter(a.meals / p.grown)))] : []),
            fact('Meals', num(a.meals)),
            p.feed && fact('Hearts', h('span', { className: 'row' }, this.care.hearts(a.love), !!a.love && `+${Math.round(a.love * LOVE * 100)}%`)),
            fact('Gives', h('span', { className: 'cost' }, icon(itemIcon(got.id), 24), units(got.n, got.id))),
            fact(status === 'busy' ? 'Ready in' : 'Now', status === 'busy' ? this.liveText(() => (a.done! > game.now() ? duration(a.done! - game.now()) : 'Ready')) : status === 'ready' ? 'Ready' : 'Hungry')))),
        h('div', { className: 'upgrade' }, h('div', { className: 'row between foot' },
          h('span', {}, a.meals < p.grown ? 'Worth more when it is grown up.' : p.grown && ageOf(p, a.meals) === 'Old' ? 'Worth less because it is old.' : 'Livestock market'),
          this.button('sell-animal', sure === 'sell' ? `Really sell ${a.name}?` : h('span', {}, 'Sell ', this.price(game.animalWorth(id, a))), (b) => {
            if (!really('sell')) return;
            const from = b.getBoundingClientRect(), res = game.sellAnimal(id, a);
            if (!res.ok) return this.toast(res.reason);
            this.flyCoins(from, res.coins);
            setTimeout(gone, 700);
          }, !game.state.pens[id].animals.includes(a)))),
        p.loot.length > 0 && game.state.buildings.butcher > 0 && h('div', { className: 'upgrade' },
          this.lootRow(game.lootOf(id)),
          h('div', { className: 'row between foot' }, h('span', {}, 'Butcher'), this.button('butcher', sure === 'butcher' ? `Really say goodbye to ${a.name}?` : reason && reason !== 'Not enough coins' ? reason : h('span', {}, 'Take it there ', this.price(p.fee)), () => {
            if (!really('butcher')) return;
            const res = game.butcher(id, a);
            if (!res.ok) return this.toast(res.reason);
            gone();
            this.toast(`In your barn: ${res.loot.map((l) => units(l.n, l.id)).join(', ')}`, 'good');
          }, reason !== undefined))),
      ];
    });
  }

  /** Grown animals to choose from, and from level 2 the workshop for hides and bones. */
  private openButcher(): void {
    const { game } = this;
    let pick: Animal | undefined;
    this.show(() => this.workshop.work ?? game.nameOf('butcher'), () => {
      if (this.workshop.work) return this.workshop.body();
      const level = game.state.buildings.butcher;
      if (!level) return [this.upgradePanel('butcher')];
      const tabs = this.tabs([['animals', 'Animals'], ...(level > 1 ? [['workshop', 'Workshop'] as const] : []), ['upgrade', 'Upgrade']], this.shopTab, (t) => { this.shopTab = t; });
      if (this.shopTab === 'upgrade') return [tabs, this.upgradePanel('butcher')];
      if (this.shopTab === 'workshop' && level > 1) return [tabs, ...this.workshop.body()];
      const list = PENS.filter((p) => p.loot.length).flatMap((p) => game.state.pens[p.id].animals.filter((a) => game.isGrown(p.id, a)).map((a) => ({ id: p.id, a })));
      const now = list.find((e) => e.a === pick) ?? list[0];
      return [
        tabs,
        list.length ? h('div', { className: 'cards' }, ...list.map((e, i) => {
          const b = this.button(`cut${i}`, null, () => { pick = e.a; this.redraw?.(); }, false, 'card');
          b.append(icon(animalImage(e.id, 'grown', e.a.look), 56), h('b', {}, e.a.name ?? pen(e.id).animal), h('small', {}, ageOf(pen(e.id), e.a.meals)));
          b.setAttribute('aria-pressed', String(e === now));
          return b;
        })) : h('p', { className: 'empty' }, 'None of your animals is fully grown yet.'),
        now && this.lootRow(game.lootOf(now.id)),
        now && h('div', { className: 'foot' }, this.button('to-animal', `Choose ${now.a.name ?? `this ${pen(now.id).animal.toLowerCase()}`}`, () => this.openAnimal(now.id, now.a))),
      ];
    }, 'butcher', () => this.workshop.stop());
  }

  /** The livestock market: young animals, at prices that move every few hours. */
  private livestock(): Child[] {
    const { game } = this;
    const open = PENS.filter((p) => game.level >= UPGRADES[p.id][0].farm);
    if (!open.some((p) => p.id === this.marketPen)) this.marketPen = open[0].id;
    const id = this.marketPen, p = pen(id), built = game.state.buildings[id] > 0, free = game.freePlaces(id);
    const window = Math.floor(game.now() / SWING_MS);
    this.live.push(() => { if (Math.floor(game.now() / SWING_MS) !== window) this.refresh(); });
    return [
      h('div', { className: 'cards' }, ...open.map((k) => {
        const price = game.animalPrice(k.id), off = Math.round((price / k.price - 1) * 100);
        const b = this.button(`pen-${k.id}`, null, () => { this.marketPen = k.id; this.redraw?.(); }, false, game.freePlaces(k.id) ? 'card' : 'card out');
        b.append(icon(animalImage(k.id, 'young'), 56), h('b', {}, k.animal), h('small', {}, this.price(price, 14), h('span', { className: off > 0 ? 'up' : off < 0 ? 'down' : '' }, `${off > 0 ? '+' : ''}${off}%`)));
        b.setAttribute('aria-pressed', String(k.id === id));
        return b;
      })),
      h('div', { className: 'row between foot trade' },
        h('span', { className: 'cost' }, icon(animalImage(id, 'young'), 40), h('b', {}, p.animal), h('span', { className: 'price', title: 'Until prices change' }, icon(this.time, 16), this.liveText(() => duration(SWING_MS - (game.now() % SWING_MS))))),
        built ? this.button('buy-animal', free ? h('span', {}, 'Buy ', this.price(game.animalPrice(id), 14)) : 'No free place', () => {
          const res = game.buyAnimal(id);
          if (!res.ok) this.toast(res.reason);
          else this.toast(`Welcome! ${game.nameOf(id)}: ${game.state.pens[id].animals.length} of ${game.places(id)} places taken`, 'good');
        }, !free || game.state.coins < game.animalPrice(id)) : this.button('build-pen', `Build the ${BUILDING_NAMES[id]} first`, () => this.openPen(id))),
      h('div', { className: 'facts' }, ...this.penFacts(id)),
    ];
  }

  /** Opens the market with one crop picked. */
  /** Young animals of one kind at the market. */
  openLivestock(id: PenId): void {
    this.marketTab = 'animals';
    this.marketPen = id;
    this.openMarket();
  }

  shop(id: string): void {
    this.marketTab = 'buy';
    this.shelf = shelfOf(id);
    this.marketPick = id;
    this.openMarket();
  }

  openToolshed(): void {
    const { game } = this;
    this.show(() => game.nameOf('toolshed'), () => {
      const own = TOOLS.filter((t) => game.hasTool(t.id));
      return [
        own.length > 0 && h('div', { className: 'cards' }, ...own.map((t) => h('div', { className: 'card' }, icon(cursorImage(t.id), 72), h('b', {}, t.name)))),
        this.upgradePanel('toolshed'),
      ];
    }, 'toolshed');
  }

  // ---- market

  openMarket(): void {
    const { game } = this;
    this.show(() => (this.marketTab === 'orders' ? 'Orders' : game.nameOf('market')), () => {
      const live = game.level >= UPGRADES.coop[0].farm, board = hasBoard(game.level);
      const list: (readonly [MarketTab, string])[] = [['buy', 'Buy'], ['sell', 'Sell'], ...(live ? [['animals', 'Livestock'] as const] : []), ...(board ? [['orders', 'Orders'] as const] : []), ['upgrade', 'Upgrade']];
      if (!list.some(([t]) => t === this.marketTab)) this.marketTab = 'buy';
      const tabs = this.tabs(list, this.marketTab, (t) => { this.marketTab = t; });
      const tab = this.marketTab;
      return [tabs, ...(tab === 'animals' ? this.livestock() : tab === 'orders' ? this.orders() : tab === 'upgrade' ? [this.upgradePanel('market')] : this.trades(tab))];
    }, 'market');
    this.dialog.classList.add('wide');
  }

  openOrders(): void {
    if (!hasBoard(this.game.level)) return;
    this.marketTab = 'orders';
    this.openMarket();
  }

  /** How far a price is from the usual one. More is good when selling, and bad when buying. */
  private change(id: string, buying: boolean): HTMLElement | false {
    const { game } = this, off = Math.round(((game.fullPrice(id) / basePrice(id)) * (buying ? 1 : 1 - game.drop(id)) - 1) * 100);
    return off !== 0 && h('span', { className: off > 0 === buying ? 'up' : 'down' }, `${off > 0 ? '+' : ''}${off}%`);
  }

  /** What buildings are made of. The merchant never runs out of it. */
  private yardTrade(shelves: Child): Child[] {
    const { game } = this, { yard } = game.state, sold = game.wares, { id, name, price = 0 } = sold.find((m) => m.id === this.yardPick) ?? sold[0];
    return [
      shelves,
      h('div', { className: 'cards goods' }, ...sold.map((m) => {
        const b = this.button(`card-${m.id}`, null, () => { this.yardPick = m.id; this.redraw?.(); }, false, 'card');
        b.append(icon(itemIcon(m.id), 34), h('b', {}, m.name), h('small', {}, this.price(m.price!, 12), h('span', { title: 'In your yard' }, `×${num(yard[m.id])}`)));
        b.setAttribute('aria-pressed', String(m.id === id));
        return b;
      })),
      h('div', { className: 'row between foot trade' },
        h('div', { className: 'about' }, h('span', { className: 'cost' }, icon(itemIcon(id), 34), h('b', {}, name)), h('small', {}, `${num(yard[id])} in your yard`)),
        h('div', { className: 'row' }, ...[1, 10, 40].map((k, i) => this.button(`trade${i}`, h('span', {}, `Buy ${k} `, this.price(k * price, 14)), () => { const r = game.buyMaterial([{ id, n: k }]); if (!r.ok) this.toast(r.reason); }, game.state.coins < k * price)))),
    ];
  }

  private trades(tab: 'buy' | 'sell'): Child[] {
    const { game } = this, buying = tab === 'buy';
    const all = buying ? [...CROPS.filter((c) => game.isUnlocked(c)).map((c) => c.id), ...game.wares.map((m) => m.id)] : [...game.contents('barn'), ...game.contents('silo')];
    const shelves = SHELVES.filter(([k]) => all.some((id) => shelfOf(id) === k));
    if (!shelves.some(([k]) => k === this.shelf)) this.shelf = shelves[0]?.[0] ?? 'crops';
    if (this.shelf === 'yard') return this.yardTrade(this.tabs(shelves, this.shelf, (t) => { this.shelf = t; }));
    const stock = all.filter((id) => shelfOf(id) === this.shelf);
    const pages = Math.ceil(stock.length / PER_PAGE);
    this.shelfPage = Math.max(0, Math.min(this.shelfPage, pages - 1));
    const list = stock.slice(this.shelfPage * PER_PAGE, (this.shelfPage + 1) * PER_PAGE);
    if (!list.includes(this.marketPick)) this.marketPick = list[0] ?? CROPS[0].id;
    const id = this.marketPick;
    const n = (k: string): number => (buying ? game.supply(crop(k)) : game.amount(k));
    const priceOf = (k: string): number => (buying ? game.buyPriceOf(crop(k)) : game.priceOf(k));
    const cards = h('div', { className: 'cards goods' }, ...list.map((k) => {
      const amount = buying ? this.liveText(() => `×${n(k)}`) : h('span', {}, `×${num(n(k))}`);
      const b = this.button(`card-${k}`, null, () => { this.marketPick = k; this.redraw?.(); }, false, n(k) ? 'card' : 'card out');
      b.append(icon(itemIcon(k), 34), ...[starRow(k)].filter((c) => c !== false), h('b', {}, nameOf(k)), h('small', {}, this.price(priceOf(k), 12), amount));
      b.setAttribute('aria-pressed', String(k === id));
      return b;
    }));
    const trade = (k: number) => (b: HTMLButtonElement): void => {
      // Selling redraws the dialog, so the place has to be known before.
      const from = b.getBoundingClientRect();
      const r = buying ? game.buy(id, k) : game.sell(id, k);
      if (!r.ok) this.toast(r.reason);
      else if (!buying) this.flyCoins(from, r.coins);
    };
    const total = (k: number): number => (buying ? k * priceOf(id) : game.quote(id, k));
    const most = buying ? Math.max(1, Math.min(n(id), game.room('silo'), Math.floor(game.state.coins / priceOf(id)))) : n(id);
    const amounts = [...new Set([1, 10, most])].filter((k) => k === 1 || k <= most);
    const isCrop = shelfOf(id) === 'crops', next = game.season === undefined ? undefined : (((game.season + 1) % 4) as Season);
    const forecast = next !== undefined && isCrop && game.state.buildings.market >= FORECAST_AT && Math.round(game.fullPrice(id, next)) !== Math.round(game.fullPrice(id));
    return [
      (shelves.length > 1 || pages > 1) && h('div', { className: 'row between' },
        shelves.length > 1 && this.tabs(shelves, this.shelf, (t) => { this.shelf = t; this.shelfPage = 0; }),
        pages > 1 && this.tabs(Array.from({ length: pages }, (_, k) => [String(k), String(k + 1)] as const), String(this.shelfPage), (t) => { this.shelfPage = +t; })),
      list.length ? cards : h('p', { className: 'empty' }, 'Your silo and your barn are empty.'),
      list.length > 0 && h('div', { className: 'row between foot trade' },
        h('div', { className: 'about' },
          h('span', { className: 'cost' }, icon(itemIcon(id), 34), h('b', {}, nameOf(id)), this.change(id, buying)),
          h('span', { className: 'row' },
            isCrop && game.season !== undefined && this.seasonRow(crop(id).seasons),
            forecast && h('span', { className: 'price', title: `Price in ${SEASONS[next].toLowerCase()}` }, icon(seasonIcon(next), 18), this.price(Math.round(game.fullPrice(id, next)) * (buying ? 2 : 1), 14)),
            !buying && game.drop(id) > 0.02 && h('small', {}, 'You sold a lot of it lately'),
            buying && game.nextDelivery(crop(id)) > 0 && h('span', { className: 'price', title: 'Next delivery' }, icon(this.time, 16), this.liveText(() => duration(game.nextDelivery(crop(id))))))),
        h('div', { className: 'row' }, ...amounts.map((k, i) => this.button(`trade${i}`, h('span', {}, `${buying ? 'Buy' : 'Sell'} ${num(k)} `, this.price(total(k), 14)), trade(k), buying && (n(id) < k || game.state.coins < total(k)))))),
      game.isStuck && h('div', { className: 'row between foot' }, h('span', {}, 'A little help from the neighbours'), this.button('gift', 'Take free wheat', () => { game.gift(); })),
    ];
  }

  /** The board: what the village would like to have, and the present after every tenth order. */
  private orders(): Child[] {
    const { game } = this, { state } = game, done = state.delivered % PRESENT_EVERY;
    return [
      h('div', { className: 'orders' }, ...state.orders.map((o, i) => {
        if (!isOrder(o)) return h('div', { className: 'order wait' }, icon(noteIcon(), 40), h('span', { className: 'price' }, icon(this.time, 18), this.liveText(() => duration(Math.max(0, o.until - game.now())))));
        const ready = !game.orderBlocker(o);
        const away = this.button(`swap${i}`, '×', () => { game.swapOrder(i); }, false, 'away');
        away.title = `Send away. The next one comes in ${duration(SWAP_MS)}`;
        away.setAttribute('aria-label', `Send this order away. The next one comes in ${duration(SWAP_MS)}`);
        return h('div', { className: ready ? 'order ready' : 'order' },
          h('div', { className: 'who' }, icon(personImage(o.who), 48), h('b', {}, CUSTOMERS[o.who]), away),
          h('div', { className: 'needs' }, ...o.needs.map((k) => {
            const have = game.amountAny(k.id);
            return h('div', { className: have >= k.n ? 'cost' : 'cost short' }, icon(itemIcon(k.id), 30), h('span', {}, nameOf(k.id)), h('b', {}, `${num(Math.min(have, k.n))}/${num(k.n)}`));
          })),
          h('div', { className: 'foot' }, this.button(`deliver${i}`, h('span', {}, 'Deliver ', this.price(o.coins, 16)), (b) => {
            const from = b.getBoundingClientRect(), r = game.deliver(i);
            if (!r.ok) return this.toast(r.reason);
            this.flyCoins(from, r.coins);
            if (r.present) this.toast('The village has a present for you', 'good');
          }, !ready)));
      })),
      h('div', { className: 'row between foot gift' },
        h('span', { className: 'cost' }, icon(presentIcon(), 34), h('span', { className: 'dots', role: 'img', aria: { label: `${done} of ${PRESENT_EVERY} orders until the next present` } }, ...Array.from({ length: PRESENT_EVERY }, (_, k) => h('i', { className: k < done ? 'on' : '' })))),
        state.presents > 0 && this.button('present', state.presents > 1 ? `Open a present (${state.presents})` : 'Open the present', () => {
          const r = game.openPresent();
          if (!r.ok) return this.toast(r.reason);
          this.toast(r.id === 'sapling' ? 'A sapling! The next tree you plant is free' : `${r.n} ${nameOf(r.id)} for you`, 'good');
        })),
    ];
  }

  // ---- silo and barn

  /** A chest you tidy up yourself: click or drag stacks, right click takes half or puts down one. */
  private openChest(chest: ChestId): void {
    const { game } = this;
    let held: { from: number; n: number } | undefined;
    let pressed = -1;
    /** The timer of a finger that rests on a stack, or -1 once it has taken half. */
    let half = 0;
    const ghost = h('div', { className: 'ghost', hidden: true });
    const face = (s: { id: string; n: number }): Node[] => [icon(itemIcon(s.id), 40), ...[starRow(s.id, 11)].filter((c) => c !== false), h('b', {}, num(s.n))];
    const follow = (e: PointerEvent | MouseEvent): void => {
      ghost.style.left = `${e.clientX}px`;
      ghost.style.top = `${e.clientY}px`;
    };
    const redraw = (): void => this.redraw?.();
    const press = (i: number, half: boolean): void => {
      const slots = game.state[chest];
      if (!held) {
        const s = slots[i];
        if (s) held = { from: i, n: half ? Math.ceil(s.n / 2) : s.n };
      } else if (i === held.from) held = undefined;
      else {
        // Moving redraws the chest, so the hand has to be empty before and refilled after.
        const hand = held;
        const n = half ? 1 : hand.n;
        held = undefined;
        if (!game.moveStack(chest, hand.from, i, n)) held = hand;
        else if (hand.n > n) held = { from: hand.from, n: hand.n - n };
      }
      redraw();
    };
    const slotAt = (e: Event): number => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
      return el ? Number(el.dataset.slot) : -1;
    };

    const grid = (): HTMLElement => {
      const slots = game.state[chest];
      if (held && !slots[held.from]) held = undefined;
      const g = h('div', { className: 'chest', style: `--cols:${CHEST_COLS}` }, ...slots.map((s, i) => {
        const rest = s && held?.from === i ? { ...s, n: s.n - held.n } : s;
        const name = s ? nameOf(s.id) : '';
        const b = h('button', { title: name, aria: { label: s ? `${s.n} ${name}` : 'Empty slot' } }, ...(rest && rest.n > 0 ? face(rest) : []));
        b.dataset.slot = String(i);
        b.dataset.key = `slot${i}`;
        if (held?.from === i) b.classList.add('held');
        return b;
      }));
      // Fingers tap one place after the other, and hold for half. That leaves pushing the chest up and down to them.
      g.addEventListener('pointerdown', (e) => {
        const i = slotAt(e);
        if (i < 0) return;
        if (e.pointerType === 'touch') {
          half = window.setTimeout(() => { half = -1; if (!held) press(i, true); }, 420);
          return;
        }
        follow(e);
        pressed = held ? -1 : i;
        press(i, e.button === 2);
      });
      g.addEventListener('pointercancel', () => { clearTimeout(half); });
      g.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'touch') return clearTimeout(half);
        // Drag and drop: released over another slot than the one it was picked up from.
        const i = slotAt(e);
        if (held && pressed >= 0 && i >= 0 && i !== pressed) press(i, false);
        pressed = -1;
      });
      g.addEventListener('click', (e) => { if ((e.detail === 0 || (e as PointerEvent).pointerType === 'touch') && half >= 0 && slotAt(e) >= 0) press(slotAt(e), false); });
      g.addEventListener('contextmenu', (e) => e.preventDefault());
      g.addEventListener('pointermove', follow);
      return g;
    };

    this.show(() => game.nameOf(chest), () => {
      const slots = grid();
      const inHand = held && game.state[chest][held.from];
      ghost.hidden = !inHand || TOUCH;
      if (held && inHand) ghost.replaceChildren(...face({ id: inHand.id, n: held.n }));
      return [
        slots,
        h('div', { className: 'row fill' },
          this.meter(game.stored(chest) / game.capacity(chest)),
          h('b', {}, TOUCH && held && inHand ? `${num(held.n)} ${nameOf(inHand.id)}` : `${num(game.stored(chest))}/${num(game.capacity(chest))}`),
          this.button('sort', 'Sort', () => { held = undefined; game.sortChest(chest); })),
        this.upgradePanel(chest),
        ghost,
      ];
    }, chest);
  }

  // ---- land

  buyLand(): void {
    const r = this.game.buyPlot();
    if (r.ok) return;
    // Not enough coins: the purse shakes, that says it all.
    this.purse.classList.remove('shake');
    void this.purse.offsetWidth;
    this.purse.classList.add('shake');
  }

  // ---- Farm Book

  openBook(page?: BookPage): void {
    if (page) this.page = page;
    // It opens where the player is.
    const { game, view } = this;
    if (game.season !== undefined) this.calendar = game.season;
    else if (this.page === 'sky') this.page = 'howto';
    if (view !== null) this.how = typeof view === 'number' ? 'field' : view === 'pasture' ? 'animals' : isSiteId(view) ? 'site' : isBenchId(view) ? 'shop' : isCraftId(view) ? 'yard' : isPenId(view) ? 'animals' : 'water';
    else if (this.room === 'farmhouse') this.how = 'kitchen';
    const pages = { howto: () => this.howTo(), sky: () => this.skyPages(), goals: () => this.goalPages(), crops: () => this.cropPages(), animals: () => this.animalPages(), fish: () => this.fishPages(), dishes: () => this.dishPages(), material: () => this.yard.materialPages(), tools: () => this.toolPages(), finds: () => this.yard.findPages() };
    this.show(() => 'Farm Book', () => [
      this.tabs([
        ['howto', 'How to'], ...(game.season === undefined ? [] : [['sky', 'Weather'] as const]), ['crops', 'Crops', `${CROPS.filter((c) => game.isUnlocked(c)).length}/${CROPS.length}`], ['animals', 'Animals', `${PENS.filter((p) => game.level >= UPGRADES[p.id][0].farm).length}/${PENS.length}`],
        ['fish', 'Fish', `${Object.keys(game.state.caught).length}/${FISH.length}`], ['dishes', 'Dishes', `${DISHES.filter((r) => game.knows(r)).length}/${DISHES.length}`], ['material', 'Material'], ['tools', 'Tools'],
        ['finds', 'Finds', `${Object.keys(game.state.finds).length + Object.keys(game.state.foraged).length}/${FINDS.length + WILD_FOOD.length}`], ['goals', 'Achievements', `${game.state.reached.length}/${GOALS.length}`],
      ], this.page, (t) => { this.page = t; }),
      ...pages[this.page](),
    ]);
    this.dialog.className = 'book';
  }

  /** What there is to reach, nine at a time, and the gems for it. */
  private goalPages(): Child[] {
    const { game } = this, { reached, taken } = game.state, { claims } = game;
    const collect = (ids: string[]) => (b: HTMLButtonElement): void => {
      const from = b.getBoundingClientRect(), r = game.claim(ids);
      if (r.ok) this.flyCoins(from, r.gems, this.gem, this.dialog.querySelector<HTMLElement>('.gems')!);
    };
    const inGroup = (g: GoalGroup): readonly Goal[] => GOALS.filter((k) => k.group === g);
    return [
      h('div', { className: 'row between' },
        h('span', { className: 'cost gems', title: 'Gems' }, icon(this.gem, 28), `${num(game.state.gems)} gems`),
        claims.length > 1 && this.button('claim-all', h('span', { className: 'cost' }, 'Collect all', icon(this.gem, 20), num(claims.reduce((n, k) => n + k.gems, 0))), collect(claims.map((k) => k.id)), false, 'due')),
      this.tabs(GOAL_GROUPS.map(([g, name]) => {
        const due = claims.some((k) => k.group === g);
        return [g, due ? `${name} !` : name, `${inGroup(g).filter((k) => reached.includes(k.id)).length}/${inGroup(g).length}`] as const;
      }), this.goalGroup, (g) => { this.goalGroup = g; }, 'goals'),
      h('div', { className: 'goals' }, ...inGroup(this.goalGroup).map((k) => {
        const got = taken.includes(k.id), due = !got && reached.includes(k.id), n = Math.min(k.target, k.value(game));
        return h('div', { className: `aim${due ? ' due' : got ? ' got' : ''}` },
          icon(this.goalImage(k), 48),
          h('div', {}, h('b', {}, k.name), h('p', {}, k.text)),
          got ? h('span', { className: 'cost' }, icon(checkIcon(), 24), 'Done')
            : due ? this.button(`claim-${k.id}`, h('span', { className: 'cost' }, 'Collect', icon(this.gem, 20), num(k.gems)), collect([k.id]))
              : h('div', { className: 'row fill' }, this.meter(n / k.target), h('small', {}, `${num(n)}/${num(k.target)}`), h('span', { className: 'cost' }, icon(this.gem, 18), num(k.gems))));
      })),
    ];
  }

  private howTo(): Child[] {
    return [this.tabs(HOW, this.how, (t) => { this.how = t; }, 'how'), h('div', { className: 'entries' }, ...howTo(this.how))];
  }

  fact = (name: string, value: Child): HTMLElement => h('div', {}, h('small', {}, name), h('b', {}, value));

  private cropPages(): Child[] {
    const { game } = this;
    const c = crop(this.bookPick), known = game.isUnlocked(c);
    const how = { cut: 'Cut', pick: 'Pick', pull: 'Pull', chop: 'Chop' }[HARVEST[c.plant].action];
    const { fact } = this;
    return [
      h('div', { className: known ? 'page' : 'page dark' }, icon(cropIcon(c), 96), h('div', {},
        h('h3', {}, known ? c.name : '???'),
        h('div', { className: 'facts' }, ...(known ? [
          fact('Grows', duration(growMs(c))),
          game.season !== undefined && fact(c.plant === 'tree' ? 'Fruit in' : 'Grows in', this.seasonRow(c.seasons)),
          fact('Sells for', this.price(game.priceOf(c.id))),
          fact('Buy for', this.price(game.buyPriceOf(c))),
          c.sapling > 0 && fact('Sapling', this.price(c.sapling)),
          fact('Harvest', how),
          fact('In the silo', num(game.amount(c.id))),
        ] : [fact('Needs', `Farm level ${c.level}`)])))),
      h('div', { className: 'cards small' }, ...CROPS.map((k) => {
        const open = game.isUnlocked(k);
        const b = this.button(`book-${k.id}`, icon(cropIcon(k), 40), () => { this.bookPick = k.id; this.redraw?.(); }, false, open ? 'card' : 'card dark');
        b.setAttribute('aria-pressed', String(k.id === this.bookPick));
        b.setAttribute('aria-label', open ? k.name : `Locked, needs farm level ${k.level}`);
        return b;
      })),
    ];
  }

  private animalPages(): Child[] {
    const { game, fact } = this;
    const id = this.bookPen, p = pen(id), farm = UPGRADES[id][0].farm, known = game.level >= farm;
    return [
      h('div', { className: known ? 'page' : 'page dark' }, icon(animalImage(id), 96), h('div', {},
        h('h3', {}, known ? p.animal : '???'),
        h('div', { className: 'facts' }, ...(known ? [...this.penFacts(id), fact('Lives in', BUILDING_NAMES[id])] : [fact('Needs', `Farm level ${farm}`)])))),
      known && p.loot.length > 0 && game.level >= UPGRADES.butcher[0].farm && h('div', { className: 'row' }, h('b', {}, 'Butcher'), this.lootRow(game.lootOf(id))),
      h('div', { className: 'cards' }, ...PENS.map((k) => {
        const open = game.level >= UPGRADES[k.id][0].farm;
        const b = this.button(`animal-${k.id}`, icon(animalImage(k.id), 64), () => { this.bookPen = k.id; this.redraw?.(); }, false, open ? 'card' : 'card dark');
        b.setAttribute('aria-pressed', String(k.id === id));
        b.setAttribute('aria-label', open ? k.animal : `Locked, needs farm level ${UPGRADES[k.id][0].farm}`);
        return b;
      })),
    ];
  }

  /** A fish stays dark until it was on the hook. Where and when to look for it is written down before. */
  private fishPages(): Child[] {
    const { game, fact } = this;
    const f = fish(this.bookFish), got = game.state.caught[f.id], w = water(f.water), there = game.reaches(w.id);
    const legend = f.rarity === 'legendary';
    return [
      h('div', { className: got ? 'page' : 'page dark' }, icon(fishImage(f.id), 96), h('div', {},
        h('h3', {}, got ? f.name : '???'),
        h('div', { className: 'facts' }, ...(there ? [
          fact('Lives in the', w.name),
          fact('Bites', HOURS_TEXT[f.hours]),
          game.season !== undefined && f.seasons.length < 4 && fact('Around in', this.seasonRow(f.seasons)),
          fact('How often', legend ? `Legendary, from jetty ${LEGENDS_AT}` : { common: 'Common', normal: 'Now and then', rare: 'Rare' }[f.rarity as 'common']),
          ...(got ? [fact('Sells for', this.price(game.priceOf(f.id))), fact('Caught', num(got.n)), fact('Biggest', weightText(got.best))] : []),
        ] : [fact('Needs', w.id === 'cave' ? 'Somebody who finds the lake in the mine' : `Jetty ${w.jetty}`)])))),
      ...WATERS.map((k) => h('div', {}, h('h3', {}, k.name), h('div', { className: 'cards small' }, ...FISH.filter((x) => x.water === k.id).map((x) => {
        const known = x.id in game.state.caught;
        const b = this.button(`fish-${x.id}`, icon(fishImage(x.id), 52), () => { this.bookFish = x.id; this.redraw?.(); }, false, known ? 'card' : 'card dark');
        b.setAttribute('aria-pressed', String(x.id === this.bookFish));
        b.setAttribute('aria-label', known ? x.name : 'Not caught yet');
        return b;
      })))),
    ];
  }

  private dishPages(): Child[] {
    const { game, fact } = this;
    const r = recipe(this.dishPick), known = game.knows(r);
    const cookIt = known && game.hasStation(r.station) && this.button('cook-it', 'Cook this', () => {
      this.kitchen.choose(r);
      this.houseTab = 'cook';
      this.openFarmhouse();
    });
    return [
      h('div', { className: known ? 'page' : 'page dark' }, icon(dishIcon(r), 96), h('div', {},
        h('h3', {}, known ? r.name : '???'),
        h('div', { className: 'facts' }, ...(known ? [
          fact('Needs', h('span', { className: 'row' }, ...r.needs.map((k) => h('span', { className: 'cost', title: nameOf(k.id) }, icon(itemIcon(k.id), 24), `${k.n} ${isFree(k.id) ? nameOf(k.id).toLowerCase() : nameOf(k.id)}`)))),
          fact('Station', STATIONS.find((s) => s.id === r.station)!.name),
          fact('Takes', duration(game.cookMs(r))),
          fact('Sells for', this.price(game.priceOf(r.id))),
          fact('In the barn', num(game.amountAny(r.id))),
          ...(snacksOf(r.id).length ? [fact('As packed lunch', h('span', { className: 'row' }, ...lunchFacts(r.id)))] : []),
        ] : [fact('Needs', `Farm level ${r.level}`)])), cookIt && h('div', { className: 'foot' }, cookIt))),
      h('div', { className: 'cards small' }, ...DISHES.map((k) => {
        const open = game.knows(k);
        const b = this.button(`dish-${k.id}`, icon(dishIcon(k), 40), () => { this.dishPick = k.id; this.redraw?.(); }, false, open ? 'card' : 'card dark');
        b.setAttribute('aria-pressed', String(k.id === this.dishPick));
        b.setAttribute('aria-label', open ? k.name : `Locked, needs farm level ${levelOf(k.id)}`);
        return b;
      })),
    ];
  }

  /** Your own ones first, then what the toolshed has for the harvest. */
  private toolPages(): Child[] {
    const { game } = this;
    return [h('div', { className: 'entries' }, ...this.yard.gearEntries(), ...TOOLS.map((t) => {
      const own = game.hasTool(t.id);
      return h('div', { className: own ? 'entry' : 'entry dark' }, icon(cursorImage(t.id), 48), h('div', {}, h('b', {}, own ? t.name : '???'), h('p', {}, own ? hinted(t.hint) : `Toolshed ${t.shed}`)));
    }))];
  }

  // ---- sound

  private mute(): void {
    const mute = !this.sound.volumes.mute;
    this.sound.set({ mute });
    this.toast(mute ? 'Sound off' : 'Sound on', 'good');
  }

  openSound(): void {
    const { sound } = this;
    const row = (k: Channel, name: string): HTMLElement => {
      const value = h('b', {}, String(sound.volumes[k]));
      const slider = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(sound.volumes[k]), id: `vol-${k}` });
      const fill = (): void => { slider.style.setProperty('--part', `${slider.value}%`); };
      fill();
      slider.oninput = () => {
        sound.set({ [k]: Number(slider.value) });
        value.textContent = slider.value;
        fill();
      };
      // A little sample, so the new volume can be heard.
      slider.onchange = () => { if (k === 'sounds' || k === 'all') sound.play('collect'); };
      return h('label', { className: 'volume' }, h('span', {}, name), slider, value);
    };
    const check = (k: 'mute' | 'back', text: string): HTMLElement => {
      const box = h('input', { type: 'checkbox', checked: sound.volumes[k], id: `sound-${k}` });
      box.onchange = () => { sound.set({ [k]: box.checked }); };
      return h('label', { className: 'check' }, box, text);
    };
    this.show(() => 'Sound', () => [
      row('all', 'Everything'), row('music', 'Music'), row('sounds', 'Sounds'), row('nature', 'Nature'),
      check('mute', 'Mute'), check('back', 'Keep playing while another tab is open'),
      h('p', { className: 'playing' }, this.liveText(() => (sound.title ? `Playing: ${sound.title}` : ''))),
    ]);
    // Redrawing would pull the slider out of the hand.
    this.redraw = undefined;
  }

  // ---- menu

  openMenu(): void {
    const { game } = this, { mute, all } = this.sound.volumes;
    const tile = (img: string, name: string, go: () => void, sub = ''): HTMLElement => h('button', { className: 'card', onclick: go }, icon(img, 44), h('b', {}, name), h('small', {}, sub));
    this.show(() => 'Menu', () => [
      h('div', { className: 'tiles' },
        tile(bookIcon(), 'Farm Book', () => this.openBook('howto')),
        tile(this.gem, 'Achievements', () => this.openBook('goals'), game.claims.length ? `${game.claims.length} to collect` : `${game.state.reached.length}/${GOALS.length}`),
        hasBoard(game.level) && tile(noteIcon(), 'Orders', () => this.openOrders(), game.ordersReady ? `${game.ordersReady} ready` : ''),
        game.season !== undefined && tile(weatherIcon(game.weather), 'Weather', () => this.openBook('sky'), SEASONS[game.season]),
        tile(speakerIcon(!mute && all > 0), 'Sound', () => this.openSound(), mute ? 'Off' : ''),
        tile(buildingImage('barn', 1), 'Saved game', () => this.openSaves())),
      h('div', { className: 'row between' },
        h('span', {}, this.saves.account === 'farm' ? 'Try things out on a second farm. Yours stays as it is.' : 'This is the test farm. Your own farm is waiting unchanged.'),
        h('button', { onclick: () => this.switchAccount() }, this.saves.account === 'farm' ? 'Open test farm' : 'Back to my farm')),
    ]);
  }

  private openSaves(): void {
    const { game } = this;
    const code = h('textarea', { rows: 4, spellcheck: false, placeholder: 'Paste a saved game here', id: 'save-text', aria: { label: 'Saved game as text' } });
    const note = h('p', { role: 'status', className: 'note' });
    const say = (t: string): void => { note.textContent = t; };
    const text = (): string => { this.saveNow(); return toText(game.state); };
    const read = (t: string): void => {
      try {
        game.replace(fromText(t, game.now()));
        this.saveNow();
        this.dialog.close();
        this.toast('Saved game loaded', 'good');
      } catch (e) {
        say(e instanceof Error ? e.message : String(e));
      }
    };
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const f = file.files?.[0]; if (f) read(await f.text()); file.value = ''; } });
    let sure = false;
    const reset = h('button', { className: 'danger', onclick: () => {
      if (!sure) { sure = true; reset.textContent = 'Really delete everything?'; return; }
      game.replace(freshState(game.now(), this.saves.account));
      this.saveNow();
      this.pick(CROPS[0].id);
      this.kitchen.reset();
      this.workshop.reset();
      this.dialog.close();
    } }, 'Start over');

    this.show(() => 'Saved game', () => [
      h('p', {}, 'The game saves by itself in this browser. Take a copy before you clear your browser data or change devices.'),
      TOUCH && !window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && h('p', {}, /iPhone|iPad|iPod/.test(navigator.userAgent)
        ? 'Safari may delete saves of pages you have not opened for a week. Add the game to your home screen to keep them. It starts with a new farm there, so copy yours first and load it there.'
        : 'Add the game to your home screen from the browser menu, and it fills the whole screen.'),
      h('div', { className: 'row' },
        h('button', { onclick: () => {
          const url = URL.createObjectURL(new Blob([text()], { type: 'application/json' }));
          h('a', { href: url, download: 'yamis-farm-save.json' }).click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        } }, 'Download file'),
        h('button', { onclick: async () => {
          code.value = text();
          code.select();
          try { await navigator.clipboard.writeText(code.value); say('Copied. Paste it somewhere safe.'); } catch { say('Select the text below and copy it.'); }
        } }, 'Copy as text')),
      code,
      h('div', { className: 'row' }, h('button', { onclick: () => file.click() }, 'Open file'), h('button', { onclick: () => read(code.value) }, 'Load text'), file),
      note,
      h('div', { className: 'foot' }, h('span', {}, 'Deletes your farm for good.'), reset),
    ]);
    // Static content: redrawing would only throw away what was typed.
    this.redraw = undefined;
  }

  private switchAccount(): void {
    const account = this.saves.account === 'farm' ? 'test' : 'farm';
    this.dialog.close();
    if (this.view !== null) this.leave();
    this.pick(CROPS[0].id);
    this.saves.switchTo(account);
    this.kitchen.reset();
    this.workshop.reset();
    this.dev.hidden = account === 'farm';
    this.dev.replaceChildren(h('b', {}, 'Test farm'),
      ...CHEATS.map((c) => h('button', { onclick: () => c.run(this.game) }, c.name)),
      h('button', { onclick: () => this.switchAccount() }, 'Leave'));
  }

  /** Blocks the game for good, for example when another tab took over. */
  block(title: string, text: string): void {
    this.sound.stop();
    document.body.append(h('div', { className: 'block', role: 'alertdialog' }, h('div', {}, h('h2', {}, title), h('p', {}, text), h('button', { onclick: () => location.reload() }, 'Play here'))));
  }
}
