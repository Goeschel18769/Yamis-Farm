import { EFFECTS, VOICES } from '../../src/audio/effects';
import { FULL, START_VOLUMES, loudness, mixer } from '../../src/audio/sound';
import { hiss, tone, type Desk } from '../../src/audio/synth';

type Effect = (d: Desk, t: number) => void;
const about = (f: number, by = 0.06): number => f * (1 + (Math.random() * 2 - 1) * by);

/** Sounds the plan adds. The rest comes from the game itself. */
const NEW = {
  /** Metal on stone, and brighter on ore. */
  pick: (d, t) => { tone(d, t, { from: about(2_100), to: 1_500, len: 0.07, vol: 0.05, type: 'triangle' }); hiss(d, t, { len: 0.05, vol: 0.22, from: about(1_500, 0.2), q: 0.9 }); tone(d, t, { from: 190, to: 110, len: 0.07, vol: 0.14 }); },
  ore: (d, t) => { for (const [k, f] of [1_760, 2_640].entries()) tone(d, t + k * 0.05, { from: about(f, 0.02), len: 0.35, vol: 0.06 }); },
  creak: (d, t) => { for (let k = 0; k < 5; k++) tone(d, t + k * 0.09, { from: about(240, 0.25), to: 160, len: 0.07, vol: 0.09, type: 'sawtooth', soft: 900 }); },
  thud: (d, t) => { tone(d, t, { from: 110, to: 42, len: 0.3, vol: 0.42 }); hiss(d, t, { len: 0.35, vol: 0.28, from: 700, to: 250, q: 0.6 }); for (let k = 0; k < 4; k++) hiss(d, t + 0.05 + k * 0.05, { len: 0.06, vol: 0.12, from: about(3_000, 0.3), q: 0.8 }); },
  clang: (d, t) => { for (const [f, v] of [[1_180, 0.12], [2_960, 0.05], [4_420, 0.03]]) tone(d, t, { from: about(f, 0.015), len: 0.5, vol: v }); hiss(d, t, { len: 0.03, vol: 0.2, from: 4_000, q: 1 }); },
  dull: (d, t) => { tone(d, t, { from: 420, to: 300, len: 0.1, vol: 0.12, type: 'triangle', soft: 900 }); hiss(d, t, { len: 0.03, vol: 0.12, from: 1_800, q: 1 }); },
  bellows: (d, t) => hiss(d, t, { len: 0.5, vol: 0.13, from: 420, to: 900, q: 0.8, attack: 0.16 }),
  steam: (d, t) => hiss(d, t, { len: 1.1, vol: 0.24, from: 5_200, to: 2_200, q: 0.5, attack: 0.03 }),
  nail: (d, t) => { tone(d, t, { from: about(900), to: 620, len: 0.05, vol: 0.12, type: 'triangle' }); tone(d, t, { from: 210, to: 130, len: 0.07, vol: 0.18 }); hiss(d, t, { len: 0.025, vol: 0.2, from: 2_600, q: 1 }); },
  brush: (d, t) => hiss(d, t, { len: 0.16, vol: 0.07, from: about(2_400, 0.2), to: 3_200, q: 0.8, attack: 0.05 }),
  stone: (d, t) => { tone(d, t, { from: 170, to: 95, len: 0.12, vol: 0.24 }); hiss(d, t, { len: 0.09, vol: 0.18, from: 800, q: 0.7 }); },
  bark: (d, t) => { for (const k of [0, 1]) tone(d, t + k * 0.19, { from: about(330, 0.08), to: 190, len: 0.11, vol: 0.16, type: 'sawtooth', soft: 1_200, attack: 0.012 }); },
  pour: (d, t) => { hiss(d, t, { len: 0.2, vol: 0.07, from: about(2_800, 0.2), to: 1_700, q: 1, attack: 0.04 }); tone(d, t + Math.random() * 0.1, { from: about(800, 0.3), to: 1_300, len: 0.04, vol: 0.03 }); },
  baa: VOICES.fold, cluck: VOICES.coop,
} satisfies Record<string, Effect>;
export type SoundId = keyof typeof NEW | keyof typeof EFFECTS;

let ctx: AudioContext | undefined, out: AudioNode | undefined, on = true;
const last = new Map<string, number>();
const watchers = new Set<() => void>();
export const isLoud = (): boolean => on;
export const onLoud = (fn: () => void): void => { watchers.add(fn); };
export function toggleSound(): void {
  on = !on;
  for (const fn of watchers) fn();
}

/** Plays a sound. Browsers only allow it after the first click, so nothing is made before. */
export function sfx(id: SoundId, gap = 0.03): void {
  if (!on || !navigator.userActivation?.hasBeenActive) return;
  if (!ctx) {
    ctx = new AudioContext();
    const { master, bus } = mixer(ctx);
    master.gain.value = loudness(START_VOLUMES.all);
    bus.sounds.gain.value = loudness(START_VOLUMES.sounds) * FULL.sounds;
    out = bus.sounds;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  const t = ctx.currentTime;
  if (t - (last.get(id) ?? -1) < gap) return;
  last.set(id, t);
  (id in NEW ? NEW[id as keyof typeof NEW] : EFFECTS[id as keyof typeof EFFECTS])({ ctx, out: out! }, t + 0.005);
}
