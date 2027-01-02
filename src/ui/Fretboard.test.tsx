import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Exercise } from '../domain/exercise';
import { Fretboard } from './Fretboard';

afterEach(cleanup);

function setUp(exercise: Exercise) {
  let tick = 0;
  const listeners = new Set<() => void>();
  const { unmount } = render(
    <Fretboard
      exercise={exercise}
      position={{
        getPosition: () => tick,
        onPositionChange: (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      }}
    />,
  );
  const moveTo = (next: number) =>
    act(() => {
      tick = next;
      listeners.forEach((listener) => listener());
    });
  return { moveTo, listeners, unmount };
}
const label = () => screen.getByRole('img').getAttribute('aria-label');

describe('Fretboard', () => {
  it('跟著播放位置，標出正在彈的弦格與當下的和弦', () => {
    const value = { base: 2, dotted: false, triplet: false } as const;
    const voicing = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
    const exercise = {
      bars: [
        {
          melody: [
            { kind: 'note', start: 0, value, pitch: 62, position: { string: 2, fret: 3 } },
            { kind: 'rest', start: 1920, value },
          ],
          chords: [{ start: 0, value, symbol: 'G', voicing }],
          drums: [],
        },
        {
          melody: [{ kind: 'note', start: 0, value, pitch: 64, position: { string: 1, fret: 0 } }],
          chords: [{ start: 0, value, symbol: 'C', voicing }],
          drums: [],
        },
      ],
    } satisfies Pick<Exercise, 'bars'>;
    const { moveTo, listeners, unmount } = setUp(exercise as Pick<Exercise, 'bars'> as Exercise);
    const playing = () => document.querySelector<SVGElement>('circle.playing')?.dataset['place'];
    expect([label(), playing()]).toEqual(['指板：G 和弦，第 2 弦第 3 格', '2-3']);
    moveTo(1920);
    expect([label(), playing()]).toEqual(['指板：G 和弦，休止', undefined]);
    moveTo(3840);
    expect([label(), playing()]).toEqual(['指板：C 和弦，第 1 弦空弦', '1-0']);
    unmount();
    expect(listeners.size).toBe(0);
  });
});
