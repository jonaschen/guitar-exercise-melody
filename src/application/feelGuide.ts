import { DEFAULT_FEEL, plannerFor, type FeelSettings, type MetronomeSettings, type PracticeFeel } from './practice';

/** 記住節拍器與搖擺率的設定，改變其中一項時一起交給播放器。換曲後保留。 */
export class FeelGuide {
  readonly #player: PracticeFeel;
  #settings = DEFAULT_FEEL;

  constructor(player: PracticeFeel) {
    this.#player = player;
  }

  get swingRatio(): number {
    return this.#settings.swingRatio;
  }

  setMetronome(metronome: MetronomeSettings): void {
    this.#change({ metronome });
  }

  setSwingRatio(swingRatio: number): void {
    this.#change({ swingRatio });
  }

  #change(changed: Partial<FeelSettings>): void {
    this.#settings = { ...this.#settings, ...changed };
    this.#player.apply(plannerFor(this.#settings));
  }
}
