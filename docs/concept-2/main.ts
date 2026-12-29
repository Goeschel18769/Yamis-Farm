import { coinIcon, itemIcon } from '../../src/art/icons';
import { stationImage } from '../../src/art/kitchen';
import {
  BENCHES, BILLS, CARE, DEPTHS, DISHES, EXTRAS, FAIR, FIELD, FORAGE, GERMAN, GESTURES, GIFTS, GOODS, HELP, LAW, LEVELS, METAL_PRICE, PLACES, PRICE, PROJECTS, PROVISIONS, QUESTIONS, RULES, STAGES, TOOL_TABLE, TREES, WEATHER, type Bill, type PlaceId,
} from './data';
import { forge } from './forge';
import { herd } from './herd';
import { SIGNS, THINGS, toolIcon, type Metal, type Thing, type ToolId } from './icons';
import levels from './levels.json';
import { FACES, drawBust, market } from './market';
import { mine } from './mine';
import { scene } from './scenes';
import { site } from './site';
import { sfx } from './sound';
import { stage, type Sample } from './stage';
import { drawTree } from './trees';
import { valley } from './valley';
import { water } from './water';
import { woods } from './woods';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = (n: number): string => `${n}`.replace(/\B(?=(\d{3})+$)/g, "'");
const img = (url: string): string => `<img src="${url}" alt="">`;
const thing = (id: Thing): string => img(THINGS[id]);
const german = (id: Thing): string => GERMAN[id] ?? id;
const billOf = (bill: Bill): string => `<span class="bill">${bill.map(([id, n]) => `<span>${thing(id)}${n} ${german(id)}</span>`).join('')}</span>`;
const point = ([icon, title, text]: readonly [string, string, string]): string => `<li>${img(icon)}<b>${title}</b><span>${text}</span></li>`;
/** A picture by its name in the text: a thing, a tool ("tool:axe:iron"), or something that is in the game already. */
const byName = (name: string): string => {
  const [kind, id, metal] = name.split(':');
  return kind === 'tool' ? toolIcon(id as ToolId, metal as Metal) : name === 'coin' ? coinIcon() : name in SIGNS ? SIGNS[name as keyof typeof SIGNS] : name in THINGS ? THINGS[name as Thing] : itemIcon(name);
};
document.querySelectorAll<HTMLImageElement>('[data-i]').forEach((el) => { el.src = byName(el.dataset.i!); });

// ---- the valley

const ids = Object.keys(PLACES) as PlaceId[], card = $('place'), slider = $<HTMLInputElement>('lv');
let level = 10;
const showLevel = (n: number): void => {
  level = n;
  slider.value = $('lvn').textContent = `${n}`;
  $('lvt').textContent = `Neu: ${LEVELS[n - 1]}`;
  for (const el of $('spots').children) el.classList.toggle('shut', PLACES[(el as HTMLElement).dataset.id as PlaceId].level > n);
};
const press = (id?: PlaceId): void => { for (const el of $('spots').children) el.setAttribute('aria-pressed', String((el as HTMLElement).dataset.id === id)); };
const showPlace = (id: PlaceId): void => {
  const p = PLACES[id];
  card.innerHTML = `<header>${img(p.icon)}<h3>${p.name}<small>${p.level === 1 ? 'von Anfang an' : `ab Farmstufe ${p.level}`}</small></h3><button class="x" aria-label="Schliessen">x</button></header><p>${p.text}</p>
    ${p.gives.length ? `<div class="gives">${p.gives.map((g) => `<span>${thing(g)}${german(g)}</span>`).join('')}</div>` : ''}<a class="go" href="#${p.go[0]}">${p.go[1]}</a>`;
  card.hidden = false;
  // on small screens the card keeps clear of the place it talks about
  card.classList.toggle('under', ['farm', 'woods', 'quarry', 'mine', 'cave'].includes(id));
  card.classList.toggle('right', ['farm', 'woods', 'shore'].includes(id));
  card.querySelector<HTMLElement>('.x')!.onclick = () => { card.hidden = true; map.pick(undefined); press(); };
  press(id);
};
const map = valley({ pick: showPlace, level: showLevel });
$('spots').innerHTML = ids.map((id) => `<button data-id="${id}" aria-pressed="false">${img(PLACES[id].icon)}${PLACES[id].name.replace(/^(Die|Der|Das) /, '')}</button>`).join('');
$('spots').onclick = (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  const id = b.dataset.id as PlaceId;
  sfx('tap');
  if (level < PLACES[id].level) { map.setLevel(PLACES[id].level); showLevel(PLACES[id].level); }
  map.pick(id); showPlace(id);
  card.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
};
slider.oninput = () => { map.setLevel(+slider.value); showLevel(+slider.value); };
stage($('valley'), map);
if (calm) showLevel(10);

