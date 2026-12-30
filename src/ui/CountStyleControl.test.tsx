import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CountStyleControl } from './CountStyleControl';

afterEach(cleanup);

it('可選關閉、傳統或 Takadimi，預設是傳統', () => {
  const onChange = vi.fn();
  render(<CountStyleControl onChange={onChange} />);
  const select = screen.getByRole<HTMLSelectElement>('combobox', { name: '數拍' });
  expect([...select.options].map(({ text }) => text)).toEqual(['關閉', '1 e & a', 'Takadimi']);
  expect(select.selectedOptions[0]!.text).toBe('1 e & a');
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.change(select, { target: { value: 'takadimi' } });
  expect(onChange).toHaveBeenLastCalledWith('takadimi');
  fireEvent.change(select, { target: { value: 'off' } });
  expect(onChange).toHaveBeenLastCalledWith('off');
  expect(select.selectedOptions[0]!.text).toBe('關閉');
});
