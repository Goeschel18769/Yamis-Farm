import type { BuildingId } from '../core/balance';
import { shade } from './pixel';

/** Colours for the walls of a building. The first one is the one it always had. */
export const COATS: readonly string[] = ['', '#faf6ec', '#d05a48', '#e8bc48', '#7aa862', '#5a93c4', '#9a7ac0', '#e59ab0'];

/** What counts as painted on the farm: the colours of a picture, and how much darker each is than the paint. */
const PAINTED: Partial<Record<BuildingId, Record<string, number>>> = {
  farmhouse: { '#a8713f': 1, '#8a5a35': 0.8, '#f0dcb4': 1, '#f7ecd6': 1, '#d9bf90': 0.84 },
  silo: { '#c4ccd2': 1, '#e6ebee': 1.08, '#9aa4ad': 0.78 },
  barn: { '#b8402d': 1, '#97321f': 0.8 },
  market: { '#f07a1c': 1, '#ff9d4a': 1.12, '#c95f0e': 0.76 },
  toolshed: { '#8a5a35': 1, '#8f6a4a': 1, '#6b4226': 0.74 },
  butcher: { '#efe3d0': 1, '#d6c6ac': 0.84 },
  jetty: { '#c99560': 1, '#dba970': 1.08, '#8a5a35': 0.74 },
  greenhouse: { '#eef6f2': 1, '#b9cdc8': 0.8, '#6fae8a': 0.86 },
  hives: { '#f2c94c': 1, '#8fc7d6': 1.12, '#f0b7a0': 0.88 },
  coop: { '#d99a4e': 1, '#b97a35': 0.84 },
  cowbarn: { '#f3ead6': 1, '#d9c9a8': 0.84 },
  goatshed: { '#a9b0a6': 1, '#868d84': 0.82 },
  fold: { '#b98049': 1, '#95622f': 0.82 },
  pigpen: { '#cf8f7a': 1, '#ad6f5c': 0.84 },
};

/** The colours to swap in the picture of a building that somebody has painted. */
export function coatSwap(id: BuildingId, color: number): Record<string, string> | undefined {
  const to = COATS[color], from = PAINTED[id];
  if (!to || !from) return undefined;
  const swap: Record<string, string> = {};
  for (const [hex, f] of Object.entries(from)) {
    swap[hex] = f === 1 ? to : shade(to, f);
    // The wall is darker below the roof.
    if (f === 1) swap[shade(hex, 0.6)] = shade(to, 0.6);
    if (f < 1) swap[shade(hex, 0.6)] ??= shade(to, 0.5);
  }
  return swap;
}
