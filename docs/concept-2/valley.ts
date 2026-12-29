import { SMALL, drawSmall } from '../../src/art/animals';
import { BASE, drawBuilding } from '../../src/art/buildings';
import { drawSoil } from '../../src/art/world';
import { PLANT_H, PLANT_W, drawPlant } from '../../src/art/plants';
import { random, rect } from '../../src/art/pixel';
import type { BuildingId } from '../../src/core/balance';
import { crop } from '../../src/core/crops';
import { PLACES, type PlaceId } from './data';
import { picture } from './icons';
import {
  SHADOW, curve, drawBoat, drawBridge, drawHall, drawHouse, drawLighthouse, drawMill, drawMountain, drawPortal, drawPuff, drawQuarry, drawRails, drawRiver, drawRoad, drawSand, drawSea, drawSky, drawStation, drawTrain, drawWheel, smallTree, type TreeKind,
} from './land';
import { sfx } from './sound';
import { clamp, label, layer, type Hud, type Sample, type Scene, type View } from './stage';

type Pt = [number, number];
interface Layout {
  w: number; h: number; sky: number; peaks: [number, number, number][]; foot: number; snow: number;
  quarry: Pt; mine: Pt; cave: Pt; river: [number, number, number][]; roads: number[][][];
  farm: Partial<Record<BuildingId, Pt>>; plots: Pt[]; pen: Pt; woods: { box: [number, number, number, number]; kinds: TreeKind[]; gap: number }[]; stump: Pt;
  bridge: { at: Pt; len: number; up: boolean }; houses: [number, number, string][]; hall: Pt; mill: Pt; wheel: Pt; station: Pt; rails: number; shore: number; tower: Pt; beach: Pt;
}
const WIDE: Layout = {
  w: 640, h: 322, sky: 38, peaks: [[438, 6, 0.92], [364, 34, 0.8], [500, 34, 1.0]], foot: 112, snow: 30,
  quarry: [368, 118], mine: [430, 116], cave: [446, 58], river: [[556, 96, 7], [532, 118, 8], [506, 146, 9], [496, 176, 10], [506, 208, 10], [500, 240, 11], [486, 268, 13], [480, 296, 16]],
  roads: [[[150, 190], [190, 182], [260, 180], [360, 181], [430, 186], [470, 188]], [[522, 188], [560, 190], [600, 196], [660, 200], [820, 206]], [[374, 181], [382, 160], [372, 126]], [[404, 184], [428, 166], [432, 138]], [[339, 182], [339, 236], [334, 270]]],
  farm: { toolshed: [186, 172], farmhouse: [244, 172], barn: [316, 172], silo: [356, 172], oak: [176, 246] }, plots: [[208, 192], [272, 192], [208, 236], [272, 236]], pen: [372, 236],
  woods: [{ box: [-180, 58, 150, 130], kinds: ['pine', 'pine', 'deep'], gap: 13 }, { box: [-180, 130, 128, 196], kinds: ['birch', 'round', 'birch', 'deep'], gap: 14 }, { box: [-180, 200, 132, 276], kinds: ['oak', 'oak', 'round'], gap: 19 }, { box: [560, 70, 830, 118], kinds: ['round', 'deep', 'pine'], gap: 17 }, { box: [410, 226, 470, 262], kinds: ['round', 'birch'], gap: 18 }, { box: [180, 66, 318, 96], kinds: ['round', 'deep', 'birch'], gap: 16 }],
  stump: [142, 206], bridge: { at: [496, 188], len: 48, up: false }, houses: [[546, 174, '#c8503a'], [634, 170, '#5b8f4a'], [684, 182, '#4f7fb8'], [736, 178, '#c98a2e'], [780, 190, '#c8503a']], hall: [590, 178], mill: [470, 156], wheel: [490, 150], station: [600, 238], rails: 246, shore: 276, tower: [538, 298], beach: [286, 288],
};
const TALL: Layout = {
  w: 268, h: 484, sky: 30, peaks: [[166, 8, 0.98], [104, 34, 0.86], [226, 36, 1.0]], foot: 104, snow: 30,
  quarry: [80, 112], mine: [166, 108], cave: [204, 60], river: [[262, 92, 6], [256, 130, 7], [258, 190, 7], [252, 240, 8], [228, 276, 9], [176, 294, 10], [112, 298, 10], [56, 312, 11], [30, 350, 12], [20, 392, 13], [16, 430, 16]],
  roads: [[[56, 202], [90, 198], [140, 198], [214, 200]], [[137, 200], [140, 240], [146, 276]], [[146, 318], [150, 348], [190, 362], [290, 366]], [[150, 348], [112, 370], [98, 432]], [[122, 198], [112, 162], [82, 122]], [[178, 198], [182, 160], [168, 130]]],
  farm: { farmhouse: [104, 190], barn: [168, 190], silo: [206, 190], toolshed: [52, 186] }, plots: [[68, 208], [146, 208]], pen: [229, 236],
  woods: [{ box: [-20, 54, 36, 120], kinds: ['pine', 'deep', 'pine'], gap: 13 }, { box: [-20, 128, 28, 224], kinds: ['birch', 'round', 'birch'], gap: 14 }, { box: [-20, 228, 54, 278], kinds: ['round', 'deep', 'birch'], gap: 14 }, { box: [44, 340, 92, 392], kinds: ['oak', 'round'], gap: 18 }, { box: [214, 116, 300, 152], kinds: ['round', 'deep'], gap: 14 }],
  stump: [46, 222], bridge: { at: [146, 297], len: 40, up: true }, houses: [[126, 348, '#c8503a'], [238, 354, '#5b8f4a']], hall: [192, 352], mill: [88, 288], wheel: [108, 286], station: [158, 406], rails: 414, shore: 436, tower: [234, 456], beach: [100, 448],
};
/** Which clouds hang over a place, as offsets from its pin. */
const PIN: Record<PlaceId, (l: Layout) => Pt> = {
  farm: (l) => [l.farm.farmhouse![0], l.farm.farmhouse![1] - (l === WIDE ? 74 : 62)], woods: (l) => [l.stump[0] - 34, l.stump[1] - 40], quarry: (l) => [l.quarry[0] - 6, l.quarry[1] - 48], mine: (l) => [l.mine[0] + (l === WIDE ? 8 : 0), l.mine[1] - 34], village: (l) => [l.hall[0], l.hall[1] - 74], mill: (l) => [l.mill[0] - 4, l.mill[1] - 52],
  shore: (l) => l.beach, lighthouse: (l) => [l.tower[0], l.tower[1] - 70], station: (l) => [l.station[0] + 22, l.station[1] - 34], cave: (l) => l.cave,
};
const FOG: Record<PlaceId, (l: Layout) => [number, number, number, number]> = {
  farm: () => [0, 0, 0, 0], woods: (l) => (l === WIDE ? [-170, 66, 118, 262] : [-6, 70, 30, 270]), quarry: (l) => [l.quarry[0] - 34, l.quarry[1] - 40, l.quarry[0] + 22, l.quarry[1] + 6], mine: (l) => [l.mine[0] - 18, l.mine[1] - 34, l.mine[0] + 26, l.mine[1] + 12],
  village: (l) => (l === WIDE ? [548, 120, 830, 220] : [112, 316, 262, 372]), mill: (l) => [l.mill[0] - 16, l.mill[1] - 38, l.mill[0] + 22, l.mill[1]], shore: (l) => (l === WIDE ? [-170, 284, 460, 312] : [4, 446, 262, 472]), lighthouse: (l) => [l.tower[0] - 20, l.tower[1] - 44, l.tower[0] + 22, l.tower[1] + 8],
  station: (l) => (l === WIDE ? [576, 224, 830, 252] : [130, 392, 262, 418]), cave: (l) => [l.cave[0] - 30, l.cave[1] - 40, l.cave[0] + 30, l.cave[1] - 8],
};

