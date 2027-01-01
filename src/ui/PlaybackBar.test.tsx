import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Transport, TransportState } from '../application/ports';
import { PlaybackBar } from './PlaybackBar';

afterEach(cleanup);

function setUp(initial: TransportState, speed = 1) {
  let state = initial;
  const listeners = new Set<() => void>();
  const transport = {
    play: vi.fn(),
    pause: vi.fn(),
    stop: vi.fn(),
    setSpeed: vi.fn(),
    setLoop: vi.fn(),
    setCountIn: vi.fn(),
    getState: () => state,
    onStateChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  } satisfies Transport;
  const become = (next: TransportState) =>
    act(() => {
      state = next;
      listeners.forEach((listener) => listener());
    });
  const onSpeedChange = vi.fn();
  const Bar = () => {
    const [ratio, setRatio] = useState(speed);
    const change = (next: number) => {
      setRatio(next);
      onSpeedChange(next);
    };
    return <PlaybackBar transport={transport} tempo={80} speed={ratio} onSpeedChange={change} />;
  };
  const { unmount } = render(
    <>
      <Bar />
      <button type="button">其他按鈕</button>
      <input aria-label="文字" />
    </>,
  );
  return { transport, onSpeedChange, become, listeners, unmount };
}

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
/** 速度的數字也是狀態區，所以用內容區分。 */
const loadingText = () =>
  screen.getAllByRole('status').map(({ textContent }) => textContent).find((text) => text.includes('音色檔'));
const speed = () => screen.getByRole<HTMLInputElement>('slider', { name: '播放速度' });
/** 回傳瀏覽器是否仍會執行該按鍵原本的動作。 */
const press = (key: string, target: Element = document.body, options = {}) =>
  fireEvent.keyDown(target, { key, ...options });

describe('播放、暫停與停止', () => {
  it('音色檔載入中：按鈕停用並顯示進度', () => {
    const { become } = setUp({ status: 'loading', progress: 0 });
    expect(button('播放').disabled).toBe(true);
    expect(button('停止').disabled).toBe(true);
    expect(loadingText()).toContain('0%');

    become({ status: 'loading', progress: 0.426 });
    expect(screen.getByRole<HTMLProgressElement>('progressbar').value).toBeCloseTo(0.426);
    expect(loadingText()).toContain('43%');
    expect(button('播放').disabled).toBe(true);
  });

  it('載入完成後可以播放，播放中可以暫停與停止', () => {
    const { transport, become } = setUp({ status: 'loading', progress: 1 });
    become({ status: 'paused' });
    expect(screen.queryByRole('progressbar')).toBeNull();
    fireEvent.click(button('播放'));
    expect(transport.play).toHaveBeenCalledOnce();

    become({ status: 'playing' });
    fireEvent.click(button('暫停'));
    expect(transport.pause).toHaveBeenCalledOnce();
    fireEvent.click(button('停止'));
    expect(transport.stop).toHaveBeenCalledOnce();
  });

  it('音色檔載入失敗：說明原因，按鈕保持停用', () => {
    setUp({ status: 'failed' });
    expect(button('播放').disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('音色檔載入失敗');
  });

  it('移除元件後不再監聽狀態與按鍵', () => {
    const { transport, listeners, unmount } = setUp({ status: 'paused' });
    unmount();
    expect(listeners.size).toBe(0);
    press(' ');
    expect(transport.play).not.toHaveBeenCalled();
  });
});

describe('空白鍵', () => {
  it('播放與暫停，而且不會捲動頁面', () => {
    const { transport, become } = setUp({ status: 'paused' });
    expect(press(' ')).toBe(false);
    expect(transport.play).toHaveBeenCalledOnce();
    become({ status: 'playing' });
    press(' ');
    expect(transport.pause).toHaveBeenCalledOnce();
  });

  it('在輸入框內、按住不放或同時按其他鍵時不觸發', () => {
    const { transport } = setUp({ status: 'paused' });
    expect(press(' ', screen.getByRole('textbox'))).toBe(true);
    press(' ', document.body, { repeat: true });
    press(' ', document.body, { ctrlKey: true });
    expect(transport.play).not.toHaveBeenCalled();
  });

  it('音色檔還沒載入時不播放', () => {
    const { transport } = setUp({ status: 'loading', progress: 0 });
    press(' ');
    expect(transport.play).not.toHaveBeenCalled();
  });

  it('用滑鼠點過其他按鈕後，仍是播放', () => {
    const { transport } = setUp({ status: 'paused' });
    fireEvent.pointerDown(button('其他按鈕'));
    button('其他按鈕').focus();
    expect(press(' ', button('其他按鈕'))).toBe(false);
    expect(transport.play).toHaveBeenCalledOnce();
  });

  it('用 Tab 移到按鈕上時，保留按下該按鈕的原本行為', () => {
    const { transport } = setUp({ status: 'paused' });
    press('Tab');
    button('其他按鈕').focus();
    expect(press(' ', button('其他按鈕'))).toBe(true);
    expect(transport.play).not.toHaveBeenCalled();
  });
});

describe('播放速度', () => {
  it('可在 50%–120% 間調整，同時顯示換算後的 BPM', () => {
    const { onSpeedChange } = setUp({ status: 'playing' });
    expect([speed().min, speed().max, speed().value]).toEqual(['50', '120', '100']);
    expect(screen.getByText('100%（80 BPM）')).toBeTruthy();
    fireEvent.change(speed(), { target: { value: '70' } });
    expect(onSpeedChange).toHaveBeenLastCalledWith(0.7);
    expect(screen.getByText('70%（56 BPM）')).toBeTruthy();
  });

  it('漸進升速的速度不在 5% 的格子上時，仍顯示實際的 BPM', () => {
    setUp({ status: 'playing' }, 61 / 80);
    expect(screen.getByText('76%（61 BPM）')).toBeTruthy();
  });

  it('[ 與 ] 每次調 5%，不超出範圍', () => {
    const { onSpeedChange } = setUp({ status: 'paused' });
    press('[');
    expect(onSpeedChange).toHaveBeenLastCalledWith(0.95);
    for (let i = 0; i < 20; i++) press(']');
    expect(onSpeedChange).toHaveBeenLastCalledWith(1.2);
    for (let i = 0; i < 20; i++) press('[');
    expect(speed().value).toBe('50');
  });
});
