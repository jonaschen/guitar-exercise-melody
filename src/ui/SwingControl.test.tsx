import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SwingSetting } from '../application/practice';
import { SwingControl } from './SwingControl';

afterEach(cleanup);

function setUp(initial: SwingSetting, tempo = 80) {
  const onChange = vi.fn();
  const control = (tempo: number) => <SwingControl initial={initial} tempo={tempo} onChange={onChange} />;
  const { rerender } = render(control(tempo));
  return { onChange, changeTempo: (next: number) => rerender(control(next)) };
}
const slider = () => screen.getByRole<HTMLInputElement>('slider', { name: '搖擺率' });
const auto = () => screen.getByRole<HTMLInputElement>('checkbox', { name: '自動' });
const shown = () => screen.getByRole('status').textContent;

describe('SwingControl', () => {
  it('範圍 1.0–3.5，顯示長短音的比', () => {
    setUp(2);
    expect([slider().min, slider().max, slider().value]).toEqual(['1', '3.5', '2']);
    expect(shown()).toBe('2.0：1');
    expect(auto().checked).toBe(false);
  });

  it('自動時，數字與滑桿跟著速度改變', () => {
    const { changeTempo, onChange } = setUp('auto');
    expect(auto().checked).toBe(true);
    expect(shown()).toBe('3.0：1');
    changeTempo(110);
    expect(shown()).toBe('2.75：1');
    changeTempo(180);
    expect([shown(), slider().value]).toEqual(['2.0：1', '2']);
    expect(onChange).not.toHaveBeenCalled(); // 重新計算由播放計畫負責
  });

  it('拖動滑桿就改成手動，不再跟著速度', () => {
    const { changeTempo, onChange } = setUp('auto');
    fireEvent.change(slider(), { target: { value: '1.5' } });
    expect(onChange).toHaveBeenLastCalledWith(1.5);
    expect(auto().checked).toBe(false);
    changeTempo(180);
    expect(shown()).toBe('1.5：1');
  });

  it('取消自動時，由目前的數值開始調；再勾選就回到自動', () => {
    const { onChange } = setUp('auto', 110);
    fireEvent.click(auto());
    expect(onChange).toHaveBeenLastCalledWith(2.8); // 滑桿以 0.1 為單位
    expect(shown()).toBe('2.8：1');
    fireEvent.click(auto());
    expect(onChange).toHaveBeenLastCalledWith('auto');
    expect(shown()).toBe('2.75：1');
  });
});
