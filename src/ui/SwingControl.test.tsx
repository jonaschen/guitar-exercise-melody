import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SwingControl } from './SwingControl';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const slider = () => screen.getByRole<HTMLInputElement>('slider', { name: '搖擺率' });
const drag = (value: string) => fireEvent.change(slider(), { target: { value } });
const wait = (milliseconds: number) => {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
};

describe('SwingControl', () => {
  it('範圍 1.0–3.5，顯示長短音的比', () => {
    render(<SwingControl initial={2} onChange={vi.fn()} />);
    expect([slider().min, slider().max, slider().value]).toEqual(['1', '3.5', '2']);
    expect(screen.getByRole('status').textContent).toBe('2.0：1');
  });

  it('數字立即更新；拖到定位才套用一次，避免播放一直停頓', () => {
    const onChange = vi.fn();
    render(<SwingControl initial={2} onChange={onChange} />);
    wait(1000);
    expect(onChange).not.toHaveBeenCalled();
    for (const value of ['2.1', '2.6', '3']) {
      drag(value);
      wait(50);
    }
    expect(screen.getByRole('status').textContent).toBe('3.0：1');
    expect(onChange).not.toHaveBeenCalled();
    wait(500);
    expect(onChange.mock.calls).toEqual([[3]]);
  });

  it('還沒套用就換曲或離開，仍會套用最後的數值', () => {
    const onChange = vi.fn();
    const { unmount } = render(<SwingControl initial={2} onChange={onChange} />);
    drag('3.5');
    unmount();
    expect(onChange.mock.calls).toEqual([[3.5]]);
  });
});
