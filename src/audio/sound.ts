import type { PenId } from '../core/animals';
import type { Act } from '../core/game';
import { EFFECTS, SPECIAL, VOICES, climb, type EffectId } from './effects';
import { Player } from './music';
import { Nature, type Scene } from './nature';
import { room, type Desk } from './synth';

export type Channel = 'all' | 'music' | 'sounds' | 'nature';
export interface Volumes extends Record<Channel, number> {
  mute: boolean;
  /** Goes on while another tab is open. */
  back: boolean;
}
/** From 0 to 100. The music is on from the start, but soft. */
export const START_VOLUMES: Volumes = { all: 80, music: 50, sounds: 70, nature: 60, mute: false, back: false };
/** What a slider at 100 means for each channel. */
export const FULL: Record<Exclude<Channel, 'all'>, number> = { music: 2.8, sounds: 3, nature: 2.6 };
/** Ears do not hear in straight lines, so the slider does not work in one. */
export const loudness = (v: number): number => (v / 100) ** 2;

const KEY = 'yamis-farm.sound';

/** Reads the sliders. Anything odd falls back to the start. */
export function readVolumes(text: string | null): Volumes {
  const v = { ...START_VOLUMES };
  try {
    const raw = JSON.parse(text ?? '{}') as Record<string, unknown>;
    for (const k of ['all', 'music', 'sounds', 'nature'] as const) if (typeof raw[k] === 'number' && raw[k] >= 0 && raw[k] <= 100) v[k] = Math.round(raw[k]);
    for (const k of ['mute', 'back'] as const) if (typeof raw[k] === 'boolean') v[k] = raw[k];
  } catch { /* keep the start */ }
  return v;
}

const stored = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };

/** All that can be heard. A browser only allows sound after the first click, so everything waits for that. */
export class Sound {
  readonly volumes = readVolumes(stored());
  private ctx: AudioContext | undefined;
  private master!: GainNode;
  private bus!: Record<Exclude<Channel, 'all'>, GainNode>;
  private player!: Player;
  private nature!: Nature;
  private last = new Map<string, number>();
  private stopped = false;

  /** `scene` tells where the player is and what time it is there. */
  constructor(private scene: () => Scene) {
    const wake = (): void => this.wake();
    // iPhones only allow sound once a finger is lifted.
    for (const e of ['pointerdown', 'keydown', 'click', 'touchend'] as const) window.addEventListener(e, wake, { capture: true });
    document.addEventListener('visibilitychange', () => this.check());
    window.setInterval(() => this.tick(), 250);
  }

  /** What is playing, for the sound page. */
  get title(): string {
    return this.ctx && !this.silent && this.volumes.music ? this.player.title : '';
  }

  private get silent(): boolean {
    return this.stopped || this.volumes.mute || (document.hidden && !this.volumes.back);
  }

  private wake(): void {
    if (this.stopped || typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      const desks = mixer(this.ctx);
      this.master = desks.master;
      this.bus = desks.bus;
      this.player = new Player({ ctx: this.ctx, out: this.bus.music });
      this.nature = new Nature({ ctx: this.ctx, out: this.bus.nature });
      this.apply();
    }
    this.check();
  }

  /** Lets the browser rest while nothing is to be heard. */
  private check(): void {
    if (!this.ctx) return;
    if (this.silent) void this.ctx.suspend();
    else if (this.ctx.state !== 'running') void this.ctx.resume();
  }

  private apply(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(loudness(this.volumes.all), t, 0.02);
    for (const k of ['music', 'sounds', 'nature'] as const) this.bus[k].gain.setTargetAtTime(loudness(this.volumes[k]) * FULL[k], t, 0.02);
  }

  private tick(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.silent) return;
    const scene = this.scene();
    // A slider at zero still lets the song go on, so it is there again when the music comes back.
    this.player.tick(scene.season, scene.hour < 5 || scene.hour > 20.5);
    this.nature.tick(scene);
  }

  set(change: Partial<Volumes>): void {
    Object.assign(this.volumes, change);
    try { localStorage.setItem(KEY, JSON.stringify(this.volumes)); } catch { /* it works for this visit */ }
    this.apply();
    this.check();
  }

  /** `gap` is the shortest time in seconds between two of the same kind. */
  play(id: EffectId, gap = 0.045): void {
    this.make(id, gap, (d, t) => EFFECTS[id](d, t));
  }

  /** One more thing went well, `n` so far. */
  climb(n: number): void {
    this.make('climb', 0.02, (d, t) => climb(d, t, n));
  }

  /** An animal says something. */
  voice(id: PenId): void {
    this.make(`voice-${id}`, 0.4, VOICES[id]);
  }

  /** Something was done on the farm. */
  did(act: Act, id?: string): void {
    const own = `${act}:${id}`;
    if (own in SPECIAL) this.make(own, 0.045, SPECIAL[own]);
    else this.play(act);
    if (act === 'feed' || act === 'animal' || act === 'breed') {
      if (id && id in VOICES) window.setTimeout(() => this.voice(id as PenId), 380);
    }
  }

  private make(key: string, gap: number, play: (d: Desk, t: number) => void): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.silent || !this.volumes.sounds || !this.volumes.all) return;
    const t = this.ctx.currentTime;
    if (t - (this.last.get(key) ?? -9) < gap) return;
    this.last.set(key, t);
    play({ ctx: this.ctx, out: this.bus.sounds }, t + 0.005);
  }

  /** For good, when another tab took over. */
  stop(): void {
    this.stopped = true;
    this.check();
  }
}

/** Three channels into one, with a little echo and a limiter at the end so nothing ever cracks. */
export function mixer(ctx: BaseAudioContext): { master: GainNode; bus: Record<Exclude<Channel, 'all'>, GainNode> } {
  const master = ctx.createGain(), limit = ctx.createDynamicsCompressor(), echo = room(ctx, 1.9), wet = ctx.createGain();
  limit.threshold.value = -9;
  limit.ratio.value = 12;
  limit.attack.value = 0.003;
  limit.release.value = 0.2;
  wet.gain.value = 0.5;
  master.connect(limit).connect(ctx.destination);
  echo.connect(wet).connect(master);
  const bus = {} as Record<Exclude<Channel, 'all'>, GainNode>;
  for (const [k, far] of [['music', 0.35], ['sounds', 0.12], ['nature', 0.3]] as const) {
    const g = (bus[k] = ctx.createGain()), send = ctx.createGain();
    send.gain.value = far;
    g.connect(master);
    g.connect(send).connect(echo);
  }
  return { master, bus };
}
