import { canvas, rect, type Ctx } from '../../src/art/pixel';
import { speakerIcon } from '../../src/art/icons';
import { picture } from './icons';
import { isLoud, onLoud, sfx, toggleSound } from './sound';

/** What a sample gets to draw on. Everything is measured in art pixels. */
export interface View {
  c: Ctx;
  w: number;
  h: number;
  /** A finger instead of a mouse. */
  touch: boolean;
  /** The reader asked for less motion. */
  calm: boolean;
  /** Screen pixels per art pixel. */
  zoom: number;
}
export interface Hud {
  /** The line below the picture. */
  say(text: string): void;
  /** Little counters above it: picture, text. */
  show(...items: [icon: string, text: string][]): void;
  /** One more button below the picture, or none at all. */
  button(text?: string, press?: () => void): void;
  /** The end card, with a button to start over. `aside` keeps the middle of the picture free where there is room. */
  done(title: string, text: string, stars?: number, aside?: boolean): void;
}
export interface Scene {
  draw(dt: number): void;
  down?(x: number, y: number): void;
  move?(x: number, y: number, held: boolean): void;
  up?(x: number, y: number): void;
  leave?(): void;
  /** What a check script needs to know to play along. */
  probe?(): unknown;
}
export interface Sample {
  /** Art pixels that have to fit side by side, on a phone and on a wide page, and how high the picture is. */
  min: number;
  wide: number;
  h: number;
  /** On a wide page the picture may only take this much of the height of the window. */
  most?: number;
  /** The picture needs the finger for itself, so it does not scroll the page. */
  drag: boolean;
  label: string;
  play(view: View, hud: Hud): Scene;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const STAR = '<svg viewBox="0 0 10 10" shape-rendering="crispEdges"><path d="M4 0h2v3h4v1h-1v1h-1v2h1v2h-2v-1h-1v-1h-2v1h-1v1h-2v-2h1v-2h-1v-1h-1v-1h4z"/></svg>';

/** Fills an element with a sample: counters on top, the picture, a hint below. */
export function stage(host: HTMLElement, sample: Sample): { probe: () => unknown } {
  host.classList.add('stage');
  host.innerHTML = `<div class="top"><div class="items"></div><button class="loud" aria-label="Ton"><img alt=""></button></div>
    <div class="pic"><canvas role="img" aria-label="${sample.label}"></canvas><div class="card" hidden><b></b><i></i><p></p><button>Nochmals</button></div></div>
    <div class="low"><p></p><button class="more" hidden></button><button class="again">Neu starten</button></div>`;
  const $ = <T extends HTMLElement>(q: string): T => host.querySelector<T>(q)!;
  const pic = $('.pic'), el = $<HTMLCanvasElement>('canvas'), c = el.getContext('2d')!, card = $('.card'), items = $('.items'), hint = $('.low p'), loud = $<HTMLButtonElement>('.loud'), more = $<HTMLButtonElement>('.more');
  el.style.touchAction = sample.drag ? 'none' : 'manipulation';
  const paintLoud = (): void => { loud.querySelector('img')!.src = speakerIcon(isLoud()); loud.setAttribute('aria-pressed', String(isLoud())); };
  loud.onclick = () => { toggleSound(); sfx('tap'); };
  onLoud(paintLoud);
  paintLoud();

  const view: View = { c, w: 0, h: 0, touch: matchMedia('(pointer: coarse)').matches, calm: calm.matches, zoom: 1 };
  let scene: Scene | undefined, seen = false, before = 0, shown = '';
  const hud: Hud = {
    say: (text) => { if (hint.textContent !== text) hint.textContent = text; },
    show: (...list) => {
      const html = list.map(([icon, text]) => `<span><img src="${icon}" alt="">${text}</span>`).join('');
      if (html !== shown) items.innerHTML = shown = html;
    },
    button: (text, press) => { more.textContent = text ?? ''; more.hidden = !text; more.onclick = () => { sfx('tap'); press?.(); }; },
    done: (title, text, stars = 0, aside = false) => {
      card.classList.toggle('aside', aside);
      card.querySelector('b')!.textContent = title;
      card.querySelector('p')!.textContent = text;
      card.querySelector('i')!.innerHTML = stars ? [1, 2, 3].map((k) => `<span class="${k <= stars ? 'on' : ''}">${STAR}</span>`).join('') : '';
      card.hidden = false;
    },
  };
  const start = (): void => {
    card.hidden = more.hidden = true;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = false;
    scene = sample.play(view, hud);
    // The picture is there before anybody scrolls to it.
    scene.draw(0);
  };
  $('.again').onclick = $('.card button').onclick = () => { sfx('tap'); start(); };

  // As many whole screen pixels per art pixel as fit, so that nothing ever gets blurry.
  const fit = (): void => {
    const ratio = Math.max(1, Math.round(devicePixelRatio)), wide = pic.clientWidth * ratio;
    if (!wide) return;
    const most = sample.most && pic.clientWidth > 560 ? Math.max(2 * ratio, Math.floor((innerHeight * ratio * sample.most) / sample.h)) : 99;
    const k = Math.max(1, Math.min(most, Math.floor(wide / (pic.clientWidth > 560 ? sample.wide : sample.min)))), w = Math.ceil(wide / k);
    if (w === view.w && view.zoom === k / ratio) return;
    Object.assign(view, { w, h: sample.h, zoom: k / ratio });
    el.width = w;
    el.height = sample.h;
    el.style.width = `${(w * k) / ratio}px`;
    pic.style.height = `${(sample.h * k) / ratio}px`;
    start();
  };
  const sizes = new ResizeObserver(fit);
  sizes.observe(pic);

  const at = (e: PointerEvent): [number, number] => { const b = el.getBoundingClientRect(); return [(e.clientX - b.left) / view.zoom, (e.clientY - b.top) / view.zoom]; };
  let held = false;
  el.onpointerdown = (e) => {
    if (e.button) return;
    // a look at the finished picture
    if (!card.hidden) { card.hidden = true; return; }
    view.touch = e.pointerType !== 'mouse';
    held = true;
    if (sample.drag) el.setPointerCapture(e.pointerId);
    scene?.move?.(...at(e), true);
    scene?.down?.(...at(e));
  };
  el.onpointermove = (e) => scene?.move?.(...at(e), held);
  const release = (e: PointerEvent): void => {
    if (!held) return;
    held = false;
    scene?.up?.(...at(e));
    if (e.pointerType !== 'mouse') scene?.leave?.();
  };
  el.onpointerup = release;
  el.onpointercancel = release;
  el.onpointerleave = () => { if (!held) scene?.leave?.(); };
  el.oncontextmenu = (e) => e.preventDefault();

  const frame = (now: number): void => {
    if (!seen) return;
    // The first frame may carry a time from before the start.
    const dt = clamp((now - before) / 1000, 0, 0.05);
    before = now;
    scene?.draw(dt);
    requestAnimationFrame(frame);
  };
  const eyes = new IntersectionObserver(([e]) => {
    const was = seen;
    seen = e.isIntersecting;
    if (seen && !was) { before = performance.now(); requestAnimationFrame(frame); }
  }, { rootMargin: '40px' });
  eyes.observe(host);
  return { probe: () => scene?.probe?.() };
}

// ---- small things that every sample needs

export interface Bit { x: number; y: number; vx: number; vy: number; left: number; color: string; size: number; g: number }
/** Splinters, leaves, sparks and drops. */
export class Bits {
  list: Bit[] = [];
  constructor(private view: View) {}
  add(n: number, x: number, y: number, colors: readonly string[], o: { speed?: number; up?: number; g?: number; time?: number; size?: number; spread?: number } = {}): void {
    const { speed = 40, up = 30, g = 140, time = 0.6, size = 1, spread = 2 } = o;
    for (let i = 0; i < (this.view.calm ? n / 3 : n); i++) this.list.push({ x: x + (Math.random() - 0.5) * spread * 2, y: y + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 2 * speed, vy: -Math.random() * up - up * 0.3, left: time * (0.5 + Math.random() * 0.7), color: colors[Math.floor(Math.random() * colors.length)], size: size + +(Math.random() < 0.35), g });
  }
  draw(dt: number): void {
    for (const b of this.list) {
      b.left -= dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      rect(this.view.c, b.x, b.y, b.size, b.size, b.color);
    }
    this.list = this.list.filter((b) => b.left > 0);
  }
}

/** Little words and pictures that rise and vanish: "+2". */
export class Floats {
  private list: { x: number; y: number; text: string; icon?: string; left: number; color: string }[] = [];
  constructor(private view: View) {}
  add(x: number, y: number, text: string, icon?: string, color = '#fff4d6'): void { this.list.push({ x, y, text, icon, left: 1.1, color }); }
  draw(dt: number): void {
    const { c } = this.view;
    for (const f of this.list) {
      f.left -= dt;
      f.y -= dt * (f.left > 0.5 ? 16 : 5);
      let x = Math.round(f.x);
      if (f.icon) { const img = picture(f.icon); if (img.complete) c.drawImage(img, x - 11, Math.round(f.y) - 7); x += 1; }
      label(c, f.text, x, Math.round(f.y) + 1, f.color, f.icon ? 'left' : 'center');
    }
    this.list = this.list.filter((f) => f.left > 0);
  }
}

/** Pixel letters: only what is needed on a picture, 3 by 5 pixels. */
const GLYPH: Record<string, readonly string[]> = {
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'], 6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'],
  '+': ['...', '.#.', '###', '.#.', '...'], '-': ['...', '...', '###', '...', '...'], x: ['...', '#.#', '.#.', '#.#', '...'], '%': ['##..#', '##.#.', '..#..', '.#.##', '#..##'], '!': ['#', '#', '#', '.', '#'], '?': ['###', '..#', '.##', '...', '.#.'], m: ['.....', '####.', '#.#.#', '#.#.#', '#.#.#'], ' ': ['...', '...', '...', '...', '...'],
};
/** How far each letter reaches, with a gap of one or two pixels. */
const step = (k: string, edge: boolean): number => (GLYPH[k]?.[0].length ?? 3) + (edge ? 2 : 1);
export const widthOf = (text: string, edge = true): number => [...text].reduce((s, k) => s + step(k, edge), edge ? -2 : -1);
/** Text on a picture, with a dark edge so it can be read anywhere. */
export function label(c: Ctx, text: string, x: number, y: number, color = '#fff4d6', align: 'left' | 'center' = 'center', edge: string | null = '#2b190f'): void {
  const x0 = Math.round(align === 'center' ? x - widthOf(text, !!edge) / 2 : x);
  const each = (dx: number, dy: number, paint: string): void => {
    let at = x0;
    for (const k of text) {
      GLYPH[k]?.forEach((row, j) => [...row].forEach((p, n) => p === '#' && rect(c, at + n + dx, y - 5 + j + dy, 1, 1, paint)));
      at += step(k, !!edge);
    }
  };
  if (edge) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1]]) each(dx, dy, edge);
  each(0, 0, color);
}

/** Draws once and keeps the result. */
export function layer(w: number, h: number, paint: (c: Ctx) => void): HTMLCanvasElement {
  const { el, ctx } = canvas(w, h);
  paint(ctx);
  return el;
}
export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
/** Goes back and forth between 0 and 1. */
export const swing = (t: number): number => { const k = t % 2; return k < 1 ? k : 2 - k; };
