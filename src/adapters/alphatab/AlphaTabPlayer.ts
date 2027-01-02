import './alphatab.css';
import { NotationElement, PlayerMode, synth } from '@coderline/alphatab';
import { DEFAULT_MIX, type Mixer, type Part } from '../../application/mixer';
import { DEFAULT_NOTATIONS, type Notation, type NotationView } from '../../application/notation';
import {
  COUNT_IN_AT_START,
  type BarRange,
  type PlaybackPosition,
  type RoundCounter,
  type ScoreView,
  type Transport,
  type TransportState,
  type Unsubscribe,
} from '../../application/ports';
import {
  DEFAULT_FEEL,
  plannerFor,
  type PlaybackPlanner,
  type PracticeFeel,
} from '../../application/practice';
import type { Theme, Themed } from '../../application/theme';
import type { Exercise } from '../../domain/exercise';
import type { CountLabel, PlaybackPlan } from '../../domain/playback';
import type { Tick } from '../../domain/time';
import { applyCountLabels } from './countLabelTexts';
import { LineScroller } from './LineScroller';
import { applyNotations } from './melodyNotations';
import { countableStart, endAtBarLines, replaceClicks, silenceBars } from './metronomeEvents';
import { gainOf } from './partGain';
import { beatStarts, inFirstRound, isSamePlan, roundAt, samePlace, startAt, TimedAlphaTabApi } from './playbackTiming';
import { PracticeCursor } from './PracticeCursor';
import { applyColors } from './scoreColors';
import { toAlphaTex, TRACK } from './toAlphaTex';

/** 重新載入播放資料時記住的事，之後用來恢復。 */
interface Resume {
  tick: number;
  isPlaying: boolean;
  /** 恢復後要數拍：原本還沒數完，或剛按下播放 */
  isCountingIn: boolean;
  /** 還有幾次載入沒完成；連續切換時可能超過一次 */
  pending: number;
}

export class AlphaTabPlayer implements ScoreView, NotationView, Transport, Mixer, PracticeFeel, PlaybackPosition, RoundCounter, Themed {
  readonly #api: TimedAlphaTabApi;
  readonly #scroller: LineScroller;
  readonly #cursor = new PracticeCursor();
  readonly #listeners = new Set<() => void>();
  readonly #roundListeners = new Set<() => void>();
  #loop: BarRange | null = null;
  /** 播放資料展開好幾輪時，現在是第幾輪，由 0 起算 */
  #round = 0;
  readonly #positionListeners = new Set<() => void>();
  #starts: readonly Tick[] = [];
  #position: Tick = 0;
  #mix = DEFAULT_MIX;
  #hasCountIn = COUNT_IN_AT_START;
  #labels: readonly CountLabel[] = [];
  #notations = DEFAULT_NOTATIONS;
  #exercise: Exercise | null = null;
  #planner = plannerFor(DEFAULT_FEEL);
  #isCountingIn = false;
  #resume: Resume | null = null;
  #state: TransportState = { status: 'loading', progress: 0 };

