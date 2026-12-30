import type { AlphaTabApi } from '@coderline/alphatab';

type CursorHandler = NonNullable<AlphaTabApi['customCursorHandler']>;
type Place = Parameters<CursorHandler['placeBeatCursor']>;
type Transition = Parameters<CursorHandler['transitionBeatCursor']>;

/** AlphaTab 的游標模式：移向下一拍。型別有宣告，但套件沒有匯出這個列舉。 */
const TO_NEXT_BEAT = 1;

/**
 * 數預備拍時讓游標停在原處，數完才前進；其餘和 AlphaTab 內建的游標相同。
 *
 * AlphaTab 把數拍也當作播放中，這時若剛好更新游標（譜畫好了、跳到新位置），就會提早滑向下一拍，
 * 而且曲子真正開始時不再更新。所以先扣住那次移動，數完再放行。
 */
export class PracticeCursor implements CursorHandler {
  /** 音有長有短（搖擺）時設為 true */
  isUneven = false;
  #isCounting = false;
  #held: (() => void) | null = null;

  startCounting(): void {
    this.#isCounting = true;
    this.#held = null;
  }

  /** 數完，曲子開始。 */
  finishCounting(): void {
    this.#isCounting = false;
    this.#held?.();
    this.#held = null;
  }

  /** 還沒數完就暫停或停止。 */
  cancelCounting(): void {
    this.#isCounting = false;
    this.#held = null;
  }

  onAttach(): void {}

  onDetach(): void {}

  placeBarCursor(...[cursor, beat]: Parameters<CursorHandler['placeBarCursor']>): void {
    const { x, y, w, h } = beat.barBounds.masterBarBounds.visualBounds;
    cursor.setBounds(x, y, w, h);
  }

  placeBeatCursor(...[cursor, beat, startX]: Place): void {
    const { y, h } = beat.barBounds.masterBarBounds.visualBounds;
    cursor.transitionToX(0, startX);
    cursor.setBounds(startX, y, 1, h);
  }

  transitionBeatCursor(...[cursor, , startX, nextX, duration, mode]: Transition): void {
    // 用兩倍時間移動兩倍距離，稍微提早到達時才不會停頓。
    // 音有長有短時不這麼做：短音走得快，會衝過下一個長音
    const factor = Number(mode) === TO_NEXT_BEAT && !this.isUneven ? 2 : 1;
    const move = () => cursor.transitionToX(duration * factor, startX + (nextX - startX) * factor);
    if (this.#isCounting) this.#held = move;
    else move();
  }
}
