import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoopControl } from './LoopControl';

afterEach(cleanup);

function setUp(barCount = 4) {
  const onChange = vi.fn();
  const newExercise = (bars: number) => ({ bars: Array.from({ length: bars }) });
  const { rerender } = render(<LoopControl exercise={newExercise(barCount)} onChange={onChange} />);
  const show = (bars: number) => rerender(<LoopControl exercise={newExercise(bars)} onChange={onChange} />);
  return { onChange, show };
}
const from = () => screen.getByRole<HTMLSelectElement>('combobox', { name: '循環起點' });
const to = () => screen.getByRole<HTMLSelectElement>('combobox', { name: '循環終點' });
const choose = (field: HTMLSelectElement, bar: number) => fireEvent.change(field, { target: { value: String(bar) } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('LoopControl', () => {
  it('可選每一小節當起點與終點，預設是整首、不循環', () => {
    const { onChange } = setUp(8);
    const bars = ['1', '2', '3', '4', '5', '6', '7', '8'];
    expect([...from().options].map(({ value }) => value)).toEqual(bars);
    expect([...to().options].map(({ value }) => value)).toEqual(bars);
    expect([from().value, to().value]).toEqual(['1', '8']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('選好範圍後按「循環」才開始', () => {
    const { onChange } = setUp();
    choose(from(), 2);
    choose(to(), 3);
    expect(onChange).not.toHaveBeenCalled();
    click('循環');
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ first: 2, last: 3 });
  });

  it('循環中改變範圍立即生效', () => {
    const { onChange } = setUp();
    click('循環');
    choose(from(), 3);
    expect(onChange).toHaveBeenLastCalledWith({ first: 3, last: 4 });
  });

  it('起點超過終點時，另一端跟著移動', () => {
    setUp();
    choose(to(), 2);
    choose(from(), 3);
    expect([from().value, to().value]).toEqual(['3', '3']);
    choose(to(), 1);
    expect([from().value, to().value]).toEqual(['1', '1']);
  });

  it('清除後恢復播放整首，保留選好的範圍方便再次循環', () => {
    const { onChange } = setUp();
    choose(from(), 2);
    click('循環');
    click('清除循環');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole('button', { name: '清除循環' })).toBeNull();
    expect(from().value).toBe('2');
  });

  it('換曲後回到整首、不循環', () => {
    const { onChange, show } = setUp(4);
    choose(from(), 3);
    click('循環');
    show(8);
    expect([from().value, to().value]).toEqual(['1', '8']);
    expect(screen.queryByRole('button', { name: '清除循環' })).toBeNull();
    expect(onChange).toHaveBeenCalledOnce(); // 換曲時由播放器自己清除
  });
});
