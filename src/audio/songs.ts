import type { Season } from '../core/seasons';

/** What plays a note. */
export type Voice = 'keys' | 'pluck' | 'flute' | 'bell' | 'reed' | 'pad' | 'bass' | 'shaker';

export interface Song {
  name: string;
  season: Season;
  /** Quarter notes a minute, and how many fit in a bar. */
  tempo: number;
  beats: 3 | 4;
  /** Two parts of eight bars. One chord a bar, or two with a comma. */
  chords: readonly [string, string];
  /** "E5.3" is an E held for three eighths, "-.2" a rest of two. */
  tune: readonly [string, string];
  /** Who plays the tune in the four rounds, and who the chords. */
  lead: readonly [Voice, Voice, Voice, Voice];
  comp: 'keys' | 'pluck' | 'bell';
  shaker?: true;
}

export const SONGS: readonly Song[] = [
  {
    name: 'First Green', season: 0, tempo: 92, beats: 4, lead: ['flute', 'keys', 'flute', 'flute'], comp: 'pluck', shaker: true,
    chords: ['C|G|Am|F|C|F|Dm,G|C', 'F|G|Em|Am|F|C|Dm|G'],
    tune: [
      'G4.2 C5.2 E5.3 D5.1 | D5.2 B4.2 G4.4 | A4.2 C5.2 E5.3 D5.1 | C5.2 A4.2 F4.4 | G4.2 C5.2 E5.2 G5.2 | A5.3 G5.1 F5.2 E5.2 | D5.2 F5.2 D5.2 B4.2 | C5.6 -.2',
      'A5.3 G5.1 F5.2 A5.2 | G5.3 F5.1 D5.4 | G5.3 F5.1 E5.2 G5.2 | E5.3 D5.1 C5.4 | F5.2 E5.2 D5.2 C5.2 | E5.4 G4.4 | A4.2 D5.2 F5.2 E5.2 | D5.6 -.2',
    ],
  },
  {
    name: 'Blossom Rain', season: 0, tempo: 104, beats: 3, lead: ['keys', 'flute', 'keys', 'bell'], comp: 'pluck',
    chords: ['G|D|Em|C|G|Em|Am|D', 'C|D|Bm|Em|C|G|Am|D'],
    tune: [
      'B4.2 D5.2 G5.2 | F#5.4 E5.1 D5.1 | E5.2 G5.2 B5.2 | G5.3 A5.1 E5.2 | D5.2 B4.2 D5.2 | E5.4 B4.2 | C5.2 E5.2 D5.1 C5.1 | A4.5 -.1',
      'E5.2 G5.2 C6.2 | A5.2 F#5.2 D5.2 | D5.2 F#5.2 B5.2 | G5.4 E5.2 | E5.2 D5.1 C5.1 E5.2 | D5.2 G5.2 B4.2 | C5.2 B4.1 A4.1 C5.2 | D5.5 -.1',
    ],
  },
  {
    name: 'Long Days', season: 1, tempo: 98, beats: 4, lead: ['pluck', 'flute', 'pluck', 'flute'], comp: 'keys', shaker: true,
    chords: ['F|Bb|F|C|Dm|Bb|C|F', 'Bb|C|Am|Dm|Gm|C|Bb|C'],
    tune: [
      'C5.1 D5.1 F5.2 A5.2 F5.2 | F5.1 G5.1 F5.2 D5.4 | C5.1 D5.1 F5.2 A5.2 C6.2 | G5.6 -.2 | A5.2 A5.1 G5.1 F5.2 D5.2 | F5.2 F5.1 D5.1 Bb4.4 | C5.2 E5.2 G5.2 E5.2 | F5.6 -.2',
      'D5.2 F5.2 Bb5.3 A5.1 | G5.2 E5.2 C5.4 | C5.2 E5.2 A5.3 G5.1 | F5.2 D5.2 A4.4 | Bb4.2 D5.2 G5.3 F5.1 | E5.2 C5.2 G4.4 | D5.2 C5.1 D5.1 F5.2 D5.2 | E5.2 G5.2 C5.2 -.2',
    ],
  },
  {
    name: 'Cold Lemonade', season: 1, tempo: 84, beats: 4, lead: ['keys', 'pluck', 'flute', 'keys'], comp: 'pluck', shaker: true,
    chords: ['Dmaj7|Bm7|Em7|A7|Dmaj7|G|Em7|A7', 'G|A|F#m|Bm|Em|A|D|D'],
    tune: [
      'F#5.3 E5.1 D5.2 A4.2 | D5.3 C#5.1 B4.4 | G5.3 F#5.1 E5.2 B4.2 | C#5.3 E5.1 A4.4 | A5.3 F#5.1 D5.2 F#5.2 | B5.2 A5.2 G5.4 | E5.2 G5.2 F#5.1 E5.1 D5.2 | E5.6 -.2',
      'D5.2 G5.2 B5.4 | A5.2 E5.2 C#5.4 | C#5.2 F#5.2 A5.4 | F#5.2 D5.2 B4.4 | E5.1 F#5.1 G5.2 B5.2 G5.2 | E5.1 F#5.1 E5.2 C#5.2 A4.2 | D5.2 F#5.2 A5.4 | F#5.2 E5.2 D5.2 -.2',
    ],
  },
  {
    name: 'Falling Leaves', season: 2, tempo: 94, beats: 3, lead: ['reed', 'keys', 'reed', 'flute'], comp: 'pluck',
    chords: ['Am|G|F|C|Dm|Am|E|Am', 'F|G|C|Am|Dm|Am|E|E'],
    tune: [
      'E5.2 A4.2 C5.2 | D5.3 C5.1 B4.2 | C5.2 A4.2 F4.2 | G4.4 C5.2 | F5.2 E5.1 D5.1 A4.2 | E5.2 C5.2 A4.2 | B4.2 C5.1 B4.1 G#4.2 | A4.5 -.1',
      'A4.2 C5.2 F5.2 | G5.3 F5.1 D5.2 | E5.2 G5.2 C5.2 | E5.3 D5.1 C5.2 | D5.2 F5.2 A5.2 | A5.1 G5.1 E5.2 C5.2 | B4.2 E5.2 D5.1 C5.1 | B4.5 -.1',
    ],
  },
  {
    name: 'Harvest Home', season: 2, tempo: 100, beats: 4, lead: ['pluck', 'reed', 'flute', 'reed'], comp: 'pluck', shaker: true,
    chords: ['G|C|G|D|G|C|D|G', 'Em|C|G|D|Em|C|Am|D'],
    tune: [
      'G4.1 A4.1 B4.2 D5.2 B4.2 | C5.2 E5.2 D5.1 C5.1 A4.2 | B4.1 C5.1 D5.2 G5.2 D5.2 | A4.2 D5.2 F#5.2 E5.1 D5.1 | G5.2 D5.2 B4.2 D5.2 | E5.1 D5.1 C5.2 G4.4 | A4.1 B4.1 C5.2 A4.2 F#4.2 | G4.6 -.2',
      'E5.2 G5.2 B5.2 G5.2 | E5.3 D5.1 C5.4 | D5.2 G5.2 B5.2 G5.2 | A5.6 -.2 | B5.2 G5.2 E5.2 G5.2 | G5.2 E5.2 C5.4 | C5.2 D5.1 E5.1 A5.2 G5.2 | F#5.2 E5.2 D5.2 -.2',
    ],
  },
  {
    name: 'Snow on the Roof', season: 3, tempo: 72, beats: 4, lead: ['bell', 'keys', 'flute', 'bell'], comp: 'keys',
    chords: ['D|A|Bm|F#m|G|D|Em|A', 'Bm|G|D|A|Bm|G|Em|A'],
    tune: [
      'A5.2 F#5.2 D5.2 F#5.2 | E5.2 C#5.2 A4.4 | D5.2 F#5.2 B5.2 F#5.2 | A5.4 C#5.4 | B4.2 D5.2 G5.2 D5.2 | F#5.2 D5.2 A4.4 | G4.2 B4.2 E5.2 G5.2 | E5.6 -.2',
      'F#5.4 B5.4 | B5.2 A5.1 G5.1 D5.4 | F#5.4 A5.4 | E5.6 -.2 | F#5.4 D5.4 | G5.2 F#5.1 E5.1 D5.4 | E5.2 G5.2 B5.2 G5.2 | A5.6 -.2',
    ],
  },
  {
    name: 'By the Stove', season: 3, tempo: 82, beats: 3, lead: ['keys', 'reed', 'bell', 'keys'], comp: 'bell',
    chords: ['F|Dm|Bb|C|F|Dm|Gm|C', 'Bb|F|Gm|Dm|Bb|F|Gm|C'],
    tune: [
      'C5.2 F5.2 A5.2 | A5.3 G5.1 F5.2 | D5.2 F5.2 Bb5.2 | G5.5 -.1 | A5.2 F5.2 C5.2 | D5.2 F5.2 A4.2 | Bb4.2 D5.2 G5.2 | E5.5 -.1',
      'F5.4 D5.2 | C5.4 A4.2 | Bb4.2 C5.1 D5.1 G4.2 | A4.5 -.1 | D5.2 F5.2 D5.2 | C5.2 F5.2 A5.2 | G5.2 F5.1 D5.1 Bb4.2 | C5.5 -.1',
    ],
  },
];

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KINDS: Record<string, readonly number[]> = { '': [0, 4, 7], m: [0, 3, 7], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 7: [0, 4, 7, 10] };
const sharp = (s: string): number => (s === '#' ? 1 : s === 'b' ? -1 : 0);

