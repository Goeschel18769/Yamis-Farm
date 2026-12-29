import { coinIcon, gemIcon, itemIcon } from '../../src/art/icons';
import type { StationId } from '../../src/core/recipes';
import { SIGNS, THINGS, toolIcon, type Metal, type Thing, type ToolId } from './icons';

// ---- the valley

export type PlaceId = 'farm' | 'woods' | 'quarry' | 'mine' | 'village' | 'mill' | 'shore' | 'lighthouse' | 'station' | 'cave';
export interface Place { name: string; level: number; icon: string; text: string; gives: Thing[]; go: [section: string, text: string] }
export const PLACES: Record<PlaceId, Place> = {
  farm: { name: 'Die Farm', level: 1, icon: itemIcon('carrot'), text: 'Hier läuft weiterhin alles zusammen. Neu giesst und jätest du, treibst die Tiere auf die Weide und hämmerst jeden Ausbau selber.', gives: ['Compost', 'Flax', 'Beeswax'], go: ['field', 'Giessen ausprobieren'] },
  woods: { name: 'Der Wald', level: 2, icon: toolIcon('axe', 'copper'), text: 'Birken ab Stufe 2, Kiefern ab 4, alte Eichen ab 6. Dazwischen wachsen Pilze, Beeren und Nüsse, in jeder Jahreszeit andere.', gives: ['Log', 'Hardwood', 'Resin', 'Morel', 'Raspberry', 'Chestnut'], go: ['woods', 'Bäume fällen'] },
  quarry: { name: 'Der Steinbruch', level: 3, icon: THINGS.Stone, text: 'Stein, Lehm und Sand bei Tageslicht, gleich hinter der Scheune. Jeden Farmtag ist wieder alles da.', gives: ['Stone', 'Clay', 'Sand', 'Coal'], go: ['mine', 'Graben ausprobieren'] },
  mine: { name: 'Die Mine', level: 4, icon: toolIcon('pickaxe', 'copper'), text: 'Ein Schacht, der mit deinem Werkzeug tiefer wird: Kupfer bei 30 m, Eisen bei 50 m, Gold bei 70 m. Begrenzt ist nur das Licht.', gives: ['Copper Ore', 'Iron Ore', 'Gold Ore', 'Fossil'], go: ['mine', 'Graben ausprobieren'] },
  village: { name: 'Das Dorf', level: 5, icon: coinIcon(), text: 'Bis Stufe 5 kommen die Leute zu dir. Dann baust du die Brücke und kannst selber hinüber, zu acht Stammgästen, die Freunde werden.', gives: [], go: ['market', 'Markttag ausprobieren'] },
  mill: { name: 'Die Wassermühle', level: 6, icon: THINGS.Barrel, text: 'Ein Projekt fürs ganze Tal. Steht sie, mahlt der Fluss dein Mehl nebenher, ohne einen Platz in deiner Küche.', gives: [], go: ['projects', 'Alle vier Projekte'] },
  shore: { name: 'Der Strand', level: 6, icon: THINGS.Clam, text: 'Bei Ebbe liegt alles frei: Muscheln, Krebse, Salz, Perlen und manchmal eine Flaschenpost mit einer Schatzkarte.', gives: ['Clam', 'Crab', 'Salt', 'Pearl', 'Sand'], go: ['kitchen', 'Neue Gerichte'] },
  lighthouse: { name: 'Der Leuchtturm', level: 8, icon: THINGS.Candle, text: 'Leuchtet er, beissen Nachtfische zu jeder Tageszeit. Wer nur mittags spielt, verpasst also keinen mehr.', gives: [], go: ['projects', 'Alle vier Projekte'] },
  station: { name: 'Der Bahnhof', level: 9, icon: THINGS.Bag, text: 'Einmal am Tag hält ein Zug und nimmt einen Grossauftrag mit: viel von einer Sache, dafür gut bezahlt.', gives: [], go: ['projects', 'Alle vier Projekte'] },
  cave: { name: 'Die Kristallhöhle', level: 10, icon: THINGS.Crystal, text: 'In 100 m Tiefe glitzert es. Kristall steckt im besten Werkzeug und in den letzten Ausbauten.', gives: ['Crystal', 'Gold Ore'], go: ['mine', 'Graben ausprobieren'] },
};
/** What every farm level adds, in one line. */
export const LEVELS: readonly string[] = [
  'Giessen und jäten, Land selber roden, Laternen in die alte Eiche hängen',
  'Wald, Säge und die erste Baustelle, auf der du selber hämmerst',
  'Steinbruch, Brennofen, Hofhund und Weide, Markttag',
  'Mine mit Kupfer, Schmiede, eigenes Werkzeug, Kiefern, Sammeln nach Jahreszeit',
  'Brücke ins Dorf, Freundschaften, Webstuhl und Flachs',
  'Eisen, alte Eichen, Strand, Ledertisch, Wassermühle',
  'Schreinerei mit Möbeln, Fässern und Spielzeug',
  'Gold, Rasensprenger, Leuchtturm',
  'Lehrling für die Werkbänke, Bahnhof',
  'Kristallhöhle und eine Hilfe, die für dich nachsät',
];