export interface Valley { setLevel(level: number): void; pick(id: PlaceId | undefined): void }
/** The valley from above. It tells the page when a place is chosen or the level changes by itself. */
export function valley(on: { pick: (id: PlaceId) => void; level: (level: number) => void }): Sample & Valley {
  let level = 10, chosen: PlaceId | undefined, intro = -1, touched = false, wake: (() => void) | undefined;
  const tall = innerWidth < 720;
  return {
    min: tall ? TALL.w : WIDE.w, wide: tall ? TALL.w : WIDE.w, h: tall ? TALL.h : WIDE.h, most: 0.8, drag: false, label: 'Karte des Tals mit der Farm in der Mitte. Darunter stehen alle Orte als Knöpfe.',
    setLevel(n) { touched = true; intro = -1; if (n !== level) { level = n; wake?.(); } },
    pick(id) { touched = true; chosen = id; },
    play(view: View, _hud: Hud): Scene {
      const L = tall ? TALL : WIDE, { c, w, h } = view, ox = Math.round((w - L.w) / 2), r = random(5);
      if (intro < 0 && !touched && !view.calm) { intro = 0; level = 1; on.level(1); }
      let land: HTMLCanvasElement, t = 0, px = -99, py = 0;
      const open = (id: PlaceId): boolean => PLACES[id].level <= level;
      const ids = Object.keys(PLACES) as PlaceId[];
      // clouds, and how far each of them has drifted off
      const clouds = ids.flatMap((id) => {
        const [a, b, d, e] = FOG[id](L), list: { id: PlaceId; x: number; y: number; seed: number; gone: number; dir: number }[] = [];
        if (d > a) for (let y = b, row = 0; y <= e; y += 17, row++) for (let x = a + (row % 2) * 13; x <= d; x += 27) if (x + ox > -40 && x + ox < w + 40) list.push({ id, x: x + ox + (r() - 0.5) * 9, y: y + (r() - 0.5) * 6, seed: Math.floor(r() * 7), gone: open(id) ? 1 : 0, dir: r() < 0.5 ? -1 : 1 });
        return list;
      });
      const flow = curve(L.river.map(([a, b, k]) => [a + ox, b, k]));
      const hens = [0, 1, 2].map((k) => ({ look: k, x: k * 13 - 13, y: k * 5, face: 1 }));

      const paint = (): void => {
        const items: { y: number; draw: () => void }[] = [];
        land = layer(w, h, (b) => {
          b.save();
          drawSky(b, w, L.sky);
          const g = random(3);
          rect(b, 0, L.sky + 12, w, h, '#74b544');
          for (let y = L.sky + 12; y < h; y += 16) for (let x = -(ox % 16) - 16; x < w; x += 16) if ((((x + 400) >> 4) * 5 + (y >> 4) * 3) % 7 < 3) rect(b, x, y, 16, 16, '#7bbd49');
          for (let i = 0; i < (w * h) / 80; i++) rect(b, g() * w, L.sky + 12 + g() * h, 1, 1 + g() * 2, g() < 0.5 ? '#64a43b' : '#8fce5a');
          for (let i = 0; i < (w * h) / 1500; i++) { const x = Math.floor(g() * w), y = Math.floor(L.sky + 20 + g() * (h - L.sky)), k = ['#ffffff', '#ffe066', '#f5a3c0'][i % 3]; rect(b, x, y - 1, 1, 3, k); rect(b, x - 1, y, 3, 1, k); }
          b.translate(ox, 0);
          for (let x = -ox - 6; x < w - ox + 10; x += 12) b.drawImage(smallTree(x % 5 === 0 ? 'pine' : 'deep', Math.abs(x)), x - 25 + g() * 5, L.sky + 16 - 58 + g() * 4);
          drawMountain(b, L.peaks, L.foot, L.snow);
          drawRiver(b, L.river);
          b.translate(-ox, 0); drawSand(b, w, L.shore); b.translate(ox, 0);
          b.save(); b.beginPath(); b.rect(-ox, L.shore + 1, w, 60); b.clip(); drawRiver(b, L.river, '#d9c088'); b.restore();
          b.translate(-ox, 0); drawSea(b, w, h, L.shore); b.translate(ox, 0);
          for (const road of L.roads) drawRoad(b, road, 5);
          if (level >= 9) drawRails(b, L === WIDE ? 540 : 108, w - ox, L.rails);
          // fields with something on them
          const soil = drawSoil(), sorts = ['wheat', 'carrot', 'tomato', 'corn', 'pumpkin', 'sunflower'].map((id) => crop(id));
          L.plots.forEach(([x, y], k) => {
            if (k && level < k * 2) return;
            for (let i = 0; i < 6; i++) b.drawImage(soil, x + (i % 3) * 20, y + (i > 2 ? 20 : 0));
            for (let i = 0; i < 6; i++) b.drawImage(drawPlant(sorts[Math.min(sorts.length - 1, k + (level > 7 ? 2 : 0))], i % 3 === 1 ? 3 : 4 - 1), x + (i % 3) * 20 + 10 - PLANT_W / 2, y + (i > 2 ? 20 : 0) + 19 - PLANT_H);
          });
          const grow: Partial<Record<BuildingId, number>> = { farmhouse: Math.min(7, level), barn: Math.min(6, level), silo: Math.min(4, Math.ceil(level / 2)), toolshed: L === WIDE ? Math.min(5, level) : Math.min(2, level), oak: Math.min(6, level) };
          for (const [id, at] of Object.entries(L.farm) as [BuildingId, Pt][]) items.push({ y: at[1], draw: () => { const s = drawBuilding(id, grow[id]!); if (id !== 'oak') rect(b, at[0] + s.box.x + 4, at[1] - 1, s.box.w, 4, SHADOW); b.drawImage(s.el, at[0] - 66, at[1] - BASE); } });
          if (level >= 2) items.push({ y: L.pen[1] - 14, draw: () => { rect(b, L.pen[0] - 27, L.pen[1] - 15, 56, 3, SHADOW); b.drawImage(drawBuilding('coop', Math.min(4, level - 1)).el, L.pen[0] - 66, L.pen[1] - 14 - BASE); } });
          for (const { box: [a, e, d, f], kinds, gap } of L.woods) for (let y = e, row = 0; y <= f; y += gap * 0.72, row++) for (let x = a + (row % 2) * gap * 0.5; x <= d; x += gap) {
            const i = Math.round(x + (g() - 0.5) * gap * 0.6), j = Math.round(y + (g() - 0.5) * 5), kind = kinds[Math.floor(g() * kinds.length)], seed = Math.floor(g() * 5);
            if (i + ox > -26 && i + ox < w + 26) items.push({ y: j, draw: () => b.drawImage(smallTree(kind, seed), i - 25, j - 58) });
          }
          items.push({ y: L.quarry[1], draw: () => drawQuarry(b, ...L.quarry) }, { y: L.mine[1], draw: () => drawPortal(b, ...L.mine) });
          items.push({ y: L.stump[1], draw: () => { const [x, y] = L.stump; for (const [i, j] of [[0, 0], [16, 8], [-13, 10]]) { rect(b, x + i - 3, y + j, 10, 2, SHADOW); rect(b, x + i - 4, y + j - 4, 8, 5, '#6b4226'); rect(b, x + i - 4, y + j - 6, 8, 3, '#c99560'); } for (const [i, j] of [[-6, 20], [-6, 16], [0, 18]]) { rect(b, x + i, y + j, 18, 4, '#8a5a35'); rect(b, x + i, y + j, 18, 1, '#b98049'); rect(b, x + i, y + j, 2, 4, '#dba970'); } } });
          items.push({ y: L.mill[1], draw: () => { if (level >= 6) drawMill(b, ...L.mill); } });
          items.push({ y: L.bridge.at[1] - 8, draw: () => drawBridge(b, ...L.bridge.at, L.bridge.len, L.bridge.up) });
          for (const [x, y, col] of L.houses) if (x + ox < w + 20) items.push({ y, draw: () => drawHouse(b, x, y, col) });
          items.push({ y: L.hall[1], draw: () => drawHall(b, ...L.hall) });
          if (level >= 9) items.push({ y: L.station[1], draw: () => drawStation(b, ...L.station) });
          items.push({ y: L.tower[1], draw: () => drawLighthouse(b, ...L.tower, level >= 8) });
          for (const k of items.sort((p, q) => p.y - q.y)) k.draw();
          // shells and driftwood on the beach
          for (const [i, k] of [[-46, '#f5a3c0'], [-22, '#ffffff'], [30, '#e8a06a'], [58, '#ffffff']] as const) { rect(b, L.beach[0] + i, L.beach[1] - 2 + (i % 5), 3, 2, k); rect(b, L.beach[0] + i, L.beach[1] + (i % 5), 3, 1, '#b8935f'); }
          rect(b, L.beach[0] + 74, L.beach[1] - 3, 16, 3, '#a89478'); rect(b, L.beach[0] + 74, L.beach[1] - 3, 16, 1, '#cdbb9e');
          b.restore();
        });
      };
      paint();
      wake = paint;
      const at = (id: PlaceId): Pt => { const [x, y] = PIN[id](L); return [x + ox, y]; };
      const hit = (x: number, y: number): PlaceId | undefined => ids.map((id) => ({ id, d: Math.hypot(at(id)[0] - x, at(id)[1] - 2 - y) })).filter((k) => k.d < 17).sort((a, b) => a.d - b.d)[0]?.id;

      return {
        down(x, y) { const id = hit(x, y); touched = true; intro = -1; if (id) { chosen = id; sfx('tap'); on.pick(id); } },
        move(x, y) { [px, py] = [x, y]; },
        leave() { px = -99; },
        draw(dt) {
          t += dt;
          if (intro >= 0) { const was = Math.floor(intro); intro += dt * 1.5; if (Math.floor(intro) !== was) { level = Math.min(10, was + 2); on.level(level); paint(); } if (level === 10) intro = -1; }
          c.drawImage(land, 0, 0);
          // glints running down the river, and foam on the beach
          for (let k = 0; k < 26; k++) { const p = flow[Math.floor((k / 26) * flow.length + t * 7) % flow.length]; if (p[1] < L.shore + 8) rect(c, p[0] + Math.sin(k * 5) * p[2] * 0.6, p[1] + Math.cos(k * 3) * 2, 4, 1, '#c4eef4'); }
          for (let x = 0; x < w; x += 9) { const y = L.shore + 17 + Math.sin(x / 11 + t) * 1.6 + Math.sin(t * 0.8) * 2; rect(c, x, y, 5, 1, '#ffffff'); if ((x / 9) % 4 === 0) rect(c, x + ((t * 6) % 9), y + 12 + ((x / 9) % 3) * 6, 6, 1, '#8fdbe6'); }
          if (level >= 6) drawWheel(c, L.wheel[0] + ox, L.wheel[1], t * 1.3);
          // smoke, hens, a boat, and the train that comes by
          const [fx, fy] = L.farm.farmhouse!, s = drawBuilding('farmhouse', Math.min(7, level));
          if (s.chimney) for (let k = 0; k < 5; k++) { const q = (t * 0.35 + k / 5) % 1; c.globalAlpha = 0.75 * (1 - q); rect(c, fx + ox + s.chimney.x + q * 9 + Math.sin(q * 7 + k) * 2, fy + s.chimney.y - 3 - q * 20, 2 + q * 5, 2 + q * 4, '#f4f4ee'); c.globalAlpha = 1; }
          if (level >= 2) for (const k of hens) { const go = Math.sin(t * 0.5 + k.look * 2.1), step = Math.abs(Math.cos(t * 0.5 + k.look * 2.1)) > 0.35 ? Math.floor(t * 6) % 2 : 0, x = L.pen[0] + ox + k.x + go * 9, y = L.pen[1] + k.y; rect(c, x - 3, y - 1, 7, 2, SHADOW); c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(Math.cos(t * 0.5 + k.look * 2.1) > 0 ? -1 : 1, 1); c.drawImage(drawSmall('coop', k.look, false, step), -SMALL.w / 2, -SMALL.h); c.restore(); }
          if (level >= 8) {
            const [x, y] = [L.tower[0] + ox, L.tower[1] - 55], a = Math.sin(t * 0.7);
            c.fillStyle = 'rgba(255,240,170,.26)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + a * 150, y - 12); c.lineTo(x + a * 150, y + 16); c.fill();
            drawBoat(c, ((t * 7) % (w + 80)) - 40, h - 6 + Math.round(Math.sin(t * 2)));
          }
          if (level >= 9) { const q = (t % 26) / 13; if (q < 1) { const stop = L.station[0] + ox - 20, x = q < 0.35 ? w + 10 + (stop - w - 10) * (1 - (1 - q / 0.35) ** 2) : q < 0.65 ? stop : stop + (w + 20 - stop) * ((q - 0.65) / 0.35) ** 2; drawTrain(c, x, L.rails + 3, q < 0.35 || q > 0.65 ? t : 0); if (Math.floor(t * 5) % 2) rect(c, x + 5, L.rails - 24 - (t * 9) % 6, 4, 3, '#f4f4ee'); } }
          // what is still in the clouds
          for (const k of clouds) {
            k.gone = clamp(k.gone + (open(k.id) ? dt * 1.3 : -dt * 2.2));
            if (k.gone >= 1) continue;
            c.globalAlpha = k.gone < 0.4 ? 1 : 1 - (k.gone - 0.4) / 0.6;
            c.drawImage(drawPuff(k.seed), Math.round(k.x - 30 + Math.sin(t * 0.5 + k.seed) * 2 + k.dir * k.gone ** 2 * 60), Math.round(k.y - 20 - k.gone * 8));
            c.globalAlpha = 1;
          }
          // signs
          const over = px > 0 ? hit(px, py) : undefined;
          for (const id of ids) {
            const [x, y0] = at(id), y = y0 + (open(id) && !view.calm ? Math.round(Math.sin(t * 2.4 + x) * 1.2) : 0), lit = id === chosen || id === over;
            if (!open(id)) { rect(c, x - 9, y - 8, 19, 15, '#5a7686'); rect(c, x - 8, y - 7, 17, 13, '#eef6fa'); label(c, `${PLACES[id].level}`, x + 1, y + 2, '#3f5d6e', 'center', null); continue; }
            rect(c, x - 9, y - 11, 19, 18, lit ? '#f07a1c' : '#3a2314'); for (let j = 0; j < 4; j++) rect(c, x - 3 + j, y + 7 + j, 7 - j * 2, 1, lit ? '#f07a1c' : '#3a2314');
            rect(c, x - 8, y - 10, 17, 16, lit ? '#ffffff' : '#fff4d6'); rect(c, x - 8, y + 5, 17, 1, '#dcbf8b');
            const img = picture(PLACES[id].icon); if (img.complete) c.drawImage(img, x - 5, y - 7);
          }
        },
      };
    },
  };
}
