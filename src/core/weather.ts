import type { Bill } from './materials';
import type { Season } from './seasons';

/** Every farm day has one kind of weather, and each of them is good for something. */
export type WeatherId = 'sun' | 'rain' | 'fog' | 'storm' | 'heat' | 'snow';
export interface Weather {
  id: WeatherId;
  name: string;
  /** What it brings. */
  text: string;
  /** Farm level that has a use for it. Until then the sun shines instead. */
  level: number;
}
export const WEATHER: readonly Weather[] = [
  { id: 'sun', name: 'Sunny', text: 'Just a nice day', level: 1 },
  { id: 'rain', name: 'Rain', text: 'Waters all your fields', level: 4 },
  { id: 'fog', name: 'Fog', text: 'Rare fish bite twice as often, and mushrooms come in pairs', level: 4 },
  { id: 'storm', name: 'Storm', text: 'Leaves wood at your door', level: 4 },
  { id: 'heat', name: 'Heat', text: 'Bees bring one more honey', level: 7 },
  { id: 'snow', name: 'Snow', text: 'Waters all your fields, and tracks in the woods lead to nuts', level: 4 },
];
export const weather = (id: WeatherId): Weather => WEATHER.find((w) => w.id === id)!;
export const isWeatherId = (id: unknown): id is WeatherId => WEATHER.some((w) => w.id === id);

/** What ten days of a season are like. They only come in another order every time, so none of it stays away for long. */
const TEN: Record<Season, readonly WeatherId[]> = {
  0: ['sun', 'sun', 'sun', 'sun', 'rain', 'rain', 'rain', 'rain', 'fog', 'storm'],
  1: ['sun', 'sun', 'sun', 'sun', 'sun', 'heat', 'heat', 'heat', 'rain', 'storm'],
  2: ['sun', 'sun', 'sun', 'rain', 'rain', 'fog', 'fog', 'fog', 'storm', 'storm'],
  3: ['sun', 'sun', 'sun', 'sun', 'snow', 'snow', 'snow', 'snow', 'fog', 'storm'],
};
/** The weather of a farm day. The same day always has the same, so it can be told before. */
export function weatherOf(day: number, season: Season): WeatherId {
  const list = [...TEN[season]], ten = Math.floor(day / list.length);
  for (let i = list.length - 1; i > 0; i--) {
    const x = Math.sin(ten * 12.9898 + season * 37.719 + i * 78.233) * 43758.5453, k = Math.floor((x - Math.floor(x)) * (i + 1));
    [list[i], list[k]] = [list[k], list[i]];
  }
  return list[day - ten * list.length];
}

/** What a storm leaves in front of the farmhouse. It waits there until somebody carries it to the yard. */
export const stormWood = (level: number): Bill => [{ id: 'log', n: 10 }, ...(level >= 6 ? [{ id: 'hardwood' as const, n: 4 }] : [])];
/** For so many farm days it is still there. */
export const STORM_DAYS = 20;
/** Weather that waters the fields. */
export const isWet = (id: WeatherId): boolean => id === 'rain' || id === 'snow';
/** Milliseconds since the last lightning of a storm, by any clock that goes on. One comes about every quarter of a minute, for the eyes and a bit later for the ears. */
export function sinceBolt(ms: number): number {
  const slot = 16_000, n = Math.floor(ms / slot), at = (k: number): number => { const v = Math.sin(k * 91.7) * 43758.5453; return (k + (v - Math.floor(v)) * 0.6) * slot; };
  return ms - (at(n) <= ms ? at(n) : at(n - 1));
}
/** Rare fish bite this many times as often in the fog, and bees bring so much more in the heat. */
export const FOGGY = 2, WARM = 1;
