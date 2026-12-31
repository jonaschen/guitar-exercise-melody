/** 旋律可以用哪幾種譜顯示。 */
export type Notation = 'standard' | 'numbered' | 'tab';

/** 一開始不顯示旋律的六線譜：直接看格數會跳過讀譜。和弦的六線譜不受影響。 */
export const DEFAULT_NOTATIONS: readonly Notation[] = ['standard', 'numbered'];

export interface NotationView {
  /** 只重新繪譜，不影響播放；換曲後保留。 */
  setNotations(shown: readonly Notation[]): void;
}
