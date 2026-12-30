import './alphatab.css';
import { AlphaTabApi, NotationElement, PlayerMode, synth } from '@coderline/alphatab';
import { DEFAULT_MIX, type Mixer, type Part } from '../../application/mixer';
import {
  COUNT_IN_AT_START,
  type BarRange,
  type ScoreView,
  type Transport,
  type TransportState,
  type Unsubscribe,
} from '../../application/ports';
import type { Exercise } from '../../domain/exercise';
import { LineScroller } from './LineScroller';
import { toAlphaTex, TRACK } from './toAlphaTex';

export class AlphaTabPlayer implements ScoreView, Transport, Mixer {
  readonly #api: AlphaTabApi;
  readonly #scroller: LineScroller;
  readonly #listeners = new Set<() => void>();
  #loop: BarRange | null = null;
  #mix = DEFAULT_MIX;
  #hasCountIn = COUNT_IN_AT_START;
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
        // 預設可以在譜上拖曳選取範圍，點一下又會清除，會讓循環和控制項不一致。點譜仍可跳到那一拍
        enablePlaybackRangeSelection: false,
      },
    });
    this.#scroller = new LineScroller(surface);
    this.#api.customScrollHandler = this.#scroller;
    // 換上新樂譜時，AlphaTab 會把各軌的靜音與音量重設
    this.#api.scoreLoaded.on(() => (Object.keys(this.#mix) as Part[]).forEach((part) => this.#applyMix(part)));
    this.#api.soundFontLoad.on(({ loaded, total }) => {
      if (total > 0) this.#setState({ status: 'loading', progress: loaded / total });
    });
    this.#api.soundFontLoadFailed.on(() => this.#setState({ status: 'failed' }));
    this.#api.playerReady.on(() => this.#syncPlayback());
    this.#api.playerStateChanged.on(({ stopped }) => {
      this.#syncPlayback();
      if (stopped) this.#showStart();
    });
  }

  show(exercise: Exercise): void {
    this.setLoop(null);
    this.#scroller.reset();
    // 只畫前兩軌；鼓軌不顯示，但仍在播放資料中
    this.#api.tex(toAlphaTex(exercise), [TRACK.melody, TRACK.chords]);
  }

  play(): void {
    this.#scroller.reset();
    this.#api.play();
  }

  pause(): void {
    this.#api.pause();
  }

  stop(): void {
    this.#api.stop();
  }

  setSpeed(ratio: number): void {
    this.#api.playbackSpeed = ratio;
  }

  setLoop(range: BarRange | null): void {
    this.#loop = range;
    const first = range && this.#api.score?.masterBars[range.first - 1];
    const last = range && this.#api.score?.masterBars[range.last - 1];
    this.#api.isLooping = range !== null;
    this.#api.playbackRange =
      first && last ? { startTick: first.start, endTick: last.start + last.calculateDuration() } : null;
  }

  setCountIn(enabled: boolean): void {
    this.#hasCountIn = enabled;
    this.#applyCountIn();
  }

  setMuted(part: Part, muted: boolean): void {
    this.#mix = { ...this.#mix, [part]: { ...this.#mix[part], muted } };
    this.#applyMix(part);
  }

  setVolume(part: Part, volume: number): void {
    this.#mix = { ...this.#mix, [part]: { ...this.#mix[part], volume } };
    this.#applyMix(part);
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
    this.#setState({ status: this.#isPlaying() ? 'playing' : 'paused' });
  }

  #applyMix(part: Part): void {
    const { muted, volume } = this.#mix[part];
    if (part === 'metronome') {
      // 節拍器沒有獨立的靜音開關
      this.#api.metronomeVolume = muted ? 0 : volume;
      this.#applyCountIn();
      return;
    }
    const track = this.#api.score?.tracks[TRACK[part]];
    if (!track) return;
    this.#api.changeTrackMute([track], muted);
    this.#api.changeTrackVolume([track], volume);
  }

  /** 音量是 0 時 AlphaTab 會直接跳過預備拍，所以開啟時至少留一點聲音。 */
  #applyCountIn(): void {
    this.#api.countInVolume = this.#hasCountIn ? Math.max(this.#mix.metronome.volume, 0.1) : 0;
  }

  /** 停止與自然播完都會回到曲首，或循環的起點。 */
  #showStart(): void {
    const bar = (this.#loop?.first ?? 1) - 1;
    const firstBeat = this.#api.score?.tracks[TRACK.melody]?.staves[0]?.bars[bar]?.voices[0]?.beats[0];
    const bounds = firstBeat && this.#api.boundsLookup?.findBeat(firstBeat);
    if (bounds) this.#scroller.returnTo(bounds);
  }

  #isPlaying(): boolean {
    return this.#api.playerState === synth.PlayerState.Playing;
  }

  #setState(state: TransportState): void {
    this.#state = state;
    this.#listeners.forEach((listener) => listener());
  }
}