// ---- the rule

export const LAW: readonly [what: string, today: string, hand: string, gain: string][] = [
  ['Pflanzen', 'wachsen allein', 'giessen und jäten', '10% schneller pro Wachstumsstufe, höchstens 30%'],
  ['Tiere', 'fressen und warten', 'auf die Weide treiben, striegeln', 'eine Fütterung gespart, bis 50% mehr Milch, Eier und Wolle'],
  ['Küche', 'Gerät arbeitet', 'kneten, schneiden, rühren', 'halbe Kochzeit und ein Stern mehr'],
  ['Ausbauten', 'Handwerker, 1 Minute bis 16 Stunden', 'mauern, nageln, decken, streichen', 'sofort fertig, bis 20% Material zurück'],
  ['Werkbänke (neu)', 'arbeiten wie Küchengeräte', 'sägen, brennen, schmieden, weben', 'sofort fertig, Werkzeug mit bis zu 3 Sternen'],
  ['Aufträge', 'kommen mit der Zeit', 'einmal am Farmtag auf den Markt', 'rund ein Viertel mehr als am Stand'],
  ['Bäume (neu)', 'wachsen in 4 Stunden nach', 'Setzling einpflanzen', 'steht nach 48 Minuten wieder'],
];
export const RULES: readonly [icon: string, title: string, text: string][] = [
  [toolIcon('hammer', 'copper'), 'Nichts geht kaputt', 'Kein Werkzeug nutzt sich ab, kein Tier wird krank, kein Feld vertrocknet.'],
  [toolIcon('axe', 'iron'), 'Genau schlägt schnell', 'Wer gut trifft, braucht weniger Schläge und bekommt bessere Ware.'],
  [coinIcon(), 'Neue Orte geben Material', 'Coins kommen weiter aus Feld, Stall und Küche. So bleiben die Preise im Gleichgewicht.'],
  [SIGNS.sign, 'Eins nach dem andern', 'Jede Farmstufe bringt nur wenig Neues. Erklärt wird es im Farm Book, nicht mit Texttafeln.'],
];

// ---- building

