import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TRAINING, type SpeedState } from '../application/speedControl';
import { SpeedTrainer } from './SpeedTrainer';

afterEach(cleanup);

const off: SpeedState = { speed: 1, steadySpeed: 1, next: undefined };
const on: SpeedState = { speed: 0.75, steadySpeed: 1, next: { speed: 0.8, rounds: 2 } };
function setUp(state: SpeedState, isLooping = true) {
  const onTrain = vi.fn();
  const view = (shown: SpeedState) => <SpeedTrainer tempo={80} state={shown} isLooping={isLooping} onTrain={onTrain} />;
  const { rerender } = render(view(state));
  return { onTrain, become: (next: SpeedState) => rerender(view(next)) };
}
const toggle = () => screen.getByRole('checkbox', { name: '漸進升速' });
const picker = (name: string) => screen.getByRole<HTMLSelectElement>('combobox', { name });
const choose = (name: string, value: string) => fireEvent.change(picker(name), { target: { value } });
const status = () => screen.getByRole('status').textContent;

describe('SpeedTrainer', () => {
  it('預設關閉；開啟後每 2 輪加 4 BPM，再按一次關閉', () => {
    const { onTrain, become } = setUp(off);
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(toggle());
    expect(onTrain).toHaveBeenLastCalledWith(DEFAULT_TRAINING);
    become(on);
    expect(['起始速度', '目標速度', '每幾輪', '每次加多少 BPM'].map((name) => picker(name).value)).toEqual(['60', '80', '2', '4']);
    fireEvent.click(toggle());
    expect(onTrain).toHaveBeenLastCalledWith(null);
  });

  it('顯示目前速度、還有幾輪加快，以及已到目標', () => {
    const { become } = setUp(on);
    expect(status()).toBe('目前 60 BPM，再 2 輪升到 64 BPM。');
    become({ speed: 1, steadySpeed: 1, next: null });
    expect(status()).toBe('已到目標 80 BPM。');
  });

  it('沒有循環時提醒先開啟', () => {
    setUp(on, false);
    expect(status()).toContain('請先按「循環」');
  });

  it('可選範圍是 50%–120%；起始超過目標時，目標跟著移動，反之亦然', () => {
    const { onTrain } = setUp(on);
    const options = [...picker('起始速度').options].map(({ value }) => Number(value));
    expect([options[0], options.at(-1)]).toEqual([40, 96]);
    choose('起始速度', '88');
    expect(onTrain).toHaveBeenLastCalledWith({ ...DEFAULT_TRAINING, from: 1.1, to: 1.1 });
    choose('目標速度', '60');
    expect(onTrain).toHaveBeenLastCalledWith({ ...DEFAULT_TRAINING, from: 0.75, to: 0.75 });
  });

  it('固定階梯不需要起始、目標與每次加多少', () => {
    const { onTrain } = setUp(on);
    choose('升速方式', 'stairs');
    expect(onTrain).toHaveBeenLastCalledWith({ ...DEFAULT_TRAINING, mode: 'stairs' });
    expect(screen.queryByRole('combobox', { name: '起始速度' })).toBeNull();
    choose('每幾輪', '3');
    expect(onTrain).toHaveBeenLastCalledWith({ ...DEFAULT_TRAINING, mode: 'stairs', roundsPerStep: 3 });
    fireEvent.click(screen.getByRole('button', { name: '從頭開始' }));
    expect(onTrain).toHaveBeenCalledTimes(3);
  });
});
