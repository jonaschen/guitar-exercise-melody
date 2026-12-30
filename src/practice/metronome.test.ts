import { assert, constantFrom, integer, property } from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BAR_TICKS } from '../domain/time';
import { METRONOME_MODES, planClicks, type MetronomeMode } from './metronome';

const MODES = Object.keys(METRONOME_MODES) as MetronomeMode[];
const ticks = (mode: MetronomeMode, bars = 1) =>
  planClicks({ mode, accentFirstBeat: true }, bars).map(({ tick }) => tick);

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
      planClicks({ mode, accentFirstBeat }, 2)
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
