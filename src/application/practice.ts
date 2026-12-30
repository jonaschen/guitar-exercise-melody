import type { Exercise } from '../domain/exercise';
import type { PlaybackPlan } from '../domain/playback';
import { planClicks, type MetronomeSettings } from '../practice/metronome';
import { effectiveTempo } from '../domain/tempo';
import { autoSwingRatio, swingTick } from '../practice/swing';

export { effectiveTempo } from '../domain/tempo';
export type { MetronomeMode, MetronomeSettings } from '../practice/metronome';
export { autoSwingRatio, SWING_RATIO } from '../practice/swing';

/** 算出一首曲子的播放計畫。換曲後要重算，所以交出算法而不是結果。 */
export type PlaybackPlanner = (exercise: Exercise) => PlaybackPlan;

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
  metronome: { mode: 'beats', accentFirstBeat: true },
  swing: 'auto',
  speed: 1,
};

export const plannerFor =
  ({ metronome, swing, speed }: FeelSettings): PlaybackPlanner =>
  ({ feel, bars, request }) => {
    const ratio = swing === 'auto' ? autoSwingRatio(effectiveTempo(request.tempo, speed)) : swing;
    const toPlaybackTick = swingTick(feel === 'swing' ? ratio : 1);
    const clicks = planClicks(metronome, bars.length).map((click) => ({ ...click, tick: toPlaybackTick(click.tick) }));
    return { clicks, toPlaybackTick };
  };
