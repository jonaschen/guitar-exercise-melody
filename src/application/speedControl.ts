import type { Exercise } from '../domain/exercise';
import { progressAfter, type Progress, type SpeedTraining } from '../practice/speedSteps';
import type { ExerciseView, RoundCounter, Unsubscribe } from './ports';

export { DEFAULT_TRAINING, ROUNDS_PER_STEP, SPEED_RANGE, SPEED_STEPS } from '../practice/speedSteps';
export type { Progress, SpeedTraining } from '../practice/speedSteps';

interface SpeedTarget {
  setSpeed(ratio: number): void;
}

/** 速度改變時要通知的對象。 */
export interface SpeedTargets {
  /** 播放器與數拍字幕，跟著目前的速度 */
  current: readonly SpeedTarget[];
  /**
   * 自動搖擺率。改變時要重新載入，播放會停頓一下，
   * 所以漸進升速時固定用目標速度，不在途中改變。
   */
  steady: SpeedTarget;
}

export interface SpeedState {
  /** 1 是原速 */
  speed: number;
  /** 決定自動搖擺率的速度 */
  steadySpeed: number;
  /** 沒有在漸進升速時是 undefined */
  next: Progress['next'] | undefined;
}

/** 管理播放速度：手動調整，或每循環幾輪自動加快。換曲後保留手動的速度，升速則從頭開始。 */
export class SpeedControl implements ExerciseView {
  readonly #targets: SpeedTargets;
  readonly #listeners = new Set<() => void>();
  #tempo = 0;
  #training: SpeedTraining | null = null;
  #rounds = 0;
  #state: SpeedState = { speed: 1, steadySpeed: 1, next: undefined };

  constructor(targets: SpeedTargets, counter: RoundCounter) {
    this.#targets = targets;
    counter.onRound(() => {
      if (!this.#training) return;
      this.#rounds++;
      this.#follow(this.#training);
    });
  }

  show(exercise: Exercise): void {
    this.#tempo = exercise.request.tempo;
    if (this.#training) this.train(this.#training);
  }

  /** 手動調整，同時結束漸進升速。 */
  setSpeed(speed: number): void {
    this.#training = null;
    this.#update({ speed, steadySpeed: speed, next: undefined });
  }

  /** 由起始速度開始；已經在升速時，從頭再來。null 結束升速，停在目前的速度。 */
  train(training: SpeedTraining | null): void {
    if (!training) {
      this.setSpeed(this.#state.speed);
      return;
    }
    this.#training = training;
    this.#rounds = 0;
    this.#follow(training);
  }

  /** 狀態沒變時回傳同一個物件。 */
  getState(): SpeedState {
    return this.#state;
  }

  onStateChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #follow(training: SpeedTraining): void {
    const { speed, next } = progressAfter(this.#rounds, training, this.#tempo);
    this.#update({ speed, next, steadySpeed: progressAfter(Infinity, training, this.#tempo).speed });
  }

  #update(state: SpeedState): void {
    const before = this.#state;
    this.#state = state;
    if (state.speed !== before.speed) this.#targets.current.forEach((target) => target.setSpeed(state.speed));
    if (state.steadySpeed !== before.steadySpeed) this.#targets.steady.setSpeed(state.steadySpeed);
    this.#listeners.forEach((listener) => listener());
  }
}