export const GERMAN: Partial<Record<Thing, string>> = {
  'Log': 'Stämme', 'Hardwood': 'Hartholz', 'Stone': 'Steine', 'Clay': 'Lehm', 'Sand': 'Sand', 'Coal': 'Kohle', 'Copper Ore': 'Kupfererz', 'Iron Ore': 'Eisenerz', 'Gold Ore': 'Golderz', 'Crystal': 'Kristall', 'Resin': 'Harz', 'Compost': 'Kompost', 'Flax': 'Flachs', 'Beeswax': 'Bienenwachs',
  'Plank': 'Bretter', 'Beam': 'Balken', 'Brick': 'Ziegel', 'Glass': 'Glas', 'Nails': 'Nägel', 'Fittings': 'Beschläge', 'Rope': 'Seil', 'Cloth': 'Stoff', 'Gold Bar': 'Goldbarren', 'Fossil': 'Fossil',
  'Clam': 'Muscheln', 'Crab': 'Krebse', 'Pearl': 'Perlen', 'Salt': 'Salz', 'Wild Garlic': 'Bärlauch', 'Morel': 'Morchel', 'Elderflower': 'Holunderblüte', 'Raspberry': 'Himbeere', 'Chanterelle': 'Eierschwamm', 'Blackberry': 'Brombeere', 'Porcini': 'Steinpilz', 'Chestnut': 'Marroni', 'Hazelnut': 'Haselnuss', 'Rosehip': 'Hagebutte', 'Juniper': 'Wacholder', 'Pine Nut': 'Pinienkern',
};
export type Bill = readonly (readonly [Thing, number])[];
/** What the merchant asks for one of each. */
export const PRICE: Partial<Record<Thing, number>> = { 'Plank': 2, 'Stone': 2, 'Brick': 10, 'Nails': 16, 'Rope': 15, 'Beam': 40, 'Fittings': 90, 'Glass': 40, 'Cloth': 80, 'Gold Bar': 600, 'Crystal': 1_000 };
/** A typical upgrade: coins today, coins from now on, material, and the minutes it takes to fetch all of it. */
export const BILLS: readonly { level: number; today: number; coins: number; bill: Bill; min: number }[] = [
  { level: 2, today: 90, coins: 60, bill: [['Plank', 12], ['Stone', 3]], min: 2 },
  { level: 3, today: 275, coins: 180, bill: [['Plank', 22], ['Stone', 24]], min: 7 },
  { level: 4, today: 650, coins: 430, bill: [['Plank', 20], ['Stone', 16], ['Brick', 8], ['Nails', 4]], min: 7 },
  { level: 5, today: 1_400, coins: 930, bill: [['Plank', 24], ['Brick', 18], ['Nails', 8], ['Rope', 7]], min: 7 },
  { level: 6, today: 3_000, coins: 2_000, bill: [['Beam', 10], ['Brick', 20], ['Fittings', 3], ['Glass', 3]], min: 7 },
  { level: 7, today: 6_000, coins: 4_000, bill: [['Beam', 14], ['Brick', 22], ['Fittings', 9], ['Glass', 10]], min: 11 },
  { level: 8, today: 11_000, coins: 7_300, bill: [['Beam', 16], ['Brick', 24], ['Fittings', 16], ['Glass', 12], ['Cloth', 10]], min: 12 },
  { level: 9, today: 18_000, coins: 12_000, bill: [['Beam', 20], ['Brick', 26], ['Fittings', 14], ['Gold Bar', 6]], min: 10 },
  { level: 10, today: 30_000, coins: 20_000, bill: [['Beam', 24], ['Brick', 30], ['Fittings', 12], ['Gold Bar', 6], ['Crystal', 4]], min: 10 },
];

// ---- woods and mine

export const TREES: readonly { kind: 'birch' | 'pine' | 'oak'; name: string; level: number; tool: string; text: string }[] = [
  { kind: 'birch', name: 'Birke', level: 2, tool: 'jede Axt', text: 'Zwei Stämme, in einer Reihe sogar drei. Fällt schnell und nimmt gern die Nachbarn mit.' },
  { kind: 'pine', name: 'Kiefer', level: 4, tool: 'Kupferaxt', text: 'Drei Stämme, dazu Harz für Kerzen und Lampenöl.' },
  { kind: 'oak', name: 'Alte Eiche', level: 6, tool: 'Eisenaxt', text: 'Hartholz für Balken. Braucht viele Schläge oder einen guten Winkel.' },
];

