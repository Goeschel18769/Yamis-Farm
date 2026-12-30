/** One day on the farm takes 24 real minutes, so one farm minute is one real second. It matters for looks, for fish, and for the rock below ground. */
export const DAY_MS = 24 * 60_000;
export const hourAt = (now: number): number => ((now % DAY_MS) / DAY_MS) * 24;
export const isDark = (hour: number): boolean => hour < 6 || hour > 19.5;
/** Counts the farm days. */
export const dayAt = (now: number): number => Math.floor(now / DAY_MS);
