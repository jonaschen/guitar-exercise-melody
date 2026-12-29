import { describe, expect, it } from 'vitest';
import { pitchAt } from '../../domain/fretboard';
import { BAR_TICKS, durationOf } from '../../domain/time';
import { sampleExercise } from './sampleExercise';

describe('固定曲子', () => {
  it('第 1 小節旋律與設計規劃 7.2 的表一致', () => {
    const melody = sampleExercise.bars[0]!.melody.map((event) =>
      event.kind === 'note'
        ? [event.start, durationOf(event.value), event.position.string, event.position.fret, event.pitch]
        : event,
    );
    expect(melody).toEqual([
      [0, 960, 2, 0, 59],
      [960, 960, 2, 3, 62],
      [1920, 480, 2, 0, 59],
      [2400, 480, 3, 2, 57],
      [2880, 960, 3, 0, 55],
    ]);
  });

  it('和弦是 G、D、Em、C', () => {
    expect(sampleExercise.bars.map((bar) => bar.chords[0]!.symbol)).toEqual(['G', 'D', 'Em', 'C']);
  });

  it.each(['melody', 'chords', 'drums'] as const)('每小節的 %s 首尾相接，剛好填滿 4/4', (part) => {
    for (const bar of sampleExercise.bars) {
      let end = 0;
      for (const event of bar[part]) {
        expect(event.start).toBe(end);
        end += durationOf(event.value);
      }
      expect(end).toBe(BAR_TICKS);
    }
  });

  it('旋律的弦格換算後等於記錄的音高', () => {
    for (const event of sampleExercise.bars.flatMap((bar) => bar.melody)) {
      if (event.kind === 'note') expect(pitchAt(event.position)).toBe(event.pitch);
    }
  });
});