// ---- where the time goes

type Row = (typeof levels.today)[number];
const MOST = 80, { today, active } = levels;
$('axis').innerHTML = [0, 20, 40, 60, 80].map((v) => `<span style="left:${(v / MOST) * 100}%">${v}%</span>`).join('');
const at = (v: number): string => `${(v / MOST) * 100}%`;
$('rows').innerHTML = today.map((t, i) => {
  const a = Math.round(t.wait), b = Math.round(active[i].wait), tip = `Farmstufe ${t.l}: heute ${a}% Warten, neu ${b}%`;
  return `<button data-l="${t.l}" aria-pressed="false" aria-label="${tip}" data-tip="${tip}">Stufe ${t.l}<span class="track">${[0, 20, 40, 60, 80].map((v) => `<i style="left:${at(v)}"></i>`).join('')}<u style="left:${at(b)};width:${at(a - b)}"></u><span class="dot now" style="left:${at(b)}"></span><span class="dot" style="left:${at(a)}"></span><em class="b" style="left:${at(b)}">${b}%</em><em class="a" style="left:${at(a)}">${a}%</em></span></button>`;
}).join('');
const KINDS: readonly [name: string, color: string, of: (r: Row) => number][] = [
  ['Säen, ernten, füttern', '--c1', (r) => r.farm], ['Kochen', '--c2', (r) => r.cook], ['Wald und Mine', '--c3', (r) => r.trips], ['Bauen und Werkbank', '--c4', (r) => r.site + r.bench], ['Markttag', '--c5', (r) => r.market], ['Giessen und Tierpflege', '--c6', (r) => r.water + r.care], ['Warten', '--c7', (r) => r.wait],
];
/** Whole minutes that add up to an hour. */
const minutes = (r: Row): number[] => {
  const exact = KINDS.map(([, , of]) => of(r) * 0.6), whole = exact.map(Math.floor), order = exact.map((v, i) => [v - whole[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0, rest = 60 - whole.reduce((a, b) => a + b, 0); k < rest; k++) whole[order[k % order.length][1]]++;
  return whole;
};
const showHour = (l: number): void => {
  const both = [today[l - 1], active[l - 1]].map(minutes);
  $('hourname').textContent = `Eine Stunde auf Farmstufe ${l}`;
  const bar = (name: string, list: number[]): string => `<div class="hour"><b>${name}</b><div class="split">${list.map((n, i) => (n ? `<i style="flex:${n} 0 0;background:var(${KINDS[i][1]});color:${i === 6 ? 'var(--ink)' : '#10180a'}" data-tip="${KINDS[i][0]}: ${n} Minuten">${n >= 5 ? n : ''}</i>` : '')).join('')}</div></div>`;
  $('hours').innerHTML = `<div class="sub">${bar('Heute', both[0])}${bar('Neu, alles selber gemacht', both[1])}<table class="tab"><thead><tr><th>Minuten<th>heute<th>neu</tr></thead><tbody>${KINDS.map(([name, color], i) => `<tr><td><span class="sw" style="background:var(${color})"></span>${name}<td>${both[0][i]}<td>${both[1][i]}</tr>`).join('')}</tbody></table></div>`;
  for (const el of $('rows').children) el.setAttribute('aria-pressed', String((el as HTMLElement).dataset.l === `${l}`));
};
$('rows').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) showHour(+b.dataset.l!); };
showHour(3);

// ---- lists and tables

/** Rows for a table that turns into blocks on a phone. */
const rows = (heads: readonly string[], list: readonly (readonly string[])[]): string => list.map((r) => `<tr>${r.map((v, i) => `<td data-l="${heads[i]}"><div>${v}</div>`).join('')}</tr>`).join('');
$('lawrows').innerHTML = rows(['', 'Heute', 'Von Hand', 'Bringt'], LAW);
$('rules').innerHTML = RULES.map(point).join('');

