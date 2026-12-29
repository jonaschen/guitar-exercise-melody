import './alphatab.css';
import { AlphaTabApi, NotationElement, PlayerMode, synth } from '@coderline/alphatab';
import type { ScoreView, Transport, TransportState, Unsubscribe } from '../../application/ports';
import type { Exercise } from '../../domain/exercise';
import { toAlphaTex, TRACK } from './toAlphaTex';

export class AlphaTabPlayer implements ScoreView, Transport {
  readonly #api: AlphaTabApi;
  readonly #listeners = new Set<() => void>();
  #state: TransportState = { status: 'loading', progress: 0 };

  /**
   * @param surface 樂譜畫在這個元素裡
   * @param assetBaseUrl `font/` 與 `soundfont/` 所在的網址，以 `/` 結尾
   */
  constructor(surface: HTMLElement, assetBaseUrl: string) {
    this.#api = new AlphaTabApi(surface, {
      core: { fontDirectory: `${assetBaseUrl}font/` },
      // 曲子一律是標準調弦，不需要在譜上方說明
      notation: { elements: new Map([[NotationElement.GuitarTuning, false]]) },
      player: {
        playerMode: PlayerMode.EnabledSynthesizer,
        soundFont: `${assetBaseUrl}soundfont/default.sf3`,
      },
    });
    this.#api.soundFontLoad.on(({ loaded, total }) => {
      if (total > 0) this.#setState({ status: 'loading', progress: loaded / total });
    });
    this.#api.soundFontLoadFailed.on(() => this.#setState({ status: 'failed' }));
    this.#api.playerReady.on(() => this.#syncPlayback());
    this.#api.playerStateChanged.on(() => this.#syncPlayback());
  }

  show(exercise: Exercise): void {
    // 只畫前兩軌；鼓軌不顯示，但仍在播放資料中
    this.#api.tex(toAlphaTex(exercise), [TRACK.melody, TRACK.chords]);
  }

  play(): void {
    this.#api.play();
  }

  pause(): void {
    this.#api.pause();
  }

  getState(): TransportState {
    return this.#state;
  }

  onStateChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** 直接讀取播放器的現況：音色檔還沒載入時，AlphaTab 也會送出「已暫停」事件。 */
  #syncPlayback(): void {
    if (!this.#api.isReadyForPlayback) return;
    this.#setState({ status: this.#api.playerState === synth.PlayerState.Playing ? 'playing' : 'paused' });
  }

  #setState(state: TransportState): void {
    this.#state = state;
    this.#listeners.forEach((listener) => listener());
  }
}
