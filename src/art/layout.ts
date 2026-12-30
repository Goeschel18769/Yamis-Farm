import { PENS, type PenId } from '../core/animals';
import { PLOT_COLS, TILES_PER_PLOT, TILES_X, TILES_Y, UPGRADES, type BuildingId } from '../core/balance';

/** Everything is measured in art pixels. */
export const WORLD = { w: 680, h: 416 };
export const TILE = 20;
const GAP = 4;
export const PLOT = { w: TILES_X * TILE, h: TILES_Y * TILE };
export const FIELD = { x: 194, y: 178, w: 4 * PLOT.w + 3 * GAP, h: 4 * PLOT.h + 3 * GAP };

export const plotPos = (p: number): { x: number; y: number } => ({
  x: FIELD.x + (p % PLOT_COLS) * (PLOT.w + GAP),
  y: FIELD.y + Math.floor(p / PLOT_COLS) * (PLOT.h + GAP),
});

export function tilePos(i: number): { x: number; y: number } {
  const p = plotPos(Math.floor(i / TILES_PER_PLOT));
  const k = i % TILES_PER_PLOT;
  return { x: p.x + (k % TILES_X) * TILE, y: p.y + Math.floor(k / TILES_X) * TILE };
}

/** Which plot lies at a point, if any. */
export function plotAt(x: number, y: number): number | undefined {
  const cx = x - FIELD.x;
  const cy = y - FIELD.y;
  if (cx < 0 || cy < 0 || cx >= FIELD.w || cy >= FIELD.h) return undefined;
  if (cx % (PLOT.w + GAP) >= PLOT.w || cy % (PLOT.h + GAP) >= PLOT.h) return undefined;
  return Math.floor(cy / (PLOT.h + GAP)) * PLOT_COLS + Math.floor(cx / (PLOT.w + GAP));
}

/** The line the buildings along the street stand on. */
export const GROUND = 148;
const street = (x: number): { x: number; y: number } => ({ x, y: GROUND });
/** Where the middle of each building meets the ground. They grow, but never move. */
export const SITES: Record<BuildingId, { x: number; y: number }> = {
  market: street(138), farmhouse: street(222), oak: street(320), barn: street(400), silo: street(466), toolshed: street(526), butcher: street(596),
  // stands in the pond, at the end of its path
  jetty: { x: 139, y: 242 },
  greenhouse: { x: 108, y: 340 },
  coop: { x: 504, y: 200 }, goatshed: { x: 598, y: 200 }, cowbarn: { x: 504, y: 268 }, fold: { x: 598, y: 268 }, pigpen: { x: 504, y: 336 }, hives: { x: 598, y: 336 },
};
/** The board with the orders, next to the market. */
export const BOARD = { x: 82, y: GROUND + 2 };
/** The fenced meadow in front of a pen. */
export const MEADOW = { x: -39, y: 0, w: 78, h: 34 };
export const PEN_IDS: readonly PenId[] = PENS.map((p) => p.id);
/** The kennel of the farm dog, between the field and the coop. */
export const KENNEL_AT = { x: 456, y: 192 };
/** The path along the pens ends at the gate to the pasture. The more pens there are, the longer it is. */
export const GATE_X = 551;
export const gateAt = (level: number): number => Math.max(...PEN_IDS.filter((id) => level >= UPGRADES[id][0].farm).map((id) => SITES[id].y)) + 42;

