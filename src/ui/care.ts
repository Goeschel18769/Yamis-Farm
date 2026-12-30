import { COLLARS, DOG_AT, GRAZERS, MAX_LOVE, MAX_NAME, type GrazerId } from '../core/animals';
import { BUILDING_NAMES } from '../core/balance';
import { DAY_MS } from '../core/clock';
import type { Game } from '../core/game';
import { animalImage } from '../art/animals';
import { COLLAR, dogFace, dogImage } from '../art/dog';
import { heartIcon, itemIcon } from '../art/icons';
import { personImage } from '../art/people';
import { duration, h, icon } from './dom';
import type { Ui } from './ui';
import type { Bar } from './yard';

/** Whoever brings the puppy, by the place in CUSTOMERS. */
const MILA = 2;
export const HERD_NAMES: Record<GrazerId, string> = { coop: 'Chickens', cowbarn: 'Cows', goatshed: 'Goats', fold: 'Sheep' };

/** Everything about friends: the dog, the pasture, and hearts. */
export class Care {
  /** The herd that was picked last. */
  private pick: GrazerId = 'coop';

  constructor(private game: Game, private ui: Ui) {}

  /** Herds that live on the farm. */
  private get herds(): GrazerId[] {
    return GRAZERS.filter((id) => this.game.state.pens[id].animals.length > 0);
  }

  /** The herd on the way to the pasture. */
  get herd(): GrazerId | undefined {
    const { herds, pick } = this;
    return herds.includes(pick) ? pick : herds[0];
  }

  /** Goes to a herd, or to one that still has somebody inside. */
  choose(id?: GrazerId): void {
    const { herds, game } = this, waits = (k: GrazerId): boolean => herds.includes(k) && game.inside(k).length > 0;
    this.pick = id ?? (waits(this.pick) ? this.pick : herds.find(waits) ?? this.pick);
  }

  /** Until tomorrow. */
  tomorrow = (): string => duration(Math.ceil((DAY_MS - (this.game.now() % DAY_MS)) / 60_000) * 60_000);

  bar(): Bar {
    const { game, ui, herds, herd } = this, { dog, pens, buildings } = game.state;
    return {
      key: ['pasture', herd, ...herds.map((id) => `${id}${game.inside(id).length}/${pens[id].animals.length}`), dog?.name, dog?.collar, game.isPup, herd && buildings[herd]].join(),
      slots: () => [
        ...herds.map((id) => {
          const n = game.inside(id).length, b = ui.slot(`herd-${id}`, animalImage(id), HERD_NAMES[id], n ? `${n} inside` : ui.barText(() => `in ${this.tomorrow()}`), () => { this.pick = id; ui.updatePenBar(); });
          b.classList.add('make');
          b.setAttribute('aria-pressed', String(id === herd));
          return b;
        }),
        ...(herd ? [] : [ui.slot('animal', animalImage('coop', 'young'), 'Livestock', '', () => ui.openLivestock('coop'))]),
        ui.slot('dog', dogFace(dog?.collar, game.isPup), dog?.name ?? 'Dog', 'Collar', () => this.openDog()),
        ...(herd ? [ui.slot('pen', ui.house(herd), BUILDING_NAMES[herd], '', () => ui.enterPen(herd))] : []),
      ],
    };
  }

  /** The puppy moves in, or the dog gets another name or collar. */
  openDog(): void {
    const { game, ui } = this, first = game.puppy, { dog } = game.state;
    if (game.level < DOG_AT) return ui.toast(`Needs farm level ${DOG_AT}`);
    let name = dog?.name ?? '', collar = dog?.collar ?? 0, kept = false;
    const keep = (): void => { game.keepDog(name, collar); };
    ui.show(() => (first ? 'A puppy from Mila' : game.dogName), () => {
      const field = h('input', { type: 'text', value: name, maxLength: MAX_NAME, placeholder: 'Give it a name', spellcheck: false, aria: { label: 'Name' }, oninput: () => { name = field.value; }, onchange: () => { name = field.value; if (!first) keep(); } });
      field.dataset.key = 'name';
      return [
        h('div', { className: 'page dog' }, h('div', { className: 'who' }, icon(dogImage(collar, { puppy: game.isPup, sit: true }), 0), first && icon(personImage(MILA), 48)), h('div', {},
          field,
          h('div', { className: 'row collars', role: 'group', aria: { label: 'Collar' } }, ...COLLAR.slice(0, COLLARS).map((color, i) => {
            const b = ui.button(`collar-${i}`, null, () => { collar = i; if (first) ui.refresh(); else keep(); }, false, 'collar');
            b.style.background = color;
            b.setAttribute('aria-label', `Collar ${i + 1}`);
            b.setAttribute('aria-pressed', String(i === collar));
            return b;
          })))),
        h('div', { className: 'row between foot' }, h('p', {}, first ? 'It brings your animals to the pasture, where they find food on their own.' : ''),
          ui.button('keep', first ? 'Welcome home' : 'Done', () => { if (first) { kept = true; keep(); } ui.close(); })),
      ];
    }, undefined, () => {
      // It cannot wait to show what it is for.
      if (kept && this.herds.length) ui.enterPasture();
    });
    ui.narrow();
  }

  /** Everybody of a herd is out. */
  brought(id: GrazerId, stars: number, compost: number): void {
    this.ui.present(h('div', { className: 'built goal out', role: 'status' }, icon(animalImage(id), 44),
      h('div', {}, h('small', {}, 'On the pasture'), this.ui.yard.stars(stars, 28)), h('span', { className: 'cost' }, icon(itemIcon('compost'), 24), `+${compost}`)), 2500);
  }

  /** Five hearts, counted in halves. */
  hearts(love = 0, size = 22): HTMLElement {
    const n = MAX_LOVE / 2;
    return h('span', { className: 'stars', role: 'img', aria: { label: `${love / 2} of ${n} hearts` } }, ...Array.from({ length: n }, (_, k) => icon(heartIcon(Math.max(0, Math.min(2, love - k * 2))), size)));
  }
}
