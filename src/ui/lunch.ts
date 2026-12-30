import type { Game } from '../core/game';
import { nameOf, snacksOf, type Snack } from '../core/recipes';
import { clockIcon, gearIcon, itemIcon, lanternIcon, lunchIcon, toolPicture } from '../art/icons';
import { duration, h, icon, num } from './dom';
import { starRow } from './kitchen';
import type { Ui } from './ui';

/** What a kind of dish is good for, what it says once eaten, and what is missing without one. */
const GOOD: Record<Snack, { why: string; now: (n: string) => string; none: string }> = {
  stew: { why: 'A hot meal makes the lamp last longer.', now: (n) => `${n} more strokes of light`, none: 'No soup or stew in your barn.' },
  sweet: { why: 'Something sweet makes the green zones wider.', now: (n) => `Wider green zones for ${n}`, none: 'Nothing sweet in your barn.' },
  fish: { why: 'After a fish dish, rare fish bite twice as often.', now: (n) => `Rare fish bite twice as often for ${n}`, none: 'No fish dish in your barn.' },
};

const HELPS: Record<Snack, () => [img: string, text: string]> = {
  stew: () => [lanternIcon(), 'More light in the mine'], sweet: () => [toolPicture('axe'), 'Wider green zones in the woods'], fish: () => [gearIcon('rod', 0), 'More rare fish'],
};
/** For the Farm Book: what a dish does on the way, if anything. */
export const lunchFacts = (id: string): HTMLElement[] => snacksOf(id).map((k) => { const [img, text] = HELPS[k](); return h('span', { className: 'cost' }, icon(img, 24), text); });

/** Something to eat on the way: a stew in the mine, sweets in the woods, fish at the water. */
export class Lunch {
  constructor(private game: Game, private ui: Ui) {}

  /** Whether there is a place for it in the bar: from the first dish on that helps. */
  private shows(kind: Snack): boolean {
    return this.game.state.learned.includes('snack') || this.game.snacks(kind).length > 0;
  }

  private has(kind: Snack): number {
    return this.game.snacks(kind).reduce((n, id) => n + this.game.amount(id), 0);
  }

  key(kind: Snack): string {
    return ['lunch', this.shows(kind), this.has(kind), this.game.snackLeft(kind) > 0, kind === 'stew' && this.ui.yard.trip?.fed].join('/');
  }

  slot(kind: Snack): HTMLElement[] {
    const { game, ui } = this, n = this.has(kind), { trip } = ui.yard, on = game.snackLeft(kind) > 0, fed = kind === 'stew' && trip?.fed;
    if (!this.shows(kind)) return [];
    const b = ui.slot('lunch', lunchIcon(), fed ? 'Eaten' : 'Lunch', fed ? '' : on ? ui.barText(() => this.left(kind)) : n ? num(n) : 'None', () => this.open(kind), !n && !on && !fed);
    if (fed) b.classList.add('spent');
    if (on) b.setAttribute('aria-pressed', 'true');
    // Just before the light goes out, somebody who never tried it gets a wink.
    if (kind === 'stew' && n && !fed && trip && trip.lamp <= 8 && !game.state.learned.includes('snack')) b.classList.add('nudge');
    return [b];
  }

  /** How long it still works. Whole minutes are enough until the last one. */
  private left(kind: Snack): string {
    const ms = this.game.snackLeft(kind);
    return duration(ms > 60_000 ? Math.ceil(ms / 60_000) * 60_000 : ms);
  }

  private open(kind: Snack): void {
    const { game, ui } = this, { trip } = ui.yard;
    if (kind === 'stew' && (!trip || trip.over)) return;
    if (kind === 'stew' && trip?.fed) return ui.toast('Once is enough for every way down');
    ui.show(() => 'Packed lunch', () => {
      const list = game.snacks(kind), on = game.snackLeft(kind) > 0, { why, none } = GOOD[kind];
      return [
        h('p', {}, why),
        on && h('div', { className: 'row full' }, icon(clockIcon(), 24), ui.liveText(() => `Still works for ${this.left(kind)}`)),
        list.length ? h('div', { className: 'list' }, ...list.map((id) => {
          const { light, ms } = game.snackOf(kind, id);
          return h('div', { className: 'line' }, icon(itemIcon(id), 44),
            h('div', { className: 'name' }, h('span', { className: 'row' }, h('b', {}, nameOf(id)), starRow(id, 16)), h('span', { className: 'cost' }, icon(light ? lanternIcon() : clockIcon(), 20), light ? `+${light}` : duration(ms))),
            h('b', { title: 'In the barn' }, `×${num(game.amount(id))}`),
            ui.button(`eat-${id}`, 'Eat', () => this.eat(kind, id), on));
        })) : h('div', { className: 'row between' }, h('span', { className: 'empty' }, none), ui.button('kitchen', 'To the kitchen', () => ui.openBuilding('farmhouse'))),
      ];
    });
    ui.narrow();
  }

  private eat(kind: Snack, id: string): void {
    const { ui } = this, { trip } = ui.yard, r = this.game.eat(kind, id);
    if (!r.ok) return ui.toast(r.reason);
    if (trip && r.light) {
      trip.fed = true;
      trip.lamp += r.light;
      trip.full = Math.max(trip.full, trip.lamp);
    }
    ui.close();
    ui.updatePenBar();
    ui.toast(GOOD[kind].now(r.light ? String(r.light) : duration(r.ms)), 'good', true);
  }
}
