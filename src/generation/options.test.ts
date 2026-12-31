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
      expect(optionsFor(genre, 'intermediate')).toEqual({ ...beginner, tempo: { min: 60, max: 140 } });
    }
  });

  it.each(options.genres.flatMap((genre) => levels.map((level) => [genre, level] as const)))('%s、%s：列出的每一種組合都能產生，速度包含頭尾', (genre, level) => {
    const options = optionsFor(genre, level);
    for (const key of options.keys) {
      for (const barCount of options.barCounts) {
        for (const tempo of [options.tempo.min, options.tempo.max]) {
          const result = generateExercise({
            genre,
            level,
            key,
            tempo,
            barCount,
            chordVoicing: 'open',
            chordColor: 'triad',
            position: 'open',
            melodyGoal: 'none',
            seed: 1,
          });
          expect(result.ok).toBe(true);
        }
      }
    }
  });

  it('沒有的曲風會說明', () => {
    expect(() => optionsFor('rock' as GenreId, 'beginner')).toThrow('rock');
  });
});
