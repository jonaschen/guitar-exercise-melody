import type { AlphaTabApi } from '@coderline/alphatab';

type ScrollHandler = NonNullable<AlphaTabApi['customScrollHandler']>;
type BeatBounds = Parameters<ScrollHandler['forceScrollTo']>[0];

/**
 * 游標換行時，把那一行捲入畫面；已完整可見就不動，練習者自己捲動時也不搶。
 *
 * AlphaTab 內建的捲動不知道畫面上方有固定的播放列。這裡交給瀏覽器捲動，
 * 由頁面的 `scroll-padding` 說明哪些範圍被遮住。
 */
export class LineScroller implements ScrollHandler {
  readonly #surface: HTMLElement;
  readonly #isPlaying: () => boolean;
  #line: number | null = null;

  constructor(surface: HTMLElement, isPlaying: () => boolean) {
    this.#surface = surface;
    this.#isPlaying = isPlaying;
  }

  /** 忘記目前在哪一行；下次播放時會重新確認那一行可見。 */
  reset(): void {
    this.#line = null;
  }

  onBeatCursorUpdating(beat: BeatBounds): void {
    const line = beat.barBounds.masterBarBounds.realBounds.y;
    const previous = this.#line;
    this.#line = line;
    if (line === previous) return;
    // 剛換上新曲時游標也會就位，這時不捲動
    if (previous === null && !this.#isPlaying()) return;
    this.#scroll();
  }

  forceScrollTo(beat: BeatBounds): void {
    this.#line = beat.barBounds.masterBarBounds.realBounds.y;
    this.#scroll();
  }

  [Symbol.dispose](): void {
    this.reset();
  }

  /** 小節游標與整行同高，而且已移到目前的小節。 */
  #scroll(): void {
    this.#surface.querySelector('.at-cursor-bar')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
