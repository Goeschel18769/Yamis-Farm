type Child = Node | string | false | null | undefined;
type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'style' | 'children'>> & { style?: string; aria?: Record<string, string> };

/** Creates an element. Text always goes in as text, never as markup. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const { style, aria, ...rest } = props;
  Object.assign(el, rest);
  if (style) el.style.cssText = style;
  for (const [k, v] of Object.entries(aria ?? {})) el.setAttribute(`aria-${k}`, v);
  el.append(...children.filter((c): c is Node | string => c !== false && c !== null && c !== undefined));
  return el;
}

export const icon = (src: string, size = 30): HTMLImageElement =>
  h('img', { src, alt: '', width: size, height: size, className: 'px', draggable: false });

export const num = (n: number): string => n.toLocaleString('en-US');

export function duration(ms: number): string {
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return m < 10 && s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
  const days = Math.floor(m / 1440), hours = Math.floor(m / 60) % 24;
  if (days) return `${days} ${days > 1 ? 'days' : 'day'}${hours ? ` ${hours} h` : ''}`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 60)} h`;
}

/** Whether the player uses fingers. */
export const TOUCH = window.matchMedia('(pointer: coarse)').matches;
/** Turns hints written for a mouse into hints for fingers. */
export const hinted = (text: string): string => (TOUCH ? text
  .replace('Click or drag stacks. Right click takes half, or puts down one.', 'Tap a stack, then tap its new place. Hold a stack to take half of it.')
  .replace(/([Hh])old the mouse/g, '$1old').replace('One click', 'One tap').replace(/\bClick\b/g, 'Tap') : text);
