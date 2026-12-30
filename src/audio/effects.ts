import type { Act } from '../core/game';
import type { PenId } from '../core/animals';
import { hertz, hiss, tone, type Desk } from './synth';

/** Sounds that do not belong to a rule of the game. */
type Extra =
  | 'tap' | 'open' | 'shut' | 'step' | 'grab' | 'no' | 'built' | 'season' | 'goal' | 'chop-hit' | 'part' | 'squirt' | 'snip' | 'dig' | 'swing' | 'plop' | 'dive' | 'strike' | 'reel' | 'tug' | 'escape' | 'rare'
  | 'creak' | 'timber' | 'pickaxe' | 'rasp' | 'nail' | 'dull' | 'brush' | 'brick' | 'shingle' | 'hoist' | 'light' | 'spark' | 'dim' | 'mould' | 'bellows' | 'blow' | 'clang' | 'pour' | 'steam'
  | 'bark' | 'bristle' | 'heart' | 'caw' | 'flutter' | 'thud'
  | 'grind' | 'knead' | 'bubble' | 'stir' | 'flip' | 'sizzle' | 'slice' | 'plunge' | 'tick' | 'screw' | 'squeeze' | 'lid' | 'snow';
export type EffectId = Act | Extra;

type Effect = (d: Desk, t: number) => void;
/** Every sound is a little different each time. */
const about = (f: number, by = 0.05): number => f * (1 + (Math.random() * 2 - 1) * by);
/** A few struck notes, one after the other. */
const notes = (d: Desk, t: number, list: readonly number[], gap: number, vol: number, len = 0.35, type: OscillatorType = 'triangle'): void =>
  list.forEach((m, i) => {
    tone(d, t + i * gap, { from: hertz(m), len, vol, type, soft: 3_500, attack: 0.004 });
    tone(d, t + i * gap, { from: hertz(m + 12), len: len * 0.5, vol: vol * 0.25 });
  });
const knock = (d: Desk, t: number, f: number, vol: number): void => {
  tone(d, t, { from: about(f), to: f * 0.6, len: 0.09, vol });
  hiss(d, t, { len: 0.03, vol: vol * 0.5, from: f * 4 });
};
const coin = (d: Desk, t: number, vol = 0.13): void => {
  tone(d, t, { from: about(1_570, 0.02), len: 0.07, vol, type: 'triangle' });
  tone(d, t + 0.055, { from: about(2_093, 0.02), len: 0.3, vol, type: 'triangle' });
};
const splash = (d: Desk, t: number, vol: number, len = 0.35): void => {
  hiss(d, t, { len, vol, from: about(1_800, 0.2), to: 500, q: 0.7 });
  for (let k = 0; k < 4; k++) tone(d, t + 0.05 + Math.random() * len * 0.8, { from: about(700, 0.4), to: 1_400, len: 0.05, vol: vol * 0.35 });
};
const rustle = (d: Desk, t: number, vol: number): void => { for (let k = 0; k < 3; k++) hiss(d, t + k * 0.045 + Math.random() * 0.015, { len: 0.06, vol: vol * (1 - k * 0.2), from: about(3_200, 0.25), q: 0.8 }); };
const pop = (d: Desk, t: number, f: number, vol: number): void => tone(d, t, { from: about(f, 0.1), to: f * 2.1, len: 0.075, vol, attack: 0.004 });
const earth = (d: Desk, t: number, vol: number): void => {
  hiss(d, t, { len: 0.1, vol, from: about(420, 0.2), q: 0.8 });
  hiss(d, t + 0.03, { len: 0.07, vol: vol * 0.5, from: about(1_400, 0.3), q: 1 });
};

const bark = (d: Desk, t: number, f: number, vol: number): void => {
  tone(d, t, { from: about(f, 0.06), to: f * 0.62, len: 0.11, vol, type: 'sawtooth', soft: 1_500, attack: 0.008 });
  hiss(d, t, { len: 0.07, vol: vol * 0.7, from: f * 3.2, q: 1.1, attack: 0.006 });
};
export const caw = (d: Desk, t: number, vol: number): void => {
  tone(d, t, { from: about(520, 0.05), to: 400, len: 0.24, vol, type: 'sawtooth', soft: 1_900, attack: 0.02, shake: [34, 0.12] });
  hiss(d, t, { len: 0.22, vol: vol * 0.5, from: 1_500, to: 1_000, q: 1.6, attack: 0.02 });
};
const flutter = (d: Desk, t: number, vol: number): void => { for (let k = 0; k < 6; k++) hiss(d, t + k * 0.06, { len: 0.045, vol: vol * (1 - k * 0.12), from: about(900, 0.2), q: 0.8, attack: 0.01 }); };