$('billlv').innerHTML = BILLS.map((b) => `<button data-l="${b.level}" aria-pressed="false" aria-label="Farmstufe ${b.level}">${b.level}</button>`).join('');
const showBill = (l: number): void => {
  const b = BILLS.find((k) => k.level === l)!, buy = b.bill.reduce((s, [id, n]) => s + n * PRICE[id]!, 0);
  $('bill').innerHTML = `<div class="sum"><span>Typischer Ausbau auf Stufe ${l}:</span><b>${num(b.coins)} Coins</b><s>heute ${num(b.today)}</s></div>
    <div class="big">${b.bill.map(([id, n]) => `<span>${thing(id)}<b>${n}</b>${german(id)}</span>`).join('')}</div>
    <p>Das holst und verarbeitest du in rund ${b.min} Minuten. Oder du kaufst alles für ${num(+buy.toPrecision(2))} Coins.</p>`;
  for (const el of $('billlv').children) el.setAttribute('aria-pressed', String((el as HTMLElement).dataset.l === `${l}`));
};
$('billlv').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { sfx('tap'); showBill(+b.dataset.l!); } };
showBill(4);
$('billrows').innerHTML = rows(['', 'Heute', 'Neu', 'Material'], BILLS.map((b) => [`Stufe ${b.level}`, `${num(b.today)} Coins`, `${num(b.coins)} Coins`, billOf(b.bill)]));

$('trees').replaceChildren(...TREES.map((t) => {
  const li = document.createElement('li'), { el } = drawTree(t.kind, 3);
  li.innerHTML = `<div><h3>${t.name}</h3><span class="when">ab Stufe ${t.level}, ${t.tool}</span><p>${t.text}</p></div>`;
  li.prepend(el);
  return li;
}));
$('forage').innerHTML = FORAGE.map(([season, list]) => `<li><h3>${season}</h3>${list.map((id) => `<span>${thing(id)}${german(id)}</span>`).join('')}</li>`).join('');
$('shaft').innerHTML = DEPTHS.map((d) => `<li style="background:${d.color}"><b>${d.m}</b><span class="bill">${d.things.map((id) => `<span>${thing(id)}${german(id)}</span>`).join('')}</span><small>ab Stufe ${d.level}, mit der ${d.tool}</small></li>`).join('');

$('metals').innerHTML = METAL_PRICE.map((m) => `<li>${img(toolIcon('pickaxe', m.metal))}<b>${m.name}, ab Stufe ${m.level}</b><span>${m.bill.map(([id, n]) => `${n} ${german(id)}`).join(', ')}</span></li>`).join('');
$('tools').innerHTML = `<thead><tr><th>Werkzeug${METAL_PRICE.map((m) => `<th>${m.name}`).join('')}</tr></thead><tbody>${rows(['', ...METAL_PRICE.map((m) => m.name)], TOOL_TABLE.map((t) => [t.name, ...t.steps.map((s, i) => `<span class="ti">${img(toolIcon(t.id, METAL_PRICE[i].metal))}${s}</span>`)]))}</tbody>`;
$('benches').innerHTML = BENCHES.map((b) => `<li><h3>${b.name} <small>ab Stufe ${b.level}</small></h3><div class="flow">${b.from.map((id) => img(byName(id))).join('')}<s>&gt;</s>${b.to.map(thing).join('')}</div><p>${b.text}</p></li>`).join('');
$('goods').innerHTML = [...GOODS.map(([id, n]): [Thing, string] => [id, `rund ${n} Coins`]), ...GIFTS.map((id): [Thing, string] => [id, 'Geschenk oder Möbel'])].map(([id, text]) => `<li>${thing(id)}<span>${id}<small>${text}</small></span></li>`).join('');

$('fieldmore').innerHTML = FIELD.map(point).join('');
$('caremore').innerHTML = CARE.map(point).join('');
$('hands').innerHTML = GESTURES.map(([id, name, text]) => `<li>${img(stationImage(id, true))}<span><b>${name}</b>${text}</span></li>`).join('');
$('dishes').innerHTML = DISHES.map(([name, id]) => `<li>${thing(id)}<span>${name}<small>${german(id)}</small></span></li>`).join('');
$('provisions').innerHTML = PROVISIONS.map(point).join('');