export const FORAGE: readonly [season: string, things: readonly Thing[]][] = [
  ['Frühling', ['Wild Garlic', 'Morel', 'Elderflower']], ['Sommer', ['Raspberry', 'Chanterelle', 'Blackberry']], ['Herbst', ['Porcini', 'Chestnut', 'Hazelnut']], ['Winter', ['Rosehip', 'Juniper', 'Pine Nut']],
];
export const DEPTHS: readonly { m: string; color: string; things: readonly Thing[]; tool: string; level: number }[] = [
  { m: '0 bis 20 m', color: '#8a5a38', things: ['Stone', 'Clay', 'Sand', 'Coal'], tool: 'Holzhacke', level: 3 },
  { m: '30 m', color: '#77706a', things: ['Copper Ore', 'Coal'], tool: 'Holzhacke', level: 4 },
  { m: '50 m', color: '#5d5f66', things: ['Iron Ore', 'Fossil'], tool: 'Kupferhacke', level: 6 },
  { m: '70 m', color: '#474a55', things: ['Gold Ore'], tool: 'Eisenhacke', level: 8 },
  { m: '100 m', color: '#2f3450', things: ['Crystal'], tool: 'Goldhacke', level: 10 },
];

// ---- workshop

export const BENCHES: readonly { name: string; level: number; from: readonly string[]; to: readonly Thing[]; text: string }[] = [
  { name: 'Säge', level: 2, from: ['Log', 'Hardwood'], to: ['Plank', 'Beam'], text: 'Ein Stamm gibt zwei Bretter, Hartholz einen Balken.' },
  { name: 'Brennofen', level: 3, from: ['Clay', 'Sand'], to: ['Brick', 'Glass', 'Pot'], text: 'Ziegel aus Lehm, Glas aus Sand, dazu Töpfe und Vasen.' },
  { name: 'Schmiede', level: 4, from: ['Copper Ore', 'Iron Ore', 'Coal'], to: ['Nails', 'Fittings'], text: 'Nägel, Beschläge und dein ganzes Werkzeug.' },
  { name: 'Webstuhl', level: 5, from: ['Flax', 'wool'], to: ['Rope', 'Cloth', 'Sweater'], text: 'Verarbeitet Flachs und endlich auch die Wolle.' },
  { name: 'Ledertisch', level: 6, from: ['leather', 'Rope'], to: ['Boots', 'Bag', 'Ball'], text: 'Aus dem Leder vom Metzger werden Stiefel, Taschen und Sättel.' },
  { name: 'Schreinerei', level: 7, from: ['Beam', 'Fittings'], to: ['Chair', 'Barrel', 'Toy Horse'], text: 'Möbel und Spielzeug für Haus, Freunde und Aufträge.' },
];
export const TOOL_TABLE: readonly { id: ToolId; name: string; steps: readonly string[] }[] = [
  { id: 'axe', name: 'Axt', steps: ['fällt Kiefern', 'fällt alte Eichen', 'grünes Feld doppelt so breit', 'fällt den Nachbarn immer mit'] },
  { id: 'pickaxe', name: 'Hacke', steps: ['bricht Eisenerz', 'bricht Golderz', 'bricht Kristall', 'bricht zwei Blöcke aufs Mal'] },
  { id: 'hammer', name: 'Hammer', steps: ['trifft Nägel leichter', 'ein Nagel pro Brett', 'Schindeln in breiten Bahnen', 'ein Bauschritt weniger'] },
  { id: 'can', name: 'Giesskanne', steps: ['reicht für 2 Feldstücke', 'reicht für 4 Feldstücke', 'giesst ein Feldstück mit einem Klick', 'wird nie leer'] },
  { id: 'rod', name: 'Angelrute', steps: ['wirft weiter hinaus', 'die Spannung steigt langsamer', 'zeigt, was anbeisst', 'doppelt so oft seltene Fische'] },
];
export const METAL_PRICE: readonly { metal: Metal; name: string; level: number; bill: Bill }[] = [
  { metal: 'copper', name: 'Kupfer', level: 4, bill: [['Copper Ore', 6], ['Coal', 3]] }, { metal: 'iron', name: 'Eisen', level: 6, bill: [['Iron Ore', 12], ['Coal', 6]] },
  { metal: 'gold', name: 'Gold', level: 8, bill: [['Gold Ore', 12], ['Coal', 8]] }, { metal: 'crystal', name: 'Kristall', level: 10, bill: [['Crystal', 4], ['Gold Ore', 4]] },
];
export const GOODS: readonly [Thing, number][] = [
  ['Sweater', 195], ['Blanket', 175], ['Carpet', 320], ['Linen Shirt', 95], ['Pillow', 90], ['Boots', 120], ['Bag', 135], ['Ball', 80], ['Saddle', 360], ['Candle', 60], ['Soap', 55],
];
export const GIFTS: readonly Thing[] = ['Pot', 'Vase', 'Chair', 'Barrel', 'Toy Horse'];

