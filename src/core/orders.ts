import { ORDERS_FARM } from './balance';
import { PENS } from './animals';
import { CROPS, crop, isCropId } from './crops';
import { fish, isAround, isFishId } from './fish';
import { isWildFood, seasonOf } from './forage';
import type { Game } from './game';
import { good, isRawId } from './goods';
import { DISHES, isFree, recipe, station, type Recipe } from './recipes';
import type { Order } from './state';

/** People from the village who write orders. The pictures go by their place in the list. */
export const CUSTOMERS = ['Rosa', 'Old Ben', 'Mila', 'The Inn', 'Mayor Fritz', 'Granny Ida', 'The School', 'Captain Tom'] as const;

/** Roughly what an order is worth, by farm level. */
const WORTH = [0, 0, 45, 85, 150, 250, 400, 600, 850, 1_200, 1_650];
/** The village pays this much more than the market, and still more for dishes with offal. */
export const BONUS = { from: 1.25, to: 1.5, offal: 1.75 };

export const hasOffal = (r: Recipe): boolean => r.needs.some((k) => isRawId(k.id) && good(k.id).offal);
const isWild = (r: Recipe): boolean => r.needs.some((k) => isWildFood(k.id));

/** Whether the farm can get hold of something by itself or at the market, down to the last ingredient. */
export function canMake(game: Game, id: string): boolean {
  const { state, season } = game;
  if (isFree(id)) return id !== 'any-fish' || state.buildings.jetty > 0;
  if (isCropId(id)) return game.isUnlocked(crop(id));
  if (isFishId(id)) return id in state.caught && isAround(fish(id), season);
  if (isWildFood(id)) return game.level >= good(id).level && (season === undefined || seasonOf(id) === season);
  if (isRawId(id)) return PENS.some((p) => state.pens[p.id].animals.length > 0 && (p.product.id === id || p.loot.some((l) => l.id === id && l.stage <= state.buildings.butcher)));
  const r = recipe(id);
  return game.knows(r) && game.hasStation(r.station) && r.needs.every((k) => canMake(game, k.id));
}

/** Everything the farm can make right now, and how likely somebody asks for it. */
export function wishes(game: Game): { id: string; weight: number; most: number }[] {
  const { level, season, state } = game;
  const list: { id: string; weight: number; most: number }[] = [];
  for (const r of DISHES) {
    if (station(r.station).at !== 'farmhouse' || !canMake(game, r.id)) continue;
    list.push({ id: r.id, weight: (r.part ? 0.8 : 3) * (r.level > level - 3 ? 2 : 1) * (hasOffal(r) ? 0.15 : 1), most: isWild(r) ? 2 : 5 }); // a clearing only has so much a day
  }
  // Only crops that grow outside right now, so an order never pays more than the market takes for them.
  for (const c of CROPS) if (game.isUnlocked(c) && c.plant !== 'tree' && (season === undefined || c.seasons.includes(season))) list.push({ id: c.id, weight: c.level > level - 3 ? 2 : 1, most: 20 });
  for (const p of PENS) if (state.pens[p.id].animals.length) list.push({ id: p.product.id, weight: 5, most: 10 });
  for (const id of Object.keys(state.caught)) if (isFishId(id) && fish(id).rarity !== 'legendary' && fish(id).rarity !== 'rare' && isAround(fish(id), season)) list.push({ id, weight: 1.5, most: 4 });
  return list;
}

/** Writes an order for one to three things. Nothing that already hangs on the board is asked for twice. */
export function newOrder(game: Game, taken: readonly Order[], random: () => number): Order {
  const { level } = game;
  const all = wishes(game), fresh = all.filter((w) => !taken.some((o) => o.needs.some((k) => k.id === w.id)));
  const pool = fresh.length ? fresh : all;
  const lines = 1 + Math.floor(random() * Math.min(3, 1 + level / 3));
  const worth = WORTH[level] * (0.7 + random() * 0.6);
  const needs: Order['needs'] = [];
  let sum = 0;
  for (let i = 0; i < lines && pool.length; i++) {
    let x = random() * pool.reduce((s, w) => s + w.weight, 0);
    const at = Math.max(0, pool.findIndex((w) => (x -= w.weight) < 0));
    const [w] = pool.splice(at, 1);
    const price = game.fullPrice(w.id);
    const n = Math.max(1, Math.min(w.most, Math.round(worth / lines / price)));
    const offal = DISHES.some((r) => r.id === w.id && hasOffal(r));
    needs.push({ id: w.id, n });
    sum += n * price * (offal ? BONUS.offal : BONUS.from + random() * (BONUS.to - BONUS.from));
  }
  const names = CUSTOMERS.map((_, i) => i).filter((i) => !taken.some((o) => o.who === i));
  return { who: names[Math.floor(random() * names.length)], needs, coins: Math.max(1, Math.floor(sum)) };
}

export const hasBoard = (level: number): boolean => level >= ORDERS_FARM;
