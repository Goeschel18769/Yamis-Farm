import { canvas, rect, shade } from './pixel';

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  /** What makes the face easy to tell apart. */
  has: 'long' | 'hat' | 'tail' | 'chef' | 'top' | 'bun' | 'cap' | 'captain';
}

/** Faces of the villagers, in the same order as CUSTOMERS in core/orders.ts. */
const LOOKS: readonly Look[] = [
  { skin: '#f2c9a0', hair: '#b5432a', shirt: '#4c9137', has: 'long' },
  { skin: '#e8b88c', hair: '#e8e4df', shirt: '#3f6fa8', has: 'hat' },
  { skin: '#a8714a', hair: '#2b190f', shirt: '#f0a81f', has: 'tail' },
  { skin: '#f2c9a0', hair: '#8a5a35', shirt: '#f4f0ea', has: 'chef' },
  { skin: '#f2c9a0', hair: '#6d4c33', shirt: '#5b3378', has: 'top' },
  { skin: '#f6d7b8', hair: '#c9cdd3', shirt: '#c85a7f', has: 'bun' },
  { skin: '#d49b6a', hair: '#3a2314', shirt: '#2f83b2', has: 'cap' },
  { skin: '#e0a878', hair: '#e8e4df', shirt: '#24486b', has: 'captain' },
];

const cache = new Map<number, string>();

/** A portrait as a data URL, 16 by 16 pixels. */
export function personImage(who: number): string {
  let url = cache.get(who);
  if (url) return url;
  const { skin, hair, shirt, has } = LOOKS[who % LOOKS.length], { el, ctx: c } = canvas(16, 16);
  const dark = shade(hair, 0.7);
  rect(c, 0, 0, 16, 16, '#cfe6c0');
  rect(c, 0, 11, 16, 5, '#a9d08a');
  if (has === 'long') rect(c, 3, 3, 10, 11, dark);
  if (has === 'tail') { rect(c, 12, 5, 2, 6, hair); rect(c, 12, 10, 2, 1, dark); }
  // shoulders, neck, head
  rect(c, 2, 13, 12, 3, shirt);
  rect(c, 3, 12, 10, 1, shirt);
  rect(c, 2, 13, 1, 3, shade(shirt, 0.75));
  rect(c, 7, 11, 2, 2, shade(skin, 0.82));
  rect(c, 4, 4, 8, 8, skin);
  rect(c, 5, 12, 6, 0, skin);
  rect(c, 4, 11, 8, 1, shade(skin, 0.86));
  // hair
  rect(c, 4, 3, 8, 2, hair);
  rect(c, 3, 4, 1, 4, hair);
  rect(c, 12, 4, 1, 4, hair);
  // eyes, cheeks, mouth
  rect(c, 6, 7, 1, 2, '#2b190f');
  rect(c, 9, 7, 1, 2, '#2b190f');
  rect(c, 5, 9, 1, 1, '#e8957a');
  rect(c, 10, 9, 1, 1, '#e8957a');
  rect(c, 7, 10, 2, 1, '#a8472c');
  if (has === 'hat') { rect(c, 1, 4, 14, 1, '#d9a441'); rect(c, 4, 1, 8, 3, '#f0c05a'); rect(c, 4, 3, 8, 1, '#a8472c'); rect(c, 5, 10, 6, 2, hair); rect(c, 7, 10, 2, 1, '#a8472c'); }
  if (has === 'chef') { rect(c, 4, 2, 8, 2, '#ffffff'); rect(c, 3, 0, 10, 2, '#ffffff'); rect(c, 4, 3, 8, 1, '#c9cdd3'); rect(c, 5, 9, 6, 1, hair); }
  if (has === 'top') { rect(c, 2, 3, 12, 1, '#2b190f'); rect(c, 4, 0, 8, 3, '#3a2314'); rect(c, 4, 2, 8, 1, '#d8432f'); rect(c, 5, 9, 2, 1, hair); rect(c, 9, 9, 2, 1, hair); rect(c, 7, 13, 2, 3, '#ffd84a'); }
  if (has === 'bun') { rect(c, 6, 0, 4, 3, hair); rect(c, 6, 2, 4, 1, dark); rect(c, 5, 6, 3, 1, '#6d4c33'); rect(c, 9, 6, 2, 1, '#6d4c33'); rect(c, 5, 9, 2, 1, '#6d4c33'); rect(c, 9, 9, 2, 1, '#6d4c33'); }
  if (has === 'cap') { rect(c, 4, 2, 8, 2, '#d8432f'); rect(c, 10, 4, 4, 1, '#a8321f'); rect(c, 7, 2, 2, 1, '#ffffff'); }
  if (has === 'captain') { rect(c, 3, 1, 10, 3, '#ffffff'); rect(c, 3, 4, 10, 1, '#24486b'); rect(c, 7, 2, 2, 2, '#f0a81f'); rect(c, 4, 9, 8, 3, hair); rect(c, 7, 10, 2, 1, '#a8472c'); }
  url = el.toDataURL();
  cache.set(who, url);
  return url;
}
