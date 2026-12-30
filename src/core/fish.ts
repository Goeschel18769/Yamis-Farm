import type { Season } from './seasons';

/** Where a fish lives. The jetty opens one after the other, and the lake below ground is waiting in the mine. */
export type WaterId = 'pond' | 'river' | 'sea' | 'cave';

export interface Water {
  id: WaterId;
  name: string;
  /** Jetty level that opens it. */
  jetty: number;
}
export const WATERS: readonly Water[] = [
  { id: 'pond', name: 'Pond', jetty: 1 },
  { id: 'river', name: 'River', jetty: 3 },
  { id: 'sea', name: 'Sea', jetty: 5 },
  { id: 'cave', name: 'Cave Lake', jetty: 1 },
];
export const water = (id: WaterId): Water => WATERS.find((w) => w.id === id)!;
export const isWaterId = (id: unknown): id is WaterId => WATERS.some((w) => w.id === id);

/** Common ones also swim into traps. Legendary ones only bite at the finished jetty. */
export type Rarity = 'common' | 'normal' | 'rare' | 'legendary';
/** When a fish bites. Dusk is dawn as well. */
export type Hours = 'any' | 'day' | 'night' | 'dusk';
export type FishBody = 'fish' | 'long' | 'squid' | 'claws';

export interface Fish {
  id: string;
  name: string;
  water: WaterId;
  /** Farm level that opens its water, or the last one for the legendary ones. */
  level: number;
  price: number;
  /** Lightest and heaviest, in grams. */
  grams: readonly [number, number];
  hours: Hours;
  rarity: Rarity;
  /** How hard it pulls, from 1 to 6. */
  power: number;
  body: FishBody;
  color: string;
  /** When it is around at all, once the farm has seasons. */
  seasons: readonly Season[];
}

type Row = [name: string, water: WaterId, price: number, min: number, max: number, hours: Hours, rarity: Rarity, power: number, color: string, body?: FishBody, seasons?: string];
const ROWS: Row[] = [
  ['Roach', 'pond', 6, 80, 600, 'any', 'common', 1, '#b9c4c9'],
  ['Carp', 'pond', 9, 800, 9_000, 'any', 'common', 1.5, '#b98a45'],
  ['Perch', 'pond', 11, 150, 1_600, 'day', 'normal', 1.5, '#8fa54a'],
  ['Tench', 'pond', 15, 400, 3_500, 'dusk', 'normal', 2, '#6f7d3c', 'fish', '012'],
  ['Catfish', 'pond', 24, 1_500, 22_000, 'night', 'normal', 3, '#6a6558', 'long', '12'],
  ['Koi', 'pond', 60, 900, 7_000, 'day', 'rare', 3, '#f0803a', 'fish', '12'],
  ['Moon Carp', 'pond', 400, 12_000, 28_000, 'night', 'legendary', 5, '#c9d8f5'],
  ['Trout', 'river', 18, 250, 3_000, 'any', 'common', 2, '#a88a6a'],
  ['Crayfish', 'river', 16, 30, 180, 'any', 'common', 1, '#a8472c', 'claws'],
  ['Grayling', 'river', 24, 200, 1_800, 'day', 'normal', 2, '#8fa0b0', 'fish', '23'],
  ['Pike', 'river', 38, 1_500, 16_000, 'dusk', 'normal', 3.5, '#7f9450', 'long', '023'],
  ['Eel', 'river', 36, 300, 3_500, 'night', 'normal', 2.5, '#4f5648', 'long', '12'],
  ['Salmon', 'river', 45, 2_000, 18_000, 'day', 'normal', 3.5, '#e08a78', 'fish', '23'],
  ['Sturgeon', 'river', 120, 8_000, 70_000, 'any', 'rare', 4.5, '#7d8794', 'long'],
  ['Old Whiskers', 'river', 600, 60_000, 110_000, 'dusk', 'legendary', 5.5, '#3f5a4a', 'long'],
  ['Herring', 'sea', 24, 80, 500, 'any', 'common', 1.5, '#8fb0c9'],
  ['Mackerel', 'sea', 32, 200, 1_500, 'any', 'common', 2.5, '#4f8a9a'],
  ['Cod', 'sea', 48, 1_000, 14_000, 'day', 'normal', 3, '#b5a06a', 'fish', '03'],
  ['Squid', 'sea', 58, 200, 2_500, 'night', 'normal', 2.5, '#e6a3a8', 'squid', '12'],
  ['Sea Bass', 'sea', 66, 700, 8_000, 'dusk', 'normal', 3.5, '#9aa9b5', 'fish', '012'],
  ['Lobster', 'sea', 110, 400, 4_000, 'night', 'rare', 3, '#3f5fa8', 'claws', '12'],
  ['Tuna', 'sea', 140, 15_000, 220_000, 'day', 'rare', 5, '#3f5f8f', 'fish', '12'],
  ['Silver Marlin', 'sea', 900, 90_000, 400_000, 'any', 'legendary', 6, '#a9c4dc', 'long'],
  // No sun ever gets there, so it makes no difference to them what time it is.
  ['Blindfish', 'cave', 28, 20, 240, 'any', 'common', 1.5, '#f0cfc4'],
  ['Ghost Crayfish', 'cave', 34, 40, 260, 'any', 'common', 1.5, '#dfe6f2', 'claws'],
  ['Stone Loach', 'cave', 44, 100, 900, 'any', 'normal', 2.5, '#9a8f86', 'long'],
  ['Glow Eel', 'cave', 95, 300, 2_800, 'any', 'rare', 3.5, '#5fe0c8', 'long'],
  ['Crystal Carp', 'cave', 750, 14_000, 60_000, 'any', 'legendary', 5.5, '#9fe4f2'],
];
/** Farm level of each water. The upgrades of the jetty follow it. */
export const WATER_FARM: Record<WaterId, number> = { pond: 3, river: 5, sea: 8, cave: 6 };

