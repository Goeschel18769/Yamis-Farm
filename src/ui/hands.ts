import { cursor } from '../art/cursors';
import { clockIcon, itemIcon, starIcon } from '../art/icons';
import { dishIcon } from '../art/kitchen';
import { HAND } from '../core/balance';
import type { Game } from '../core/game';
import { good as goodOf } from '../core/goods';
import { STARS, hasStars, recipe, starsOf, station as kindOf, yieldOf, type StationId } from '../core/recipes';
import type { Job } from '../core/state';
import type { View } from '../scene/place';
import { crisp } from '../scene/screen';
import { duration, h, icon } from './dom';
import { HOW, NEEDS, workAt, type Work } from './gestures';
import type { Ui } from './ui';

/** Seconds from the last move to the result, and how long that stays. */
const AFTER = 0.55, SHOWN = 1.9;
/** The picture does not get any coarser than this. */
const BIGGEST = 4;
const SIDE: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1, ' ': 0, Enter: 0 };

/** One dish that is made by hand: a picture to work in, how it went so far, and what comes of it. */
export class Hands {
  readonly el: HTMLElement;
  private canvas = h('canvas', { className: 'px', tabIndex: 0 });
  private stage = h('div', { className: 'stage' }, this.canvas);
  private view: View;
  private work: Work;
  private marks: boolean[] = [];
  private score = h('div', { className: 'score' });
  private frame = 0;
  private last = 0;
  /** Seconds since the last move. */
  private after = 0;
  private served = false;
  private dead = false;
  private watch = new ResizeObserver(() => this.fit());
  private finger: number | undefined;

  constructor(private game: Game, private ui: Ui, private station: StationId, private job: Job, private leave: () => void) {
    const r = recipe(job.dish), calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.view = { c: this.canvas.getContext('2d')!, w: NEEDS.w, h: NEEDS.h, top: 0, bottom: 0, bar: 0, zoom: 1, touch: false, calm };
    this.work = workAt(station, { view: this.view, recipe: r, known: game.state.learned.includes(`cook-${station}`), told: (good) => this.told(good), play: (id, gap) => ui.sound.play(id, gap) });
    this.canvas.setAttribute('role', 'application');
    this.canvas.setAttribute('aria-label', `${kindOf(station).name}. ${HOW[station]}. The space bar and the arrow keys work as well.`);
    this.el = h('div', { className: 'hands' }, this.stage, h('div', { className: 'row between' }, this.score, ui.button('hands-back', 'Back', () => leave())));
    this.drawScore();
    this.listen();
    this.watch.observe(this.stage);
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }

  get title(): string {
    return recipe(this.job.dish).name;
  }

  focus(): void {
    this.canvas.focus({ preventScroll: true });
  }

  stop(): void {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.watch.disconnect();
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('keyup', this.onKey, true);
  }

  // ---- hands

