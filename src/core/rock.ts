import type { Bill, MaterialId } from './materials';

/** What the quarry and the mine are made of. */
export type RockId = 'earth' | 'sand' | 'clay' | 'stone' | 'coal' | 'copper' | 'iron' | 'gold' | 'crystal' | 'fossil' | 'chest';
export interface Rock {
  /** Points that break it. A stroke on the glitter counts double. */
  hits: number;
  /** Metal of the pickaxe it takes, 0 for the old one. */
  pick: number;
  gives?: MaterialId;
  n: number;
}
export const ROCKS: Record<RockId, Rock> = {
  earth: { hits: 1, pick: 0, n: 0 },
  sand: { hits: 1, pick: 0, gives: 'sand', n: 2 },
  clay: { hits: 1, pick: 0, gives: 'clay', n: 2 },
  stone: { hits: 2, pick: 0, gives: 'stone', n: 2 },
  coal: { hits: 2, pick: 0, gives: 'coal', n: 2 },
  copper: { hits: 3, pick: 0, gives: 'copper-ore', n: 2 },
  iron: { hits: 4, pick: 1, gives: 'iron-ore', n: 2 },
  gold: { hits: 4, pick: 2, gives: 'gold-ore', n: 1 },
  crystal: { hits: 5, pick: 3, gives: 'crystal', n: 1 },
  fossil: { hits: 2, pick: 0, n: 0 },
  chest: { hits: 2, pick: 0, n: 0 },
};

type Mix = readonly (readonly [RockId, number])[];
/** The same day always brings the same rock. */
function dice(day: number, salt: number): () => number {
  let s = ((day % 1e6) * 7_919 + salt * 104_729 + 17) % 2_147_483_647;
  const next = (): number => (s = (s * 16_807) % 2_147_483_647) / 2_147_483_647;
  for (let i = 0; i < 4; i++) next();
  return next;
}
function shuffle<T>(list: T[], r: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const k = Math.floor(r() * (i + 1));
    [list[i], list[k]] = [list[k], list[i]];
  }
  return list;
}
function draw(mix: Mix, r: () => number): RockId {
  let x = r() * mix.reduce((sum, [, n]) => sum + n, 0);
  return (mix.find(([, n]) => (x -= n) < 0) ?? mix[0])[0];
}

// ---- quarry

/** A wall in the daylight. Whatever is taken out makes room for the blocks above it. Row 0 is at the bottom. */
export const QUARRY = { level: 3, cols: 14, rows: 5 };
/** Every layer has the same blocks each day, only never in the same places. */
const WALL: readonly Mix[] = [
  [['stone', 8], ['coal', 6]],
  [['stone', 6], ['clay', 4], ['coal', 4]],
  [['clay', 8], ['stone', 4], ['coal', 2]],
  [['sand', 8], ['clay', 5], ['earth', 1]],
  [['sand', 7], ['earth', 5], ['clay', 2]],
];
let wall: { day: number; rock: readonly RockId[] } | undefined;
export function quarryOf(day: number): readonly RockId[] {
  if (wall?.day !== day) {
    const r = dice(day, 1);
    wall = { day, rock: WALL.flatMap((layer) => shuffle(layer.flatMap(([id, n]) => Array<RockId>(n).fill(id)), r)) };
  }
  return wall.rock;
}

// ---- mine

/** The shaft goes down in the middle. A block is two metres high, and every 20 m the rock changes. */
export const MINE = { level: 4, cols: 15, rows: 50, metres: 2, zone: 10 };
export const MID = Math.floor(MINE.cols / 2);
/** Strokes the lamp lasts, and how many more some oil brings, once on every way down. */
export const LAMP = 40, OIL = 20;
/** Rows that are open for digging, by farm level: 40 m at first, and 100 m in the end. */
export const mineRows = (level: number): number => (level < MINE.level ? 0 : Math.min(MINE.rows, level < 6 ? 20 : level < 8 ? 30 : level < 10 ? 40 : 50));
/** Farm level that opens a row. */
export const rowLevel = (row: number): number => (row < 20 ? MINE.level : row < 30 ? 6 : row < 40 ? 8 : 10);
export const metres = (row: number): number => (row + 1) * MINE.metres;

/** A lift stops every ten metres. The next way down starts there. */
export const STOP = 5, LIFTS = MINE.rows / STOP - 1;
export const liftBill = (k: number): Bill => [{ id: 'plank', n: 8 + 2 * k }, { id: 'nails', n: 2 + k }];
export const stopRow = (k: number): number => k * STOP - 1;

/** Two caves that are always there. Somebody only has to find the way in. The lowest row of the lake is water. */
export interface Cave { col: number; row: number; cols: number; rows: number }
export const LAKE: Cave = { col: 10, row: 26, cols: 5, rows: 3 };
export const HOLLOW: Cave = { col: 3, row: 46, cols: 9, rows: 3 };
export const inCave = (c: Cave, i: number): boolean => {
  const x = i % MINE.cols, y = Math.floor(i / MINE.cols);
  return x >= c.col && x < c.col + c.cols && y >= c.row && y < c.row + c.rows;
};

