import type { BarRange, PlaybackPlan } from '../domain/playback';
import { seededRandom } from '../domain/random';
import { BAR_TICKS, TICKS_PER_QUARTER, type Tick } from '../domain/time';

/** 決定節拍器在哪些位置響。新增模式就是新增一個，並登錄在 METRONOME_MODES。 */
export interface ClickStrategy {
  /** 由 0 起算，依序排列，不超出曲長。 */
  positions(barCount: number): Tick[];
}

export type MetronomeMode = 'eighths' | 'beats' | 'backbeat' | 'single';

/** 「每小節一下」可以放的拍；2.5 是第 2 拍的反拍，也就是「2 &」。 */
export const SINGLE_BEATS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5] as const;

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
  /** 模式是「每小節一下」時，響在第幾拍 */
  singleBeat: number;
  /** null 表示每小節都響 */
  gap: Gap | null;
  /** 每一下不響的機率，0–1；null 表示不隨機靜音 */
  randomMute: number | null;
}

/** 隨機靜音可選的比例。 */
export const RANDOM_MUTE_RATIOS = [0.1, 0.2, 0.3, 0.4, 0.5] as const;

/** 要播放的曲子。 */
export interface PlayedSong {
  barCount: number;
  /** null 表示播放整首一次 */
  loop: BarRange | null;
  /** 相同的 seed，隨機靜音的位置相同 */
  seed: number;
}

/** 每一小節都在相同的位置響。 */
const everyBar = (positionsInBar: readonly Tick[]): ClickStrategy => ({
  positions: (barCount) =>
    Array.from({ length: barCount }, (_, bar) => positionsInBar.map((tick) => bar * BAR_TICKS + tick)).flat(),
});

const beat = (number: number): Tick => (number - 1) * TICKS_PER_QUARTER;

export const METRONOME_MODES: Readonly<
  Record<MetronomeMode, (settings: Pick<MetronomeSettings, 'singleBeat'>) => ClickStrategy>
> = {
  eighths: () => everyBar([1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5].map(beat)),
  beats: () => everyBar([1, 2, 3, 4].map(beat)),
  backbeat: () => everyBar([2, 4].map(beat)),
  single: ({ singleBeat }) => everyBar([beat(singleBeat)]),
};

/** 隨機靜音的循環至少展開這麼多輪、這麼多小節，聽到重複之前才夠久。 */
const MIN_ROUNDS = 8;
const MIN_REPEATED_BARS = 64;

/** 播放資料在循環時不會改變，所以隨機靜音要先展開好幾輪，每輪的位置才會不同。 */
function repeatOf({ randomMute }: MetronomeSettings, loop: BarRange | null): PlaybackPlan['repeat'] {
  if (randomMute === null || !loop) return null;
  const length = loop.last - loop.first + 1;
  return { ...loop, rounds: Math.max(MIN_ROUNDS, Math.ceil(MIN_REPEATED_BARS / length)) };
}

/** 依播放的順序列出是譜上的第幾小節，由 0 起算。 */
function playedBars(barCount: number, repeat: PlaybackPlan['repeat']): number[] {
  const bars = Array.from({ length: barCount }, (_, bar) => bar);
  if (!repeat) return bars;
  const round = bars.slice(repeat.first - 1, repeat.last);
  return [...bars.slice(0, repeat.first - 1), ...Array.from({ length: repeat.rounds }, () => round).flat(), ...bars.slice(repeat.last)];
}

/** bar 由 0 起算；firstBar 是開始響的小節，由 1 起算。 */
const isInGap = ({ on, off }: Gap, bar: number, firstBar: number): boolean => {
  const cycle = on + off;
  const place = (((bar - (firstBar - 1)) % cycle) + cycle) % cycle; // 開始響之前的小節，差是負的
  return place >= on;
};

/** 依設定算出節拍器與音樂在哪裡響，都依播放的順序計算。 */
export function planMetronome(
  settings: MetronomeSettings,
  { barCount, loop, seed }: PlayedSong,
): Pick<PlaybackPlan, 'clicks' | 'mutedBars' | 'repeat'> {
  const { mode, accentFirstBeat, gap, randomMute } = settings;
  const repeat = repeatOf(settings, loop);
  const bars = playedBars(barCount, repeat);
  // 循環時由循環的起點算起，才不會整輪都沒有聲音
  const isSilent = bars.map((bar) => gap !== null && isInGap(gap, bar, loop?.first ?? 1));
  const random = seededRandom(seed);
  const clicks = METRONOME_MODES[mode](settings)
    .positions(bars.length)
    .filter((tick) => !isSilent[Math.floor(tick / BAR_TICKS)])
    .filter(() => randomMute === null || random() >= randomMute)
    .map((tick) => ({ tick, accent: accentFirstBeat && tick % BAR_TICKS === 0 }));
  const mutedBars = gap?.mutesMusic ? bars.flatMap((_, place) => (isSilent[place] ? [place] : [])) : [];
  return { clicks, mutedBars, repeat };
}