export const EFFECTS: Record<EffectId, Effect> = {
  // buttons and dialogs
  tap: (d, t) => knock(d, t, 620, 0.07),
  grab: (d, t) => knock(d, t, 480, 0.08),
  move: (d, t) => knock(d, t, 340, 0.12),
  open: (d, t) => { hiss(d, t, { len: 0.13, vol: 0.07, from: 900, to: 2_200, q: 0.8, attack: 0.03 }); knock(d, t + 0.02, 300, 0.09); },
  shut: (d, t) => { hiss(d, t, { len: 0.1, vol: 0.05, from: 1_800, to: 700, q: 0.8, attack: 0.02 }); knock(d, t + 0.05, 220, 0.1); },
  step: (d, t) => { for (const k of [0, 1]) { hiss(d, t + k * 0.15, { len: 0.07, vol: 0.1, from: about(700, 0.2), q: 0.9 }); tone(d, t + k * 0.15, { from: 130, to: 80, len: 0.07, vol: 0.1 }); } },
  no: (d, t) => { for (const k of [0, 1]) tone(d, t + k * 0.1, { from: k ? 185 : 220, len: 0.12, vol: 0.12, type: 'triangle', soft: 900 }); },

  // field
  sow: (d, t) => { earth(d, t, 0.24); pop(d, t + 0.02, 240, 0.14); },
  meal: (d, t) => { for (let k = 0; k < 5; k++) hiss(d, t + k * 0.028, { len: 0.03, vol: 0.12, from: about(4_500, 0.25), q: 1.5 }); },
  uproot: (d, t) => { earth(d, t, 0.22); knock(d, t + 0.05, 160, 0.14); },
  cut: (d, t) => { hiss(d, t, { len: 0.11, vol: 0.32, from: 2_600, to: 5_600, q: 1.1, attack: 0.02 }); rustle(d, t + 0.05, 0.1); },
  pick: (d, t) => { pop(d, t, 420, 0.195); rustle(d, t + 0.03, 0.075); },
  pull: (d, t) => { earth(d, t, 0.2); pop(d, t + 0.09, 260, 0.17); },
  chop: (d, t) => { knock(d, t, 260, 0.18); hiss(d, t, { len: 0.06, vol: 0.13, from: 1_900, q: 0.8 }); },
  'chop-hit': (d, t) => { knock(d, t, 330, 0.195); hiss(d, t, { len: 0.04, vol: 0.135, from: 2_300, q: 0.8 }); },
  harvest: (d, t) => notes(d, t + 0.05, [79 + Math.floor(Math.random() * 3) * 2, 86], 0.06, 0.055, 0.22),
  plot: (d, t) => { knock(d, t, 200, 0.2); knock(d, t + 0.14, 240, 0.2); notes(d, t + 0.3, [67, 72, 76, 79], 0.08, 0.1); },

  // market and orders
  buy: (d, t) => { coin(d, t, 0.09); knock(d, t + 0.1, 280, 0.1); },
  sell: (d, t) => { for (let k = 0; k < 3; k++) coin(d, t + k * 0.09, 0.1); },
  deliver: (d, t) => { knock(d, t, 220, 0.14); notes(d, t + 0.1, [72, 76, 79], 0.09, 0.1); coin(d, t + 0.36); },
  send: (d, t) => rustle(d, t, 0.24),
  present: (d, t) => { rustle(d, t, 0.13); notes(d, t + 0.14, [72, 79, 76, 84], 0.09, 0.1, 0.5); },
  claim: (d, t) => { for (const [i, m] of [84, 88, 91, 96].entries()) { tone(d, t + i * 0.07, { from: hertz(m), len: 0.6, vol: 0.075 }); tone(d, t + i * 0.07, { from: hertz(m) * 2.76, len: 0.18, vol: 0.02 }); } },

  // buildings
  build: (d, t) => { for (const k of [0, 1, 2]) { knock(d, t + k * 0.19, 700, 0.1); knock(d, t + k * 0.19, 190, 0.17); } },
  hire: (d, t) => { knock(d, t, 700, 0.09); notes(d, t + 0.14, [67, 71, 74], 0.09, 0.1); },
  place: (d, t) => { knock(d, t, 180, 0.18); tone(d, t + 0.05, { from: 1_240, len: 0.4, vol: 0.05 }); },
  built: (d, t) => notes(d, t, [60, 64, 67, 72, 76], 0.1, 0.13, 0.7),
  season: (d, t) => { for (const [i, m] of [67, 72, 74, 79, 84].entries()) tone(d, t + i * 0.15, { from: hertz(m), len: 1.5, vol: 0.075 }); },
  goal: (d, t) => { notes(d, t, [72, 76, 79], 0.1, 0.12, 0.4); notes(d, t + 0.34, [84], 0, 0.13, 0.9); },
  rare: (d, t) => notes(d, t, [72, 76, 79, 84, 88, 91], 0.09, 0.12, 0.8),

  // kitchen
  cook: (d, t) => { knock(d, t, 900, 0.105); hiss(d, t + 0.05, { len: 0.55, vol: 0.135, from: 5_000, to: 3_000, q: 0.6, attack: 0.08 }); for (let k = 0; k < 4; k++) pop(d, t + 0.12 + Math.random() * 0.4, 330, 0.075); },
  hit: (d, t) => { tone(d, t, { from: 1_320, len: 0.7, vol: 0.12 }); tone(d, t, { from: 3_640, len: 0.25, vol: 0.03 }); tone(d, t + 0.11, { from: 1_760, len: 0.8, vol: 0.12 }); },
  miss: (d, t) => { tone(d, t, { from: 300, to: 200, len: 0.22, vol: 0.12, type: 'triangle', soft: 1_000 }); },
  collect: (d, t) => { knock(d, t, 1_100, 0.07); notes(d, t + 0.04, [76, 81], 0.07, 0.08, 0.25); },
  grind: (d, t) => { hiss(d, t, { len: 0.24, vol: 0.17, from: about(420, 0.15), to: 640, q: 0.8, attack: 0.07 }); tone(d, t, { from: about(96, 0.1), to: 80, len: 0.22, vol: 0.12, type: 'sawtooth', soft: 380, attack: 0.05 }); },
  knead: (d, t) => { tone(d, t, { from: about(150, 0.1), to: 78, len: 0.15, vol: 0.24 }); hiss(d, t, { len: 0.12, vol: 0.09, from: 620, to: 420, q: 0.7, attack: 0.03 }); },
  bubble: (d, t) => { pop(d, t, 230, 0.12); pop(d, t + 0.07, 300, 0.08); },
  stir: (d, t) => { hiss(d, t, { len: 0.2, vol: 0.09, from: 700, to: 1_250, q: 1, attack: 0.06 }); pop(d, t + 0.03, 330, 0.12); },
  flip: (d, t) => { hiss(d, t, { len: 0.12, vol: 0.12, from: 1_400, to: 3_000, q: 1, attack: 0.05 }); knock(d, t + 0.3, 230, 0.1); hiss(d, t + 0.31, { len: 0.38, vol: 0.13, from: 5_200, to: 3_400, q: 0.6, attack: 0.02 }); },
  sizzle: (d, t) => hiss(d, t, { len: 0.62, vol: 0.05, from: about(5_200, 0.1), to: 4_100, q: 0.5, attack: 0.25 }),
  slice: (d, t) => { hiss(d, t, { len: 0.05, vol: 0.17, from: 3_000, to: 1_800, q: 1.2, attack: 0.01 }); knock(d, t + 0.035, about(420, 0.05), 0.16); },
  plunge: (d, t) => { tone(d, t, { from: about(190, 0.08), to: 92, len: 0.14, vol: 0.2 }); splash(d, t + 0.02, 0.09, 0.2); },
  tick: (d, t) => tone(d, t, { from: 1_250, len: 0.035, vol: 0.08, type: 'triangle' }),
  screw: (d, t) => { tone(d, t, { from: about(290, 0.15), to: 235, len: 0.09, vol: 0.08, type: 'sawtooth', soft: 900 }); hiss(d, t, { len: 0.02, vol: 0.08, from: about(2_200, 0.2), q: 3 }); },
  squeeze: (d, t) => { hiss(d, t, { len: 0.3, vol: 0.13, from: 950, to: 400, q: 0.8, attack: 0.04 }); tone(d, t, { from: 160, to: 105, len: 0.16, vol: 0.18 }); },
  snow: (d, t) => { hiss(d, t, { len: 0.16, vol: 0.2, from: about(2_600, 0.12), to: 1_500, q: 0.7, attack: 0.05 }); hiss(d, t + 0.07, { len: 0.1, vol: 0.12, from: 1_700, to: 1_100, q: 0.8, attack: 0.03 }); },
  lid: (d, t) => { tone(d, t, { from: about(980, 0.03), len: 0.12, vol: 0.08, type: 'triangle' }); tone(d, t + 0.05, { from: 1_470, len: 0.2, vol: 0.06 }); hiss(d, t, { len: 0.03, vol: 0.1, from: 2_600, q: 2 }); },

  // animals
  feed: (d, t) => { for (let k = 0; k < 9; k++) hiss(d, t + k * 0.035, { len: 0.04, vol: 0.16, from: about(2_600, 0.35), q: 1.4 }); },
  gather: (d, t) => notes(d, t + 0.04, [79, 84], 0.07, 0.07, 0.25),
  part: (d, t) => pop(d, t, 480, 0.11),
  squirt: (d, t) => { hiss(d, t, { len: 0.16, vol: 0.2, from: 3_400, to: 1_900, q: 2, attack: 0.02 }); tone(d, t + 0.06, { from: 420, to: 520, len: 0.09, vol: 0.1 }); },
  snip: (d, t) => { for (const k of [0, 1]) hiss(d, t + k * 0.055, { len: 0.03, vol: 0.24, from: k ? 5_200 : 4_200, q: 3 }); },
  dig: (d, t) => { earth(d, t, 0.22); tone(d, t, { from: 140, to: 85, len: 0.1, vol: 0.14 }); },
  bark: (d, t) => bark(d, t, 430, 0.13),
  dog: (d, t) => { bark(d, t, 620, 0.1); bark(d, t + 0.17, 680, 0.1); notes(d, t + 0.4, [72, 76, 79, 84], 0.09, 0.09, 0.4); },
  bristle: (d, t) => hiss(d, t, { len: 0.16, vol: 0.11, from: about(2_600, 0.12), to: about(3_600, 0.12), q: 1.2, attack: 0.04 }),
  heart: (d, t) => { tone(d, t, { from: 392, to: 588, len: 0.12, vol: 0.09, type: 'triangle' }); tone(d, t + 0.09, { from: 784, len: 0.22, vol: 0.06, type: 'triangle' }); },
  groom: (d, t) => notes(d, t, [79, 84, 88, 91], 0.055, 0.055, 0.35),
  graze: (d, t) => { rustle(d, t, 0.08); notes(d, t + 0.03, [76, 81], 0.06, 0.055, 0.22); },
  herd: (d, t) => { for (const k of [0, 0.22]) tone(d, t + k, { from: 1_900, to: k ? 2_700 : 2_300, len: 0.18, vol: 0.045, attack: 0.03 }); notes(d, t + 0.45, [67, 72, 76, 79], 0.09, 0.09, 0.5); },
  wood: (d, t) => { for (const k of [0, 1, 2]) knock(d, t + k * 0.1, 260 + k * 45, 0.17); notes(d, t + 0.3, [74, 79], 0.07, 0.06, 0.25); },
  caw: (d, t) => { for (const k of [0, 1]) caw(d, t + k * 0.32, 0.075); },
  flutter: (d, t) => flutter(d, t, 0.13),
  crow: (d, t) => { caw(d, t, 0.08); flutter(d, t + 0.1, 0.13); notes(d, t + 0.3, [79, 86], 0.07, 0.07, 0.3); },
  thud: (d, t) => { tone(d, t, { from: about(170, 0.06), to: 85, len: 0.16, vol: 0.3 }); hiss(d, t, { len: 0.07, vol: 0.16, from: about(900, 0.2), q: 0.8 }); },
  forage: (d, t) => { rustle(d, t, 0.11); pop(d, t + 0.05, 380, 0.15); notes(d, t + 0.1, [79, 86], 0.06, 0.05, 0.25); },
  snack: (d, t) => { for (const k of [0, 1, 2]) { hiss(d, t + k * 0.17, { len: 0.06, vol: 0.13, from: about(1_700, 0.2), q: 1.2 }); knock(d, t + k * 0.17, about(300, 0.1), 0.07); } notes(d, t + 0.55, [72, 76, 79], 0.08, 0.08, 0.35); },
  giant: (d, t) => { for (let k = 0; k < 5; k++) tone(d, t + k * 0.05, { from: about(210, 0.25), to: 110, len: 0.08, vol: 0.13, type: 'sawtooth', soft: 800 }); tone(d, t + 0.24, { from: 130, to: 46, len: 0.35, vol: 0.32 }); splash(d, t + 0.26, 0.16, 0.25); notes(d, t + 0.5, [67, 72, 76, 79, 84], 0.08, 0.1, 0.5); },
  animal: (d, t) => { coin(d, t, 0.08); hiss(d, t + 0.1, { len: 0.2, vol: 0.05, from: 900, q: 0.7, attack: 0.05 }); },
  butcher: (d, t) => { knock(d, t, 240, 0.18); knock(d, t + 0.2, 240, 0.16); },
  breed: (d, t) => notes(d, t, [76, 79, 83, 88], 0.12, 0.08, 0.6),

  // water
  swing: (d, t) => hiss(d, t, { len: 0.38, vol: 0.24, from: 500, to: 2_600, q: 1.2, attack: 0.16 }),
  plop: (d, t) => { tone(d, t, { from: 320, to: 880, len: 0.1, vol: 0.16 }); splash(d, t + 0.02, 0.07, 0.2); },
  bite: () => {}, // heard as "dive"
  dive: (d, t) => { splash(d, t, 0.13, 0.25); notes(d, t + 0.02, [81, 88], 0.08, 0.13, 0.2); },
  strike: (d, t) => { splash(d, t, 0.24, 0.3); hiss(d, t, { len: 0.15, vol: 0.12, from: 1_200, to: 3_200, q: 1.5 }); },
  reel: (d, t) => { hiss(d, t, { len: 0.018, vol: 0.18, from: about(3_100), q: 4 }); tone(d, t, { from: about(900), len: 0.02, vol: 0.06, type: 'square', soft: 2_200 }); },
  tug: (d, t) => splash(d, t, 0.14, 0.18),
  escape: (d, t) => { splash(d, t, 0.13, 0.3); tone(d, t + 0.12, { from: 330, to: 196, len: 0.35, vol: 0.1, type: 'triangle', soft: 1_200 }); },
  land: (d, t) => { splash(d, t, 0.17, 0.45); notes(d, t + 0.12, [72, 76, 79, 84], 0.085, 0.12, 0.45); },
  trap: (d, t) => { splash(d, t, 0.225, 0.4); knock(d, t, 260, 0.15); },
  haul: (d, t) => { splash(d, t, 0.18, 0.5); notes(d, t + 0.2, [72, 79], 0.09, 0.09); },
  stock: (d, t) => { splash(d, t, 0.195, 0.3); splash(d, t + 0.17, 0.15, 0.25); },
  net: (d, t) => { splash(d, t, 0.16, 0.45); notes(d, t + 0.15, [76, 81], 0.08, 0.08, 0.3); },

  // work with tools
  water: (d, t) => { hiss(d, t, { len: 0.24, vol: 0.1, from: about(2_800, 0.2), to: 1_700, q: 1, attack: 0.04 }); for (let k = 0; k < 3; k++) tone(d, t + Math.random() * 0.2, { from: about(800, 0.3), to: 1_300, len: 0.04, vol: 0.04 }); },
  fill: (d, t) => { hiss(d, t, { len: 0.55, vol: 0.12, from: 700, to: 1_900, q: 1.2, attack: 0.08 }); for (let k = 0; k < 6; k++) tone(d, t + k * 0.08, { from: 340 + k * 70, to: 460 + k * 90, len: 0.07, vol: 0.07 }); },
  weed: (d, t) => { rustle(d, t, 0.13); earth(d, t + 0.04, 0.12); pop(d, t + 0.08, 330, 0.12); },
  clear: (d, t) => { earth(d, t, 0.26); knock(d, t, 150, 0.22); notes(d, t + 0.12, [67, 74], 0.07, 0.07, 0.25); },
  creak: (d, t) => { for (let k = 0; k < 5; k++) tone(d, t + k * 0.09, { from: about(240, 0.25), to: 160, len: 0.07, vol: 0.1, type: 'sawtooth', soft: 900 }); },
  timber: (d, t) => { tone(d, t, { from: 110, to: 42, len: 0.3, vol: 0.42 }); hiss(d, t, { len: 0.35, vol: 0.26, from: 700, to: 250, q: 0.6 }); for (let k = 0; k < 4; k++) hiss(d, t + 0.05 + k * 0.05, { len: 0.06, vol: 0.11, from: about(3_000, 0.3), q: 0.8 }); },
  fell: (d, t) => { for (const k of [0, 1]) { knock(d, t + k * 0.1, 300 - k * 40, 0.16); tone(d, t + k * 0.1, { from: 170, to: 120, len: 0.1, vol: 0.1 }); } notes(d, t + 0.2, [74, 79], 0.07, 0.06, 0.25); },
  replant: (d, t) => { earth(d, t, 0.2); pop(d, t + 0.1, 300, 0.13); notes(d, t + 0.18, [76, 83], 0.08, 0.05, 0.3); },
  pickaxe: (d, t) => { tone(d, t, { from: about(2_100), to: 1_500, len: 0.07, vol: 0.05, type: 'triangle' }); hiss(d, t, { len: 0.05, vol: 0.22, from: about(1_500, 0.2), q: 0.9 }); tone(d, t, { from: 190, to: 110, len: 0.07, vol: 0.14 }); },
  crack: (d, t) => { tone(d, t, { from: 150, to: 60, len: 0.22, vol: 0.34 }); for (let k = 0; k < 5; k++) hiss(d, t + k * 0.05, { len: 0.06, vol: 0.18 - k * 0.025, from: about(1_100, 0.35), q: 0.9 }); notes(d, t + 0.22, [67, 74], 0.07, 0.06, 0.25); },
  load: (d, t) => { for (const k of [0, 1, 2]) knock(d, t + k * 0.09, 240 + k * 30, 0.15); },
  rasp: (d, t) => { hiss(d, t, { len: 0.17, vol: 0.17, from: about(1_500, 0.1), to: about(2_300, 0.1), q: 1.4, attack: 0.04 }); tone(d, t, { from: about(190, 0.08), to: 230, len: 0.15, vol: 0.05, type: 'sawtooth', soft: 700, attack: 0.03 }); },
  made: (d, t) => wood(d, t),
  nail: (d, t) => { tone(d, t, { from: about(900), to: 620, len: 0.05, vol: 0.12, type: 'triangle' }); tone(d, t, { from: 210, to: 130, len: 0.07, vol: 0.18 }); hiss(d, t, { len: 0.025, vol: 0.2, from: 2_600, q: 1 }); },
  dull: (d, t) => { tone(d, t, { from: 420, to: 300, len: 0.1, vol: 0.12, type: 'triangle', soft: 900 }); hiss(d, t, { len: 0.03, vol: 0.12, from: 1_800, q: 1 }); },
  brush: (d, t) => hiss(d, t, { len: 0.16, vol: 0.08, from: about(2_400, 0.2), to: 3_200, q: 0.8, attack: 0.05 }),
  brick: (d, t) => { tone(d, t, { from: 170, to: 95, len: 0.12, vol: 0.24 }); hiss(d, t, { len: 0.09, vol: 0.18, from: 800, q: 0.7 }); },
  shingle: (d, t) => { knock(d, t, about(520, 0.1), 0.1); hiss(d, t, { len: 0.03, vol: 0.08, from: 2_200, q: 1 }); },
  hoist: (d, t) => { tone(d, t, { from: about(300, 0.1), to: 340, len: 0.05, vol: 0.06, type: 'sawtooth', soft: 800 }); hiss(d, t, { len: 0.02, vol: 0.08, from: about(2_600, 0.2), q: 3 }); },
  light: (d, t) => { hiss(d, t, { len: 0.12, vol: 0.1, from: 3_200, to: 5_500, q: 0.8, attack: 0.02 }); notes(d, t + 0.06, [79, 86, 91], 0.07, 0.08, 0.7); },
  craft: (d, t) => { knock(d, t, 260, 0.14); notes(d, t + 0.06, [72, 76, 79], 0.07, 0.1, 0.35); },
  crate: (d, t) => { tone(d, t, { from: about(220, 0.1), to: 150, len: 0.12, vol: 0.12, type: 'sawtooth', soft: 900 }); knock(d, t + 0.1, 240, 0.16); notes(d, t + 0.18, [67, 72, 76], 0.08, 0.1, 0.4); },

  // rock and fire
  spark: (d, t) => { tone(d, t, { from: about(2_400, 0.08), len: 0.16, vol: 0.05, type: 'triangle' }); tone(d, t + 0.03, { from: about(3_600, 0.08), len: 0.12, vol: 0.025 }); },
  find: (d, t) => { for (const [i, m] of [62, 69, 74, 77, 81].entries()) { tone(d, t + 0.1 + i * 0.11, { from: hertz(m), len: 0.9, vol: 0.08, type: 'triangle', soft: 2_600, attack: 0.01 }); tone(d, t + 0.1 + i * 0.11, { from: hertz(m + 12), len: 0.5, vol: 0.025 }); } },
  oil: (d, t) => { for (let k = 0; k < 4; k++) tone(d, t + k * 0.09, { from: 300 + k * 45, to: 210 + k * 40, len: 0.08, vol: 0.11 }); hiss(d, t + 0.4, { len: 0.2, vol: 0.09, from: 1_400, to: 3_600, q: 0.8, attack: 0.05 }); notes(d, t + 0.44, [74, 81], 0.08, 0.06, 0.5); },
  lift: (d, t) => { for (let k = 0; k < 7; k++) { hiss(d, t + k * 0.075, { len: 0.02, vol: 0.12, from: about(2_600, 0.2), q: 3 }); tone(d, t + k * 0.075, { from: 260 + k * 22, len: 0.05, vol: 0.06, type: 'sawtooth', soft: 900 }); } tone(d, t + 0.62, { from: 1_568, len: 1.1, vol: 0.1 }); tone(d, t + 0.62, { from: 1_568 * 2.76, len: 0.3, vol: 0.025 }); },
  dim: (d, t) => { for (const [i, m] of [69, 65, 62].entries()) tone(d, t + i * 0.16, { from: hertz(m), len: 0.5, vol: 0.08, type: 'triangle', soft: 1_400, attack: 0.02 }); },
  mould: (d, t) => { hiss(d, t, { len: 0.12, vol: 0.15, from: about(520, 0.2), to: 330, q: 1.4, attack: 0.02 }); tone(d, t + 0.03, { from: about(150, 0.1), to: 110, len: 0.1, vol: 0.12 }); },
  bellows: (d, t) => { hiss(d, t, { len: 0.4, vol: 0.17, from: 420, to: 1_100, q: 0.7, attack: 0.16 }); hiss(d, t + 0.1, { len: 0.35, vol: 0.05, from: 180, q: 0.6, attack: 0.12 }); },
  blow: (d, t) => { hiss(d, t, { len: 0.26, vol: 0.07, from: 1_900, to: 2_500, q: 1.6, attack: 0.08 }); tone(d, t, { from: about(310, 0.03), to: 350, len: 0.24, vol: 0.05, attack: 0.08 }); },
  clang: (d, t) => { for (const [f, vol, len] of [[1, 0.13, 0.5], [2.76, 0.055, 0.3], [5.4, 0.025, 0.14]]) tone(d, t, { from: 890 * about(f, 0.015), len, vol }); hiss(d, t, { len: 0.03, vol: 0.22, from: 3_200, q: 0.9 }); tone(d, t, { from: 200, to: 120, len: 0.07, vol: 0.18 }); },
  pour: (d, t) => { hiss(d, t, { len: 0.26, vol: 0.09, from: about(600, 0.15), to: 820, q: 1.1, attack: 0.05 }); tone(d, t + Math.random() * 0.1, { from: about(230, 0.2), to: 290, len: 0.09, vol: 0.07 }); },
  steam: (d, t) => { hiss(d, t, { len: 1.1, vol: 0.24, from: 5_200, to: 2_100, q: 0.5, attack: 0.03 }); for (let k = 0; k < 6; k++) tone(d, t + 0.06 + k * 0.11, { from: about(340, 0.3), to: 520, len: 0.07, vol: 0.05 }); },
  gear: (d, t) => { for (const k of [0, 1]) tone(d, t + k * 0.13, { from: 1_180, len: 0.35, vol: 0.09 }); notes(d, t + 0.28, [67, 72, 76, 79, 84], 0.085, 0.12, 0.7); },
};

