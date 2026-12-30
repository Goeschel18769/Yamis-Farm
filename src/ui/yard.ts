import type { Game } from '../core/game';
import { DAY_MS } from '../core/clock';
import { GEAR, METALS, MORE_AT, gear, type GearId } from '../core/gear';
import { BENCHES, CRAFTS, MATERIALS, bench, billPrice, craft, material, wood, type BenchId, type Bill, type MaterialId, type WoodId } from '../core/materials';
import { WILD_FOOD, homeOf, seasonOf } from '../core/forage';
import { DISHES, nameOf } from '../core/recipes';
import { FINDS, FIND_GEMS, LAMP, LIFTS, MINE, OIL, find, metres, rowLevel, stopRow } from '../core/rock';
import { SEASONS } from '../core/seasons';
import { animalImage } from '../art/animals';
import { wildImage } from '../art/forage';
import { checkIcon, dropIcon, findImage, gearIcon, gemIcon, itemIcon, lanternIcon, starIcon, toolPicture } from '../art/icons';
import { kilnImage } from '../art/kiln';
import { mineImage, quarryImage } from '../art/rock';
import { woodsImage } from '../art/woods';
import { duration, h, icon, num } from './dom';
import type { Child, CraftId, SiteId, Ui } from './ui';

/** One way down into the mine: how long the lamp still burns, and what is in the basket. */
export interface Trip {
  lamp: number;
  full: number;
  /** Some resin went into the lamp already. Once is enough. */
  oiled: boolean;
  /** Something hot was eaten on the way. That counts once, too. */
  fed: boolean;
  /** Where the lift stands, 0 is the top. */
  stop: number;
  /** Metres below the ground. */
  depth: number;
  /** The lamp is out. */
  over: boolean;
  got: Map<MaterialId, number>;
  finds: { id: string; first: boolean }[];
  /** Takes the lift to another stop. */
  go: (stop: number) => void;
}
export const newTrip = (go: Trip['go']): Trip => ({ lamp: LAMP, full: LAMP, oiled: false, fed: false, stop: 0, depth: 0, over: false, got: new Map(), finds: [], go });

/** What the bar at the bottom shows. It is only drawn again when the key changes. */
export interface Bar { key: string; slots: () => HTMLElement[] }
type Work = Exclude<CraftId, SiteId | 'pasture'>;

/** What the bench does when it is told to go on alone. */
const VERB: Partial<Record<MaterialId, string>> = { plank: 'Saw all', beam: 'Saw all', brick: 'Bake all', glass: 'Melt all', nails: 'Forge all', fittings: 'Forge all', 'gold-bar': 'Cast all' };
/** Where everything is found that nobody makes. */
const SOURCE: Partial<Record<MaterialId, WoodId | 'mine'>> = { log: 'birch', hardwood: 'oak', resin: 'pine', 'copper-ore': 'mine', 'iron-ore': 'mine', 'gold-ore': 'mine', crystal: 'mine' };
const isBench = (id: Work): id is BenchId => BENCHES.some((b) => b.id === id);
/** What so many stars are good for. */
const starText = (n: number): string => (n >= MORE_AT ? 'Wider green zones, and a tenth more of everything' : n > 1 ? 'Wider green zones' : '');

/** Everything about material: the bars of the woods, the benches and the pits, your own tools, and the way down into the mine. */
export class Yard {
  /** What is made by hand on each bench. */
  private picks: Record<BenchId, MaterialId> = { saw: 'plank', kiln: 'brick', forge: 'nails' };
  /** The tool that is being forged. */
  smith: { id: GearId; metal: number } | undefined;
  /** How far it is: in the fire, on the anvil, or in the water. */
  private step = 0;
  /** The way down into the mine that is on right now. */
  trip: Trip | undefined;
  private tool: GearId = 'axe';
  private metal = 1;
  private bookPick: MaterialId = 'log';
  private bookFind = FINDS[0].id;
  private bookWild = WILD_FOOD[0];
  private findTab: 'wild' | 'old' = 'wild';

  constructor(private game: Game, private ui: Ui) {}

