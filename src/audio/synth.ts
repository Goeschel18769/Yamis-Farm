/** Small helpers for making sound with code. Works live and in an offline context, so it can be measured. */
export interface Desk {
  ctx: BaseAudioContext;
  /** Where the sound goes. */
  out: AudioNode;
}

const SILENT = 0.0001;
const noises = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Two seconds of white noise, made once. */
export function noiseOf(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ctx, buffer);
  }
  return buffer;
}

export interface Tone {
  /** Pitch in hertz, and where it glides to. */
  from: number;
  to?: number;
  len: number;
  vol: number;
  type?: OscillatorType;
  /** Seconds until it is loud. */
  attack?: number;
  /** Takes the edge off: everything above is damped. */
  soft?: number;
  /** Trembles this many times a second, by this part of the pitch. */
  shake?: readonly [rate: number, depth: number];
}

export function tone({ ctx, out }: Desk, t: number, o: Tone): void {
  const osc = ctx.createOscillator(), amp = ctx.createGain(), attack = o.attack ?? 0.005, end = t + Math.max(o.len, attack + 0.02);
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.from, t);
  if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(o.to, end);
  if (o.shake) {
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = o.shake[0];
    depth.gain.value = o.from * o.shake[1];
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(end);
  }
  // Closed before it starts, otherwise the very first sample gets through and clicks.
  amp.gain.value = 0;
  amp.gain.setValueAtTime(SILENT, t);
  amp.gain.exponentialRampToValueAtTime(o.vol, t + attack);
  amp.gain.exponentialRampToValueAtTime(SILENT, end);
  if (o.soft) {
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = o.soft;
    osc.connect(low).connect(amp).connect(out);
  } else osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(end + 0.02);
}

export interface Hiss {
  len: number;
  vol: number;
  /** Middle of what is heard, and where it moves to. */
  from: number;
  to?: number;
  type?: BiquadFilterType;
  q?: number;
  attack?: number;
}

export function hiss({ ctx, out }: Desk, t: number, o: Hiss): void {
  const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), amp = ctx.createGain(), attack = o.attack ?? 0.004, end = t + Math.max(o.len, attack + 0.02);
  src.buffer = noiseOf(ctx);
  src.loop = true;
  band.type = o.type ?? 'bandpass';
  band.Q.value = o.q ?? 1;
  band.frequency.setValueAtTime(o.from, t);
  if (o.to !== undefined) band.frequency.exponentialRampToValueAtTime(o.to, end);
  amp.gain.value = 0;
  amp.gain.setValueAtTime(SILENT, t);
  amp.gain.exponentialRampToValueAtTime(o.vol, t + attack);
  amp.gain.exponentialRampToValueAtTime(SILENT, end);
  src.connect(band).connect(amp).connect(out);
  src.start(t, Math.random() * 1.5);
  src.stop(end + 0.02);
}

/** The echo of a small wooden room. */
export function room(ctx: BaseAudioContext, seconds: number): ConvolverNode {
  const node = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * seconds), buffer = ctx.createBuffer(2, n, ctx.sampleRate);
  for (const c of [0, 1]) {
    const data = buffer.getChannelData(c);
    let last = 0;
    for (let i = 0; i < n; i++) {
      // Echoes get darker the later they come.
      const dark = 0.25 + (i / n) * 0.65;
      last = last * dark + (Math.random() * 2 - 1) * (1 - dark);
      data[i] = last * (1 - i / n) ** 2.6;
    }
  }
  node.buffer = buffer;
  return node;
}

export const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
