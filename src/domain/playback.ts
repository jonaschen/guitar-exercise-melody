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

/** 標在譜上某個位置的數拍字幕；tick 由曲首算起。 */
export interface CountLabel {
  tick: Tick;
  text: string;
}