  pickOf(id: BenchId): MaterialId {
    const all = this.game.crafts(id);
    return (all.find((c) => c.id === this.picks[id]) ?? all[0] ?? CRAFTS.find((c) => c.bench === id)!).id;
  }

  // ---- the bar at the bottom

  bar(view: Work): Bar {
    return isBench(view) ? (view === 'forge' && this.smith ? this.smithBar(this.smith) : this.benchBar(view)) : view === 'quarry' ? this.quarryBar() : view === 'mine' ? this.mineBar() : this.woodsBar(view);
  }

  /** Something in the yard, and how much of it there is. */
  private info(id: MaterialId, need = 0): HTMLElement {
    const n = this.game.state.yard[id];
    // The picture tells that it is ore.
    return h('span', { className: n < need ? 'slot info poor' : 'slot info', title: material(id).name }, icon(itemIcon(id), 34), h('span', {}, material(id).name.replace(' Ore', '')), h('small', {}, num(n)));
  }

  /** One of your own tools, with the way to a better one. Until there is a forge there is only the old one. */
  toolSlots(id: GearId): HTMLElement[] {
    const { game, ui } = this, { metal, stars } = game.state.gear[id];
    return game.hasBench('forge') ? [ui.slot('gear', gearIcon(id, metal), id === 'rod' ? 'Rod' : gear(id).name, stars ? this.stars(stars, 13) : METALS[metal].name, () => this.openTools(id))] : [];
  }

  private gearKey(id: GearId): string {
    const { metal, stars } = this.game.state.gear[id];
    return `${metal}${stars}${this.game.hasBench('forge')}`;
  }

  private woodsBar(id: WoodId): Bar {
    const { yard } = this.game.state, ids: MaterialId[] = id === 'birch' ? ['log', 'stone'] : id === 'pine' ? ['log', 'resin'] : ['hardwood'];
    return {
      key: [id, ...ids.map((m) => yard[m]), this.gearKey('axe'), this.ui.lunch.key('sweet')].join(),
      slots: () => [...ids.map((m) => this.info(m)), ...this.toolSlots('axe'), ...this.ui.lunch.slot('sweet'), this.ui.slot('saw', toolPicture('saw'), 'Saw', '', () => {
        if (id === 'oak' && this.game.crafts('saw').some((c) => c.id === 'beam')) this.picks.saw = 'beam';
        this.ui.enterWorkshop('saw');
      })],
    };
  }

  /** What goes in, what comes out, and the button that lets the bench work alone. */
  private benchBar(id: BenchId): Bar {
    const { game, ui } = this, { yard } = game.state, all = game.crafts(id), pick = this.pickOf(id), c = craft(pick)!, some = game.batches(pick) > 0;
    const shed = id === 'saw' ? `${game.state.buildings.toolshed}${game.blocker('toolshed') === undefined}` : '';
    return {
      key: [id, pick, some, ...c.needs.map((m) => yard[m.id]), ...all.map((k) => k.id + yard[k.id]), shed].join(),
      slots: () => [
        ...c.needs.map((m) => this.info(m.id, m.n)),
        ...(all.length > 1 ? all.map((k) => {
          const b = ui.slot(`make-${k.id}`, itemIcon(k.id), material(k.id).name, num(yard[k.id]), () => { this.picks[id] = k.id; ui.updatePenBar(); });
          b.classList.add('make');
          b.setAttribute('aria-pressed', String(k.id === pick));
          return b;
        }) : all.map((k) => this.info(k.id))),
        ui.slot('all', animalImage('coop'), VERB[pick]!, ui.barText(() => { const left = game.benchLeft(id); return left ? duration(Math.ceil(left / 1000) * 1000) : `${duration(c.ms)} each`; }), () => { const r = game.load(pick, game.batches(pick)); if (!r.ok) ui.toast(r.reason); }, !some),
        id === 'saw' ? ui.slot('shed', ui.house('toolshed', Math.max(1, game.state.buildings.toolshed)), 'Toolshed', game.blocker('toolshed') === undefined ? 'Upgrade' : game.state.buildings.toolshed ? `Level ${game.state.buildings.toolshed}` : '', () => ui.openToolshed())
          : id === 'kiln' ? ui.slot('way', quarryImage(), 'Quarry', '', () => ui.enterPit('quarry'))
            : ui.slot('tools', gearIcon('pickaxe', Math.max(1, game.metal('pickaxe'))), 'Tools', '', () => this.openTools()),
        ...(id === 'saw' ? [ui.slot('way', woodsImage(), 'Woods', '', () => ui.enterWoods(pick === 'beam' ? 'oak' : undefined))] : id === 'forge' ? [ui.slot('way', mineImage(), 'Mine', '', () => ui.enterPit('mine'))] : []),
      ],
    };
  }

