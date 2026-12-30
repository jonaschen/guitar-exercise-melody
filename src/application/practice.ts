import type { PlaybackPlan } from '../domain/playback';
import { planClicks, type MetronomeSettings } from '../practice/metronome';

export type { MetronomeMode, MetronomeSettings } from '../practice/metronome';

/** 依小節數算出播放計畫。換曲後小節數可能不同，所以交出算法而不是結果。 */
export type PlaybackPlanner = (barCount: number) => PlaybackPlan;

export interface PracticeFeel {
  /** 套用到目前與之後的每一首。播放中會短暫停頓，再從原處繼續。 */
  apply(planner: PlaybackPlanner): void;
}

export const DEFAULT_METRONOME: MetronomeSettings = { mode: 'beats', accentFirstBeat: true };

export const plannerFor =
  (metronome: MetronomeSettings): PlaybackPlanner =>
  (barCount) => ({ clicks: planClicks(metronome, barCount) });