// ---- field and animals

export const FIELD: readonly [icon: string, title: string, text: string][] = [
  [THINGS.Compost, 'Unkraut wird Kompost', 'Kompost wirkt wie Bone Meal: eine Frucht mehr bei der nächsten Ernte.'],
  [itemIcon('peas'), 'Erbsen tun dem Boden gut', 'Was danach auf derselben Kachel wächst, gibt eine Frucht mehr. Soja kann das auch, so lohnt sich Abwechseln.'],
  [itemIcon('pumpkin'), 'Riesenkürbisse', 'Vier reife Kürbisse nebeneinander wachsen manchmal zu einem Riesen zusammen. Den öffnest du mit der Axt.'],
  [itemIcon('feathers'), 'Krähen', 'Fressen nichts weg. Wer sie erwischt, bekommt eine Feder oder etwas Glitzerndes.'],
];
export const CARE: readonly [icon: string, title: string, text: string][] = [
  [SIGNS.heart, 'Bis zu fünf Herzen', 'Jedes Herz gibt 10% mehr Milch, Eier oder Wolle. Herzen gehen nie verloren.'],
  [itemIcon('wheat'), 'Ein Weidegang spart eine Fütterung', 'Hühner, Kühe, Ziegen und Schafe finden draussen selber Futter.'],
  [SIGNS.dog, 'Der Hund kommt von Mila', 'Ab Stufe 3 bekommst du einen Welpen. Du gibst ihm einen Namen und ein Halsband.'],
  [itemIcon('wool'), 'Striegeln', 'Mit der Bürste über das Fell streichen, bis es glänzt. Gibt ein halbes Herz am Tag.'],
];

// ---- kitchen

export const PROVISIONS: readonly [icon: string, title: string, text: string][] = [
  [itemIcon('beef-stew'), 'Eintopf', 'Licht für 20 Schläge mehr in der Mine'], [itemIcon('cherry-pie'), 'Süsses', 'breiteres grünes Feld im Wald'], [itemIcon('smoked-trout'), 'Fisch', 'seltene Fische beissen eher an'],
];