export const FISH: readonly Fish[] = ROWS.map(([name, w, price, min, max, hours, rarity, power, color, body = 'fish', seasons = '0123']) => ({
  id: name.toLowerCase().replaceAll(' ', '-'), name, water: w, level: rarity === 'legendary' ? 10 : WATER_FARM[w], price, grams: [min, max], hours, rarity, power, color, body, seasons: [...seasons].map(Number) as Season[],
}));
const BY_ID = new Map(FISH.map((f) => [f.id, f]));
export const isFishId = (id: unknown): id is string => typeof id === 'string' && BY_ID.has(id);
export const fish = (id: string): Fish => {
  const f = BY_ID.get(id);
  if (!f) throw new Error(`Unknown fish: ${id}`);
  return f;
};

/** Jetty level that brings the legendary ones. */
export const LEGENDS_AT = 7;
export const isAwake = (f: Fish, hour: number): boolean =>
  f.hours === 'any' || (f.hours === 'day' ? hour >= 7 && hour < 19 : f.hours === 'night' ? hour >= 20 || hour < 6 : (hour >= 4 && hour < 9) || (hour >= 17 && hour < 22));
export const HOURS_TEXT: Record<Hours, string> = { any: 'Day and night', day: 'By day, 7 to 19', night: 'At night, 20 to 6', dusk: 'Dawn 4 to 9, dusk 17 to 22' };

const WEIGHT: Record<Rarity, number> = { common: 10, normal: 6, rare: 0.9, legendary: 0.18 };
/** Whether a fish is around in a season. Without seasons all of them are. */
export const isAround = (f: Fish, season: Season | undefined): boolean => season === undefined || f.seasons.includes(season);

/** `far` goes from 0 at the jetty to 1, and beyond with a better rod. Rare fish and big ones are out there, and bait calls the rare ones. `lucky` is how much more often they bite. */
export function anyBite(w: WaterId, hour: number, jetty: number, far: number, bait: boolean, random: () => number = Math.random, season?: Season, lucky = 1): { id: string; grams: number } {
  const list = FISH.filter((f) => f.water === w && isAwake(f, hour) && isAround(f, season) && (f.rarity !== 'legendary' || jetty >= LEGENDS_AT));
  const weigh = (f: Fish): number => WEIGHT[f.rarity] * (f.rarity === 'common' ? 1 - 0.5 * far : f.rarity === 'normal' ? 1 : (1 + 1.5 * far) * (bait ? 3 : 1) * lucky) * (f.rarity === 'normal' && bait ? 1.4 : 1);
  let x = random() * list.reduce((sum, f) => sum + weigh(f), 0);
  const f = list.find((k) => (x -= weigh(k)) < 0) ?? list[0];
  // Most are small. Out far they are heavier.
  const [min, max] = f.grams, size = random() ** (2.6 - 1.4 * far);
  return { id: f.id, grams: Math.round(min + (max - min) * size) };
}
/** Time until something bites. */
export const biteMs = (bait: boolean, random: () => number = Math.random): number => (bait ? 1_800 + random() * 3_200 : 3_500 + random() * 6_500);

