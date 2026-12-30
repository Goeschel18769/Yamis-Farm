/** What turns up in the field now and then, for whoever takes a look. */

/** Crows come from a farm level on. They stay for a while and never eat anything. */
export const CROW = { farm: 5, every: 5 * 60_000, stay: 4 * 60_000, feathers: 2, shiny: 0.25, gems: 1, tries: 3 };

/** Four ripe pumpkins next to each other sometimes grow into one. It takes an axe, and gives twice as much. */
export const GIANT = { crop: 'pumpkin', chance: 0.3, more: 2, hits: 8, kg: [60, 400] } as const;
/** The two places for one on a piece of land. */
export const GIANT_TILES: readonly (readonly number[])[] = [[0, 1, 3, 4], [1, 2, 4, 5]];
const roll = (at: readonly number[], salt: number): number => {
  const x = Math.sin(at.reduce((sum, t, i) => sum + (t % 1e7) * (0.00137 + i * 0.00071), salt * 78.233)) * 43758.5453;
  return x - Math.floor(x);
};
/** What came of four pumpkins, by the times they were sown. Looking twice changes nothing. Undefined if they stay as they are. */
export function giantOf(at: readonly number[], fed: number): { kg: number } | undefined {
  const [min, max] = GIANT.kg;
  return roll(at, 1) < GIANT.chance ? { kg: Math.round((min + (max - min) * roll(at, 2) ** 2) * (1 + fed * 0.05)) } : undefined;
}