/** The pitch classes of a chord, root first. */
export function chordOf(name: string): number[] {
  const [, root, sign, kind] = /^([A-G])([#b]?)(.*)$/.exec(name)!;
  return KINDS[kind].map((k) => (STEPS[root] + sharp(sign) + k + 12) % 12);
}
export function midiOf(name: string): number {
  const [, step, sign, octave] = /^([A-G])([#b]?)(\d)$/.exec(name)!;
  return STEPS[step] + sharp(sign) + (+octave + 1) * 12;
}

/** Bars of a tune: pitch and length in eighths, undefined for a rest. */
export const barsOf = (tune: string): { midi?: number; len: number }[][] => tune.split('|').map((bar) => bar.trim().split(' ').map((k) => {
  const [name, len] = k.split('.');
  return name === '-' ? { len: +len } : { midi: midiOf(name), len: +len };
}));

export interface Note {
  /** Seconds from the start of the song. */
  t: number;
  len: number;
  midi: number;
  /** From 0 to 1. */
  vol: number;
  voice: Voice;
}

/** Closest pitch at or above a floor. */
const above = (pc: number, floor: number): number => floor + ((((pc - floor) % 12) + 12) % 12);

/**
 * Writes a song out: two bars to begin, the first part twice, the second part, the first once more, and an end.
 * At night it is slower and thinner.
 */
export function arrange(song: Song, night = false): { notes: Note[]; length: number } {
  const eighth = 30 / (song.tempo * (night ? 0.88 : 1)), bar = song.beats * 2;
  const notes: Note[] = [];
  const add = (at: number, len: number, midi: number, vol: number, voice: Voice): void => { notes.push({ t: at * eighth, len: len * eighth, midi, vol, voice }); };
  const chords = song.chords.map((part) => part.split('|').map((k) => k.split(',').map(chordOf)));
  const tunes = song.tune.map(barsOf);

  /** Bass, chords and a soft carpet below. */
  const ground = (at: number, list: number[][], round: number, last = false): void => {
    list.forEach((chord, half) => {
      const span = bar / list.length, from = at + half * span, root = above(chord[0], 36);
      if (last) {
        add(from, bar * 2, root, 0.6, 'bass');
        chord.forEach((pc, i) => add(from + i * 0.35, bar * 2, above(pc, 57), 0.5, song.comp));
        return;
      }
      add(from, span * 0.9, root, 0.6, 'bass');
      if (round > 0 && song.beats === 4 && list.length === 1 && !night) add(from + 5, 2.5, above(chord[2], 36), 0.36, 'bass');
      if (round !== 0) for (const pc of chord) add(from, span, above(pc, 55), round === 3 ? 0.5 : 0.36, 'pad');
      // Broken chords, up and down again.
      const up = chord.map((pc) => above(pc, 57)).sort((a, b) => a - b), steps = [up[0], up[1], up[2], up[1] + 12, up[2], up[1]];
      for (let k = 0; k < span; k++) {
        if (night && k % 2) continue;
        if (song.beats === 3 && k === 0) continue;
        add(from + k, 2.4, steps[(k + (list.length > 1 ? 0 : 0)) % steps.length], k % 2 ? 0.26 : 0.36, song.comp);
      }
      if (song.shaker && !night && round > 1) for (let k = 0; k < span; k++) add(from + k, 0.4, 0, k % 4 === 2 ? 0.5 : 0.22, 'shaker');
    });
  };

  let at = 0;
  for (const c of [chords[0][0], chords[0][0]]) {
    ground(at, c, 0);
    at += bar;
  }
  [0, 0, 1, 0].forEach((part, round) => {
    tunes[part].forEach((list, b) => {
      const chord = chords[part][b];
      ground(at, chord, round + 1);
      let k = 0;
      for (const n of list) {
        if (n.midi !== undefined) {
          const voice = night && song.lead[round] !== 'bell' ? 'keys' : song.lead[round];
          add(at + k, n.len, n.midi, 0.72 + (k === 0 ? 0.1 : 0), voice);
          // The second and the last round have a second voice below, on a note of the chord.
          if ((round === 1 || round === 3) && n.len >= 2 && !night) {
            const now = chord[chord.length > 1 && k >= bar / 2 ? 1 : 0];
            const low = now.map((pc) => above(pc, n.midi! - 14)).filter((m) => n.midi! - m >= 3 && n.midi! - m <= 10).sort((a, c) => c - a)[0];
            if (low) add(at + k, n.len, low, 0.4, voice);
          }
        }
        k += n.len;
      }
      at += bar;
    });
  });
  const home = chords[0][0][0];
  ground(at, [home], 0, true);
  add(at, bar * 1.5, above(home[0], 72), 0.6, night ? 'keys' : song.lead[3]);
  at += bar * 2;
  return { notes: notes.sort((a, b) => a.t - b.t), length: at * eighth + 2 };
}
