import {
  DEFAULT_FEEL,
  plannerFor,
  type FeelSettings,
  type MetronomeSettings,
  type PracticeFeel,
  type SwingSetting,
} from './practice';

/** 停止拖曳多久後才套用。每次套用播放都會停頓一下，所以拖曳途中不套用。 */
const SETTLE_MILLISECONDS = 250;

/** 記住節拍器、搖擺率與速度，改變其中一項時一起交給播放器。換曲後保留。 */
export class FeelGuide {
  readonly #player: PracticeFeel;
  #settings = DEFAULT_FEEL;
  #waiting: ReturnType<typeof setTimeout> | undefined;

  constructor(player: PracticeFeel) {
    this.#player = player;
  }

  get swing(): SwingSetting {
    return this.#settings.swing;
  }

  /** 立即套用。 */
  setMetronome(metronome: MetronomeSettings): void {
    this.#settings = { ...this.#settings, metronome };
    this.#apply();
  }

  setSwing(swing: SwingSetting): void {
    this.#settleOn({ swing });
  }

  /** 1 是原速。只用來決定自動的搖擺率，不改變播放速度。 */
  setSpeed(speed: number): void {
    this.#settleOn({ speed });
  }

  #settleOn(changed: Partial<FeelSettings>): void {
    this.#settings = { ...this.#settings, ...changed };
    clearTimeout(this.#waiting);
    this.#waiting = setTimeout(() => this.#apply(), SETTLE_MILLISECONDS);
  }

  #apply(): void {
    clearTimeout(this.#waiting);
    this.#player.apply(plannerFor(this.#settings));
  }
}
