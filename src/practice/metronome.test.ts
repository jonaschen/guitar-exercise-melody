import { assert, constantFrom, integer, property } from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BAR_TICKS } from '../domain/time';
import {
  METRONOME_MODES,
  planMetronome,
  RANDOM_MUTE_RATIOS,
  SINGLE_BEATS,
  type Gap,
  type MetronomeMode,
  type MetronomeSettings,
} from './metronome';


/** 不隨機靜音時的計畫；firstBar 不是 1 時，由那裡循環到最後。 */
const plan = (settings: Omit<MetronomeSettings, 'randomMute' | 'singleBeat'> & { singleBeat?: number }, barCount: number, firstBar = 1) =>
  planMetronome(
    { singleBeat: 1, ...settings, randomMute: null },
    { barCount, loop: firstBar === 1 ? null : { first: firstBar, last: barCount }, seed: 1 },
  );
const planClicks = (...args: Parameters<typeof plan>) => plan(...args).clicks;
const mutedBars = (...args: Parameters<typeof plan>) => plan(...args).mutedBars;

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

  it('每小節一下：可選第 1–4 拍或其反拍，「2 &」在 1440', () => {
    const single = (singleBeat: number, bars = 1) =>
      planClicks({ mode: 'single', accentFirstBeat: true, gap: null, singleBeat }, bars);
    expect(SINGLE_BEATS.map((beat) => single(beat).map(({ tick }) => tick))).toEqual([
      [0], [480], [960], [1440], [1920], [2400], [2880], [3360],
    ]);
    expect(single(2.5, 3).map(({ tick }) => tick)).toEqual([1440, 1440 + BAR_TICKS, 1440 + 2 * BAR_TICKS]);
    // 只有第 1 拍可以是重音
    expect(SINGLE_BEATS.filter((beat) => single(beat)[0]!.accent)).toEqual([1]);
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

describe('隨機靜音', () => {
  const settings = { mode: 'beats', accentFirstBeat: true, singleBeat: 1, gap: null } as const;
  const whole = { barCount: 8, loop: null };
  const random = (randomMute: number, song: Partial<Parameters<typeof planMetronome>[1]> = {}, changed: Partial<MetronomeSettings> = {}) =>
    planMetronome({ ...settings, ...changed, randomMute }, { ...whole, seed: 7, ...song });

  it('可選 10%–50%；很多小節平均起來，不響的比例和設定相同', () => {
    expect(RANDOM_MUTE_RATIOS).toEqual([0.1, 0.2, 0.3, 0.4, 0.5]);
    for (const ratio of RANDOM_MUTE_RATIOS) {
      const { clicks } = random(ratio, { barCount: 1000 });
      expect(Math.abs(1 - clicks.length / 4000 - ratio)).toBeLessThan(0.03);
    }
  });

  it('相同 seed 的位置相同，不同 seed 不同', () => {
    expect(random(0.3)).toEqual(random(0.3));
    expect(random(0.3, { seed: 8 })).not.toEqual(random(0.3));
  });

  it('只是拿掉其中幾下，留下的位置與重音不變；音樂不受影響', () => {
    const all = planClicks(settings, 8);
    for (const ratio of RANDOM_MUTE_RATIOS) {
      const { clicks, mutedBars } = random(ratio);
      for (const click of clicks) expect(all).toContainEqual(click);
      expect(mutedBars).toEqual([]);
    }
  });

  it('不循環時不展開；循環時展開至少 8 輪、64 小節，範圍前後的小節各一次', () => {
    expect(random(0.3).repeat).toBeNull();
    expect(random(0.3, { loop: { first: 1, last: 8 } }).repeat).toEqual({ first: 1, last: 8, rounds: 8 });
    expect(random(0.3, { loop: { first: 3, last: 3 } }).repeat).toEqual({ first: 3, last: 3, rounds: 64 });
    expect(random(0.3, { barCount: 16, loop: { first: 1, last: 16 } }).repeat!.rounds).toBe(8);
    const { clicks } = planMetronome({ ...settings, randomMute: 0 }, { barCount: 4, loop: { first: 2, last: 3 }, seed: 1 });
    expect(clicks).toHaveLength((1 + 2 * 32 + 1) * 4);
  });

  it('沒有隨機靜音時，循環也不展開', () => {
    expect(planMetronome({ ...settings, randomMute: null }, { ...whole, loop: { first: 1, last: 8 }, seed: 7 }).repeat).toBeNull();
  });

  it('循環的每一輪，不響的位置不同', () => {
    const { clicks } = random(0.3, { loop: { first: 1, last: 8 } });
    const round = 8 * BAR_TICKS;
    const rounds = Array.from({ length: 8 }, (_, index) =>
      clicks.filter(({ tick }) => Math.floor(tick / round) === index).map(({ tick }) => tick % round).join(),
    );
    expect(new Set(rounds).size).toBe(8);
  });

  it('可以和間隙靜音一起用：每一輪響與靜的小節相同', () => {
    const gap = { on: 1, off: 1, mutesMusic: true };
    const { clicks, mutedBars } = random(0.1, { barCount: 4, loop: { first: 2, last: 3 } }, { gap });
    // 播放順序：第 1 小節，再來是 32 輪的第 2、3 小節，最後是第 4 小節
    expect(mutedBars.slice(0, 4)).toEqual([0, 2, 4, 6]);
    expect(mutedBars).toHaveLength(1 + 32);
    for (const { tick } of clicks) expect(mutedBars).not.toContain(Math.floor(tick / BAR_TICKS));
  });

  it('全部剛好都不響時，清單是空的', () => {
    const song = { barCount: 1, loop: null };
    const seeds = Array.from({ length: 200 }, (_, seed) => seed);
    expect(seeds.some((seed) => random(0.5, { ...song, seed }).clicks.length === 0)).toBe(true);
  });
});
