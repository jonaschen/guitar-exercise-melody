import { assert, constantFrom, integer, property } from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BAR_TICKS } from '../domain/time';
import { METRONOME_MODES, mutedBars, planClicks, type Gap, type MetronomeMode } from './metronome';

const MODES = Object.keys(METRONOME_MODES) as MetronomeMode[];
const ticks = (mode: MetronomeMode, bars = 1) =>
  planClicks({ mode, accentFirstBeat: true, gap: null }, bars).map(({ tick }) => tick);

describe('節拍器模式', () => {
  it('八分細分', () => {
    expect(ticks('eighths')).toEqual([0, 480, 960, 1440, 1920, 2400, 2880, 3360]);
  });

  it('每拍', () => {
    expect(ticks('beats')).toEqual([0, 960, 1920, 2880]);
  });

  it('只響 2、4', () => {
    expect(ticks('backbeat')).toEqual([960, 2880]);
  });

  it('每一小節都相同', () => {
    expect(ticks('backbeat', 3)).toEqual([960, 2880, 4800, 6720, 8640, 10560]);
  });

  it('第 1 拍是重音，可以關閉；只響 2、4 時沒有重音', () => {
    const accents = (mode: MetronomeMode, accentFirstBeat: boolean) =>
      planClicks({ mode, accentFirstBeat, gap: null }, 2)
        .filter(({ accent }) => accent)
        .map(({ tick }) => tick);
    expect(accents('beats', true)).toEqual([0, BAR_TICKS]);
    expect(accents('eighths', true)).toEqual([0, BAR_TICKS]);
    expect(accents('backbeat', true)).toEqual([]);
    for (const mode of MODES) expect(accents(mode, false)).toEqual([]);
  });
});

describe('ClickStrategy 契約', () => {
  it('位置是整數、遞增、不重複，也不超出曲長', async () => {
    await assert(
      property(constantFrom(...MODES), integer({ min: 1, max: 32 }), (mode, bars) => {
        const positions = ticks(mode, bars);
        expect(positions.length).toBeGreaterThan(0);
        positions.forEach((tick, index) => {
          expect(Number.isInteger(tick)).toBe(true);
          expect(tick).toBeGreaterThan(index === 0 ? -1 : positions[index - 1]!);
          expect(tick).toBeLessThan(bars * BAR_TICKS);
        });
      }),
    );
  });
});

describe('間隙靜音', () => {
  const gapOf = (on: number, off: number, mutesMusic = false): Gap => ({ on, off, mutesMusic });
  /** 有節拍器聲的小節，由 1 起算。 */
  const soundingBars = (gap: Gap, barCount: number, firstBar = 1, mode: MetronomeMode = 'beats') => [
    ...new Set(
      planClicks({ mode, accentFirstBeat: true, gap }, barCount, firstBar).map(({ tick }) => Math.floor(tick / BAR_TICKS) + 1),
    ),
  ];

  it('響 2 靜 2、8 小節時，只有第 1、2、5、6 小節有聲音', () => {
    for (const mode of MODES) expect(soundingBars(gapOf(2, 2), 8, 1, mode)).toEqual([1, 2, 5, 6]);
  });

  it('響的小節內，位置與重音都和沒有間隙時相同', () => {
    for (const mode of MODES) {
      const settings = { mode, accentFirstBeat: true };
      const all = planClicks({ ...settings, gap: null }, 8);
      const kept = all.filter(({ tick }) => [0, 1, 4, 5].includes(Math.floor(tick / BAR_TICKS)));
      expect(planClicks({ ...settings, gap: gapOf(2, 2) }, 8)).toEqual(kept);
    }
  });

  it('響與靜可以不同長', () => {
    expect(soundingBars(gapOf(1, 3), 12)).toEqual([1, 5, 9]);
    expect(soundingBars(gapOf(3, 1), 8)).toEqual([1, 2, 3, 5, 6, 7]);
  });

  it('循環時由循環的第一小節算起，前面的小節也接得上', () => {
    expect(soundingBars(gapOf(2, 2), 8, 3)).toEqual([3, 4, 7, 8]);
    expect(soundingBars(gapOf(1, 1), 4, 2)).toEqual([2, 4]);
  });

  it('選擇音樂也靜音時，靜的小節和節拍器相同；否則音樂都不靜音', () => {
    const settings = { mode: 'beats', accentFirstBeat: true } as const;
    expect(mutedBars({ ...settings, gap: gapOf(2, 2, true) }, 8)).toEqual([2, 3, 6, 7]); // 由 0 起算
    expect(mutedBars({ ...settings, gap: gapOf(2, 2, true) }, 8, 3)).toEqual([0, 1, 4, 5]);
    expect(mutedBars({ ...settings, gap: gapOf(2, 2) }, 8)).toEqual([]);
    expect(mutedBars({ ...settings, gap: null }, 8)).toEqual([]);
  });

  it('任何設定下，第一小節（或循環的第一小節）一定有聲音，所以清單不會是空的', async () => {
    const bars = integer({ min: 1, max: 4 });
    await assert(
      property(constantFrom(...MODES), bars, bars, integer({ min: 1, max: 16 }), integer({ min: 1, max: 16 }), (mode, on, off, a, b) => {
        const [firstBar, barCount] = [Math.min(a, b), Math.max(a, b)];
        expect(soundingBars(gapOf(on, off), barCount, firstBar, mode)).toContain(firstBar);
      }),
    );
  });
});
