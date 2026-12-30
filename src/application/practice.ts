import type { Exercise } from '../domain/exercise';
import type { PlaybackPlan } from '../domain/playback';
import { planClicks, type MetronomeSettings } from '../practice/metronome';
import { swingTick } from '../practice/swing';

export type { MetronomeMode, MetronomeSettings } from '../practice/metronome';
export { SWING_RATIO } from '../practice/swing';

/** 算出一首曲子的播放計畫。換曲後要重算，所以交出算法而不是結果。 */
export type PlaybackPlanner = (exercise: Exercise) => PlaybackPlan;

export interface PracticeFeel {
  /** 套用到目前與之後的每一首。播放中會短暫停頓，再從原處繼續。 */
  apply(planner: PlaybackPlanner): void;
}

export interface FeelSettings {
  metronome: MetronomeSettings;
  /** 長音與短音的比；只影響搖擺的曲子 */
  swingRatio: number;
}

export const DEFAULT_FEEL: FeelSettings = {
  metronome: { mode: 'beats', accentFirstBeat: true },
  swingRatio: 2,
};

export const plannerFor =
  ({ metronome, swingRatio }: FeelSettings): PlaybackPlanner =>
  ({ feel, bars }) => {
    const toPlaybackTick = swingTick(feel === 'swing' ? swingRatio : 1);
    const clicks = planClicks(metronome, bars.length).map((click) => ({ ...click, tick: toPlaybackTick(click.tick) }));
    return { clicks, toPlaybackTick };
  };
