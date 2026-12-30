import type { Exercise } from '../domain/exercise';
import type { CountLabel } from '../domain/playback';
import { effectiveTempo } from '../domain/tempo';
import { countLabels, type CountSystem } from '../practice/countLabels';
import type { ExerciseView, ScoreView, Transport } from './ports';

export type CountStyle = 'off' | CountSystem;

export const DEFAULT_COUNT_STYLE: CountStyle = 'traditional';

const areSame = (a: readonly CountLabel[], b: readonly CountLabel[]) =>
  a.length === b.length && a.every(({ tick, text }, index) => tick === b[index]!.tick && text === b[index]!.text);

/** 決定譜上的數拍字幕：依數法與實際播放速度推算，需要時才請樂譜更新。 */
export class CountGuide implements ExerciseView {
  readonly #view: ScoreView;
  readonly #transport: Pick<Transport, 'getState' | 'onStateChange'>;
  #exercise: Exercise | null = null;
  #style = DEFAULT_COUNT_STYLE;
  #speed = 1;
  #shown: readonly CountLabel[] = [];

  constructor(view: ScoreView, transport: Pick<Transport, 'getState' | 'onStateChange'>) {
    this.#view = view;
    this.#transport = transport;
    transport.onStateChange(() => this.#updateUnlessPlaying());
  }

  show(exercise: Exercise): void {
    this.#exercise = exercise;
    this.#shown = this.#labels();
    this.#view.show(exercise, this.#shown);
  }

  /** 立即生效；換曲後保留。 */
  setStyle(style: CountStyle): void {
    this.#style = style;
    this.#update();
  }

  /** 1 是原速。播放中跨過精簡的門檻時，停下來才更新，避免重新排版打斷練習。 */
  setSpeed(ratio: number): void {
    this.#speed = ratio;
    this.#updateUnlessPlaying();
  }

  #updateUnlessPlaying(): void {
    if (this.#transport.getState().status !== 'playing') this.#update();
  }

  #update(): void {
    const labels = this.#labels();
    if (areSame(labels, this.#shown)) return;
    this.#shown = labels;
    this.#view.setLabels(labels);
  }

  #labels(): CountLabel[] {
    if (!this.#exercise || this.#style === 'off') return [];
    return countLabels(this.#exercise, this.#style, effectiveTempo(this.#exercise.request.tempo, this.#speed));
  }
}