export const GESTURES: readonly [StationId, string, string][] = [
  ['mill', 'Mill', 'an der Kurbel drehen'], ['oven', 'Oven', 'Teig kneten, im richtigen Moment herausholen'], ['pot', 'Pot', 'rühren, bevor es blubbert'],
  ['board', 'Cutting Board', 'auf die Striche schneiden'], ['churn', 'Churn', 'im Takt stampfen'], ['press', 'Cheese Press', 'bis zur Marke zudrehen'],
  ['skillet', 'Skillet', 'wenden, wenn der Rand braun wird'], ['smoker', 'Smoker', 'Luft geben und den Zeiger im Grünen halten'], ['jar', 'Preserving Jar', 'bis zum Strich einfüllen'],
];
export const DISHES: readonly [string, Thing][] = [
  ['Wild Garlic Soup', 'Wild Garlic'], ['Morel Pasta', 'Morel'], ['Elderflower Cordial', 'Elderflower'], ['Raspberry Tart', 'Raspberry'], ['Chanterelle Toast', 'Chanterelle'], ['Blackberry Crumble', 'Blackberry'], ['Porcini Risotto', 'Porcini'], ['Roast Chestnuts', 'Chestnut'], ['Hazelnut Cake', 'Hazelnut'],
  ['Rosehip Jam', 'Rosehip'], ['Juniper Lamb', 'Juniper'], ['Pine Nut Pesto', 'Pine Nut'], ['Clam Chowder', 'Clam'], ['Crab Rolls', 'Crab'], ['Salted Caramel', 'Salt'],
];

// ---- village

/** What each of the eight regulars does for good, once they are a close friend. In the order of FACES. */
export const HELP: readonly string[] = [
  'jätet jeden Morgen ein Feldstück', 'bringt jeden Tag vier Stämme', 'führt deine Tiere auf die Weide, wenn du weg bist', 'nimmt täglich ein Gericht zum Preis mit einem Stern mehr', 'hängt einen Auftrag mehr an die Tafel', 'strickt aus deiner Wolle jeden Tag einen Pullover', 'sammelt mit der Klasse Beeren und Pilze', 'leert deine Fallen und setzt sie neu',
];
export const PROJECTS: readonly { name: string; level: number; bill: Bill; text: string }[] = [
  { name: 'Brücke', level: 5, bill: [['Log', 60], ['Stone', 80], ['Copper Ore', 10]], text: 'Der Weg ins Dorf: Besuche, Geschenke und Freundschaften.' },
  { name: 'Wassermühle', level: 6, bill: [['Hardwood', 30], ['Stone', 90], ['Iron Ore', 16]], text: 'Mahlt Mehl nebenher, ganz ohne Platz in deiner Küche.' },
  { name: 'Leuchtturm', level: 8, bill: [['Clay', 160], ['Sand', 40], ['Iron Ore', 30], ['Coal', 60]], text: 'Nachtfische beissen zu jeder Tageszeit.' },
  { name: 'Bahnhof', level: 9, bill: [['Hardwood', 60], ['Clay', 60], ['Sand', 40], ['Gold Bar', 8]], text: 'Einmal am Tag ein Zug mit einem Grossauftrag.' },
];
export const WEATHER: readonly [kind: 'rain' | 'fog' | 'storm' | 'sun' | 'snow', title: string, text: string][] = [
  ['rain', 'Regen', 'giesst alle Felder für dich'], ['fog', 'Nebel', 'lässt im Wald doppelt so viele Pilze spriessen'], ['storm', 'Sturm', 'legt dir Äste und Stämme vor die Tür'], ['sun', 'Hitze', 'trocknet am Strand Salz, und die Bienen geben mehr Honig'], ['snow', 'Schnee', 'zeigt Tierspuren, die zu Nüssen führen'],
];

export const FAIR: readonly [season: string, text: string][] = [
  ['Frühling', 'Schafe treiben auf Zeit, gegen Mila'], ['Sommer', 'Wettfischen mit Captain Tom'], ['Herbst', 'Wer hat den schwersten Kürbis?'], ['Winter', 'Kochen für das ganze Dorf'],
];
export const EXTRAS: readonly [icon: string, title: string, text: string][] = [
  [gemIcon(), 'Gems für Deko', 'Alle paar Tage landet ein Ballon voller Zäune, Lampen, Brunnen, Dachfarben und Halsbänder für den Hund. Du stellst alles frei auf die Farm.'],
  [SIGNS.drop, 'Rasensprenger ab Stufe 8', 'Giessen ihr Feldstück allein, sobald dir zwölf davon zu viel werden.'],
  [toolIcon('hammer', 'iron'), 'Lehrling ab Stufe 9', 'Arbeitet an der Werkbank weiter, die du bestimmst.'],
  [itemIcon('wheat'), 'Feldhilfe ab Stufe 10', 'Erntet ein Feldstück und sät dieselbe Sorte nach. Von Hand bist du immer noch schneller.'],
];

