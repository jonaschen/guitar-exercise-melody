import type { Click } from '../domain/playback';
import { BAR_TICKS, TICKS_PER_QUARTER, type Tick } from '../domain/time';

/** 決定節拍器在哪些位置響。新增模式就是新增一個，並登錄在 METRONOME_MODES。 */
export interface ClickStrategy {
  /** 由 0 起算，依序排列，不超出曲長。 */
  positions(barCount: number): Tick[];
}

export type MetronomeMode = 'eighths' | 'beats' | 'backbeat';

/** 響幾小節、靜幾小節，不斷重複（Gap Click）。 */
export interface Gap {
  on: number;
  off: number;
  /** 靜的小節，旋律、和弦與鼓也不響 */
  mutesMusic: boolean;
}

/** 響與靜的小節數可選的範圍。 */
export const GAP_BARS = [1, 2, 3, 4] as const;

export interface MetronomeSettings {
  mode: MetronomeMode;
  accentFirstBeat: boolean;
  /** null 表示每小節都響 */
  gap: Gap | null;
}

/** 每一小節都在相同的位置響。 */
const everyBar = (positionsInBar: readonly Tick[]): ClickStrategy => ({
  positions: (barCount) =>
    Array.from({ length: barCount }, (_, bar) => positionsInBar.map((tick) => bar * BAR_TICKS + tick)).flat(),
});

const beat = (number: number): Tick => (number - 1) * TICKS_PER_QUARTER;

export const METRONOME_MODES: Readonly<Record<MetronomeMode, ClickStrategy>> = {
  eighths: everyBar([1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5].map(beat)),
  beats: everyBar([1, 2, 3, 4].map(beat)),
  backbeat: everyBar([2, 4].map(beat)),
};

/** bar 由 0 起算；firstBar 是開始響的小節，由 1 起算。 */
const isInGap = ({ on, off }: Gap, bar: number, firstBar: number): boolean => {
  const cycle = on + off;
  const place = (((bar - (firstBar - 1)) % cycle) + cycle) % cycle; // 開始響之前的小節，差是負的
  return place >= on;
};

/** @param firstBar 間隙由哪一小節算起，由 1 起算；循環時是循環的起點，才不會整輪都沒有聲音 */
export const planClicks = (
  { mode, accentFirstBeat, gap }: MetronomeSettings,
  barCount: number,
  firstBar = 1,
): Click[] =>
  METRONOME_MODES[mode]
    .positions(barCount)
    .filter((tick) => !gap || !isInGap(gap, Math.floor(tick / BAR_TICKS), firstBar))
    .map((tick) => ({ tick, accent: accentFirstBeat && tick % BAR_TICKS === 0 }));

/** 音樂也要靜音的小節，由 0 起算。 */
export const mutedBars = ({ gap }: MetronomeSettings, barCount: number, firstBar = 1): number[] =>
  gap?.mutesMusic
    ? Array.from({ length: barCount }, (_, bar) => bar).filter((bar) => isInGap(gap, bar, firstBar))
    : [];