const wood = (d: Desk, t: number): void => { knock(d, t, 420, 0.13); knock(d, t + 0.08, 520, 0.12); notes(d, t + 0.12, [79], 0, 0.05, 0.2); };
const metal = (d: Desk, t: number, f: number): void => { for (let k = 0; k < 3; k++) { tone(d, t + k * 0.06, { from: about(f, 0.06), len: 0.22, vol: 0.07, type: 'triangle' }); tone(d, t + k * 0.06, { from: about(f * 2.7, 0.06), len: 0.1, vol: 0.02 }); } };
const crumble = (d: Desk, t: number): void => { tone(d, t, { from: about(150, 0.1), to: 70, len: 0.14, vol: 0.24 }); for (let k = 0; k < 4; k++) hiss(d, t + k * 0.04, { len: 0.05, vol: 0.15 - k * 0.03, from: about(1_000, 0.35), q: 0.9 }); };
const ore = (list: readonly number[]): Effect => (d, t) => { crumble(d, t); notes(d, t + 0.08, list, 0.06, 0.055, 0.3); };
/** Things that sound different from the rest of their kind: what was done, and with what. */
export const SPECIAL: Record<string, Effect> = {
  'made:brick': (d, t) => { for (const k of [0, 1, 2]) { tone(d, t + k * 0.07, { from: about(210, 0.08), to: 130, len: 0.08, vol: 0.16 }); hiss(d, t + k * 0.07, { len: 0.04, vol: 0.1, from: 1_100, q: 0.9 }); } notes(d, t + 0.22, [76], 0, 0.05, 0.2); },
  'made:glass': (d, t) => { for (const [i, f] of [2_093, 2_637, 3_136].entries()) tone(d, t + i * 0.07, { from: f, len: 0.55, vol: 0.055 }); },
  'made:nails': (d, t) => metal(d, t, 2_100),
  'made:fittings': (d, t) => metal(d, t, 1_250),
  'made:gold-bar': (d, t) => { metal(d, t, 980); notes(d, t + 0.16, [76, 79, 84], 0.08, 0.08, 0.5); },
  'dig:stone': crumble, 'dig:fossil': crumble, 'dig:chest': (d, t) => { knock(d, t, 210, 0.2); knock(d, t + 0.07, 170, 0.16); },
  'dig:coal': ore([67]), 'dig:copper': ore([72, 76]), 'dig:iron': ore([74, 79]), 'dig:gold': ore([79, 83, 86]), 'dig:crystal': ore([84, 88, 91, 96]),
};