// ---- plan

export const STAGES: readonly [no: number, name: string, text: string][] = [
  [10, 'Anpacken', 'Giessen und jäten, Land selber roden, der Wald mit Birken, die Säge, selber bauen in allen Stufen, Laternen für die Eiche'],
  [11, 'Unter Tage', 'Steinbruch und Mine, Brennofen, Schmiede, Werkzeug von Kupfer bis Kristall, Kiefern und Eichen'],
  [12, 'Tiere und Wetter', 'Hofhund, Weide, Striegeln, Herzen, Regen, Nebel, Sturm, Krähen und Riesenkürbisse'],
  [13, 'Von Hand gekocht', 'Neun Handgriffe, Sterne für alle Gerichte, Proviant, zwölf Waldzutaten und ihre Rezepte'],
  [14, 'Markttag', 'Feilschen, Freundschaften, Webstuhl, Ledertisch und Schreinerei mit 16 neuen Waren'],
  [15, 'Das Tal', 'Die Talkarte als neue Übersicht, der Strand, Brücke, Mühle, Leuchtturm und Bahnhof'],
  [16, 'Fest und Feinschliff', 'Dorffeste, Deko gegen Gems, Rasensprenger, Lehrling, Feldhilfe, 40 neue Ziele, Tempo abstimmen'],
];
export interface Question { id: string; title: string; why: string; options: readonly string[] }
/** The first option is the one I recommend. */
export const QUESTIONS: readonly Question[] = [
  { id: 'build', title: 'Soll selber bauen freiwillig sein?', why: 'Dann kann niemand stecken bleiben, der nur kurz hereinschaut.', options: ['Freiwillig, sonst bauen Handwerker in der heutigen Zeit', 'Pflicht, dafür gibt es keine Bauzeit mehr'] },
  { id: 'cost', title: 'Passt ein Drittel Material, zwei Drittel Coins?', why: 'So lohnt sich jeder Ausflug, aber die Küche bleibt wichtig.', options: ['Ja, und fehlendes Material kann ich kaufen', 'Ja, aber Material muss ich immer selber holen', 'Mehr Material, weniger Coins'] },
  { id: 'pace', title: 'Darf aktives Spielen schneller sein?', why: 'Wer alles von Hand macht, ist nach rund 23 statt 31 Tagen auf Stufe 10.', options: ['Ja, 23 Tage passen', 'Nein, gleich lang wie heute, dann werden die Ausbauten teurer', 'Es soll insgesamt länger dauern'] },
  { id: 'mine', title: 'Mine ohne Gegner?', why: 'Das Spiel ist gemütlich, und Kämpfen bräuchte viel mehr als nur Monster.', options: ['Ohne Gegner, nur das Licht ist knapp', 'Mit kleinen, harmlosen Gegnern'] },
  { id: 'gems', title: 'Wofür sind die Gems?', why: 'Deko verändert das Gleichgewicht nicht.', options: ['Nur für Deko und Aussehen', 'Für Deko, und sie lassen sich in Coins tauschen'] },
  { id: 'helpers', title: 'Helfer im späten Spiel?', why: 'Mit 16 Feldstücken wird Säen und Ernten sonst zur Fleissarbeit.', options: ['Ja, Rasensprenger ab 8, Lehrling ab 9, Feldhilfe ab 10', 'Nein, alles bleibt Handarbeit'] },
];