  private listen(): void {
    const { canvas, view } = this, at = (e: PointerEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / view.zoom, (e.clientY - b.top) / view.zoom]; };
    const up = (e: PointerEvent): void => {
      if (this.finger !== e.pointerId) return;
      this.finger = undefined;
      this.work.up();
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || this.finger !== undefined) return;
      e.preventDefault();
      this.focus();
      canvas.setPointerCapture(e.pointerId);
      this.finger = e.pointerId;
      view.touch = e.pointerType === 'touch';
      this.work.idle = 0;
      this.work.down(...at(e));
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.finger !== undefined && this.finger !== e.pointerId) return;
      const held = this.finger !== undefined;
      if (held) this.work.idle = 0;
      for (const p of e.getCoalescedEvents?.() ?? []) this.work.move(...at(p), held);
      this.work.move(...at(e), held);
    });
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('keyup', this.onKey, true);
  }

  private onKey = (e: KeyboardEvent): void => {
    if (!(e.key in SIDE) || e.target instanceof HTMLButtonElement || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (e.repeat) return;
    this.work.idle = 0;
    this.work.key(e.type === 'keydown', SIDE[e.key]);
  };

  // ---- the picture

  /** As big as it fits, in whole dots of the display. */
  private fit(): void {
    const { stage, canvas, view } = this, { clientWidth: w, clientHeight: hi } = stage;
    if (!w || !hi) return;
    const zoom = view.zoom = Math.min(BIGGEST, crisp(Math.min(w / NEEDS.w, hi / NEEDS.h)));
    view.w = canvas.width = Math.floor(w / zoom);
    view.h = canvas.height = Math.floor(hi / zoom);
    canvas.style.width = `${view.w * zoom}px`;
    canvas.style.height = `${view.h * zoom}px`;
    view.c.imageSmoothingEnabled = false;
    this.work.fit();
    if (!this.last) this.work.draw(0);
  }

  private tick(now: number): void {
    if (this.dead) return;
    this.frame = requestAnimationFrame((t) => this.tick(t));
    if (this.view.zoom === 1 && this.view.w === NEEDS.w) return; // not on the screen yet
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0);
    this.last = now;
    this.work.draw(dt);
    const look = this.work.tool && !this.work.over ? 'none' : cursor(this.work.held ? 'grab' : 'hand');
    if (this.canvas.style.cursor !== look) this.canvas.style.cursor = look;
    if (!this.work.over) return;
    this.after += dt;
    if (!this.served && this.after > AFTER) this.serve();
    else if (this.after > AFTER + SHOWN) this.leave();
  }

  // ---- how it goes

  private told(good: boolean): void {
    this.marks.push(good);
    if (good) this.ui.sound.climb(this.marks.filter(Boolean).length);
    else this.ui.sound.play('dull');
    this.drawScore();
  }

  private get good(): number {
    return this.marks.filter(Boolean).length;
  }

  /** One field for every move, and next to them what they can bring. */
  private drawScore(): void {
    const { marks, good, work, job } = this, r = recipe(job.dish), missed = marks.length - good, { moves } = work, had = starsOf(job.dish);
    const some = good >= moves * HAND.good, lost = moves - missed < moves * HAND.good;
    const gain = (img: string, state: boolean, gone: boolean, name: string, text?: string): HTMLElement => { const el = h('span', { className: `gain-of${state ? ' got' : gone ? ' gone' : ''}`, title: name }, text, icon(img, 26)); el.setAttribute('aria-label', name); return el; };
    this.score.replaceChildren(
      h('span', { className: 'pips', aria: { hidden: 'true' } }, ...Array.from({ length: moves }, (_, i) => h('i', { className: i < marks.length ? (marks[i] ? 'good' : 'bad') : i === marks.length ? 'now' : '' }))),
      ...(!hasStars(r) ? [gain(itemIcon(yieldOf(r.id).id), some, lost, 'Now and then one more when it goes well', '+1')] : [
        ...(had < STARS ? [gain(starIcon(), some, lost, 'One star more when most of it goes well')] : []),
        ...(had < STARS - 1 ? [gain(starIcon(), good === moves, missed > 0, 'Another star when all of it goes well')] : []),
      ]));
  }

  /** Puts the dish on the table: what it became, and the time that was saved. */
  private serve(): void {
    const { game, ui, station, job, marks, good } = this, r = recipe(job.dish), was = starsOf(job.dish);
    this.served = true;
    const res = game.byHand(station, job, good / marks.length);
    if (this.dead) return;
    if (!res.ok) { ui.toast(res.reason); return this.leave(); }
    const now = starsOf(job.dish), out = yieldOf(r.id);
    this.el.append(h('div', { className: 'served', role: 'status' },
      icon(r.gives ? itemIcon(out.id) : dishIcon(r), 80),
      hasStars(r) && h('span', { className: 'stars', aria: { label: `${now} of 3 stars` } }, ...[1, 2, 3].map((k) => { const s = icon(starIcon(k <= now), 34); if (k > was && k <= now) s.classList.add('new'); return s; })),
      res.more > 0 && h('b', {}, `+${res.more} ${r.gives ? goodOf(out.id).name : r.name}`),
      res.saved > 999 && h('span', { className: 'price' }, icon(clockIcon(), 22), `${duration(res.saved)} saved`)));
  }
}