  /** The three steps of a tool. Whoever stops has lost nothing. */
  private smithBar({ id, metal }: { id: GearId; metal: number }): Bar {
    const { ui } = this;
    return {
      key: ['smith', id, metal, this.step].join(),
      slots: () => [
        ...([['Heat', itemIcon('coal')], ['Forge', toolPicture('hammer', this.game.metal('hammer'))], ['Quench', dropIcon()]] as const).map(([name, img], i) => {
          const done = i < this.step, b = h('span', { className: `slot info job-step${done ? ' done' : i === this.step ? ' now' : ''}` }, icon(done ? checkIcon() : img, 34), h('span', {}, name));
          if (i === this.step) b.setAttribute('aria-current', 'step');
          return b;
        }),
        ui.slot('stop', gearIcon(id, metal), 'Stop', gear(id).name, () => { this.smith = undefined; ui.updatePenBar(); }),
      ],
    };
  }

  private quarryBar(): Bar {
    const { game, ui } = this, { wall } = game, all = wall.length, left = wall.filter((k) => k).length, ids = ['stone', 'clay', 'sand', 'coal'] as const;
    return {
      key: ['quarry', left, ...ids.map((m) => game.state.yard[m]), this.gearKey('pickaxe')].join(),
      slots: () => [
        h('span', { className: 'slot info' }, icon(quarryImage(), 34), h('span', {}, left ? 'Rock' : 'Back in'), h('small', {}, left ? `${left}/${all}` : ui.barText(() => duration(Math.ceil((DAY_MS - (game.now() % DAY_MS)) / 60_000) * 60_000)))),
        ...ids.map((m) => this.info(m)),
        ...this.toolSlots('pickaxe'),
        ui.slot('way', kilnImage(), 'Kiln', '', () => ui.enterWorkshop('kiln')),
      ],
    };
  }

  private mineBar(): Bar {
    const { game, ui, trip } = this, { lifts } = game.state.mine, { resin } = game.state.yard;
    if (!trip) return { key: 'mine', slots: () => [] };
    const low = trip.lamp <= 8, haul = [...trip.got];
    return {
      key: ['mine', trip.full, low, trip.oiled, resin, lifts, trip.stop, ...haul.flat(), this.gearKey('pickaxe'), ui.lunch.key('stew')].join(),
      slots: () => [
        h('span', { className: low ? 'slot info poor' : 'slot info', title: 'Strokes until the lamp goes out' }, icon(lanternIcon(), 34), h('span', {}, 'Lamp'), h('small', {}, ui.barText(() => `${Math.max(0, trip.lamp)}/${trip.full}`))),
        this.oilSlot(trip),
        ...ui.lunch.slot('stew'),
        ui.slot('lift', mineImage(), 'Lift', lifts ? `to ${metres(stopRow(lifts))} m` : 'None yet', () => this.openLift()),
        ...this.toolSlots('pickaxe'),
        ...(haul.length ? [h('div', { className: 'slot info haul', title: 'What comes up with you' }, ...haul.map(([id, n]) => h('span', { title: material(id).name }, icon(itemIcon(id), 20), num(n))))] : []),
      ],
    };
  }

  private oilSlot(trip: Trip): HTMLElement {
    const { resin } = this.game.state.yard, b = this.ui.slot('oil', itemIcon('resin'), trip.oiled ? 'Oiled' : `Oil +${OIL}`, trip.oiled ? '' : `${num(resin)} Resin`, () => this.pour(trip), !trip.oiled && !resin);
    if (trip.oiled) b.classList.add('spent');
    return b;
  }

