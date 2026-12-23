import type { Season } from './seasons';

/** How a plant looks while it grows on a field (see art/plants.ts). */
export type PlantKind =
  | 'grain' | 'corn' | 'root' | 'bulb' | 'leaf' | 'bush' | 'vine' | 'gourd' | 'herb' | 'flower' | 'tree';

/** Shape of the inventory icon (see art/icons.ts). */
export type IconShape = 'grain' | 'cob' | 'root' | 'round' | 'leaf' | 'long' | 'berry' | 'gourd' | 'herb' | 'flower';

export interface Crop {
  id: string;
  name: string;
  /** Growth time in minutes of real time. */
  minutes: number;
  /** What the market pays for one unit. */
  price: number;
  /** Farm level that unlocks it. */
  level: number;
  /** One-off price of a tree. 0 for everything that is sown from the silo. */
  sapling: number;
  plant: PlantKind;
  icon: IconShape;
  color: string;
  /** When it can be sown outside, and when a tree bears fruit there. */
  seasons: readonly Season[];
}

type Row = [name: string, minutes: number, price: number, level: number, plant: PlantKind, icon: IconShape, color: string, seasons: string, sapling?: number];

const ROWS: Row[] = [
  ['Wheat', 1, 2, 1, 'grain', 'grain', '#e9b93c', '0123'],
  ['Carrot', 4, 5, 1, 'root', 'root', '#f0801f', '023'],
  ['Lettuce', 10, 7, 1, 'leaf', 'leaf', '#7cc444', '023'],
  ['Oats', 5, 5, 2, 'grain', 'grain', '#d9c48a', '012'],
  ['Potato', 12, 8, 2, 'root', 'round', '#c79a5b', '01'],
  ['Corn', 8, 7, 2, 'corn', 'cob', '#f7d038', '12'],
  ['Tomato', 25, 13, 2, 'bush', 'round', '#e23b2a', '12'],
  ['Barley', 10, 8, 3, 'grain', 'grain', '#c9a24c', '012'],
  ['Parsley', 10, 7, 3, 'herb', 'herb', '#4fa53a', '012'],
  ['Onion', 20, 11, 3, 'bulb', 'round', '#d98b3a', '01'],
  ['Cucumber', 20, 11, 3, 'vine', 'long', '#3f9440', '1'],
  ['Mint', 12, 8, 3, 'herb', 'herb', '#57c08a', '01'],
  ['Strawberry', 30, 17, 4, 'bush', 'round', '#e8344a', '01'],
  ['Beetroot', 15, 10, 4, 'root', 'root', '#a3274f', '02'],
  ['Peas', 15, 10, 4, 'vine', 'long', '#8fd052', '0'],
  ['Basil', 15, 10, 4, 'herb', 'herb', '#3f9a35', '1'],
  ['Rye', 15, 10, 4, 'grain', 'grain', '#a98b5a', '23'],
  ['Sunflower', 40, 18, 5, 'flower', 'flower', '#f6c420', '12'],
  ['Turnip', 8, 6, 5, 'root', 'root', '#d9a0c4', '23'],
  ['Cabbage', 35, 16, 5, 'leaf', 'leaf', '#9fce7a', '23'],
  ['Soybean', 30, 15, 5, 'bush', 'berry', '#b9c25a', '1'],
  ['Kale', 30, 15, 5, 'leaf', 'leaf', '#3c7d4a', '23'],
  ['Rosemary', 30, 15, 6, 'herb', 'herb', '#6c9478', '0123'],
  ['Leek', 40, 18, 6, 'bulb', 'long', '#a9cf7c', '23'],
  ['Garlic', 40, 18, 6, 'bulb', 'round', '#ece6da', '23'],
  ['Sugar beet', 25, 13, 6, 'root', 'root', '#e2d3b4', '2'],
  ['Rice', 45, 20, 6, 'grain', 'grain', '#efe6c4', '12'],
  ['Chili', 45, 20, 6, 'bush', 'long', '#d92b1f', '12'],
  ['Bell pepper', 50, 21, 7, 'bush', 'round', '#f0a81f', '12'],
  ['Eggplant', 60, 24, 7, 'bush', 'long', '#5b3378', '12'],
  ['Blueberry', 60, 26, 7, 'bush', 'berry', '#4a63c9', '12'],
  ['Cherry', 150, 24, 7, 'tree', 'berry', '#c81f3a', '1', 300],
  ['Melon', 90, 35, 8, 'gourd', 'gourd', '#6cb350', '1'],
  ['Pumpkin', 120, 40, 8, 'gourd', 'gourd', '#ee7d1b', '2'],
  ['Apple', 180, 28, 8, 'tree', 'round', '#d8412f', '2', 320],
  ['Grape', 120, 42, 8, 'vine', 'berry', '#7a3f9e', '12'],
  ['Tea', 120, 46, 8, 'herb', 'herb', '#4d8f3f', '01'],
  ['Lemon', 240, 36, 9, 'tree', 'round', '#f4d92f', '3', 400],
  ['Olive', 300, 42, 9, 'tree', 'berry', '#7d8a3a', '2', 460],
  ['Coffee', 240, 78, 9, 'bush', 'berry', '#a5352a', '12'],
  ['Cocoa', 300, 92, 10, 'bush', 'long', '#8a4b26', '12'],
  ['Vanilla', 360, 112, 10, 'vine', 'long', '#5a3b22', '12'],
  ['Saffron', 480, 150, 10, 'flower', 'flower', '#a86fd0', '23'],
];

export const CROPS: readonly Crop[] = ROWS.map(([name, minutes, price, level, plant, icon, color, seasons, sapling = 0]) => ({
  id: name.toLowerCase().replaceAll(' ', '-'),
  name, minutes, price, level, plant, icon, color, sapling,
  seasons: [...seasons].map(Number) as Season[],
}));

const BY_ID = new Map(CROPS.map((c) => [c.id, c]));

export const isCropId = (id: unknown): id is string => typeof id === 'string' && BY_ID.has(id);

export function crop(id: string): Crop {
  const c = BY_ID.get(id);
  if (!c) throw new Error(`Unknown crop: ${id}`);
  return c;
}

export const growMs = (c: Crop): number => c.minutes * 60_000;
