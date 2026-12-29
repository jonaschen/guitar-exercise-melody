import { describe, expect, it } from 'vitest';
import { generateExercise } from './generateExercise';
import { optionsFor } from './options';

describe('optionsFor', () => {
  const options = optionsFor('pop', 'beginner');

  it('只列出已完成的曲風與程度', () => {
    expect(options.genres).toEqual(['pop']);
    expect(options.levels).toEqual(['beginner']);
  });

  it('流行、初階：調是 G、D、A，速度 60–90，4 或 8 小節', () => {
    expect(options).toMatchObject({ keys: ['G', 'D', 'A'], tempo: { min: 60, max: 90 }, barCounts: [4, 8] });
  });

  it('列出的每一種組合都能產生，速度包含頭尾', () => {
    for (const key of options.keys) {
      for (const barCount of options.barCounts) {
        for (const tempo of [options.tempo.min, options.tempo.max]) {
          const result = generateExercise({
            genre: 'pop',
            level: 'beginner',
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

  it('還沒完成的曲風會說明', () => {
    expect(() => optionsFor('jazz', 'beginner')).toThrow('jazz');
  });
});