  private pour(trip: Trip): void {
    if (trip.over) return;
    if (trip.oiled) return this.ui.toast('Once is enough for every way down');
    if (!this.game.state.yard.resin) return this.ui.toast('No resin left. It drips out of the pines in the woods.');
    const r = this.game.oil();
    if (!r.ok) return this.ui.toast(r.reason);
    trip.oiled = true;
    trip.lamp += r.light;
    trip.full = Math.max(trip.full, trip.lamp);
    this.ui.updatePenBar();
  }

  // ---- bills

  /** What something takes, and how much of that is there. */
  bill(list: Bill): HTMLElement[] {
    const { yard } = this.game.state;
    return list.map(({ id, n }) => h('span', { className: yard[id] >= n ? 'cost' : 'cost short', title: material(id).name, aria: { label: `${material(id).name}: ${num(yard[id])} of ${num(n)}` } }, icon(itemIcon(id), 26), h('span', {}, `${num(Math.min(yard[id], n))}/${num(n)}`)));
  }

  /** What to do about a bill that is short of something: pay for the rest, or go and get it. So many coins are kept for something else. */
  lack(list: Bill, keep = 0): HTMLButtonElement[] {
    const { game, ui } = this, short = list.map((m) => ({ id: m.id, n: m.n - game.state.yard[m.id] })).filter((m) => m.n > 0);
    if (!short.length) return [];
    const sold = short.every((m) => game.wares.includes(material(m.id))), price = billPrice(short), way = this.wayTo(short[0].id);
    return [
      ...(sold ? [ui.button('lack', h('span', {}, 'Buy material ', ui.price(price)), () => { const r = game.buyMaterial(short); if (!r.ok) ui.toast(r.reason); }, game.state.coins < price + keep, 'second')] : []),
      ui.button('way', way.name, way.go),
    ];
  }

  /** Where more of something comes from: its bench if there is enough to work with, or else the place where that is found. */
  wayTo(id: MaterialId): { name: string; go: () => void } {
    const { game, ui } = this, c = craft(id);
    if (c && game.batches(id) + game.queued(id) > 0) return { name: `To the ${bench(c.bench).name.toLowerCase()}`, go: () => { this.picks[c.bench] = id; ui.enterWorkshop(c.bench); } };
    const raw = c?.needs.find((m) => game.state.yard[m.id] < m.n)?.id ?? id, at = SOURCE[raw];
    if (at === 'mine') return { name: 'To the mine', go: () => ui.enterPit('mine') };
    // Before there is a quarry, the woods have some stones.
    if (at || !game.hasQuarry) return { name: 'To the woods', go: () => ui.enterWoods(at ?? 'birch') };
    return { name: 'To the quarry', go: () => ui.enterPit('quarry') };
  }

  // ---- your own tools

  stars(n: number, size = 22): HTMLElement {
    return h('span', { className: 'stars', role: 'img', aria: { label: `${n} of ${MORE_AT} stars` } }, ...Array.from({ length: MORE_AT }, (_, k) => icon(starIcon(k < n), size)));
  }

  /** The metal that comes next for a tool, or the one it has when nothing better is open. */
  private next(id: GearId): number {
    const now = this.game.metal(id);
    return Math.max(1, now + 1 < METALS.length && METALS[now + 1].level <= this.game.level ? now + 1 : now);
  }

