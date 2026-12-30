import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MetronomeControl } from './MetronomeControl';

afterEach(cleanup);

function setUp() {
  const onChange = vi.fn();
  render(<MetronomeControl onChange={onChange} />);
  return { onChange };
}
const mode = () => screen.getByRole<HTMLSelectElement>('combobox', { name: '節拍器' });
const accent = () => screen.getByRole<HTMLInputElement>('checkbox', { name: '第 1 拍重音' });

describe('MetronomeControl', () => {
  it('可選三種模式，預設每拍響、第 1 拍重音', () => {
    const { onChange } = setUp();
    expect([...mode().options].map(({ text }) => text)).toEqual(['八分細分', '每拍', '只響 2、4']);
    expect(mode().selectedOptions[0]!.text).toBe('每拍');
    expect(accent().checked).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('改變模式與重音立即生效', () => {
    const { onChange } = setUp();
    fireEvent.change(mode(), { target: { value: 'eighths' } });
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'eighths', accentFirstBeat: true });
    fireEvent.click(accent());
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'eighths', accentFirstBeat: false });
  });

  it('只響 2、4 時沒有第 1 拍，所以不能選重音；換回其他模式後保留原本的選擇', () => {
    setUp();
    fireEvent.change(mode(), { target: { value: 'backbeat' } });
    expect(accent().disabled).toBe(true);
    fireEvent.change(mode(), { target: { value: 'beats' } });
    expect(accent().disabled).toBe(false);
    expect(accent().checked).toBe(true);
  });
});
