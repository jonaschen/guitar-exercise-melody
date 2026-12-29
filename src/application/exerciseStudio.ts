import type { Exercise, ExerciseRequest } from '../domain/exercise';
import { generateExercise } from '../generation/generateExercise';
import type { ScoreView, Unsubscribe } from './ports';

export { optionsFor } from '../generation/options';

/** 使用者目前可以選的設定。其餘的練習目標隨 Story 加入。 */
export type ExerciseSettings = Pick<ExerciseRequest, 'genre' | 'level' | 'key' | 'tempo' | 'barCount'>;

export const DEFAULT_SETTINGS: ExerciseSettings = {
  genre: 'pop',
  level: 'beginner',
  key: 'G',
  tempo: 80,
  barCount: 4,
};
/** 預設曲固定用這個 seed，每次開啟網站都是同一首。 */
export const DEFAULT_SEED = 77;

export interface StudioState {
  exercise: Exercise | null;
  /** 最近一次無法產生的原因 */
  problem: string | null;
}

/** 依設定產生練習曲並交給樂譜顯示。一建立就有一首預設曲。 */
export class ExerciseStudio {
  readonly #view: ScoreView;
  readonly #newSeed: () => number;
  readonly #listeners = new Set<() => void>();
  #state: StudioState = { exercise: null, problem: null };

  constructor(view: ScoreView, newSeed: () => number) {
    this.#view = view;
    this.#newSeed = newSeed;
    this.#generate(DEFAULT_SETTINGS, DEFAULT_SEED);
  }

  generate(settings: ExerciseSettings): void {
    this.#generate(settings, this.#newSeed());
  }

  /** 狀態沒變時回傳同一個物件。 */
  getState(): StudioState {
    return this.#state;
  }

  onStateChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #generate(settings: ExerciseSettings, seed: number): void {
    const result = generateExercise({
      ...settings,
      chordVoicing: 'open',
      chordColor: 'triad',
      position: 'open',
      melodyGoal: 'none',
      seed,
    });
    if (result.ok) {
      this.#state = { exercise: result.exercise, problem: null };
      this.#view.show(result.exercise);
    } else {
      this.#state = { ...this.#state, problem: result.reason };
    }
    this.#listeners.forEach((listener) => listener());
  }
}