const DEEP: readonly Mix[] = [
  [['earth', 34], ['stone', 24], ['clay', 14], ['sand', 14], ['coal', 14]],
  [['stone', 42], ['earth', 20], ['coal', 14], ['copper', 18], ['clay', 6]],
  [['stone', 46], ['earth', 12], ['coal', 16], ['iron', 18], ['copper', 8]],
  [['stone', 48], ['earth', 8], ['coal', 14], ['gold', 14], ['iron', 16]],
  [['stone', 48], ['earth', 4], ['coal', 12], ['crystal', 10], ['gold', 14], ['iron', 12]],
];
/** What runs through every zone in veins. */
const VEIN: readonly RockId[] = ['coal', 'copper', 'iron', 'gold', 'crystal'];
let deep: { day: number; rock: readonly RockId[] } | undefined;
export function mineOf(day: number): readonly RockId[] {
  if (deep?.day === day) return deep.rock;
  const { cols, rows, zone } = MINE, r = dice(day, 2), at = (x: number, y: number): number => y * cols + x;
  const rock = Array.from({ length: cols * rows }, (_, i) => draw(DEEP[Math.floor(i / cols / zone)], r));
  const any = (z: number): number => { let x = Math.floor(r() * (cols - 1)); if (x >= MID) x++; return at(x, z * zone + (z ? 0 : 3) + Math.floor(r() * (z ? zone : zone - 3))); };
  VEIN.forEach((id, z) => {
    for (let v = 0; v < 4; v++) {
      const i = any(z), x = i % cols, y = Math.floor(i / cols), dx = x < cols - 2 ? 1 : -1;
      for (const [a, b] of [[0, 0], [dx, 0], [dx, 1], [dx * 2, 1]]) if (y + b < (z + 1) * zone && x + a >= 0 && x + a < cols) rock[at(x + a, y + b)] = id;
    }
  });
  // Crystal grows on the walls of its cave.
  for (let i = 0; i < rock.length; i++) if (!inCave(HOLLOW, i) && around(i).some((k) => inCave(HOLLOW, k)) && r() < 0.45) rock[i] = 'crystal';
  for (let z = 0; z < DEEP.length; z++) for (const id of (z ? ['fossil', 'fossil', 'chest'] : ['chest']) as RockId[]) {
    let i = any(z);
    while (inCave(LAKE, i) || inCave(HOLLOW, i) || rock[i] === 'fossil' || rock[i] === 'chest') i = any(z);
    rock[i] = id;
  }
  deep = { day, rock };
  return rock;
}

/** The blocks next to a block. */
export function around(i: number): number[] {
  const { cols, rows } = MINE, x = i % cols;
  return [...(x > 0 ? [i - 1] : []), ...(x < cols - 1 ? [i + 1] : []), ...(i >= cols ? [i - cols] : []), ...(i < cols * (rows - 1) ? [i + cols] : [])];
}

/** What is open below ground: 2 where somebody has been today, 1 for a cave that is still waiting. */
export function openings(gone: readonly number[], lifts: number): Uint8Array {
  const { cols, rows } = MINE, open = new Uint8Array(cols * rows);
  for (let i = 0; i < open.length; i++) if (inCave(LAKE, i) || inCave(HOLLOW, i)) open[i] = 1;
  for (const i of gone) open[i] = 1;
  for (let y = 0; y < Math.max(2, lifts * STOP); y++) open[y * cols + MID] = 1;
  const list = [MID];
  open[MID] = 2;
  for (const i of list) for (const k of around(i)) if (open[k] === 1) { open[k] = 2; list.push(k); }
  return open;
}

// ---- finds

/** Fossils and old things, one of each for the Farm Book. */
export interface Find {
  id: string;
  name: string;
  /** Fossils sit in the rock, everything else is in a chest. */
  in: 'fossil' | 'chest';
  /** How deep, in steps of 20 m. */
  zone: number;
}
const FIND_ROWS: readonly [name: string, inside: Find['in'], zone: number][] = [
  ['Rusty Key', 'chest', 0], ['Fern Leaf', 'fossil', 1], ['Snail Shell', 'fossil', 1], ['Old Lamp', 'chest', 1], ['Trilobite', 'fossil', 2], ['Fish Bones', 'fossil', 2],
  ['Pocket Watch', 'chest', 2], ['Dragonfly', 'fossil', 3], ['Raptor Claw', 'fossil', 3], ['Compass', 'chest', 3], ['Dinosaur Egg', 'fossil', 4], ['Lost Crown', 'chest', 4],
];
export const FINDS: readonly Find[] = FIND_ROWS.map(([name, inside, zone]) => ({ id: name.toLowerCase().replaceAll(' ', '-'), name, in: inside, zone }));
export const find = (id: string): Find => FINDS.find((f) => f.id === id)!;
/** Gems for the first one of each, and the compost that ground up doubles make. */
export const FIND_GEMS = 5, DOUBLE: Bill = [{ id: 'compost', n: 2 }];
/** What else is in a chest, by zone. The oil in it is good for a few strokes. */
export const CHEST: { oil: number; bills: readonly Bill[] } = {
  oil: 8,
  bills: [[{ id: 'plank', n: 8 }, { id: 'coal', n: 4 }], [{ id: 'nails', n: 4 }, { id: 'coal', n: 6 }], [{ id: 'fittings', n: 2 }, { id: 'coal', n: 8 }], [{ id: 'gold-ore', n: 4 }, { id: 'coal', n: 8 }], [{ id: 'crystal', n: 1 }, { id: 'gold-ore', n: 4 }]],
};
