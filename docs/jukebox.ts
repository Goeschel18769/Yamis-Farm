// The song and sound buttons on the concept page. Built with:
//   npx rolldown docs/jukebox.ts --format iife --minify --file jukebox.js
// and pasted into the script with the id "jukebox" in concept.html.
import { EFFECTS, VOICES } from '../src/audio/effects';
import { sound } from '../src/audio/music';
import { FULL, START_VOLUMES, loudness, mixer } from '../src/audio/sound';
import { SONGS, arrange, type Note } from '../src/audio/songs';

const SEASON = ['Frühling', 'Sommer', 'Herbst', 'Winter'];
const DEMO = [['Weizen schneiden', EFFECTS.cut], ['Karotte ziehen', EFFECTS.pull], ['Verkaufen', EFFECTS.sell], ['Timing getroffen', EFFECTS.hit], ['Fisch gefangen', EFFECTS.land], ['Erfolg', EFFECTS.goal], ['Huhn', VOICES.coop], ['Kuh', VOICES.cowbarn], ['Schaf', VOICES.fold]] as const;
const songs = document.getElementById('songs')!, sounds = document.getElementById('demo')!, state = document.getElementById('songnow')!;
let ctx: AudioContext | undefined, bus: ReturnType<typeof mixer>['bus'];
let out: GainNode | undefined, notes: Note[] = [], next = 0, start = 0, end = 0, now = -1;

const wake = (): AudioContext => {
  if (!ctx) {
    ctx = new AudioContext();
    const m = mixer(ctx);
    bus = m.bus;
    m.master.gain.value = loudness(START_VOLUMES.all);
    for (const k of ['music', 'sounds'] as const) bus[k].gain.value = loudness(START_VOLUMES[k]) * FULL[k];
  }
  void ctx.resume();
  return ctx;
};
const draw = (): void => {
  [...songs.querySelectorAll('button')].forEach((b, i) => b.setAttribute('aria-pressed', String(i === now)));
  state.textContent = now < 0 ? 'Klick auf ein Stück, um es zu hören.' : `${SONGS[now].name} läuft. Nochmals klicken stoppt es.`;
};
const stop = (): void => {
  const old = out;
  if (old && ctx) { old.gain.setTargetAtTime(0, ctx.currentTime, 0.1); setTimeout(() => old.disconnect(), 1_000); }
  out = undefined;
  now = -1;
};
songs.innerHTML = SONGS.map((s) => `<button>${SEASON[s.season]}: ${s.name}</button>`).join('');
sounds.innerHTML = DEMO.map(([name]) => `<button>${name}</button>`).join('');
songs.onclick = (e) => {
  const i = [...songs.children].indexOf((e.target as HTMLElement).closest('button')!), same = i === now;
  if (i < 0) return;
  const c = wake();
  stop();
  if (!same) {
    const song = arrange(SONGS[i]);
    out = c.createGain();
    out.connect(bus.music);
    ({ notes } = song);
    next = 0;
    start = c.currentTime + 0.15;
    end = start + song.length;
    now = i;
  }
  draw();
};
sounds.onclick = (e) => {
  const i = [...sounds.children].indexOf((e.target as HTMLElement).closest('button')!);
  if (i < 0) return;
  const c = wake();
  DEMO[i][1]({ ctx: c, out: bus.sounds }, c.currentTime + 0.02);
};
setInterval(() => {
  if (!ctx || !out) return;
  for (; next < notes.length && start + notes[next].t < ctx.currentTime + 1.6; next++) sound({ ctx, out }, Math.max(ctx.currentTime, start + notes[next].t), notes[next]);
  if (ctx.currentTime > end) { stop(); draw(); }
}, 200);
draw();
