import type { Tick } from './time';

/** 節拍器響一下。 */
export interface Click {
  tick: Tick;
  accent: boolean;
}

/** 一段連續的小節，含頭尾，由 1 起算。 */
export interface BarRange {
  first: number;
  last: number;
}

/** 循環的範圍展開成好幾輪，每輪的節拍器可以不同。 */
export interface Repeat extends BarRange {
  rounds: number;
}

/** 一首曲子怎麼播放，由 practice 算出，adapter 只負責套用。 */
export interface PlaybackPlan {
  /** 展開好幾輪時，位置依實際播放的順序計算 */
  clicks: Click[];
  /** 旋律、和弦與鼓都不響的小節，由 0 起算，和 clicks 一樣依播放的順序 */
  mutedBars: number[];
  /** null 表示照譜播放一次 */
  repeat: Repeat | null;
  /** 譜上的位置換算成播放的位置，都由曲首算起；例如搖擺會把反拍往後移 */
  toPlaybackTick: (tick: Tick) => Tick;
}

/** 標在譜上某個位置的數拍字幕；tick 由曲首算起。 */
export interface CountLabel {
  tick: Tick;
  text: string;
}
