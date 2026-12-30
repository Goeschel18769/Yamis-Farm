# Yami's Farm

A cozy pixel art farming game for the browser. Plants keep growing while the game is closed.

## Develop

```bash
npm install
npm run dev      # local server with live reload
npm test         # tests for the game rules
npm run build    # type check and production build into dist/
```

## Deploy

In Netlify: Add new project, import this repository, choose the branch `main` and deploy. Build command, output folder and Node version come from `netlify.toml`, there is nothing to fill in and there are no secrets. Every push to the branch deploys again.

## Where things are

| Folder | Content |
|---|---|
| `src/core` | Game rules without graphics: crops, prices, saves. Balance values are in `balance.ts`, `crops.ts`, `recipes.ts`, `goods.ts`, `animals.ts`, `fish.ts`, `seasons.ts`, `orders.ts`, `harvest.ts`, `materials.ts`, `gear.ts`, `rock.ts`, `forage.ts`, `weather.ts`, `surprise.ts` and `goals.ts`. `flock.ts` is how a herd moves in front of the dog. |
| `src/art` | All pictures, drawn by code. No image files. |
| `src/scene` | `FarmScene` is the overview, `FieldScene` the close-up of one plot or a greenhouse bed, `PenScene` the close-up of one pen, `FishScene` the view from the jetty, `TankScene` the fish ponds (Phaser). `CraftScene` shows places for work by hand, each drawn on one canvas: `Woods.ts`, `Quarry.ts`, `Mine.ts`, the benches `Saw.ts`, `Kiln.ts` and `Forge.ts`, `Site.ts` for every building, `Oak.ts` and `Pasture.ts`. `Around.ts` is what lies and walks around on the farm, `Drift.ts` the weather in front of every place outdoors. `screen.ts` keeps the canvas as fine as the display, scenes count in CSS pixels. |
| `src/audio` | All sound, made by code. No audio files. `songs.ts` holds the music as text, `music.ts` plays it, `effects.ts` has one sound per action, `nature.ts` birds, wind and water, `sound.ts` the sliders. |
| `src/ui` | Buttons, dialogs and messages (plain DOM). `yard.ts` has everything about material and tools, `care.ts` about the dog and hearts, `lunch.ts` about dishes that help on the way, `howto.ts` the first page of the Farm Book. `hands.ts` is the stage for cooking by hand, `gestures.ts` has the small game of every station. |
| `docs/concept.html` | Game concept (German). |
| `docs/concept-2.html` | Plan for the big expansion (German). Built from `docs/concept-2/` with `node docs/concept-2/build.mjs`. |

Saves live in the browser's local storage. The menu can export and import them. Every browser has its own save, so a phone and a computer do not share one.

## Stages

1. **Fields: sow, harvest, sell, buy land, save (done)**
2. **Close-up views: work the field by hand, storage as a chest, market stall (done)**
3. **Farmhouse levels, a farm that grows, upgrades that take time, silo, toolshed, buying and replanting crops, in-game Farm Book (done)**
4. **Old oak that raises the farm level, kitchen, barn, every building upgraded on its own (done)**
5. **Animals in six pens, livestock market, butcher with a workshop, breeding, 72 dishes (done)**
6. **Fishing in first person at pond, river and sea, traps, bait, fish ponds, smoker, 20 more dishes (done)**
7. **Seasons for crops, trees and fish, seasonal looks and prices, orders with presents, greenhouse (done)**
8. **54 achievements, gems as a second currency (no use yet), music, sounds and nature with their own sliders (done)**
9. **Phones: touch controls, own layouts upright and sideways, home screen install, a tidier header (done)**
10. **Lend a hand: watering and weeding, clearing new land, the woods with birches and boulders, the saw, building every level by hand and painting it, lanterns for the oak (done)**
11. **Below ground: quarry and mine with lifts, finds and a lake, kiln, forge, five tools from copper to crystal, pines and old oaks (done)**
12. **Animals and weather: a farm dog that takes the herds to the pasture, brushing, hearts, rain, fog, storms, heat and snow with a forecast, crows and giant pumpkins (done)**
13. **Cooked by hand: a small game of its own at every kitchen station, stars for all dishes, twelve things to gather in the woods and their recipes, packed lunch for the mine, the woods and the water (done)**
14. Market day: haggling, friendships, loom, leather bench and carpentry with 16 new goods
15. The valley: a map of it as the new overview, beach, bridge, mill, lighthouse and station
16. Feast and finish: village fairs, decoration for gems, sprinklers, apprentice, field hand, 40 new goals, balancing

## Test farm

Menu, "Open test farm" starts a second farm with its own save, lots of coins and shortcut buttons (`src/core/dev.ts`). Remove it before the public release.