  /** Five tools, four metals, and what the forge wants for them. */
  openTools(id = this.tool): void {
    const { game, ui } = this;
    this.tool = id;
    this.metal = this.next(id);
    ui.show(() => 'Your tools', () => {
      const g = gear(this.tool), { metal } = this, own = game.state.gear[g.id], reason = game.gearBlocker(g.id, metal), bill = game.gearBill(g.id, metal), short = bill.some((m) => game.state.yard[m.id] < m.n);
      const open = game.level >= METALS[metal].level, again = metal === own.metal, done = metal < own.metal || (again && own.stars >= MORE_AT);
      return [
        h('div', { className: 'cards five' }, ...GEAR.map((k) => {
          const now = game.state.gear[k.id], b = ui.button(`gear-${k.id}`, null, () => { this.tool = k.id; this.metal = this.next(k.id); ui.refresh(); }, false, 'card');
          b.append(icon(gearIcon(k.id, now.metal), 44), h('b', {}, k.name), h('small', {}, now.metal ? this.stars(now.stars, 14) : METALS[0].name));
          b.setAttribute('aria-pressed', String(k === g));
          return b;
        })),
        h('div', { className: 'metals' }, ...METALS.slice(1).map((m, i) => {
          const k = i + 1, b = ui.button(`metal-${k}`, null, () => { this.metal = k; ui.refresh(); }, false, game.level >= m.level ? 'metal' : 'metal dark');
          b.append(icon(gearIcon(g.id, k), 40), h('span', {}, h('b', {}, m.name), h('small', {}, g.does[i])), ...(k <= own.metal ? [icon(checkIcon(), 24)] : game.level < m.level ? [h('small', {}, `Farm ${m.level}`)] : []));
          b.setAttribute('aria-pressed', String(k === metal));
          return b;
        })),
        h('div', { className: 'upgrade' },
          h('div', { className: 'row between' }, h('h3', {}, `${METALS[metal].name} ${g.name}`), again && this.stars(own.stars)),
          again && h('p', {}, own.stars < MORE_AT ? 'Three stars mean wider green zones and a tenth more of everything. Going over it again never makes it worse.' : starText(own.stars)),
          h('div', { className: 'row between foot' },
            h('div', { className: 'row' }, ...(done || !open ? [] : this.bill(bill))),
            h('div', { className: 'row ways' }, ...(short && open && !done ? this.lack(bill) : [ui.button('forge', done ? (again ? 'As good as it gets' : 'You have a better one') : !open ? reason! : again ? 'Go over it again' : 'Forge it', () => this.begin(g.id, metal), reason !== undefined)])))),
      ];
    });
  }

  private begin(id: GearId, metal: number): void {
    const { ui } = this;
    if (ui.view === 'forge') ui.close();
    else ui.enterWorkshop('forge');
    // Whoever walks out of the forge puts the tool away, so it is picked up after walking in.
    this.smith = { id, metal };
    this.step = 0;
    ui.updatePenBar();
  }

  /** The scene tells how far the tool is. */
  smithing(step: number): void {
    this.step = step;
    this.ui.updatePenBar();
  }

  /** The tool comes out of the water. */
  forged(id: GearId, metal: number, stars: number, better: boolean): void {
    this.smith = undefined;
    this.ui.updatePenBar();
    this.ui.present(h('div', { className: 'built forged', role: 'status' }, icon(gearIcon(id, metal), 72), h('h2', {}, `${METALS[metal].name} ${gear(id).name}`), this.stars(stars, 28),
      h('p', {}, better ? gear(id).does[metal - 1] : 'Not better than last time, so you keep the one you have.'), better && stars > 1 && h('p', {}, starText(stars))), 5000, 'built');
  }

  // ---- mine

  /** Where the lift can stop, from the top down. */
  private stops(now: number, go: (stop: number) => void): HTMLElement {
    const { lifts } = this.game.state.mine;
    return h('div', { className: 'row stops' }, ...Array.from({ length: lifts + 1 }, (_, k) => {
      const b = this.ui.button(`stop-${k}`, k ? `${metres(stopRow(k))} m` : 'Top', () => go(k));
      b.setAttribute('aria-pressed', String(k === now));
      return b;
    }));
  }

  /** The way to another stop, and what the next one takes. */
  private openLift(): void {
    const { game, ui, trip } = this;
    if (!trip || trip.over) return;
    ui.show(() => 'Lift', () => {
      const { lifts } = game.state.mine, next = game.nextLift, reason = game.liftBlocker(), short = next && next.bill.some((m) => game.state.yard[m.id] < m.n);
      return [
        lifts > 0 && this.stops(trip.stop, (k) => { ui.close(); trip.go(k); ui.updatePenBar(); }),
        next ? h('div', { className: 'upgrade' },
          h('h3', {}, `Next stop: ${metres(next.row)} m`),
          h('p', {}, reason?.startsWith('Dig') ? `Dig straight down until you are ${metres(next.row)} m deep, then nail the platform down.` : 'Four strokes on the boards at the bottom of the shaft, and the next way down starts there.'),
          h('div', { className: 'row between foot' }, h('div', { className: 'row' }, ...this.bill(next.bill)), short && h('div', { className: 'row ways' }, ...this.lack(next.bill))))
          : h('p', {}, lifts >= LIFTS ? 'It goes all the way down.' : `The next stop needs farm level ${rowLevel(stopRow(lifts + 1))}.`),
      ];
    });
    ui.narrow();
  }