/** One thing after the other goes well, and the notes climb with it. */
export const climb = (d: Desk, t: number, n: number): void => notes(d, t, [[72, 74, 76, 79, 81, 84, 86, 88][Math.min(7, Math.max(0, n - 1))]], 0, 0.11, 0.4);

/** Animals talk while they eat, and now and then for no reason. Kept short and round, like everything else here. */
export const VOICES: Record<PenId, Effect> = {
  coop: (d, t) => {
    const n = 2 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) tone(d, t + k * 0.17, { from: about(560, 0.08), to: k === n - 1 ? 800 : 420, len: k === n - 1 ? 0.2 : 0.08, vol: 0.09, type: 'sawtooth', soft: 1_700, attack: 0.012 });
  },
  cowbarn: (d, t) => {
    tone(d, t, { from: about(135, 0.07), to: 175, len: 0.4, vol: 0.13, type: 'sawtooth', soft: 520, attack: 0.16 });
    tone(d, t + 0.28, { from: about(172, 0.05), to: 118, len: 1.0, vol: 0.15, type: 'sawtooth', soft: 620, attack: 0.14, shake: [5, 0.012] });
  },
  goatshed: (d, t) => tone(d, t, { from: about(420, 0.08), to: 350, len: 0.6, vol: 0.09, type: 'sawtooth', soft: 1_500, attack: 0.04, shake: [13, 0.07] }),
  fold: (d, t) => tone(d, t, { from: about(300, 0.1), to: 255, len: 0.75, vol: 0.11, type: 'sawtooth', soft: 1_100, attack: 0.05, shake: [10, 0.06] }),
  pigpen: (d, t) => {
    for (const k of [0, 1]) {
      hiss(d, t + k * 0.24, { len: 0.17, vol: 0.12, from: about(480, 0.15), q: 2.4, attack: 0.03 });
      tone(d, t + k * 0.24, { from: about(105, 0.1), to: 80, len: 0.17, vol: 0.12, type: 'sawtooth', soft: 420, attack: 0.03, shake: [28, 0.12] });
    }
  },
  hives: (d, t) => { for (const f of [205, 212]) tone(d, t, { from: about(f, 0.04), to: about(f, 0.06), len: 1.3, vol: 0.045, type: 'sawtooth', soft: 800, attack: 0.5, shake: [9, 0.03] }); },
};