$('folks').replaceChildren(...FACES.map((f, i) => {
  const li = document.createElement('li');
  li.innerHTML = `<span><b>${f.name}</b> ${HELP[i]}</span>`;
  li.prepend(drawBust(i, 'happy'));
  return li;
}));
const shots = (host: HTMLElement, list: readonly { id: string; name: string; html: string }[]): void => host.replaceChildren(...list.map((s) => { const li = document.createElement('li'); li.innerHTML = s.html; li.prepend(scene(s.id, `Pixelbild: ${s.name}`)); return li; }));
shots($('projectcards'), PROJECTS.map((p) => ({ id: p.name, name: p.name, html: `<h3>${p.name} <small>ab Stufe ${p.level}</small></h3><p>${p.text}</p>${billOf(p.bill)}` })));
shots($('weather'), WEATHER.map(([id, name, text]) => ({ id, name, html: `<h3>${name}</h3><p>${text}</p>` })));
$('fair').append(scene('fair', 'Pixelbild: Dorffest mit Wimpeln, Ständen und einem Riesenkürbis'));
$('contests').innerHTML = FAIR.map(([season, text]) => `<li><b>${season}:</b> ${text}</li>`).join('');
$('more').innerHTML = EXTRAS.map(point).join('');

const PACE: readonly [string, number, boolean?][] = [['Heute', 31], ['Neu, mit Handwerkern und gekauftem Material', 32], ['Neu, alles selber gemacht', 23, true]];
$('pace').innerHTML = PACE.map(([name, days, best]) => `<div${best ? ' class="best"' : ''}><span>${name}</span><i style="width:${(days / 32) * 100}%">${days} Tage</i></div>`).join('');
$('stages').innerHTML = STAGES.map(([no, name, text]) => `<li><b>${no} ${name}</b>${text}</li>`).join('');

// ---- the samples

const SAMPLES: Record<string, Sample> = { site, woods, mine, forge, water, herd, market };
const probes: Record<string, () => unknown> = {};
for (const [id, sample] of Object.entries(SAMPLES)) probes[id] = stage($(`s-${id}`), sample).probe;
// lets a check script play along
Object.assign(window, { probes });

// ---- hints on the charts

const tip = $('tip');
const hint = (e: Event): void => {
  const el = (e.target as HTMLElement).closest?.<HTMLElement>('[data-tip]');
  tip.hidden = !el;
  if (!el) return;
  tip.textContent = el.dataset.tip!;
  const b = el.getBoundingClientRect(), x = e instanceof PointerEvent ? e.clientX : b.left + b.width / 2;
  tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, x - tip.offsetWidth / 2))}px`;
  tip.style.top = `${b.top - tip.offsetHeight - 6 < 60 ? b.bottom + 6 : b.top - tip.offsetHeight - 6}px`;
};
addEventListener('pointerover', hint); addEventListener('focusin', hint); addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

// ---- questions

$('questions').innerHTML = QUESTIONS.map((q) => `<fieldset><legend>${q.title}</legend><p>${q.why}</p>${q.options.map((o, i) => `<label class="pickme"><input type="radio" name="q-${q.id}" value="${i}"${i ? '' : ' checked'}><span>${o}${i ? '' : ' (mein Vorschlag)'}</span></label>`).join('')}</fieldset>`).join('');
const answers = (): string => {
  const own = $<HTMLTextAreaElement>('own').value.trim();
  return ["Antworten zum zweiten Konzept von Yami's Farm:", ...QUESTIONS.map((q, i) => `${i + 1}. ${q.title} ${q.options[+document.querySelector<HTMLInputElement>(`[name="q-${q.id}"]:checked`)!.value]}`), ...(own ? [`Dazu noch: ${own}`] : [])].join('\n');
};
$('copy').onclick = async () => {
  const text = answers(), plain = $<HTMLTextAreaElement>('plain');
  try {
    await navigator.clipboard.writeText(text);
    plain.hidden = true;
    $('copied').textContent = 'Kopiert. Füg sie im Chat ein.';
  } catch {
    plain.value = text; plain.hidden = false; plain.focus(); plain.select();
    $('copied').textContent = 'Kopieren geht hier nicht von selbst. Der Text unten ist markiert.';
  }
};