  /** Back in the daylight: what is in the basket, and where the next way down begins. */
  tripOver(start: (stop: number) => void): void {
    const { game, ui, trip } = this;
    if (!trip) return;
    let stop = game.state.mine.lifts;
    ui.show(() => 'Back in the daylight', () => [
      h('div', { className: 'gains basket' }, ...[...trip.got].map(([id, n]) => h('span', { className: 'gain', title: material(id).name }, icon(itemIcon(id), 34), h('b', {}, `+${num(n)}`))),
        ...trip.finds.map((f) => h('span', { className: 'gain' }, icon(findImage(f.id), 34), h('small', {}, find(f.id).name)))),
      !trip.got.size && !trip.finds.length && h('p', { className: 'empty' }, 'Nothing but earth this time.'),
      h('p', {}, `The lamp is out. You got ${trip.depth} m deep.`),
      game.state.mine.lifts > 0 && h('div', { className: 'row between' }, h('span', {}, 'Next time start at'), this.stops(stop, (k) => { stop = k; ui.refresh(); })),
      h('div', { className: 'row between foot' }, ui.button('home', 'Back to the farm', () => ui.leave(), false, 'second'), ui.button('down', 'Down again', () => ui.close())),
    ], undefined, () => { if (ui.view === 'mine') start(stop); });
    ui.narrow();
  }

  /** Something old turned up. The first one of its kind gets a card. */
  found(id: string, first: boolean): void {
    if (!first) return;
    this.bookFind = id;
    this.findTab = 'old';
    this.ui.showCard(h('img', { src: findImage(id), alt: '', className: 'px', style: 'height:78px;width:auto', draggable: false }), find(id).name, h('span', { className: 'cost' }, icon(gemIcon(), 24), `+${FIND_GEMS}`), h('span', { className: 'news' }, 'New in your Farm Book'));
  }

  /** The same for what grows in the woods. */
  gathered(id: string): void {
    this.bookWild = id;
    this.findTab = 'wild';
    this.ui.showCard(icon(wildImage(id), 90), nameOf(id), h('span', { className: 'news' }, 'New in your Farm Book'));
  }

  // ---- Farm Book

  materialPages(): Child[] {
    const { game, ui } = this, m = material(this.bookPick), known = game.level >= m.level, c = craft(m.id);
    return [
      h('div', { className: known ? 'page' : 'page dark' }, icon(itemIcon(m.id), 96), h('div', {},
        h('h3', {}, known ? m.name : '???'),
        known && h('p', {}, m.from),
        h('div', { className: 'facts' }, ...(known ? [
          ui.fact('In your yard', num(game.state.yard[m.id])),
          c && ui.fact('Made of', h('span', { className: 'cost' }, ...c.needs.flatMap((k) => [icon(itemIcon(k.id), 24), String(k.n)]), `→ ${c.n}`)),
          c && ui.fact('Alone', duration(c.ms)),
          m.price !== undefined && ui.fact('Buy for', ui.price(m.price)),
        ].filter((f): f is HTMLElement => !!f) : [ui.fact('Needs', `Farm level ${m.level}`)])))),
      h('div', { className: 'cards small' }, ...MATERIALS.map((k) => {
        const open = game.level >= k.level, b = ui.button(`material-${k.id}`, icon(itemIcon(k.id), 40), () => { this.bookPick = k.id; ui.refresh(); }, false, open ? 'card' : 'card dark');
        b.setAttribute('aria-pressed', String(k.id === m.id));
        b.setAttribute('aria-label', open ? k.name : `Locked, needs farm level ${k.level}`);
        return b;
      })),
    ];
  }

