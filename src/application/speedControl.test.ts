import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../domain/exercise';
import { DEFAULT_TRAINING, SpeedControl } from './speedControl';

const song = (tempo: number) => ({ request: { tempo } }) as Exercise;

function setUp(tempo = 80) {
  let finishRound = () => {};
  const player = { setSpeed: vi.fn() };
  const swing = { setSpeed: vi.fn() };
  const control = new SpeedControl({ current: [player], steady: swing }, {
    onRound: (listener) => {
      finishRound = listener;
      return () => false;
    },
  });
  control.show(song(tempo));
  const play = (rounds: number) => Array.from({ length: rounds }).forEach(() => finishRound());
  return { control, player, swing, play };
}

describe('SpeedControl', () => {
  it('手動調整時通知每一個對象；循環不會改變速度', () => {
    const { control, player, swing, play } = setUp();
    control.setSpeed(0.7);
    play(5);
    expect(player.setSpeed.mock.calls).toEqual([[0.7]]);
    expect(swing.setSpeed.mock.calls).toEqual([[0.7]]);
    expect(control.getState()).toEqual({ speed: 0.7, steadySpeed: 0.7, next: undefined });
  });

  it('漸進升速：每 2 輪加 4 BPM，到目標後停住；自動搖擺率固定用目標速度', () => {
    const { control, player, swing, play } = setUp();
    control.train({ ...DEFAULT_TRAINING, from: 0.9 });
    play(20);
    expect(player.setSpeed.mock.calls.flat()).toEqual([0.9, 0.95, 1]);
    expect(swing.setSpeed).not.toHaveBeenCalled(); // 原本就是原速
    expect(control.getState()).toMatchObject({ speed: 1, next: null });
  });

  it('手動調整會結束升速；關閉升速時停在目前的速度', () => {
    const { control, player, play } = setUp();
    control.train(DEFAULT_TRAINING);
    play(2);
    control.train(null);
    play(4);
    expect(control.getState()).toEqual({ speed: 0.8, steadySpeed: 0.8, next: undefined });
    control.train(DEFAULT_TRAINING);
    control.setSpeed(0.6);
    play(4);
    expect(player.setSpeed).toHaveBeenLastCalledWith(0.6);
  });

  it('換曲後保留手動的速度；正在升速時，依新曲的速度從頭開始', () => {
    const { control, play } = setUp();
    control.setSpeed(0.7);
    control.show(song(100));
    expect(control.getState().speed).toBe(0.7);
    control.train(DEFAULT_TRAINING);
    play(6);
    control.show(song(60));
    expect(control.getState()).toMatchObject({ speed: 0.75, next: { speed: 49 / 60, rounds: 2 } });
  });

  it('改變時通知，沒改變時回傳同一個物件', () => {
    const { control } = setUp();
    const listener = vi.fn();
    const stop = control.onStateChange(listener);
    expect(control.getState()).toBe(control.getState());
    control.setSpeed(0.5);
    stop();
    control.setSpeed(0.6);
    expect(listener).toHaveBeenCalledOnce();
  });
});