  /**
   * @param surface 樂譜畫在這個元素裡
   * @param assetBaseUrl `font/` 與 `soundfont/` 所在的網址，以 `/` 結尾
   */
  constructor(surface: HTMLElement, assetBaseUrl: string) {
    this.#api = new TimedAlphaTabApi(surface, {
      core: { fontDirectory: `${assetBaseUrl}font/` },
      // 曲子一律是標準調弦，不需要在譜上方說明
      notation: { elements: new Map([
          [NotationElement.GuitarTuning, false],
          [NotationElement.EffectLetRing, false], // 分解和弦全都延續，每一行都標會太擠
        ]) },
      player: {
        playerMode: PlayerMode.EnabledSynthesizer,
        soundFont: `${assetBaseUrl}soundfont/default.sf3`,
        // 預設可以在譜上拖曳選取範圍，點一下又會清除，會讓循環和控制項不一致。點譜仍可跳到那一拍
        enablePlaybackRangeSelection: false,
        // 內建的搖擺只有固定比例，改用播放計畫的時間
        playTripletFeel: false,
      },
    });
    this.#scroller = new LineScroller(surface);
    this.#api.customScrollHandler = this.#scroller;
    this.#api.customCursorHandler = this.#cursor;
    this.#api.scoreLoaded.on((score) => {
      applyCountLabels(score, this.#labels);
      applyNotations(score, this.#notations);
      this.#starts = beatStarts(score);
      // 換上新樂譜時，AlphaTab 會把各軌的靜音與音量重設
      (Object.keys(this.#mix) as Part[]).forEach((part) => this.#applyMix(part));
    });
    this.#api.soundFontLoad.on(({ loaded, total }) => {
      if (total > 0) this.#setState({ status: 'loading', progress: loaded / total });
    });
    this.#api.soundFontLoadFailed.on(() => this.#setState({ status: 'failed' }));
    this.#api.playerReady.on(() => this.#syncPlayback());
    this.#api.midiLoad.on((midi) => {
      const { clicks, mutedBars } = this.#plan();
      endAtBarLines(midi);
      replaceClicks(midi, clicks);
      silenceBars(midi, mutedBars);
    });
    // 在 AlphaTab 的事件處理中下的指令，要等處理完才執行，會和之後的設定對調順序，所以等事件結束再恢復
    this.#api.midiLoaded.on(() => queueMicrotask(() => this.#finishReload()));
    // 數拍時位置不動，第一次前進就是聽到曲子開始的時候。
    // 「播放中」的事件雖然在數完時會再送一次，但比聽到的早約 0.3 秒，不能用
    this.#api.playerPositionChanged.on(({ isSeek, currentTick }) => {
      const round = roundAt(currentTick, this.#api.repeat);
      if (!isSeek && round > this.#round) this.#finishRound();
      this.#round = round;
      this.#follow(currentTick);
      if (isSeek || !this.#isCountingIn) return;
      this.#isCountingIn = false;
      this.#cursor.finishCounting();
    });
    // 循環接回起點時也會觸發
    this.#api.playerFinished.on(() => {
      if (this.#loop) this.#finishRound();
      this.#round = 0;
    });
    this.#api.playerStateChanged.on(({ stopped, state }) => {
      if (this.#resume) return; // 重新載入會短暫停止，之後就恢復
      if (state === synth.PlayerState.Paused) {
        this.#isCountingIn = false;
        this.#cursor.cancelCounting();
      }
      this.#syncPlayback();
      if (stopped) this.#showStart();
    });
  }

  show(exercise: Exercise, labels: readonly CountLabel[]): void {
    this.#resume = null;
    this.#starts = [];
    this.#moveTo(0);
    this.#exercise = exercise;
    this.#labels = labels;
    const { toPlaybackTick, repeat } = this.#plan();
    Object.assign(this.#api, { timing: toPlaybackTick, repeat });
    this.#cursor.isUneven = exercise.feel === 'swing';
    this.#markLoop(null);
    this.#scroller.reset();
    // 只畫前兩軌；鼓軌不顯示，但仍在播放資料中
    this.#api.tex(toAlphaTex(exercise), [TRACK.melody, TRACK.chords]);
  }

  setLabels(labels: readonly CountLabel[]): void {
    this.#labels = labels;
    if (!this.#api.score) return;
    applyCountLabels(this.#api.score, labels);
    this.#api.render();
  }

  setNotations(shown: readonly Notation[]): void {
    this.#notations = shown;
    if (!this.#api.score) return;
    applyNotations(this.#api.score, shown);
    this.#api.render();
  }

  setTheme(theme: Theme): void {
    applyColors(this.#api.settings, theme);
    this.#api.updateSettings();
    if (this.#api.score) this.#api.render();
  }

  play(): void {
    this.#scroller.reset();
    if (this.#resume) {
      const tick = this.#startTick(this.#resume.tick);
      Object.assign(this.#resume, { tick, isPlaying: true, isCountingIn: this.#hasCountIn });
      return;
    }
    const tick = this.#startTick(this.#api.tickPosition);
    if (tick !== this.#api.tickPosition) this.#api.tickPosition = tick;
    this.#start(this.#hasCountIn);
  }

  pause(): void {
    if (this.#resume) this.#resume.isPlaying = false;
    else this.#api.pause();
  }

  stop(): void {
    if (this.#resume) Object.assign(this.#resume, { isPlaying: false, tick: 0 });
    this.#api.stop();
  }

  setSpeed(ratio: number): void {
    this.#api.playbackSpeed = ratio;
  }

  setLoop(range: BarRange | null): void {
    const current = this.#plan();
    const tick = this.#scoreTick(current);
    this.#markLoop(range);
    const start = range && this.#api.score?.masterBars[range.first - 1]?.start;
    this.#replaceWith(current, this.#plan(), start ?? tick); // 間隙靜音與隨機靜音都和循環的範圍有關
  }

  #markLoop(range: BarRange | null): void {
    this.#loop = range;
    const first = range && this.#api.score?.masterBars[range.first - 1];
    const last = range && this.#api.score?.masterBars[range.last - 1];
    const rounds = this.#plan().repeat?.rounds ?? 1;
    this.#api.isLooping = range !== null;
    this.#api.playbackRange =
      first && last
        ? { startTick: first.start, endTick: first.start + (last.start + last.calculateDuration() - first.start) * rounds }
        : null;
  }

  apply(planner: PlaybackPlanner): void {
    const current = this.#plan();
    this.#planner = planner;
    this.#replaceWith(current, this.#plan(), this.#scoreTick(current));
  }

  /** 現在的播放位置，換算成展開好幾輪之前的位置。 */
  #scoreTick({ repeat }: PlaybackPlan): Tick {
    return this.#resume?.tick ?? inFirstRound(this.#api.tickPosition, repeat);
  }

  /** 聽起來有改變時，重新載入播放資料，再由 tick 繼續。 */
  #replaceWith(current: PlaybackPlan, next: PlaybackPlan, tick: Tick): void {
    const { score, timing: before } = this.#api;
    const starts = score ? beatStarts(score) : [];
    if (isSamePlan(current, next, starts)) return;
    const after = next.toPlaybackTick;
    this.#resume ??= { tick, isPlaying: this.#isPlaying(), isCountingIn: this.#isCountingIn, pending: 0 };
    this.#resume.tick = samePlace(tick, starts, before, after);
    this.#resume.pending++;
    Object.assign(this.#api, { timing: after, repeat: next.repeat });
    this.#applyMix('metronome');
    this.#api.loadMidiForScore();
    // 展開的輪數變了，範圍的終點也跟著變。要等載入後再設定，AlphaTab 才找得到終點來標示範圍
    if (next.repeat || current.repeat) this.#markLoop(this.#loop);
    // 游標會沿用舊的時間，重新繪譜後才會更新
    if (starts.some((start) => before(start) !== after(start))) this.#api.render();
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

  onRound(listener: () => void): Unsubscribe {
    this.#roundListeners.add(listener);
    return () => this.#roundListeners.delete(listener);
  }

  getPosition(): Tick {
    return this.#position;
  }

  onPositionChange(listener: () => void): Unsubscribe {
    this.#positionListeners.add(listener);
    return () => this.#positionListeners.delete(listener);
  }

  #follow(tick: Tick): void {
    if (this.#resume) return; // 重新載入時會短暫回到曲首，之後就恢復
    this.#moveTo(startAt(inFirstRound(tick, this.#api.repeat), this.#starts, this.#api.timing));
  }

  #moveTo(position: Tick): void {
    if (position === this.#position) return;
    this.#position = position;
    this.#positionListeners.forEach((listener) => listener());
  }

  #finishRound(): void {
    this.#roundListeners.forEach((listener) => listener());
  }

  #plan(): PlaybackPlan {
    if (!this.#exercise) return { clicks: [], mutedBars: [], repeat: null, toPlaybackTick: (tick) => tick };
    return this.#planner(this.#exercise, this.#loop);
  }

  /** 直接讀取播放器的現況：音色檔還沒載入時，AlphaTab 也會送出「已暫停」事件。 */
  #syncPlayback(): void {
    if (!this.#api.isReadyForPlayback) return;
    this.#setState({ status: this.#isPlaying() ? 'playing' : 'paused' });
  }

  #applyMix(part: Part): void {
    const { muted, volume } = this.#mix[part];
    if (part === 'metronome') {
      // 節拍器沒有獨立的靜音開關。一下都不響時，AlphaTab 會自動補回整排，所以也用音量關掉
      const isSilent = muted || this.#plan().clicks.length === 0;
      this.#api.metronomeVolume = isSilent ? 0 : volume * gainOf('metronome', this.#exercise);
      this.#applyCountIn();
      return;
    }
    const track = this.#api.score?.tracks[TRACK[part]];
    if (!track) return;
    this.#api.changeTrackMute([track], muted);
    this.#api.changeTrackVolume([track], volume * gainOf(part, this.#exercise));
  }

  /** 音量是 0 時 AlphaTab 會直接跳過預備拍，所以開啟時至少留一點聲音。 */
  #applyCountIn(): void {
    this.#api.countInVolume = this.#hasCountIn
      ? Math.max(this.#mix.metronome.volume, 0.1) * gainOf('metronome', this.#exercise)
      : 0;
  }

  #finishReload(): void {
    const resume = this.#resume;
    if (!resume || --resume.pending > 0) return;
    this.#resume = null;
    this.#api.tickPosition = resume.tick;
    // 已經開始彈了就直接接下去，不重新數拍
    if (resume.isPlaying) this.#start(resume.isCountingIn);
    this.#syncPlayback();
  }

  #start(countsIn: boolean): void {
    if (!countsIn) this.#api.countInVolume = 0;
    this.#api.play();
    this.#applyCountIn();
    this.#isCountingIn = countsIn && this.#isPlaying();
    if (this.#isCountingIn) this.#cursor.startCounting();
  }

  #startTick(tick: number): number {
    return this.#hasCountIn ? countableStart(tick, this.#plan().clicks) : tick;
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
