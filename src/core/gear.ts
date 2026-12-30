import type { Bill } from './materials';

/** Tools of your own. They never wear out, and the forge makes better ones. */
export type GearId = 'axe' | 'pickaxe' | 'hammer' | 'can' | 'rod';
export interface Gear {
  /** 0 is the old one, 4 is crystal. */
  metal: number;
  /** How well it was forged, from 1 to 3. The old ones have none. */
  stars: number;
}

export interface Metal {
  name: string;
  /** Farm level that opens it. */
  level: number;
  bill: Bill;
}
export const METALS: readonly Metal[] = [
  { name: 'Old', level: 1, bill: [] },
  { name: 'Copper', level: 4, bill: [{ id: 'copper-ore', n: 6 }, { id: 'coal', n: 3 }] },
  { name: 'Iron', level: 6, bill: [{ id: 'iron-ore', n: 12 }, { id: 'coal', n: 6 }] },
  { name: 'Gold', level: 8, bill: [{ id: 'gold-ore', n: 12 }, { id: 'coal', n: 8 }] },
  { name: 'Crystal', level: 10, bill: [{ id: 'crystal', n: 4 }, { id: 'gold-ore', n: 4 }] },
];
/** Going over the same tool once more, for a better star. */
export const AGAIN: Bill = [{ id: 'coal', n: 2 }];

/** What every metal adds. A better tool can do everything the ones before it could. */
export const GEAR: readonly { id: GearId; name: string; does: readonly string[] }[] = [
  { id: 'axe', name: 'Axe', does: ['Fells pines', 'Fells old oaks', 'The green zone is twice as wide', 'The next tree always falls too'] },
  { id: 'pickaxe', name: 'Pickaxe', does: ['Breaks iron ore', 'Breaks gold ore', 'Breaks crystal', 'Hits two blocks at once'] },
  { id: 'hammer', name: 'Hammer', does: ['Nails are easier to hit', 'One nail for every board', 'Shingles go on in wide rows', 'One step less on every site'] },
  { id: 'can', name: 'Watering Can', does: ['Holds water for 2 fields', 'Holds water for 4 fields', 'One click waters a whole field', 'Never runs dry'] },
  { id: 'rod', name: 'Fishing Rod', does: ['Casts further out', 'The line gets tight more slowly', 'Shows what is biting', 'Twice as many rare fish'] },
];
export const gear = (id: GearId): (typeof GEAR)[number] => GEAR.find((g) => g.id === id)!;
export const isGearId = (id: unknown): id is GearId => GEAR.some((g) => g.id === id);

/** Two stars make every green zone wider. Three stars also bring a tenth more of everything. */
export const WIDE: readonly number[] = [1, 1, 1.15, 1.25];
export const MORE_AT = 3, MORE = 0.1;
/** Pieces of land the can holds water for, by metal. */
export const CAN_FIELDS: readonly number[] = [1, 2, 4, 4, 4];
/** Stars for so many good strokes out of all of them. Overheated metal costs the third one. */
export const starsFor = (good: number, strokes: number, slip: boolean): number => (good >= strokes - 1 && !slip ? 3 : good >= strokes * 0.4 ? 2 : 1);
