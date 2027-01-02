import type { Exercise } from '../domain/exercise';
import type { BarRange, CountLabel } from '../domain/playback';
import type { Tick } from '../domain/time';

export type { BarRange } from '../domain/playback';

export type Unsubscribe = () => void;

export interface ExerciseView {
  show(exercise: Exercise): void;
}

export interface ScoreView {
  show(exercise: Exercise, labels: readonly CountLabel[]): void;
  /** 換掉目前這首的字幕。只重新繪譜，不影響播放。 */
  setLabels(labels: readonly CountLabel[]): void;
}

export type TransportState =
  /** 音色檔載入中，progress 為 0–1 */
  | { status: 'loading'; progress: number }
  | { status: 'failed' }
  | { status: 'paused' }
  | { status: 'playing' };

/** 開啟網站時，預備拍是否開啟；畫面與播放器都由這裡取得。 */
export const COUNT_IN_AT_START = true;

/** 播放到哪裡。只在換到下一個音或休止時通知。 */
export interface PlaybackPosition {
  /** 目前這個音在譜上的起點，由曲首算起；和搖擺、循環了幾輪無關 */
  getPosition(): Tick;
  onPositionChange(listener: () => void): Unsubscribe;
}

/** 循環播放時，每播完一輪通知一次。 */
export interface RoundCounter {
  onRound(listener: () => void): Unsubscribe;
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
  /** 開啟時，每次播放前先數至少一小節；循環接回起點時不重數。音量跟著節拍器，但不受靜音影響。 */
  setCountIn(enabled: boolean): void;
  /** 狀態沒變時回傳同一個物件。 */
  getState(): TransportState;
  onStateChange(listener: () => void): Unsubscribe;
}
