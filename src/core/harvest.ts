import type { PlantKind } from './crops';
import { STATIONS, type StationId } from './recipes';

/**
 * How a ripe plant is harvested by hand.
 * cut and pick: one click per part. pull: drag it out of the ground. chop: several clicks per part.
 */
export type PlantAction = 'cut' | 'pick' | 'pull' | 'chop';
/** With animals: fill the trough, gather eggs, hold to milk, sweep to shear, click to dig, drag a honeycomb up. */
export type AnimalAction = 'feed' | 'gather' | 'milk' | 'shear' | 'dig' | 'draw';
/** At the water: hold to swing and let go, click when the float dives, then hold and let go to wind in. */
export type WaterAction = 'cast' | 'strike' | 'wind' | 'trap' | 'stock' | 'net';
/** Work with tools: water and weed the field, clear land, fell and saw trees, and everything on a building site. */
export type WorkAction = 'water' | 'fill' | 'weed' | 'clear' | 'fell' | 'trim' | 'replant' | 'crack' | 'saw' | 'stones' | 'beams' | 'boards' | 'roof' | 'paint' | 'lantern';
/** Rock and fire: break blocks and build lifts, then mould, fire, blow, hammer, pour and quench what came out of them. */
export type ForgeAction = 'quarry' | 'mine' | 'lift' | 'mould' | 'fire' | 'blow' | 'hammer' | 'pour' | 'quench';
/** For friends and guests: brush an animal, drive a herd with the dog, catch a crow, open a giant pumpkin. */
export type CareAction = 'brush' | 'herd' | 'crow' | 'giant';
/** By hand at every station of the kitchen, and what the woods have for it. */
export type CookAction = `cook-${StationId}` | 'forage' | 'snack';
export type Action = PlantAction | AnimalAction | WaterAction | WorkAction | ForgeAction | CareAction | CookAction;
export const ACTIONS: readonly Action[] = [
  'cut', 'pick', 'pull', 'chop', 'feed', 'gather', 'milk', 'shear', 'dig', 'draw', 'cast', 'strike', 'wind', 'trap', 'stock', 'net',
  'water', 'fill', 'weed', 'clear', 'fell', 'trim', 'replant', 'crack', 'saw', 'stones', 'beams', 'boards', 'roof', 'paint', 'lantern',
  'quarry', 'mine', 'lift', 'mould', 'fire', 'blow', 'hammer', 'pour', 'quench',
  'brush', 'herd', 'crow', 'giant',
  ...STATIONS.map((s) => `cook-${s.id}` as const), 'forage', 'snack',
];

/** Tools that harvest. The seed drill sows. */
export type SweepTool = 'sickle' | 'fork' | 'basket' | 'golden';
export type ToolId = SweepTool | 'drill';

export interface HarvestRule {
  action: PlantAction;
  /** Sheaves, roots, fruits or heads on one tile. */
  parts: number;
  /** Clicks per part, for chop. */
  hits: number;
  /** The tool that harvests it by sweeping over it. */
  tool: Exclude<SweepTool, 'golden'>;
}

const rule = (action: PlantAction, parts: number, tool: HarvestRule['tool'], hits = 1): HarvestRule => ({ action, parts, hits, tool });

export const HARVEST: Record<PlantKind, HarvestRule> = {
  grain: rule('cut', 3, 'sickle'),
  corn: rule('pick', 3, 'sickle'),
  herb: rule('cut', 3, 'sickle'),
  flower: rule('cut', 2, 'sickle'),
  root: rule('pull', 3, 'fork'),
  bulb: rule('pull', 3, 'fork'),
  leaf: rule('chop', 2, 'basket', 2),
  gourd: rule('chop', 1, 'basket', 3),
  bush: rule('pick', 4, 'basket'),
  vine: rule('pick', 4, 'basket'),
  tree: rule('pick', 5, 'basket'),
};

export interface HarvestTool {
  id: ToolId;
  name: string;
  /** Toolshed level that brings it. */
  shed: number;
  hint: string;
}

export const TOOLS: readonly HarvestTool[] = [
  { id: 'sickle', name: 'Sickle', shed: 1, hint: 'Hold the mouse and sweep across ripe grain, corn, herbs and flowers.' },
  { id: 'fork', name: 'Garden Fork', shed: 2, hint: 'Hold the mouse and sweep across ripe roots and onions.' },
  { id: 'basket', name: 'Picking Basket', shed: 3, hint: 'Hold the mouse and sweep across ripe fruit and leaves.' },
  { id: 'golden', name: 'Golden Sickle', shed: 4, hint: 'Hold the mouse and harvest whole tiles of anything.' },
  { id: 'drill', name: 'Seed Drill', shed: 5, hint: 'Switch it on next to the shovel. One click sows every empty tile of the field.' },
];
