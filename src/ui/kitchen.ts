import { homeOf, isWildFood, seasonOf } from '../core/forage';
import { isRawId } from '../core/goods';
import { wood } from '../core/materials';
import { SEASONS } from '../core/seasons';
import { BUILDING_NAMES, MAX_PLACES } from '../core/balance';
import type { Game } from '../core/game';
import { RECIPES, STATIONS, fits, hasStars, isFree, nameOf, placesOf, rate, recipe, starsOf, station as kindOf, yieldOf, type Recipe, type StationId, type StationKind } from '../core/recipes';
import { fish, isFishId, water } from '../core/fish';
import { cursorImage } from '../art/cursors';
import { clockIcon, itemIcon, starIcon } from '../art/icons';
import { dishIcon, stationImage } from '../art/kitchen';
import { duration, h, icon, num } from './dom';
import { Hands } from './hands';
import type { Child, Ui } from './ui';

/** The kitchen in the farmhouse, or the workshop at the butcher's: choose a station and a recipe, put the ingredients in, start. */
export class Kitchen {
  private stock: readonly StationKind[];
  private station: StationId;
  private recipe: Recipe;
  /** One ingredient for every place of the recipe. */
  private picks: (string | undefined)[] = [];
  /** The dish that is being made by hand right now. */
  private hands: Hands | undefined;

  constructor(private game: Game, private ui: Ui, at: StationKind['at']) {
    this.stock = STATIONS.filter((s) => s.at === at);
    this.station = this.stock[0].id;
    this.recipe = RECIPES.find((r) => r.station === this.station)!;
  }

  /** Opens with a certain recipe on the table. */
  choose(r: Recipe): void {
    this.station = r.station;
    this.recipe = r;
    this.picks = this.game.hasHelper ? this.game.fill(r) : [];
  }

  reset(): void {
    this.hands?.stop();
    this.hands = undefined;
    this.choose(RECIPES.find((r) => r.station === this.stock[0].id)!);
  }

  /** Name of the dish while somebody works on it. */
  get work(): string | undefined {
    return this.hands?.title;
  }

  /** Works on the first dish of this station that nobody has touched yet. */
  private begin(): void {
    const job = this.game.handJob(this.station);
    if (!job) return this.ui.refresh();
    this.hands = new Hands(this.game, this.ui, this.station, job, () => this.stop());
    this.ui.refresh();
    this.hands.focus();
  }

  /** Back to the recipes. A dish that was not finished by hand simply goes on cooking. */
  stop(): void {
    if (!this.hands) return;
    this.hands.stop();
    this.hands = undefined;
    this.ui.refresh();
    this.ui.focus('hand', 'cook', `station-${this.station}`);
  }

  private select(id: StationId): void {
    const r = this.recipe.station === id ? this.recipe : RECIPES.find((k) => k.station === id && this.game.knows(k));
    if (r) this.choose(r);
    else this.station = id;
    this.ui.refresh();
  }

  /** Units of an ingredient that are not on the table yet. */
  private left(id: string): number {
    return this.game.amount(id) - this.picks.filter((p) => p === id).length;
  }

  private add(id: string): void {
    const places = placesOf(this.recipe);
    const empty = places.map((_, i) => i).filter((i) => !this.picks[i] && fits(places[i], id));
    const at = empty.find((i) => !isFree(places[i])) ?? empty[0];
    if (at === undefined || this.left(id) < 1) return;
    this.picks[at] = id;
    this.ui.refresh();
  }

  body(): Child[] {
    const { game } = this;
    if (this.hands) return [this.hands.el];
    const places = placesOf(this.recipe);
    // Goods may have been sold or cooked in the meantime.
    const used = new Map<string, number>();
    this.picks = places.map((place, i) => {
      const p = this.picks[i];
      const n = p === undefined ? 0 : (used.get(p) ?? 0) + 1;
      if (p === undefined || !fits(place, p) || n > game.amount(p)) return undefined;
      used.set(p, n);
      return p;
    });
    // A dish that gets ready changes the picture.
    const ready = (): number => this.stock.reduce((n, s) => n + game.state.kitchen[s.id].jobs.filter((j) => j.done <= game.now()).length, 0);
    const now = ready();
    this.ui.live.push(() => { if (ready() !== now) this.ui.refresh(); });

    const open = game.hasStation(this.station);
    return [this.stations(), open && this.queue(), open && this.recipes(), open && this.table(places), open && this.pantry(places)];
  }

