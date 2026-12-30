import type { Click } from '../domain/playback';
import { BAR_TICKS, TICKS_PER_QUARTER, type Tick } from '../domain/time';

/** 決定節拍器在哪些位置響。新增模式就是新增一個，並登錄在 METRONOME_MODES。 */
export interface ClickStrategy {
  /** 由 0 起算，依序排列，不超出曲長。 */
  positions(barCount: number): Tick[];
}

export type MetronomeMode = 'eighths' | 'beats' | 'backbeat';

export interface MetronomeSettings {
  mode: MetronomeMode;
  accentFirstBeat: boolean;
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

export const planClicks = ({ mode, accentFirstBeat }: MetronomeSettings, barCount: number): Click[] =>
  METRONOME_MODES[mode]
    .positions(barCount)
    .map((tick) => ({ tick, accent: accentFirstBeat && tick % BAR_TICKS === 0 }));
