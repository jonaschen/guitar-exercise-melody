import type { Exercise } from '../domain/exercise';
import type { CountLabel } from '../domain/playback';
import { BAR_TICKS, TICKS_PER_QUARTER, type Tick } from '../domain/time';

export type CountSystem = 'traditional' | 'takadimi';

/** 拍內位置對應的音節（設計規劃 6.4）；正拍另外處理。 */
const SYLLABLES: Record<CountSystem, { onBeat: (beatNumber: number) => string; within: Record<Tick, string> }> = {
  traditional: { onBeat: String, within: { 240: 'e', 480: '&', 720: 'a', 320: 'trip', 640: 'let' } },
  takadimi: { onBeat: () => 'Ta', within: { 240: 'ka', 480: 'di', 720: 'mi', 320: 'ki', 640: 'da' } },
};

/** 太快時念不清楚，所以逐步精簡。 */
const HIDE_SIXTEENTHS_FROM = 120;
const BEATS_ONLY_FROM = 160;

function isShown(withinBeat: Tick, tempo: number): boolean {
  if (withinBeat === 0) return true;
  if (tempo >= BEATS_ONLY_FROM) return false;
  return tempo < HIDE_SIXTEENTHS_FROM || (withinBeat !== 240 && withinBeat !== 720);
}

/** @param tempo 實際播放的 BPM，已乘上速度倍率 */
export function countLabels({ bars }: Pick<Exercise, 'bars'>, system: CountSystem, tempo: number): CountLabel[] {
  const { onBeat, within } = SYLLABLES[system];
  return bars.flatMap(({ melody }, bar) =>
    melody.flatMap(({ kind, start }) => {
      const withinBeat = start % TICKS_PER_QUARTER;
      const syllable = withinBeat === 0 ? onBeat(start / TICKS_PER_QUARTER + 1) : within[withinBeat];
      if (!syllable || !isShown(withinBeat, tempo)) return [];
      return [{ tick: bar * BAR_TICKS + start, text: kind === 'rest' ? `(${syllable})` : syllable }];
    }),
  );
}
