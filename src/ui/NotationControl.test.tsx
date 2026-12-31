import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotationControl } from './NotationControl';

afterEach(cleanup);

function setUp() {
  const onChange = vi.fn();
  render(<NotationControl onChange={onChange} />);
  return onChange;
}
const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const states = () => ['五線譜', '簡譜', '六線譜'].map((name) => box(name).checked);

describe('NotationControl', () => {
  it('一開始顯示五線譜與簡譜', () => {
    const onChange = setUp();
    expect(states()).toEqual([true, true, false]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('各自開關，順序固定', () => {
    const onChange = setUp();
    fireEvent.click(box('六線譜'));
    expect(onChange).toHaveBeenLastCalledWith(['standard', 'numbered', 'tab']);
    fireEvent.click(box('五線譜'));
    expect(onChange).toHaveBeenLastCalledWith(['numbered', 'tab']);
    fireEvent.click(box('五線譜'));
    expect(onChange).toHaveBeenLastCalledWith(['standard', 'numbered', 'tab']);
  });

  it('只剩一種時不能關掉，並說明原因；再打開另一種就可以', () => {
    const onChange = setUp();
    fireEvent.click(box('五線譜'));
    expect(states()).toEqual([false, true, false]);
    expect(box('簡譜').disabled).toBe(true);
    expect(screen.getByText('至少顯示一種')).toBeTruthy();
    fireEvent.click(box('六線譜'));
    expect(box('簡譜').disabled).toBe(false);
    expect(screen.queryByText('至少顯示一種')).toBeNull();
    fireEvent.click(box('簡譜'));
    expect(onChange).toHaveBeenLastCalledWith(['tab']);
  });
});
