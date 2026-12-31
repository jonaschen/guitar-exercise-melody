import { describe, expect, it } from 'vitest';
import type { GenreId } from '../domain/exercise';
import { generateExercise } from './generateExercise';
import { optionsFor } from './options';

describe('optionsFor', () => {
  const options = optionsFor('pop', 'beginner');
  const levels = ['beginner', 'intermediate'] as const;

  it('只列出已完成的曲風與程度', () => {
    expect(options.genres).toEqual(['pop', 'blues', 'jazz']);
    expect(options.levels).toEqual(['beginner', 'intermediate']);
  });

  it('流行、初階：調是 G、D、A，速度 60–90，4 或 8 小節', () => {
    expect(options).toMatchObject({ keys: ['G', 'D', 'A'], tempo: { min: 60, max: 90 }, barCounts: [4, 8] });
  });

  it('藍調、初階：調是 D、A、E，固定 12 小節', () => {
    expect(optionsFor('blues', 'beginner')).toMatchObject({ keys: ['D', 'A', 'E'], barCounts: [12] });
  });

  it('爵士、初階：調是 C、G、D，4 或 8 小節', () => {
    expect(optionsFor('jazz', 'beginner')).toMatchObject({ keys: ['C', 'G', 'D'], barCounts: [4, 8] });
  });

  it('中階的速度是 60–140，調與長度和初階相同', () => {
    for (const genre of options.genres) {
      const beginner = optionsFor(genre, 'beginner');
      expect(optionsFor(genre, 'intermediate')).toEqual({
        ...beginner,
        tempo: { min: 60, max: 140 },
        chordVoicings: ['open', 'barre'],
        positions: ['open', 'fret5', 'fret7'],
        melodyGoals: ['none', 'alternatePicking', 'legato'],
      });
      expect(beginner.melodyGoals).toEqual(['none', 'alternatePicking']);
      expect(beginner.positions).toEqual(['open']);
    }
  });

  it.each(options.genres.flatMap((genre) => levels.map((level) => [genre, level] as const)))('%s、%s：列出的每一種組合都能產生，速度包含頭尾', (genre, level) => {
    const { chordVoicings, chordColors, positions, melodyGoals, ...options } = optionsFor(genre, level);
    const chords = chordVoicings.flatMap((chordVoicing) => chordColors.map((chordColor) => ({ chordVoicing, chordColor })));
    const harmonies = chords.flatMap((chord) => optionsFor(genre, level, chord).keys.map((key) => ({ ...chord, key })));
    for (const harmony of harmonies) {
      for (const barCount of options.barCounts) {
        for (const tempo of [options.tempo.min, options.tempo.max]) {
          for (const position of positions) {
            for (const melodyGoal of melodyGoals) {
              const others = { tempo, barCount, position, melodyGoal, seed: 1 };
              expect(generateExercise({ genre, level, ...harmony, ...others }).ok).toBe(true);
            }
          }
        }
      }
    }
  });

  it('和弦按法：初階只有開放，中階加上封閉；和弦色彩：流行兩種，藍調與爵士固定七和弦', () => {
    expect(options.chordVoicings).toEqual(['open']);
    expect(options.chordColors).toEqual(['triad', 'seventh']);
    for (const genre of ['blues', 'jazz'] as const) {
      expect(optionsFor(genre, 'intermediate')).toMatchObject({ chordVoicings: ['open', 'barre'], chordColors: ['seventh'] });
    }
  });

  it('可選的調隨按法與色彩改變；指定的項目不能選時，以第一個可選的計算', () => {
    const keysWith = (level: 'beginner' | 'intermediate', chords: Parameters<typeof optionsFor>[2]) =>
      optionsFor('pop', level, chords).keys;
    expect(keysWith('beginner', { chordVoicing: 'open', chordColor: 'seventh' })).toEqual(['C', 'G', 'D', 'A']);
    expect(keysWith('intermediate', { chordVoicing: 'barre', chordColor: 'triad' })).toEqual(['C', 'G', 'D', 'A', 'E']);
    expect(keysWith('beginner', { chordVoicing: 'barre', chordColor: 'triad' })).toEqual(['G', 'D', 'A']);
    expect(optionsFor('blues', 'beginner', { chordVoicing: 'open', chordColor: 'triad' }).keys).toEqual(['D', 'A', 'E']);
  });

  it('沒有的曲風會說明', () => {
    expect(() => optionsFor('rock' as GenreId, 'beginner')).toThrow('rock');
  });
});
