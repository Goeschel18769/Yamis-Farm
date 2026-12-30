import { canvas, rect, type Ctx } from './pixel';

// 12 by 12 pixels. The hot spot is given in the same grid.
const SHAPES = {
  hand: ['...kk.......|..kwwk......|..kwwk......|..kwwkkk....|..kwwkwwkkk.|.kkwwwwwkwwk|kwkwwwwwwwwk|kwwwwwwwwwwk|.kwwwwwwwwwk|..kwwwwwwwk.|...kwwwwwk..|....kkkkk...', 3, 0],
  grab: ['............|............|...kkkkkk...|..kwwkwwkk..|..kwwkwwkwk.|.kkwwwwwwwk.|kwkwwwwwwwk.|kwwwwwwwwwk.|.kwwwwwwwk..|..kwwwwwwk..|...kwwwwk...|....kkkk....', 5, 4],
  sickle: ['...kkkkk....|..ksssssk...|.kskkkkssk..|.kk....kssk.|........kssk|........kssk|........kssk|.......kssk.|.....kksssk.|....kbkkkk..|...kbbk.....|...kkk......', 2, 1],
  golden: ['...kkkkk....|..kgggggk...|.kgkkkkggk..|.kk....kggk.|........kggk|........kggk|........kggk|.......kggk.|.....kkgggk.|....krkkkk..|...krrk.....|...kkk......', 2, 1],
  fork: ['.kkkkkkkkk..|kskkskkskk..|kskkskksk...|kskkskksk...|kssssssssk..|.kkkbkkkk...|...kbk......|...kbk......|...kbk......|...kbk......|...kbk......|...kkk......', 4, 1],
  basket: ['...kkkkkk...|..kbbbbbbk..|.kbkkkkkkbk.|kbk......kbk|kkkkkkkkkkkk|kbcbcbcbcbck|kcbcbcbcbcbk|.kbcbcbcbck.|.kcbcbcbcbk.|..kbcbcbck..|..kkkkkkkk..|............', 6, 5],
  drill: ['.kkkkkkkkkk.|kbccbbccbbck|kbcgbbgcbbgk|.kkkkkkkkkk.|..ksk..ksk..|..ksk..ksk..|.kkskkkkskk.|kccckkkkccck|kckckrrkckck|kccck..kccck|.kkk....kkk.|............', 5, 6],
  shears: ['.kk......kk.|kssk....kssk|kssk....kssk|.kssk..kssk.|.kssk..kssk.|..ksskkssk..|...kssssk...|....kssk....|...krkkrk...|..krk..krk..|..krk..krk..|...kk..kk...', 5, 2],
  net: ['...kkkkkk...|..krrrrrrk..|.krkwkwkwrk.|.krwkwkwkrk.|.krkwkwkwrk.|.krwkwkwkrk.|..krwkwkrk..|...krrrrk...|....kbbk....|....kbbk....|....kbbk....|....kkkk....', 6, 4],
  shovel: ['.........kk.|........kbbk|........kbbk|.......kbkk.|......kbk...|..kk.kbk....|.ksskbk.....|ksssskk.....|kssssk......|kssssk......|.ksssk......|..kkk.......', 2, 9],
  can: ['............|.....kkkk...|kk..k....k..|kekkkkkkkkk.|.keeeewwek..|..kkeeeeekk.|...keuuudk.k|...keuuudk.k|...keuuudkk.|...kddddddk.|...kkkkkkkk.|............', 1, 3],
  brush: ['............|..kkkkkkkk..|.kbbbbbbbbk.|kbccccccccbk|kbccccccccbk|kkkkkkkkkkkk|.kwskwskwsk.|.kwskwskwsk.|.kswkswkswk.|..k.kk.kk.k.|............|............', 5, 8],
  axe: ['..kkkk......|.kwssskk....|kwssssbbk...|kwsssbbck...|kwsskbbck...|.kwsk.kbbck.|..kk...kbbck|........kbbk|.........kkk|............|............|............', 1, 4],
  pickaxe: ['....kkkkk...|..kkssssk...|.kssskkk....|.ksskbbk....|ksskkbbck...|kssk.kbbck..|kwk...kbbck.|kwk....kbbck|kk......kbbk|.........kkk|............|............', 1, 6],
} as const;

const COLORS: Record<string, string> = { k: '#2b190f', w: '#fff4e0', s: '#c4ccd2', g: '#ffd84a', r: '#b3261e', b: '#b98049', c: '#8a5a35', e: '#5fa58d', d: '#366b5a', u: '#4fa8d8' };

export type CursorId = keyof typeof SHAPES;
const cache = new Map<CursorId, string>();

/** The same picture without a cursor around it, 36 by 36 pixels. */
export function cursorImage(id: CursorId): string {
  return /url\((.*?)\)/.exec(cursor(id))![1];
}

/** Paints the picture with its corner at (x, y). With `flat` it is only a silhouette. */
export function paintCursor(c: Ctx, id: CursorId, x: number, y: number, size = 1, flat?: string): void {
  SHAPES[id][0].split('|').forEach((row, j) => [...row].forEach((k, i) => k in COLORS && rect(c, x + i * size, y + j * size, size, size, flat ?? COLORS[k])));
}

/** A CSS cursor drawn from pixels, three screen pixels per art pixel. */
export function cursor(id: CursorId): string {
  let css = cache.get(id);
  if (!css) {
    const [, hx, hy] = SHAPES[id];
    const { el, ctx } = canvas(36, 36);
    paintCursor(ctx, id, 0, 0, 3);
    css = `url(${el.toDataURL()}) ${hx * 3} ${hy * 3}, pointer`;
    cache.set(id, css);
  }
  return css;
}
