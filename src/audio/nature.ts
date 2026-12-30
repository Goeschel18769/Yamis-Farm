import type { Season } from '../core/seasons';
import type { PenId } from '../core/animals';
import type { WaterId } from '../core/fish';
import { VOICES } from './effects';
import { hiss, noiseOf, tone, type Desk } from './synth';

/** Where the player listens. */
export type Spot = 'farm' | 'field' | 'glass' | 'kitchen' | 'tanks' | 'woods' | 'kiln' | 'forge' | 'mine' | WaterId | PenId;
export interface Scene {
  spot: Spot;
  hour: number;
  season: Season;
  /** How many animals stand in the pen that is open. */
  herd: number;
}

const between = (a: number, b: number): number => a + Math.random() * (b - a);

/** One bird says something. Four kinds take turns. */
function bird(d: Desk, t: number): void {
  const vol = between(0.03, 0.09), base = between(2_300, 3_600), kind = Math.floor(Math.random() * 4), n = 2 + Math.floor(Math.random() * 4);
  for (let k = 0; k < n; k++) {
    if (kind === 0) tone(d, t + k * 0.16, { from: base, to: base * 1.35, len: 0.09, vol, attack: 0.02 });
    else if (kind === 1) tone(d, t + k * 0.11, { from: base * 1.3, to: base * 0.95, len: 0.07, vol, attack: 0.015 });
    else if (kind === 2) tone(d, t + k * 0.3, { from: k % 2 ? base * 0.8 : base, len: 0.22, vol, attack: 0.04 });
    else tone(d, t + k * 0.07, { from: base * (1.1 + (k % 2) * 0.12), len: 0.05, vol: vol * 0.8, attack: 0.012 });
  }
}
function cricket(d: Desk, t: number): void {
  const f = between(3_900, 4_700), vol = between(0.012, 0.03), n = 3 + Math.floor(Math.random() * 4);
  for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) tone(d, t + k * 0.42 + i * 0.045, { from: f, len: 0.035, vol, attack: 0.01 });
}
function owl(d: Desk, t: number): void {
  for (const [at, len] of [[0, 0.35], [0.7, 0.18], [0.95, 0.6]]) tone(d, t + at, { from: 370, to: 340, len, vol: 0.06, attack: 0.08, shake: [6, 0.01] });
}
function woodpecker(d: Desk, t: number): void {
  const n = 9 + Math.floor(Math.random() * 7), f = between(620, 760), vol = between(0.03, 0.07);
  for (let k = 0; k < n; k++) tone(d, t + k * 0.052, { from: f, to: f * 0.8, len: 0.03, vol: vol * (1 - (k / n) * 0.6), type: 'triangle', attack: 0.002 });
}
function frog(d: Desk, t: number): void {
  const f = between(180, 260), n = 2 + Math.floor(Math.random() * 3);
  for (let k = 0; k < n; k++) tone(d, t + k * 0.3, { from: f, to: f * 1.25, len: 0.16, vol: 0.06, type: 'sawtooth', soft: 900, attack: 0.02, shake: [32, 0.12] });
}
function gull(d: Desk, t: number): void {
  const n = 2 + Math.floor(Math.random() * 3);
  for (let k = 0; k < n; k++) tone(d, t + k * 0.36, { from: between(1_250, 1_400), to: 820, len: 0.3, vol: 0.035, type: 'triangle', attack: 0.05 });
}
const drip = (d: Desk, t: number): void => tone(d, t, { from: between(500, 900), to: 1_600, len: 0.06, vol: 0.04 });
/** Somewhere in the dark a few stones come loose. */
function pebbles(d: Desk, t: number): void {
  const n = 3 + Math.floor(Math.random() * 4);
  for (let k = 0; k < n; k++) hiss(d, t + k * between(0.06, 0.14), { len: 0.03, vol: between(0.01, 0.035), from: between(900, 1_900), q: 1.6 });
}
const crackle = (d: Desk, t: number): void => hiss(d, t, { len: 0.02, vol: between(0.02, 0.09), from: between(1_500, 4_500), q: 2 });
const bubble = (d: Desk, t: number): void => tone(d, t, { from: between(180, 320), to: between(400, 600), len: 0.09, vol: 0.04 });
function wave(d: Desk, t: number): void {
  hiss(d, t, { len: 6, vol: 0.09, from: 900, to: 380, q: 0.4, attack: 2.4 });
}

