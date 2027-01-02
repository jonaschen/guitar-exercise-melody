import type { Exercise, ExerciseRequest } from '../domain/exercise';
import { generateExercise, type GenerationResult } from '../generation/generateExercise';
import type { Phrase } from '../domain/phrase';
import { phraseExercise } from '../generation/phraseExercise';
import { chosen, optionsFor } from '../generation/options';
import type { ExerciseView, Unsubscribe } from './ports';

export { optionsFor, type Locked } from '../generation/options';

/** 使用者可以選的設定。 */
export type ExerciseSettings = Pick<
  ExerciseRequest,
  'genre' | 'level' | 'chordVoicing' | 'chordColor' | 'accompaniment' | 'position' | 'melodyGoal' | 'key' | 'tempo' | 'barCount'
>;

/** 產生練習曲時送出的內容：設定，以及可有可無的參考段落。 */
export type GenerateSettings = ExerciseSettings & Pick<ExerciseRequest, 'reference'>;

export const DEFAULT_SETTINGS: ExerciseSettings = {
  genre: 'pop',
  level: 'beginner',
  chordVoicing: 'open',
  chordColor: 'triad',
  accompaniment: 'arpeggio',
  position: 'open',
  melodyGoal: 'none',
  key: 'G',
  tempo: 80,
  barCount: 4,
};
/** 換曲風或程度後，把不能選的設定換成第一個可選的，速度換成最接近的，其餘保留。 */
export function withinOptions(settings: ExerciseSettings): ExerciseSettings {
  const { keys, barCounts, tempo, chordVoicings, chordColors, accompaniments, positions, melodyGoals } = optionsFor(
    settings.genre,
    settings.level,
    settings,
  );
  return {
    ...settings,
    chordVoicing: chosen(chordVoicings, settings.chordVoicing),
    chordColor: chosen(chordColors, settings.chordColor),
    accompaniment: chosen(accompaniments, settings.accompaniment),
    position: chosen(positions, settings.position),
    melodyGoal: chosen(melodyGoals, settings.melodyGoal),
    key: chosen(keys, settings.key),
    tempo: Math.min(tempo.max, Math.max(tempo.min, settings.tempo)),
    barCount: chosen(barCounts, settings.barCount),
  };
}

/** 面板上由上到下的順序。 */
const SETTING_ORDER = [
  'genre', 'level', 'chordVoicing', 'chordColor', 'accompaniment', 'position', 'melodyGoal', 'key', 'tempo', 'barCount',
] as const satisfies readonly (keyof ExerciseSettings)[];

/** 哪些設定不同，依面板的順序。 */
export const settingsChanged = (before: ExerciseSettings, after: ExerciseSettings): (keyof ExerciseSettings)[] =>
  SETTING_ORDER.filter((name) => before[name] !== after[name]);

/** 預設曲固定用這個 seed，每次開啟網站都是同一首。 */
export const DEFAULT_SEED = 77;
/** 曲子編號就是 seed，由 0 到這個值；五位數以內方便抄寫。 */
export const MAX_SEED = 99_999;

/** 讀取使用者輸入的曲子編號，也接受全形數字；不合法時回傳 null。 */
export function parseSeed(text: string): number | null {
  const digits = text.normalize('NFKC').trim();
  if (!/^\d+$/.test(digits)) return null;
  const seed = Number(digits);
  return seed <= MAX_SEED ? seed : null;
}

export interface StudioState {
  exercise: Exercise | null;
  /** 最近一次無法產生的原因 */
  problem: string | null;
}

/** 依設定產生練習曲並交給樂譜顯示。一建立就有一首預設曲。 */
export class ExerciseStudio {
  readonly #view: ExerciseView;
  readonly #newSeed: () => number;
  readonly #listeners = new Set<() => void>();
  #state: StudioState = { exercise: null, problem: null };

  constructor(view: ExerciseView, newSeed: () => number) {
    this.#view = view;
    this.#newSeed = newSeed;
    this.#generate(DEFAULT_SETTINGS, DEFAULT_SEED);
  }

  /** 沒指定編號時換一首新的；指定時，相同的設定與編號得到同一首。 */
  generate(settings: GenerateSettings, seed = this.#newSeed()): void {
    this.#generate(settings, seed);
  }

  /** 改練使用者的段落，用目前選的曲風、調、速度與和弦伴奏。 */
  showPhrase(phrase: Phrase, settings: ExerciseSettings): void {
    this.#show(phraseExercise(phrase, settings));
  }

  /** 狀態沒變時回傳同一個物件。 */
  getState(): StudioState {
    return this.#state;
  }

  onStateChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #generate(settings: GenerateSettings, seed: number): void {
    this.#show(generateExercise({ ...settings, seed }));
  }

  #show(result: GenerationResult): void {
    if (result.ok) {
      this.#state = { exercise: result.exercise, problem: null };
      this.#view.show(result.exercise);
    } else {
      this.#state = { ...this.#state, problem: result.reason };
    }
    this.#listeners.forEach((listener) => listener());
  }
}
