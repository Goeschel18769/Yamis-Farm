import { good } from './goods';
import { WOODS, type WoodId } from './materials';
import type { Season } from './seasons';

/** What lies on the ground of every clearing, by season. */
export const FORAGE: Record<WoodId, readonly [spring: string, summer: string, autumn: string, winter: string]> = {
  birch: ['wild-garlic', 'raspberry', 'hazelnut', 'juniper'],
  pine: ['morel', 'chanterelle', 'porcini', 'pine-nut'],
  oak: ['elderflower', 'blackberry', 'chestnut', 'rosehip'],
};
/** All of it, in the order of the Farm Book. */
export const WILD_FOOD: readonly string[] = WOODS.flatMap((w) => FORAGE[w.id]);
export const isWildFood = (id: string): boolean => WILD_FOOD.includes(id);
export const homeOf = (id: string): WoodId => WOODS.find((w) => FORAGE[w.id].includes(id))!.id;
export const seasonOf = (id: string): Season => FORAGE[homeOf(id)].indexOf(id) as Season;

/** They come in pairs when it is foggy. */
export const MUSHROOMS: readonly string[] = ['morel', 'chanterelle', 'porcini'];
/** Squirrels hide these for the winter. Their tracks in the snow lead there. */
export const NUTS: readonly string[] = ['hazelnut', 'chestnut', 'pine-nut'];
/** Spots in a clearing where something lies on every farm day, and what is in a hiding place under the snow. */
export const SPOTS = 5, HIDDEN = 3;

/** The same day always rolls the same number, from 0 to 1. */
export function lot(day: number, id: WoodId, salt: number): number {
  const x = Math.sin((day % 1e5) * 12.9898 + WOODS.findIndex((w) => w.id === id) * 41.17 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** What lies on a spot on a farm day. Mostly it is what belongs there, now and then something from the other clearings. Before there are seasons it can be anything from this one. */
export function foodAt(id: WoodId, i: number, day: number, season: Season | undefined, level: number): string {
  if (season === undefined) return FORAGE[id][Math.floor(lot(day, id, i) * 4)];
  const others = WOODS.filter((w) => w.id !== id && w.level <= level), from = lot(day, id, i + 50);
  return FORAGE[others.length && from < 0.3 ? others[Math.floor((from / 0.3) * others.length)].id : id][season];
}

/** What an animal has hidden under the snow. */
export function nutsAt(id: WoodId, day: number, level: number): string {
  const list = NUTS.filter((n) => good(n).level <= level);
  return list[Math.floor(lot(day, id, 90) * list.length)];
}