  private stations(): HTMLElement {
    const { game, ui } = this;
    return h('div', { className: 'stations', style: `--n:${Math.max(4, this.stock.length)}` }, ...this.stock.map((s) => {
      const { jobs } = game.state.kitchen[s.id];
      const own = game.hasStation(s.id);
      const done = jobs.filter((j) => j.done <= game.now()).length, last = jobs.at(-1);
      const b = ui.button(`station-${s.id}`, null, () => this.select(s.id), !own, own ? 'station' : 'station dark');
      b.append(
        icon(stationImage(s.id, jobs.length > done), 0), h('span', {}, s.name),
        h('small', {}, !own ? `${BUILDING_NAMES[s.at]} ${s.house}` : done ? h('b', {}, `${done} ready`) : last ? ui.liveText(() => duration(Math.max(0, last.done - game.now()))) : ''));
      b.setAttribute('aria-pressed', String(own && s.id === this.station));
      return b;
    }));
  }

  /** What is cooking, waiting and ready on this station. */
  private queue(): HTMLElement {
    const { game, ui, station } = this;
    const { jobs, places } = game.state.kitchen[station];
    const slots = Array.from({ length: Math.max(places, jobs.length) }, (_, i) => {
      const job = jobs[i];
      if (!job) return h('span', { className: 'job empty' });
      const r = recipe(job.dish), out = yieldOf(r.id), face = r.gives ? itemIcon(out.id) : dishIcon(r), done = job.done <= game.now();
      if (done) {
        const b = ui.button(`job${i}`, icon(face, 40), () => {
          const res = game.collect(station);
          if (!res.ok) ui.toast(res.reason);
        }, false, 'job done');
        b.setAttribute('aria-label', `Take ${r.name}`);
        b.title = r.name;
        return b;
      }
      const cooking = job.start <= game.now();
      const bar = h('i');
      const fill = (): void => { bar.style.width = `${Math.min(100, Math.max(0, (game.now() - job.start) / (job.done - job.start)) * 100)}%`; };
      fill();
      ui.live.push(fill);
      return h('span', { className: cooking ? 'job' : 'job waiting', title: r.name }, icon(face, 40), starRow(job.dish, 11), cooking && h('div', { className: 'xp' }, bar));
    });
    const running = jobs.find((j) => j.start <= game.now() && j.done > game.now());
    // One more place, for this station only.
    const next = game.nextPlace(station), early = game.placeWait(station);
    const more = next && ui.button('place+', null, () => {
      const res = game.buyPlace(station);
      if (!res.ok) ui.toast(res.reason);
    }, early !== undefined || game.state.coins < next.coins, 'job more');
    if (more) {
      more.append(h('span', {}, '+'), early ? h('small', {}, early.replace('Farmhouse', 'House').replace('Farm level', 'Farm')) : ui.price(next.coins, 12));
      more.title = `Place ${next.n} of ${MAX_PLACES}${early ? `, needs ${early.toLowerCase()}` : ''}`;
      more.setAttribute('aria-label', `Buy one more place, ${next.coins} coins${early ? `, needs ${early.toLowerCase()}` : ''}`);
    }
    const hand = game.handJob(station) && ui.button('hand', null, () => this.begin(), false, game.state.counts.byhand ? 'by-hand' : 'by-hand nudge');
    hand?.append(icon(cursorImage('hand'), 26), 'By hand');
    if (hand) hand.title = 'Half the time, and a better dish';
    return h('div', { className: 'row queue' }, ...slots, more,
      running && ui.liveText(() => duration(Math.max(0, running.done - game.now()))), hand);
  }

  private recipes(): HTMLElement {
    const { game, ui } = this;
    // What can be cooked, and the next one to look forward to.
    const all = RECIPES.filter((r) => r.station === this.station);
    const list = all.slice(0, all.filter((r) => game.knows(r)).length + 1);
    return h('div', { className: 'cards recipes' }, ...list.map((r) => {
      const known = game.knows(r);
      const b = ui.button(`recipe-${r.id}`, null, () => { this.choose(r); ui.refresh(); }, !known, known ? 'card' : 'card dark');
      b.append(icon(dishIcon(r), 36), h('small', {}, known ? r.name : `Farm ${r.level}`));
      b.setAttribute('aria-pressed', String(known && r === this.recipe));
      return b;
    }));
  }

