import { describe, expect, it } from 'vitest';
import { pitchAt } from '../domain/fretboard';
import { solveFingering } from './fingeringSolver';

const OPEN = { min: 0, max: 4 };
const fingering = (pitches: number[], frets = OPEN) =>
  solveFingering(pitches, frets)?.map(({ string, fret }) => `${string}-${fret}`);

describe('solveFingering', () => {
  it('每個位置換算後都是原本的音高，而且在把位內', () => {
    const pitches = Array.from({ length: 29 }, (_, index) => 40 + index); // 開放把位的全部音
    const positions = solveFingering(pitches, OPEN)!;
    expect(positions.map(pitchAt)).toEqual(pitches);
    expect(positions.every(({ fret }) => fret >= 0 && fret <= 4)).toBe(true);
  });

  it('有空弦可用時不按第 4 格', () => {
    expect(fingering([55, 59, 62])).toEqual(['3-0', '2-0', '2-3']);
  });

  it('其他把位也只用該範圍的格子', () => {
    expect(fingering([60, 64, 67], { min: 5, max: 8 })).toEqual(['3-5', '2-5', '2-8']);
  });

  it('把位內彈不到時回傳 null', () => {
    expect(solveFingering([60, 90], OPEN)).toBeNull();
  });

  it('沒有音時是空的結果', () => {
    expect(solveFingering([], OPEN)).toEqual([]);
  });
});
