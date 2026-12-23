import type { Season } from '../core/seasons';
import { SONGS, arrange, type Note, type Voice } from './songs';
import { hertz, hiss, tone, type Desk } from './synth';

/** How loud every instrument is next to the others. */
const LEVEL: Record<Voice, number> = { keys: 0.2, pluck: 0.2, flute: 0.13, bell: 0.11, reed: 0.075, pad: 0.022, bass: 0.24, shaker: 0.03 };

/** Plays one note. Every instrument is made of a few plain waves. */
export function sound(d: Desk, t: number, n: Note): void {
  const f = hertz(n.midi), v = LEVEL[n.voice] * n.vol;
  switch (n.voice) {
    case 'keys': // a soft electric piano
      tone(d, t, { from: f, len: Math.max(0.9, n.len * 1.6), vol: v, attack: 0.008 });
      tone(d, t, { from: f * 2, len: 0.5, vol: v * 0.22, attack: 0.004 });
      tone(d, t, { from: f * 5, len: 0.09, vol: v * 0.07 });
      break;
    case 'pluck': // a string
      tone(d, t, { from: f, len: Math.max(0.6, n.len * 1.3), vol: v, type: 'triangle', soft: Math.min(4_000, f * 4), attack: 0.003 });
      tone(d, t, { from: f * 2, len: 0.22, vol: v * 0.2, attack: 0.003 });
      break;
    case 'flute':
      sing(d, t, n.len, f, v, 'sine', [5, 0.006], 0.06);
      sing(d, t, n.len, f * 2, v * 0.12, 'sine', [5, 0.006], 0.08);
      hiss(d, t, { len: 0.12, vol: v * 0.12, from: f * 2, q: 2, attack: 0.03 });
      break;
    case 'bell': // a music box
      tone(d, t, { from: f, len: 1.9, vol: v, attack: 0.003 });
      tone(d, t, { from: f * 3.01, len: 0.7, vol: v * 0.2, attack: 0.002 });
      tone(d, t, { from: f * 6.2, len: 0.16, vol: v * 0.08, attack: 0.002 });
      break;
    case 'reed': // a small accordion
      sing(d, t, n.len, f * 0.998, v, 'sawtooth', undefined, 0.05, 1_500);
      sing(d, t, n.len, f * 1.003, v * 0.8, 'sawtooth', undefined, 0.05, 1_500);
      break;
    case 'pad':
      sing(d, t, n.len * 1.1, f * 0.997, v, 'triangle', undefined, 0.5, 1_100);
      sing(d, t, n.len * 1.1, f * 1.003, v, 'triangle', undefined, 0.5, 1_100);
      break;
    case 'bass':
      tone(d, t, { from: f, len: Math.max(0.5, n.len * 1.1), vol: v, type: 'triangle', soft: 420, attack: 0.012 });
      tone(d, t, { from: f * 2, len: 0.4, vol: v * 0.25, attack: 0.01 });
      break;
    case 'shaker':
      hiss(d, t, { len: 0.06, vol: v, from: 6_500, type: 'highpass', attack: 0.015 });
  }
}

/** A tone that is held, not struck. */
function sing({ ctx, out }: Desk, t: number, len: number, f: number, vol: number, type: OscillatorType, shake: [number, number] | undefined, attack: number, soft?: number): void {
  const osc = ctx.createOscillator(), amp = ctx.createGain(), end = t + len;
  osc.type = type;
  osc.frequency.value = f;
  if (shake) {
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = shake[0];
    // Long notes start straight and begin to tremble later.
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * shake[1], t + 0.5);
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(end + 0.3);
  }
  const up = Math.min(attack, len * 0.5);
  amp.gain.value = 0;
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(vol, t + up);
  amp.gain.setValueAtTime(vol, Math.max(t + up, end - 0.06));
  amp.gain.linearRampToValueAtTime(0, end + 0.22);
  let from: AudioNode = osc;
  if (soft) {
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = soft;
    osc.connect(low);
    from = low;
  }
  from.connect(amp).connect(out);
  osc.start(t);
  osc.stop(end + 0.3);
}

/** Seconds of quiet between two songs, where only nature is heard. */
const PAUSE = 9;
/** Notes are handed over this long before they sound. A tab in the background only wakes up once a second. */
const AHEAD = 1.6;

/** Plays the songs of a season one after the other. */
export class Player {
  private notes: Note[] = [];
  private next = 0;
  private start = 0;
  private end = 0;
  private turn = 0;
  private season: Season | undefined;
  private gain: GainNode | undefined;
  /** What is playing. */
  title = '';

  constructor(private desk: Desk) {}

  /** Call it a few times a second. */
  tick(season: Season, night: boolean): void {
    const { ctx } = this.desk, now = ctx.currentTime;
    if (season !== this.season) {
      // A new season has its own songs: the old one fades away.
      this.season = season;
      this.begin(now + (this.title ? 2 : 0.4), night);
    } else if (now > this.end) this.begin(now + PAUSE, night);
    // After a long sleep there is no point in catching up.
    if (now - this.start > (this.notes[this.next]?.t ?? Infinity) + 2) return this.begin(now + 0.5, night);
    while (this.next < this.notes.length && this.start + this.notes[this.next].t < now + AHEAD) {
      const n = this.notes[this.next++];
      // Nobody plays like a clock.
      sound({ ctx, out: this.gain! }, Math.max(now, this.start + n.t + Math.random() * 0.012), { ...n, vol: n.vol * (0.9 + Math.random() * 0.2) });
    }
  }

  private fade(): void {
    const { ctx } = this.desk, old = this.gain;
    if (!old) return;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
    setTimeout(() => old.disconnect(), 5_000);
  }

  private begin(at: number, night: boolean): void {
    const list = SONGS.filter((s) => s.season === this.season), song = list[this.turn++ % list.length];
    const { notes, length } = arrange(song, night);
    this.fade();
    this.gain = this.desk.ctx.createGain();
    this.gain.connect(this.desk.out);
    this.notes = notes;
    this.next = 0;
    this.start = at;
    this.end = at + length;
    this.title = song.name;
  }
}
