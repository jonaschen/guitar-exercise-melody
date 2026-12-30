import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CountInControl } from './CountInControl';

afterEach(cleanup);

it('預備拍一開始就開啟，可以關閉再開啟', () => {
  const onChange = vi.fn();
  render(<CountInControl onChange={onChange} />);
  const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: '預備拍' });
  expect(checkbox.checked).toBe(true);
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(checkbox);
  expect(onChange).toHaveBeenLastCalledWith(false);
  fireEvent.click(checkbox);
  expect(onChange).toHaveBeenLastCalledWith(true);
  expect(checkbox.checked).toBe(true);
});