  /** Your own tools, and what the next metal would add. */
  gearEntries(): HTMLElement[] {
    const { game, ui } = this;
    return GEAR.map((g) => {
      const { metal, stars } = game.state.gear[g.id], next = METALS[metal + 1], b = ui.button(`tool-${g.id}`, null, () => { if (game.hasBench('forge')) this.openTools(g.id); else ui.toast(`Needs farm level ${bench('forge').level}`); }, false, 'entry');
      b.append(icon(gearIcon(g.id, metal), 48), h('div', {}, h('span', { className: 'row' }, h('b', {}, `${METALS[metal].name} ${g.name}`), stars > 0 && this.stars(stars, 18)),
        ...(metal ? [h('p', {}, g.does[metal - 1])] : []), next && h('p', {}, h('i', {}, `${next.name}, farm level ${next.level}: ${g.does[metal]}`))));
      return b;
    });
  }

  /** Everything that was found, in the woods and below the ground. */
  findPages(): Child[] {
    const { game: { state }, ui } = this, count = (list: object, all: readonly unknown[]): string => `${Object.keys(list).length}/${all.length}`;
    return [
      ui.tabs([['wild', 'From the Woods', count(state.foraged, WILD_FOOD)], ['old', 'Old Things', count(state.finds, FINDS)]], this.findTab, (t) => { this.findTab = t; }, 'found'),
      ...(this.findTab === 'wild' ? this.wildPage() : this.oldPage()),
    ];
  }

  private wildPage(): Child[] {
    const { game, ui } = this, id = this.bookWild, n = game.state.foraged[id] ?? 0, home = wood(homeOf(id)), open = game.level >= home.level;
    return [
      h('div', { className: n ? 'page' : 'page dark' }, icon(wildImage(id, n > 0), 96), h('div', {},
        h('h3', {}, n ? nameOf(id) : '???'),
        h('div', { className: 'facts' },
          ui.fact('Where', !open ? `${home.name}, from farm level ${home.level}` : game.season === undefined ? home.name : `${home.name}, in ${SEASONS[seasonOf(id)].toLowerCase()}`),
          ...(n ? [
            ui.fact('Found', num(n)), ui.fact('In the barn', num(game.amount(id))), ui.fact('Sells for', ui.price(game.priceOf(id))),
            ui.fact('Good for', h('span', { className: 'row' }, ...DISHES.filter((r) => r.needs.some((k) => k.id === id)).map((r) => h('span', { className: 'cost' }, icon(itemIcon(r.id), 24), game.knows(r) ? r.name : `A dish from farm level ${r.level}`)))),
          ] : [])))),
      h('div', { className: 'cards finds' }, ...WILD_FOOD.map((k) => {
        const known = k in game.state.foraged, b = ui.button(`wild-${k}`, icon(wildImage(k, known), 60), () => { this.bookWild = k; ui.refresh(); }, false, known ? 'card' : 'card dark');
        b.setAttribute('aria-pressed', String(k === id));
        b.setAttribute('aria-label', known ? nameOf(k) : 'Not found yet');
        return b;
      })),
    ];
  }

  private oldPage(): Child[] {
    const { game, ui } = this, f = find(this.bookFind), n = game.state.finds[f.id] ?? 0, place = f.in === 'chest' ? 'In old chests' : 'In the rock';
    return [
      h('div', { className: n ? 'page' : 'page dark' }, icon(findImage(f.id, n > 0), 96), h('div', {},
        h('h3', {}, n ? f.name : '???'),
        h('div', { className: 'facts' }, ui.fact('Where', f.zone ? `${place}, below ${f.zone * MINE.zone * MINE.metres} m` : `${place}, not deep down`), ...(n ? [ui.fact('Found', num(n))] : [])))),
      h('div', { className: 'cards finds' }, ...FINDS.map((k) => {
        const known = k.id in game.state.finds, b = ui.button(`find-${k.id}`, icon(findImage(k.id, known), 60), () => { this.bookFind = k.id; ui.refresh(); }, false, known ? 'card' : 'card dark');
        b.setAttribute('aria-pressed', String(k === f));
        b.setAttribute('aria-label', known ? k.name : 'Not found yet');
        return b;
      })),
    ];
  }
}
