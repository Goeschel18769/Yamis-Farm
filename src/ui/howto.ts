import { DOG_AT, LOVE } from '../core/animals';
import { HAND, LEFTOVER, SWAP_MS, UPGRADES } from '../core/balance';
import { CROPS, crop } from '../core/crops';
import { TANK, TRAP_MS } from '../core/fish';
import { SPOTS } from '../core/forage';
import { MORE_AT } from '../core/gear';
import { REGROW_MS, SAPLING_MS, STONES, WATER, WOODS, WOODS_AT, bench, craft, wood } from '../core/materials';
import { STARS, STAR_VALUE, STATIONS } from '../core/recipes';
import { FIND_GEMS, LAKE, LAMP, MINE, OIL, QUARRY, STOP, metres } from '../core/rock';
import { SEASONS_AT, SEASON_MS } from '../core/seasons';
import { CROW } from '../core/surprise';
import { animalImage } from '../art/animals';
import { buildingImage } from '../art/buildings';
import { cursorImage } from '../art/cursors';
import { dogImage } from '../art/dog';
import { fishImage } from '../art/fish';
import { wildImage } from '../art/forage';
import { bookIcon, cropIcon, findImage, gearIcon, gemIcon, hammerIcon, heartIcon, itemIcon, jobIcon, lanternIcon, lunchIcon, noteIcon, placeIcon, seasonIcon, shovelIcon, speakerIcon, starIcon, toolPicture, weatherIcon } from '../art/icons';
import { kilnImage } from '../art/kiln';
import { stationImage } from '../art/kitchen';
import { mineImage, quarryImage } from '../art/rock';
import { crowImage, giantImage } from '../art/surprise';
import { trapImage } from '../art/water';
import { woodsImage } from '../art/woods';
import { duration, h, hinted, icon } from './dom';
import { HOW as MOVES } from './gestures';

/** Chapters of the page "How to" in the Farm Book. */
export type HowGroup = 'field' | 'yard' | 'shop' | 'site' | 'animals' | 'water' | 'kitchen' | 'farm';
export const HOW: readonly (readonly [HowGroup, string])[] = [['field', 'Field'], ['yard', 'Material'], ['shop', 'Workshop'], ['site', 'Building'], ['animals', 'Animals'], ['water', 'Water'], ['kitchen', 'Kitchen'], ['farm', 'Farm']];

const entry = (img: string, title: string, text: string, ...more: string[]): HTMLElement =>
  h('div', { className: 'entry' }, icon(img, 48), h('div', {}, h('b', {}, title), h('p', {}, hinted(text)), more.length > 0 && h('div', { className: 'row' }, ...more.map((i) => icon(i, 26)))));
const crops = (...ids: string[]): string[] => ids.map((id) => cropIcon(crop(id)));

