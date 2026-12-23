/** A season lasts two real days, a year eight. */
export const SEASON_MS = 48 * 3_600_000;
export const YEAR_MS = 4 * SEASON_MS;
/** Farm level that starts the first spring. Before that everything grows all the time, and prices stand still. */
export const SEASONS_AT = 4;

/** 0 is spring, 3 is winter. */
export type Season = 0 | 1 | 2 | 3;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export const ALL_YEAR: readonly Season[] = [0, 1, 2, 3];

/** Seasons that have passed since the first spring began. */
export const seasonCount = (spring: number, now: number): number => Math.max(0, Math.floor((now - spring) / SEASON_MS));

/** "spring and summer", "all year". */
export function seasonsText(list: readonly Season[]): string {
  if (list.length > 3) return 'all year';
  const names = list.map((s) => SEASONS[s].toLowerCase());
  return names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** A crop is worth this much more out of its season. */
export const OFF_SEASON = 1.4;
