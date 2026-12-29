import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Transport, TransportState } from '../application/ports';
import { PlayControl } from './PlayControl';

afterEach(cleanup);

function fakeTransport(initial: TransportState) {
  let state = initial;
  const listeners = new Set<() => void>();
  const transport = {
    play: vi.fn(),
    pause: vi.fn(),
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
  return { transport, become, listeners };
}

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

describe('PlayControl', () => {
  it('音色檔載入中：播放鈕停用並顯示進度', () => {
    const { transport, become } = fakeTransport({ status: 'loading', progress: 0 });
    render(<PlayControl transport={transport} />);
    expect(button('播放').disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toContain('0%');

    become({ status: 'loading', progress: 0.426 });
    expect(screen.getByRole<HTMLProgressElement>('progressbar').value).toBeCloseTo(0.426);
    expect(screen.getByRole('status').textContent).toContain('43%');
    expect(button('播放').disabled).toBe(true);
  });

  it('載入完成後可以播放，播放中可以暫停', () => {
    const { transport, become } = fakeTransport({ status: 'loading', progress: 1 });
    render(<PlayControl transport={transport} />);

    become({ status: 'paused' });
    expect(screen.queryByRole('progressbar')).toBeNull();
    fireEvent.click(button('播放'));
    expect(transport.play).toHaveBeenCalledOnce();

    become({ status: 'playing' });
    fireEvent.click(button('暫停'));
    expect(transport.pause).toHaveBeenCalledOnce();
  });

  it('音色檔載入失敗：說明原因，播放鈕保持停用', () => {
    const { transport } = fakeTransport({ status: 'failed' });
    render(<PlayControl transport={transport} />);
    expect(button('播放').disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('音色檔載入失敗');
  });

  it('移除元件後不再監聽', () => {
    const { transport, listeners } = fakeTransport({ status: 'paused' });
    render(<PlayControl transport={transport} />).unmount();
    expect(listeners.size).toBe(0);
  });
});