export function weightText(grams: number): string {
  return grams < 1_000 ? `${grams} g` : `${(grams / 1_000).toFixed(grams < 100_000 ? 1 : 0)} kg`;
}

/** Tension stays good between these two. */
export const GREEN = { from: 0.22, to: 0.8 };
/** Seconds a line holds above the green part, and a fish stays on below it. */
const SNAP = 0.7, SLACK = 1.6;

/**
 * The fight with a fish on the hook. Holding the mouse winds in and tightens the line,
 * a pulling fish tightens it too. It is over when the fish is here, or got away.
 */
export class Fight {
  tension = 0.4;
  /** How much of the line is still out, from 1 to 0. */
  line = 1;
  pulling = false;
  private phase: number;
  private strain = 0;
  private slack = 0;

  /** The rod: how much wider the green part is, and how fast the line gets tight. */
  constructor(readonly power: number, private random: () => number = Math.random, private rod: { wide: number; tight: number } = { wide: 1, tight: 1 }) {
    this.phase = 1 + random();
  }

  /** Where tension stays good with this rod. */
  get green(): { from: number; to: number } {
    const more = ((GREEN.to - GREEN.from) * (this.rod.wide - 1)) / 2;
    return { from: GREEN.from - more, to: GREEN.to + more };
  }

  /** `dt` in seconds. */
  step(dt: number, holding: boolean): 'on' | 'caught' | 'lost' {
    this.phase -= dt;
    if (this.phase < 0) {
      this.pulling = !this.pulling;
      this.phase = this.pulling ? 0.5 + 0.12 * this.power + this.random() * 0.6 : 1.7 - 0.1 * this.power + this.random() * 1.2;
    }
    const pull = 0.3 + 0.08 * this.power, { from, to } = this.green;
    this.tension += dt * (holding ? (0.34 + (this.pulling ? pull : 0)) * this.rod.tight : this.pulling ? -0.36 + 0.025 * this.power : -0.6);
    this.tension = Math.min(1, Math.max(0, this.tension));
    const good = this.tension >= from && this.tension <= to;
    if (holding && this.tension >= from) this.line -= dt * (this.pulling ? 0.05 : 0.34 - 0.024 * this.power);
    else if (this.pulling && !holding) this.line = Math.min(1, this.line + dt * 0.03);
    this.strain = this.tension > Math.min(0.96, to + 0.1) ? this.strain + dt : Math.max(0, this.strain - dt);
    this.slack = this.tension < from * 0.5 ? this.slack + dt : 0;
    if (this.line <= 0) return 'caught';
    return !good && (this.strain > SNAP || this.slack > SLACK) ? 'lost' : 'on';
  }
}

// ---- traps

export const TRAP_PRICE = 15;
export const TRAP_MS = 30 * 60_000;
/** Traps that can be out at once, by jetty level. */
export const TRAPS_AT: readonly number[] = [0, 0, 2, 3, 4, 5, 6, 8];
/** From this level on, every trap catches one more. */
export const STRONG_TRAPS_AT = 4;

/** What is in a trap is settled when it goes into the water, so looking twice changes nothing. */
export function trapCatch(w: WaterId, start: number, strong: boolean): { id: string; n: number }[] {
  const roll = (k: number): number => { const x = Math.sin((start % 1e7) * 0.00137 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const kinds = FISH.filter((f) => f.water === w && f.rarity === 'common');
  const got = new Map<string, number>();
  for (let i = 0, n = 2 + Math.floor(roll(0) * 3) + +strong; i < n; i++) {
    const { id } = kinds[Math.floor(roll(i + 1) * kinds.length)];
    got.set(id, (got.get(id) ?? 0) + 1);
  }
  return [...got].map(([id, n]) => ({ id, n }));
}

// ---- fish ponds

/** Fish ponds by jetty level. Two of a kind live in one, and every meal brings more of them. */
export const TANKS_AT: readonly number[] = [0, 0, 0, 0, 0, 0, 2, 4];
export const MAX_TANKS = TANKS_AT.at(-1)!;
export const TANK = { stock: 2, feed: { id: 'corn', n: 6 }, gives: 4 };
/** Dear fish take longer. */
export const tankMs = (f: Fish): number => (45 + f.price * 1.6) * 60_000;
export const canBreed = (id: string): boolean => isFishId(id) && fish(id).rarity !== 'legendary' && fish(id).water !== 'cave';