/** One steady noise: wind, or flowing water. */
class Bed {
  private gain: GainNode;
  private filter: BiquadFilterNode;
  constructor({ ctx, out }: Desk, type: BiquadFilterType, freq: number, q: number, sway: number, rate: number) {
    const src = ctx.createBufferSource(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    src.buffer = noiseOf(ctx);
    src.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = type;
    this.filter.frequency.value = freq;
    this.filter.Q.value = q;
    lfo.frequency.value = rate;
    depth.gain.value = freq * sway;
    lfo.connect(depth).connect(this.filter.frequency);
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    src.connect(this.filter).connect(this.gain).connect(out);
    src.start();
    lfo.start();
  }
  set(vol: number, ctx: BaseAudioContext): void {
    this.gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.8);
  }
}

/** Birds by day, crickets by night, wind and water. */
export class Nature {
  private wind: Bed;
  private stream: Bed;
  private due: Record<string, number> = {};

  constructor(private desk: Desk) {
    this.wind = new Bed(desk, 'lowpass', 420, 0.6, 0.45, 0.07);
    this.stream = new Bed(desk, 'bandpass', 1_100, 0.5, 0.2, 0.23);
  }

  /** Lets something happen again and again, after a random time in seconds. */
  private now(name: string, min: number, max: number, on: boolean, play: (d: Desk, t: number) => void): void {
    const { ctx } = this.desk, t = ctx.currentTime;
    if (!on) { delete this.due[name]; return; }
    this.due[name] ??= t + between(0.2, max);
    if (this.due[name] > t) return;
    play(this.desk, t + 0.02);
    this.due[name] = t + between(min, max);
  }

  tick({ spot, hour, season, herd }: Scene): void {
    const { ctx } = this.desk, inside = spot === 'kitchen' || spot === 'glass' || spot === 'forge', below = spot === 'mine' || spot === 'cave';
    const day = hour > 5.5 && hour < 19.5, dawn = hour > 5 && hour < 9, night = hour < 5 || hour > 20.5, cold = season === 3;
    this.wind.set(below ? 0.02 : [0.05, 0.035, 0.09, 0.13][season] * (inside ? 0.3 : spot === 'woods' ? 1.6 : 1), ctx);
    this.stream.set(spot === 'river' ? 0.11 : spot === 'pond' || spot === 'tanks' || spot === 'cave' ? 0.018 : spot === 'sea' ? 0.03 : 0, ctx);
    const air = spot !== 'kitchen' && spot !== 'forge' && !below;
    this.now('bird', dawn ? 1.2 : 3, dawn ? 4 : cold ? 30 : 11, air && day && spot !== 'sea', bird);
    this.now('bird2', 4, 16, air && day && !cold && spot !== 'sea', bird);
    this.now('bird3', 1.5, 7, spot === 'woods' && day && !cold, bird);
    this.now('pecker', 9, 28, spot === 'woods' && day, woodpecker);
    this.now('cricket', 1.6, 4, air && night && !cold, cricket);
    this.now('cricket2', 2.4, 6, air && night && season === 1, cricket);
    this.now('owl', 25, 70, air && night && season >= 2, owl);
    this.now('frog', 3, 9, spot === 'pond' && !day && season < 2, frog);
    this.now('drip', 1.5, 6, spot === 'pond' || spot === 'tanks' || spot === 'glass' || below, drip);
    this.now('drip2', 0.8, 4, spot === 'cave', drip);
    this.now('pebbles', 8, 26, below, pebbles);
    this.now('wave', 4.5, 7, spot === 'sea', wave);
    this.now('gull', 9, 28, spot === 'sea' && day, gull);
    this.now('fire', 0.12, 0.9, spot === 'kitchen' || spot === 'kiln' || spot === 'forge', crackle);
    this.now('pot', 0.3, 1.4, spot === 'kitchen', bubble);
    const voice = spot in VOICES ? VOICES[spot as PenId] : undefined;
    this.now('herd', 7, 20, !!voice && herd > 0, voice ?? (() => {}));
  }
}
