import type { Exercise } from '../domain/exercise';

export type Unsubscribe = () => void;

export interface ScoreView {
  show(exercise: Exercise): void;
}

export type TransportState =
  /** 音色檔載入中，progress 為 0–1 */
  | { status: 'loading'; progress: number }
  | { status: 'failed' }
  | { status: 'paused' }
  | { status: 'playing' };

/** 一段連續的小節，含頭尾，由 1 起算。 */
export interface BarRange {
  first: number;
  last: number;
}

export interface Transport {
  play(): void;
  pause(): void;
  /** 停止並回到曲首；循環時回到範圍的起點。 */
  stop(): void;
  /** 1 是原速；播放中立即生效，音高不變，換曲後保留。 */
  setSpeed(ratio: number): void;
  /** 只循環播放這幾小節，並從範圍的起點開始；null 恢復播放整首。換曲時自動清除。 */
  setLoop(range: BarRange | null): void;
  /** 狀態沒變時回傳同一個物件。 */
  getState(): TransportState;
  onStateChange(listener: () => void): Unsubscribe;
}
