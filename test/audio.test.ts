import { describe, expect, it } from 'vitest';
import { SONGS, arrange, barsOf, chordOf, midiOf } from '../src/audio/songs';
import { START_VOLUMES, loudness, readVolumes } from '../src/audio/sound';

describe('songs', () => {
  it('there are two for every season', () => {
    for (const s of [0, 1, 2, 3]) expect(SONGS.filter((k) => k.season === s)).toHaveLength(2);
  });

  it.each(SONGS.map((s) => [s.name, s] as const))('%s is written correctly', (_, song) => {
    song.tune.forEach((tune, part) => {
      const chords = song.chords[part].split('|');
      const bars = barsOf(tune);
      expect(chords).toHaveLength(8);
      expect(bars).toHaveLength(8);
      bars.forEach((bar, b) => {
        expect(bar.reduce((n, k) => n + k.len, 0), `part ${part + 1} bar ${b + 1}`).toBe(song.beats * 2);
        // The first note of a bar and every long one belong to the chord, so nothing sounds wrong.
        const all = chords[b].split(',').map(chordOf);
        let at = 0;
        for (const n of bar) {
          const chord = all[all.length > 1 && at >= song.beats ? 1 : 0];
          if (n.midi !== undefined && (at === 0 || n.len >= 3)) expect(chord, `part ${part + 1} bar ${b + 1}, eighth ${at}`).toContain(n.midi % 12);
          at += n.len;
        }
      });
    });
  });

  it('last between one and two and a half minutes and stay in a pleasant range, also at night', () => {
    for (const song of SONGS) for (const night of [false, true]) {
      const { notes, length } = arrange(song, night);
      expect(length, song.name).toBeGreaterThan(60);
      expect(length, song.name).toBeLessThan(150);
      for (const n of notes) {
        expect(Number.isFinite(n.t) && n.len > 0).toBe(true);
        if (n.voice !== 'shaker') expect(n.midi, `${song.name} ${n.voice}`).toBeGreaterThanOrEqual(36);
        expect(n.midi).toBeLessThanOrEqual(midiOf('C6') + 1);
      }
    }
  });
});

describe('volumes', () => {
  it('start with music on, and odd values fall back', () => {
    expect(START_VOLUMES.music).toBeGreaterThan(0);
    expect(readVolumes(null)).toEqual(START_VOLUMES);
    expect(readVolumes('nonsense')).toEqual(START_VOLUMES);
    expect(readVolumes('{"music":0,"all":400,"sounds":"x","mute":true}')).toEqual({ ...START_VOLUMES, music: 0, mute: true });
    expect(loudness(0)).toBe(0);
    expect(loudness(100)).toBe(1);
  });
});