const PAGES: Record<HowGroup, () => HTMLElement[]> = {
  field: () => [
    entry(cropIcon(CROPS[0]), 'Sow', 'Drag a crop from the bar across the soil. It takes one from your silo, and the harvest gives two back.'),
    entry(cursorImage('hand'), 'Cut', 'Click every stalk.', ...crops('wheat', 'mint', 'sunflower')),
    entry(cursorImage('hand'), 'Pick', 'Click every fruit.', ...crops('corn', 'tomato', 'grape')),
    entry(cursorImage('grab'), 'Pull', 'Hold the plant and drag it up.', ...crops('carrot', 'onion', 'potato')),
    entry(cursorImage('hand'), 'Chop', 'Click a few times on the same spot.', ...crops('lettuce', 'cabbage', 'pumpkin')),
    entry(toolPicture('can'), 'Water', `Click plants with a drop above them, or press and sweep. Every time saves ${WATER.saves * 100}% of the growing time, up to ${WATER.phases} times. The pump next to the field fills the can. Plants never dry out without you.`),
    entry(itemIcon('compost'), 'Weeds', 'Click them away. They turn into compost, and the plant next to them can be watered again.'),
    entry(itemIcon('bone-meal'), 'Compost and Bone Meal', 'Spread it on growing plants, and the next harvest brings one more.'),
    entry(cropIcon(crop('peas')), 'Good Soil', 'Whatever grows after peas or soybeans gives one more.', ...crops('peas', 'soybean')),
    entry(toolPicture('axe'), 'New Land', 'It is overgrown at first. Click stumps, rocks and bushes a few times. They leave logs, stones and compost.'),
    entry(cropIcon(crop('apple')), 'Trees', 'Buy a sapling once. It stays and bears fruit again and again.'),
    entry(giantImage(), 'Giant Pumpkins', `Four ripe pumpkins in a square sometimes grow into one. Click it until it falls open. It gives twice as much.`),
    entry(crowImage(), 'Crows', `From farm level ${CROW.farm}, and they eat nothing. Click one while it pecks in the soil: it leaves feathers, or something shiny.`),
    entry(shovelIcon(), 'Shovel', 'Digs up a plant. Nothing comes back.'),
    entry(seasonIcon(0), 'Seasons', `They begin at farm level ${SEASONS_AT} and last ${duration(SEASON_MS)} each. Outside you can only sow what is in season. What already grows still ripens. Trees rest until their time comes.`),
    entry(buildingImage('greenhouse', 1), 'Greenhouse', `From farm level ${UPGRADES.greenhouse[0].farm}. Everything grows inside all year, trees as well.`),
  ],
  yard: () => [
    entry(woodsImage(), 'Woods', `From farm level ${WOODS_AT}, at the left end of the street. ${WOODS.slice(1).map((w) => `${w.name} from level ${w.level}`).join(', ')}, but not without a better axe.`),
    entry(toolPicture('axe'), 'Felling', `Click a tree on the side it should fall to. A hit in the green counts double. A birch gives ${wood('birch').n} logs, or ${wood('birch').chain} if it takes others down with it.`),
    entry(itemIcon('log'), 'Lying Trees', `Sweep over the boughs to cut them off. Sweep over the stumps to plant new trees: they need ${duration(SAPLING_MS)} instead of ${duration(REGROW_MS)}.`),
    entry(toolPicture('pickaxe'), 'Boulders', `Hit them where they glitter. Each one gives ${STONES} stones.`),
    entry(wildImage('raspberry'), 'Gathering', `Something good lies on the ground at ${SPOTS} places in every clearing, and on the next farm day there is more. Every season brings something else. Click it, or press and sweep.`, itemIcon('wild-garlic'), itemIcon('raspberry'), itemIcon('chestnut'), itemIcon('juniper')),
    entry(wildImage('porcini'), 'Fog and Snow', 'In the fog, mushrooms come in pairs. In the snow, tracks lead to what a squirrel has hidden. Click the heap a few times to dig it out.'),
    entry(quarryImage(), 'Quarry', `From farm level ${QUARRY.level}, behind the barn. A stroke on the glitter counts double. Everything above slides down, and soft blocks break when they land. On the next farm day all of it is back.`),
    entry(mineImage(), 'Mine', `From farm level ${MINE.level}, through the door in the quarry. Dig away from the shaft. The lamp lasts for ${LAMP} strokes, then you come up again with all that you have. Nothing down there can hurt you.`),
    entry(itemIcon('resin'), 'Lamp Oil', `Resin from the pines. Once on every way down it brings ${OIL} more strokes.`),
    entry(lanternIcon(), 'Lift', `Dig straight down and nail a platform to the shaft every ${STOP * MINE.metres} m. The next way down starts there.`),
    entry(findImage('trilobite'), 'Old Things', `Fossils lie in the rock, everything else in old chests. The first one of each brings ${FIND_GEMS} gems and a place in this book. Doubles are ground up into compost.`),
  ],
  shop: () => [
    entry(buildingImage('toolshed', 1), 'Workshop', 'Saw, kiln and forge. Work by hand is done at once. Or put everything on and leave: the hen in the wheel does it alone, it only takes longer.'),
    entry(toolPicture('saw'), 'Saw', `Pull it back and forth with long strokes. A log makes ${craft('plank')!.n} planks, and from farm level ${craft('beam')!.level} on a piece of hardwood makes a beam.`),
    entry(kilnImage(), 'Bricks', `The kiln stands there from farm level ${bench('kiln').level}. Sweep clay into the four moulds, then hold to pump air into the fire, and let go in the green. A good fire leaves its coal for the next one.`),
    entry(itemIcon('glass'), 'Glass', `From farm level ${craft('glass')!.level}. Melt sand until the heat is in the green, then hold to blow, and let go when the bubble fills the ring.`),
    entry(itemIcon('nails'), 'Forge', `From farm level ${bench('forge').level}. Hold to pump air into the fire, let go in the green, and strike when the two rings meet. Gold is poured up to the line.`),
    entry(gearIcon('axe', 1), 'Your Tools', 'The forge makes them again in better metal. Seven strokes, then into the water with it. They never wear out.'),
    entry(starIcon(), 'Stars', `Good strokes give a tool up to ${MORE_AT} stars. Two make every green zone wider, three also bring a tenth more of everything. Go over it again as often as you like.`),
    entry(itemIcon('plank'), 'What It Is For', 'All buildings are made of it. The merchant sells what is missing. Material lies in the yard and takes no place in the barn.'),
  ],
  site: () => [
    entry(hammerIcon(), 'Builders', 'Each works on one building at a time. Hire more at the oak, from farm level 5. They go on while the game is closed.'),
    entry(toolPicture('hammer'), 'Build It Yourself', `Every step by hand saves its share of the time. Leave whenever you like, the builders do the rest. Clean work brings back up to ${LEFTOVER * 100}% of the material.`),
    entry(jobIcon('stones'), 'Stones', 'Pick some that fill the trench exactly. Click one again to take it out.'),
    entry(jobIcon('beams'), 'Beams', 'Hold to pull, and let go at the line.'),
    entry(jobIcon('boards'), 'Boards', 'Hit the nails right in the middle.'),
    entry(jobIcon('roof'), 'Roof', 'Press and sweep, from the bottom row up.'),
    entry(jobIcon('paint'), 'Paint', 'Choose a colour and sweep over the wall. It stays that way on your farm.'),
    entry(lanternIcon(), 'Lanterns', 'They bring the Old Oak to its next level. Hold to pull one up, and let go at the hook.'),
  ],
  animals: () => [
    entry(animalImage('coop'), 'Animals', 'Build a pen, then buy young ones at the market under Livestock. Drag feed into the trough. They give something after every meal, and every meal makes them older. Hungry ones just wait.'),
    entry(itemIcon('egg'), 'Eggs', 'Click them, or press and sweep over the nests.'),
    entry(itemIcon('milk'), 'Milk', 'Hold the udder and let go while the bar is in the green part.', itemIcon('goat-milk')),
    entry(cursorImage('shears'), 'Wool', 'Press and sweep over the sheep.'),
    entry(itemIcon('truffle'), 'Truffles', 'Dig where the pig has found something.'),
    entry(itemIcon('honey'), 'Honey', 'Drag the frames up out of the hive.'),
    entry(dogImage(), 'Pasture', `From farm level ${DOG_AT}. Your dog runs after the pointer, and the herd runs away from the dog. Bring them all through the gate, once a farm day. What they eat out there saves one meal, and quick work brings up to three compost.`),
    entry(cursorImage('brush'), 'Brush', 'Press and stroke over an animal until it shines, once a farm day.'),
    entry(heartIcon(), 'Hearts', `Pasture and brush bring half a heart each. Every heart makes ${LOVE * 200}% more milk, eggs or wool, and none is ever lost.`),
    entry(buildingImage('butcher', 1), 'Butcher', 'Takes fully grown animals. With every level he uses more of them: hides, bones, and at last the liver, heart and kidneys.'),
    entry(itemIcon('leather'), 'Leather', 'Tanned from hides in his workshop. Silo, barn and stables need it from level 6 on.'),
  ],
  water: () => [
    entry(fishImage('trout'), 'Fishing', 'At the jetty: hold the mouse to swing, let go to cast. Far out the fish are bigger and rarer. Click as soon as the float dives.'),
    entry(fishImage('pike'), 'Winding in', 'Hold to wind, let go while the fish pulls, and keep the marker in the green part. If it gets away, just cast again.'),
    entry(itemIcon('bait'), 'Bait', 'From feathers and wheat, at the Bait Bench of the butcher. Fish bite sooner, and rare ones more often. One is gone with every bite. You never need it.'),
    entry(trapImage(), 'Fish traps', `Drag one into the water and pull it up after ${duration(TRAP_MS)}. It catches common fish, and works once.`),
    entry(itemIcon('koi'), 'Fish ponds', `Drag two of a kind into a pond and feed them ${TANK.feed.n} corn. Sweep the net over the ${TANK.gives} young ones. The old two stay.`),
    entry(fishImage('blindfish'), 'Cave Lake', `Somewhere in the mine, about ${metres(LAKE.row)} m down. Its fish live nowhere else. Once you have found it, the signs at the jetty lead there too.`),
  ],
  kitchen: () => [
    entry(buildingImage('farmhouse', 3), 'Kitchen', 'In the farmhouse. Every step of work makes the ingredients 30% more valuable. A dish gets ready while you are somewhere else, and nothing ever burns.'),
    entry(cursorImage('hand'), 'By Hand', `Once for every dish. It saves ${HAND.saves * 100}% of the time, good work brings one star more, perfect work two. Flour, butter and other parts have no stars, you get ${HAND.more * 100}% more of them instead.`),
    entry(starIcon(), 'Stars', `Up to ${STARS}, and each one makes a dish ${Math.round((STAR_VALUE[2] - 1) * 100)}% more valuable. Different and finer ingredients bring some, work by hand brings the rest.`),
    entry(lunchIcon(), 'Packed Lunch', 'Soup and stew are light for the mine, sweets make the green zones in the woods wider, and fish dishes bring rare fish. The basket is in the bar wherever something from your barn helps.'),
    entry(placeIcon(), 'More Dishes at a Time', 'Every station has its own places. Buy more with the plus next to its queue.'),
    ...STATIONS.map((s) => entry(stationImage(s.id), s.name, `${MOVES[s.id]}.`)),
  ],
  farm: () => [
    entry(buildingImage('oak', 3), 'Old Oak', 'Gifts on its altar raise the farm level. That brings new crops, dishes and land. No building can be higher than the farm level.'),
    entry(buildingImage('market', 1), 'Market', 'Buying costs twice what selling brings. Empty shelves fill up again within two hours. From farm level 4 on, crops are dearer out of season, and selling a lot of the same lowers its price for a while. Dishes always keep theirs.'),
    entry(weatherIcon('rain'), 'Weather', `From farm level ${SEASONS_AT}, and every farm day has its own. Rain and snow water your fields, fog brings rare fish and more mushrooms, a storm leaves wood at your door, and bees like it hot. This book knows what comes tomorrow.`),
    entry(noteIcon(), 'Orders', `The village pays more than the market. An order never runs out. Every tenth one brings a present. Send away what you do not like, and another comes after ${duration(SWAP_MS)}.`),
    entry(buildingImage('barn', 1), 'Silo and barn', 'The silo keeps crops, the barn everything from the kitchen and the animals. Click or drag stacks. Right click takes half, or puts down one.'),
    entry(gemIcon(), 'Gems', 'Achievements bring them. There is nothing to buy with them yet, so just collect them.'),
    entry(speakerIcon(true), 'Sound', 'In the menu: a slider for everything, for music, for sounds and for nature.'),
    entry(bookIcon(), 'Keys', 'O Oak, F Farmhouse, L Woods (logs), P Workshop (planks), Q Quarry and Mine, J Jetty, K Pasture, G Greenhouse, R Orders, I Silo, B Barn, M Market, H this book, T achievements, N sound on or off, Esc back. In the field: 1 to 9 crops, 0 shovel, E seed drill, arrows to the next plot.'),
  ],
};
export const howTo = (group: HowGroup): HTMLElement[] => PAGES[group]();
