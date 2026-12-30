import { describe, expect, it, vi } from 'vitest';
import { PracticeCursor } from './PracticeCursor';

type Transition = Parameters<PracticeCursor['transitionBeatCursor']>;
const TO_NEXT_BEAT = 1 as unknown as Transition[5];
const TO_END_OF_BEAT = 2 as unknown as Transition[5];

function setUp(isUneven: boolean) {
  const cursor = new PracticeCursor();
  cursor.isUneven = isUneven;
  const transitionToX = vi.fn();
  const move = (mode = TO_NEXT_BEAT) =>
    cursor.transitionBeatCursor({ transitionToX } as unknown as Transition[0], {} as Transition[1], 100, 150, 200, mode);
  return { cursor, transitionToX, move };
}

describe('PracticeCursor', () => {
  it('直拍時多走一段，提早到達才不會停頓', () => {
    const { transitionToX, move } = setUp(false);
    move();
    expect(transitionToX.mock.calls).toEqual([[400, 200]]);
  });

  it('搖擺時走到下一個音為止，短音才不會衝過頭', () => {
    const { transitionToX, move } = setUp(true);
    move();
    expect(transitionToX.mock.calls).toEqual([[200, 150]]);
  });

  it('一行的最後一個音走到行尾為止', () => {
    const { transitionToX, move } = setUp(false);
    move(TO_END_OF_BEAT);
    expect(transitionToX.mock.calls).toEqual([[200, 150]]);
  });

  it('數拍時扣住，數完才移動；取消就不動', () => {
    const { cursor, transitionToX, move } = setUp(true);
    cursor.startCounting();
    move();
    expect(transitionToX).not.toHaveBeenCalled();
    cursor.finishCounting();
    expect(transitionToX).toHaveBeenCalledOnce();
    cursor.startCounting();
    move();
    cursor.cancelCounting();
    cursor.finishCounting();
    expect(transitionToX).toHaveBeenCalledOnce();
  });
});
