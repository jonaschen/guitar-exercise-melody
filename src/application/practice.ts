import type { Exercise } from '../domain/exercise';
import type { BarRange, PlaybackPlan } from '../domain/playback';
import { planMetronome, type MetronomeSettings } from '../practice/metronome';
import { effectiveTempo } from '../domain/tempo';
import { autoSwingRatio, swingTick } from '../practice/swing';

export { effectiveTempo } from '../domain/tempo';
export { GAP_BARS, RANDOM_MUTE_RATIOS, SINGLE_BEATS } from '../practice/metronome';
export type { Gap, MetronomeMode, MetronomeSettings } from '../practice/metronome';
export { autoSwingRatio, SWING_RATIO } from '../practice/swing';

/**
 * 算出一首曲子的播放計畫。換曲與改變循環後要重算，所以交出算法而不是結果。
 * loop 是正在循環的範圍，沒有循環時是 null。
 */
export type PlaybackPlanner = (exercise: Exercise, loop?: BarRange | null) => PlaybackPlan;

export interface PracticeFeel {
  /** 套用到目前與之後的每一首。聽起來有改變時，播放中會短暫停頓，再從原處繼續。 */
  apply(planner: PlaybackPlanner): void;
}

/** 長音與短音的比；'auto' 依實際播放的速度決定。 */
export type SwingSetting = number | 'auto';

export interface FeelSettings {
  metronome: MetronomeSettings;
  /** 只影響搖擺的曲子 */
  swing: SwingSetting;
  /** 播放速度，1 是原速 */
  speed: number;
}

export const DEFAULT_FEEL: FeelSettings = {
  metronome: { mode: 'beats', accentFirstBeat: true, singleBeat: 1, gap: null, randomMute: null },
  swing: 'auto',
  speed: 1,
};

export const plannerFor =
  ({ metronome, swing, speed }: FeelSettings): PlaybackPlanner =>
  ({ feel, bars, request }, loop = null) => {
    const ratio = swing === 'auto' ? autoSwingRatio(effectiveTempo(request.tempo, speed)) : swing;
    const toPlaybackTick = swingTick(feel === 'swing' ? ratio : 1);
    const { clicks, ...plan } = planMetronome(metronome, { barCount: bars.length, loop, seed: request.seed });
    return { ...plan, clicks: clicks.map((click) => ({ ...click, tick: toPlaybackTick(click.tick) })), toPlaybackTick };
  };
