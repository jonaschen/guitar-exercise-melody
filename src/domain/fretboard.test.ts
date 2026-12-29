import { describe, expect, it } from 'vitest';
import { pitchAt, STRING_NUMBERS } from './fretboard';

describe('pitchAt', () => {
  it('標準調弦的空弦，由第 1 弦到第 6 弦', () => {
    expect(STRING_NUMBERS.map((string) => pitchAt({ string, fret: 0 }))).toEqual([64, 59, 55, 50, 45, 40]);
  });

  it('第 3 弦第 2 格是 57', () => {
    expect(pitchAt({ string: 3, fret: 2 })).toBe(57);
  });
});
