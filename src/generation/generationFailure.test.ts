import { describe, expect, it, vi } from 'vitest';
import { generateExercise } from './generateExercise';
import { generateMelody } from './melodyGenerator';

// 目前可選的組合都能產生，所以直接讓選音失敗
vi.mock('./melodyGenerator', () => ({ generateMelody: vi.fn(() => null) }));

describe('把位內找不到旋律', () => {
  it('試 100 次後放棄，說明是哪個範圍', () => {
    const result = generateExercise({
      genre: 'pop',
      level: 'intermediate',
      key: 'G',
      tempo: 80,
      barCount: 4,
      chordVoicing: 'open', accompaniment: 'strum',
      chordColor: 'triad',
      position: 'fret5',
      melodyGoal: 'none',
      seed: 1,
    });
    expect(result).toEqual({ ok: false, reason: expect.stringContaining('第 5–8 格') as string });
    expect(generateMelody).toHaveBeenCalledTimes(100);
  });
});