  /** The chosen recipe: one place per ingredient, and what comes out. */
  private table(places: string[]): HTMLElement {
    const { game, ui, recipe: r, picks } = this;
    const full = !picks.includes(undefined);
    const missing = new Map<string, number>();
    const slots = places.map((place, i) => {
      const p = picks[i];
      if (p !== undefined) {
        const b = ui.button(`place${i}`, icon(itemIcon(p), 40), () => { this.picks[i] = undefined; ui.refresh(); }, false, 'place');
        b.title = nameOf(p);
        b.setAttribute('aria-label', `Take out ${nameOf(p)}`);
        return b;
      }
      const free = isFree(place);
      if (!free) missing.set(place, (missing.get(place) ?? 0) + 1);
      const none = !free && this.left(place) < (missing.get(place) ?? 0);
      const made = !free && RECIPES.find((k) => k.id === place);
      // A missing part leads to its own recipe, a missing crop to the market.
      const b = ui.button(`place${i}`, icon(itemIcon(place), 40), () => {
        if (!none) return free ? undefined : this.add(place);
        if (made) this.choose(made);
        else if (isRawId(place)) return ui.toast(`${nameOf(place)} is missing. ${place === 'bait' ? 'Tie some in the workshop.' : isFishId(place) ? `It lives in the ${water(fish(place).water).name.toLowerCase()}.` : isWildFood(place) ? `Look under the ${wood(homeOf(place)).name.toLowerCase()}${game.season === undefined ? '' : ` in ${SEASONS[seasonOf(place)].toLowerCase()}`}.` : 'It comes from your animals.'}`);
        else ui.shop(place);
        ui.refresh();
      }, false, none ? 'place open none' : 'place open');
      b.title = nameOf(place);
      b.setAttribute('aria-label', none ? `${nameOf(place)} is missing` : `Place for ${nameOf(place)}`);
      return b;
    });
    const stars = hasStars(r) ? rate(r, picks) : 0;
    const wait = game.state.kitchen[r.station].jobs.length >= game.state.kitchen[r.station].places;
    const cook = ui.button('cook', kindOf(r.station).at === 'farmhouse' ? 'Cook' : 'Start', () => {
      const res = game.cook(r.id, picks);
      if (!res.ok) return ui.toast(res.reason);
      this.picks = game.hasHelper ? game.fill(r) : [];
      ui.refresh();
    }, !full || wait, full && !wait && !game.state.stats.cooked ? 'nudge' : '');
    return h('div', { className: 'table' },
      h('div', { className: 'row between' },
        h('h3', {}, r.name),
        h('div', { className: 'row facts' },
          stars > 0 && h('span', { className: 'stars', title: 'Different and finer ingredients give more stars', aria: { label: `${stars} of 3 stars` } }, ...[1, 2, 3].map((k) => icon(starIcon(k <= stars), 22))),
          h('span', { className: 'price' }, icon(clockIcon(), 18), duration(game.cookMs(r))),
          ui.price(r.gives ? game.priceOf(r.gives.id) * r.gives.n : game.priceOf(r.id), 18))),
      h('div', { className: 'row between foot' }, h('div', { className: 'row places' }, ...slots, h('span', { className: 'into' }), icon(r.gives ? itemIcon(r.gives.id) : dishIcon(r), 56), r.gives && h('b', { className: 'times' }, `×${r.gives.n}`)), cook));
  }

  /** Everything from the silo and the barn that fits, to click or to drag onto the table. */
  private pantry(places: string[]): HTMLElement | false {
    const { game } = this;
    const fitting = [...game.contents('silo'), ...game.contents('barn')].filter((id) => places.some((p) => fits(p, id)));
    if (!fitting.length) return false;
    const open = (id: string): boolean => places.some((p, i) => !this.picks[i] && fits(p, id));
    const first = game.state.stats.cooked ? undefined : fitting.find((id) => this.left(id) > 0 && open(id));
    const box = h('div', { className: 'row pantry' }, ...fitting.map((id) => {
      const n = this.left(id);
      // Clicks are handled on release, together with dragging. Only the keyboard gets here.
      const b = h('button', { className: `slot${id === first ? ' nudge' : ''}`, disabled: n < 1 || !open(id), title: nameOf(id), onclick: (e) => { if (e.detail === 0) this.add(id); } }, icon(itemIcon(id), 34), h('span', {}, nameOf(id)), h('small', {}, num(n)));
      b.dataset.key = `pantry-${id}`;
      b.addEventListener('pointerdown', (e) => this.drag(e, id));
      return b;
    }));
    return box;
  }

  private drag(e: PointerEvent, id: string): void {
    if (e.button !== 0) return;
    const ghost = h('div', { className: 'ghost', hidden: true }, icon(itemIcon(id), 44));
    (e.target as HTMLElement).closest('dialog')?.append(ghost);
    let moved = false;
    const move = (m: PointerEvent): void => {
      moved ||= Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > 6;
      ghost.hidden = !moved;
      ghost.style.left = `${m.clientX}px`;
      ghost.style.top = `${m.clientY}px`;
    };
    const end = (m: PointerEvent): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      ghost.remove();
      if (m.type === 'pointerup' && (!moved || document.elementFromPoint(m.clientX, m.clientY)?.closest('.table'))) this.add(id);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }
}

export const starRow = (id: string, size = 12): HTMLElement | false => starsOf(id) > 1 && h('span', { className: 'stars' }, ...Array.from({ length: starsOf(id) }, () => icon(starIcon(), size)));
