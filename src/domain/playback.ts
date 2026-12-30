import type { Tick } from './time';

/** 節拍器響一下。 */
export interface Click {
  tick: Tick;
  accent: boolean;
}

/** 一首曲子怎麼播放，由 practice 算出，adapter 只負責套用。 */
export interface PlaybackPlan {
  clicks: Click[];
}
