import { MAX_PLACES, type BuildingId } from './balance';
import { CROPS, crop, growMs } from './crops';
import type { Game } from './game';
import { METALS } from './gear';
import { GOODS } from './goods';
import { TILES_PER_PLOT, isGlassPlot } from './balance';
import { MAX_LOVE, PENS, anyLook, pen } from './animals';
import { dayAt } from './clock';
import { MATERIALS } from './materials';
import { DISHES } from './recipes';
import { store } from './state';
import { GIANT, giantOf } from './surprise';
import { WEATHER } from './weather';

/** Finishes the next upgrade of a building at once and for free. */
function raise(g: Game, id: BuildingId): void {
  const step = g.nextStep(id);
  if (!step) return;
  g.edit((s) => {
    s.builds = s.builds.filter((b) => b.id !== id);
    s.builds.push({ id, start: g.now() - step.minutes * 60_000, done: g.now() });
  });
  g.settle();
}

/** Shortcuts for the test farm. */
export const CHEATS: readonly { name: string; run: (game: Game) => void }[] = [
  { name: 'Farm level +1', run: (g) => raise(g, 'oak') },
  { name: 'Buildings +1', run: (g) => (Object.keys(g.state.buildings) as BuildingId[]).filter((id) => id !== 'oak').forEach((id) => { if (g.level >= (g.nextStep(id)?.farm ?? 99)) raise(g, id); }) },
  { name: 'Finish all', run: (g) => {
    g.edit((s) => {
      for (const b of s.builds) b.done = Math.min(b.done, g.now());
      for (const p of Object.values(s.pens)) {
        for (const a of p.animals) if (a.done !== undefined) a.done = Math.min(a.done, g.now());
        if (p.baby !== undefined) p.baby = Math.min(p.baby, g.now());
      }
      for (const t of [...s.traps, ...s.tanks]) if (t?.done !== undefined) t.done = Math.min(t.done, g.now());
      for (const o of s.orders) if ('until' in o) o.until = Math.min(o.until, g.now());
      for (const k of Object.values(s.kitchen)) for (const j of k.jobs) j.start = j.done = Math.min(j.done, g.now());
      for (const t of [...Object.values(s.trees).flat(), ...s.boulders]) if (t) t.done = Math.min(t.done, g.now());
      for (const b of Object.values(s.bench)) b.from = 0;
      s.quarry.day = s.mine.day = -1;
      for (const k of Object.values(s.forage)) k.day = -1;
      s.snacks = {};
    });
    g.settle();
  } },
  { name: 'Next season', run: (g) => {
    // The year moves on, everything that grows stays as far as it is.
    g.edit((s) => {
      const left = g.seasonLeft;
      if (s.spring === undefined) return;
      s.spring -= left;
      for (const t of s.tiles) if (t && t.at > g.now()) t.at -= left;
    });
    g.settle();
  } },
  { name: '+10,000 coins', run: (g) => g.edit((s) => { s.coins += 10_000; }) },
  { name: '+100 material', run: (g) => g.edit((s) => { for (const m of MATERIALS) s.yard[m.id] += 100; }) },
  { name: 'Better tools', run: (g) => g.edit((s) => { for (const k of Object.values(s.gear)) { k.metal = Math.min(k.metal + 1, METALS.length - 1); k.stars = 3; } }) },
  { name: 'Weeds', run: (g) => g.edit((s) => { for (const t of s.tiles) if (t && Math.random() < 0.4) t.weed = true; }) },
  { name: 'Next weather', run: (g) => g.edit((s) => { const now = g.weather; s.sky = { day: dayAt(g.now()), weather: WEATHER[(WEATHER.findIndex((w) => w.id === now) + 1) % WEATHER.length].id }; }) },
  { name: 'New day for animals', run: (g) => g.edit((s) => { for (const p of Object.values(s.pens)) for (const a of p.animals) { delete a.out; delete a.groomed; } }) },
  { name: 'Full hearts', run: (g) => g.edit((s) => { for (const p of PENS) if (p.feed) for (const a of s.pens[p.id].animals) a.love = MAX_LOVE; }) },
  { name: 'Crow', run: (g) => g.edit((s) => { const plot = s.tiles.findIndex((t, i) => t && !isGlassPlot(Math.floor(i / TILES_PER_PLOT))); if (plot >= 0) s.crow = { plot: Math.floor(plot / TILES_PER_PLOT), until: g.now() + 600_000 }; }) },
  { name: 'Giant pumpkins', run: (g) => g.edit((s) => {
    // Pumpkins on the first land that has nothing on it, sown at a lucky moment.
    const plot = s.plots.findIndex((own, p) => own && !s.tiles.slice(p * TILES_PER_PLOT, (p + 1) * TILES_PER_PLOT).some(Boolean));
    let at = g.now() - growMs(crop(GIANT.crop));
    while (!giantOf([at, at, at, at], 0)) at -= 1_000;
    if (plot >= 0) for (let i = 0; i < TILES_PER_PLOT; i++) { s.wild[plot * TILES_PER_PLOT + i] = null; s.tiles[plot * TILES_PER_PLOT + i] = { crop: GIANT.crop, at }; }
  }) },
  { name: 'Ripen all', run: (g) => g.edit((s) => { for (const t of s.tiles) if (t) t.at = Math.min(t.at, g.now() - growMs(crop(t.crop))); }) },
  { name: 'All land', run: (g) => g.edit((s) => { while (g.nextPlot !== undefined) s.plots[g.nextPlot] = true; }) },
  { name: 'All places', run: (g) => g.edit((s) => { for (const k of Object.values(s.kitchen)) k.places = MAX_PLACES; }) },
  { name: 'Fill pens', run: (g) => g.edit((s) => { for (const p of PENS) while (g.freePlaces(p.id) > 0) s.pens[p.id].animals.push(p.feed ? { look: anyLook(), meals: 0 } : { look: anyLook(), meals: 0, from: g.now(), done: g.now() + g.penMs(p.id) }); }) },
  { name: 'Grow animals', run: (g) => g.edit((s) => { for (const p of PENS) for (const a of s.pens[p.id].animals) a.meals = Math.max(a.meals, pen(p.id).grown); }) },
  // Up to 10 of everything, but a few places stay free. A full barn would stop fishing and gathering.
  { name: 'Stock up', run: (g) => g.edit((s) => {
    for (const chest of ['silo', 'barn'] as const) {
      const list = (chest === 'silo' ? CROPS : [...GOODS, ...DISHES]).filter((k) => k.level <= g.level);
      const goal = Math.max(1, Math.min(10, Math.floor((g.capacity(chest) * 0.85) / list.length)));
      for (const { id } of list) {
        const n = Math.min(goal - g.amount(id), g.room(chest));
        if (n > 0) store(s[chest], id, n);
      }
    }
  }) },
];
