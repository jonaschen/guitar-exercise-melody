import type { AlphaTabApi } from '@coderline/alphatab';

type ScrollHandler = NonNullable<AlphaTabApi['customScrollHandler']>;
type BeatBounds = Parameters<ScrollHandler['forceScrollTo']>[0];

/**
 * 播放時游標換行，就把那一行捲入畫面；已完整可見就不動，練習者自己捲動時也不搶。
 *
 * AlphaTab 內建的捲動不知道畫面上方有固定的播放列。這裡放一個和整行同高、看不見的標記，
 * 交給瀏覽器捲動，由標記的 `scroll-margin`（`.score-line`）說明播放列遮住多少。
 */
export class LineScroller implements ScrollHandler {
  readonly #marker = document.createElement('div');
  /** 目前所在的行；換上新曲後還沒播放過時是 null。 */
  #line: number | null = null;

  constructor(surface: HTMLElement) {
    this.#marker.className = 'score-line';
    surface.append(this.#marker);
  }

  /** 忘記目前在哪一行；下次播放時會重新確認那一行可見。 */
  reset(): void {
    this.#line = null;
  }

  /** 播放中每一拍都會呼叫。 */
  onBeatCursorUpdating(beat: BeatBounds): void {
    const line = beat.barBounds.masterBarBounds.realBounds.y;
    if (line === this.#line) return;
    this.#line = line;
    this.#scrollTo(beat);
  }

  /** 停止或播完後，AlphaTab 會移回游標，但不會要求捲動。還沒播放過就不動。 */
  returnTo(beat: BeatBounds): void {
    if (this.#line === null) return;
    this.reset();
    this.#scrollTo(beat);
  }

  /** AlphaTab 在暫停時呼叫。這時練習者可能正在看別行，所以不動。 */
  forceScrollTo(): void {}

  [Symbol.dispose](): void {
    this.#marker.remove();
  }

  #scrollTo(beat: BeatBounds): void {
    const { y, h } = beat.barBounds.masterBarBounds.visualBounds;
    Object.assign(this.#marker.style, { top: `${y}px`, height: `${h}px` });
    this.#marker.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
