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
  it('可選四種模式，預設每拍響、第 1 拍重音', () => {
    const { onChange } = setUp();
    expect([...mode().options].map(({ text }) => text)).toEqual(['八分細分', '每拍', '只響 2、4', '每小節一下']);
    expect(mode().selectedOptions[0]!.text).toBe('每拍');
    expect(accent().checked).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('改變模式與重音立即生效', () => {
    const { onChange } = setUp();
    fireEvent.change(mode(), { target: { value: 'eighths' } });
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'eighths', accentFirstBeat: true, singleBeat: 1, gap: null, randomMute: null });
    fireEvent.click(accent());
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'eighths', accentFirstBeat: false, singleBeat: 1, gap: null, randomMute: null });
  });

  it('只響 2、4 時沒有第 1 拍，所以不能選重音；換回其他模式後保留原本的選擇', () => {
    setUp();
    fireEvent.change(mode(), { target: { value: 'backbeat' } });
    expect(accent().disabled).toBe(true);
    fireEvent.change(mode(), { target: { value: 'beats' } });
    expect(accent().disabled).toBe(false);
    expect(accent().checked).toBe(true);
  });

  describe('間隙靜音', () => {
    const toggle = () => screen.getByRole<HTMLInputElement>('checkbox', { name: '間隙靜音' });
    const bars = (name: '響' | '靜') => screen.getByRole<HTMLSelectElement>('combobox', { name: `${name}的小節數` });
    const music = () => screen.getByRole<HTMLInputElement>('checkbox', { name: '音樂也靜音' });
    const lastGap = (onChange: ReturnType<typeof setUp>['onChange']): unknown =>
      (onChange.mock.lastCall as [{ gap: unknown }])[0].gap;

    it('預設關閉，不顯示細項；開啟後是響 2 靜 2，音樂也靜音', () => {
      const { onChange } = setUp();
      expect(toggle().checked).toBe(false);
      expect(screen.queryByRole('group', { name: '間隙靜音的設定' })).toBeNull();
      fireEvent.click(toggle());
      expect(onChange).toHaveBeenLastCalledWith({
        mode: 'beats', accentFirstBeat: true, singleBeat: 1, gap: { on: 2, off: 2, mutesMusic: true }, randomMute: null,
      });
    });

    it('響與靜可各選 1–4 小節，也可以讓音樂繼續播放', () => {
      const { onChange } = setUp();
      fireEvent.click(toggle());
      for (const name of ['響', '靜'] as const) {
        expect([...bars(name).options].map(({ text }) => text)).toEqual(['1', '2', '3', '4']);
      }
      fireEvent.change(bars('響'), { target: { value: '1' } });
      fireEvent.change(bars('靜'), { target: { value: '3' } });
      fireEvent.click(music());
      expect(lastGap(onChange)).toEqual({ on: 1, off: 3, mutesMusic: false });
    });

    it('關閉後再開啟，保留原本的選擇；換模式時也保留', () => {
      const { onChange } = setUp();
      fireEvent.click(toggle());
      fireEvent.change(bars('靜'), { target: { value: '4' } });
      fireEvent.click(toggle());
      expect(lastGap(onChange)).toBeNull();
      fireEvent.click(toggle());
      expect(bars('靜').value).toBe('4');
      fireEvent.change(mode(), { target: { value: 'backbeat' } });
      expect(lastGap(onChange)).toEqual({ on: 2, off: 4, mutesMusic: true });
    });
  });

  it('隨機靜音預設關閉；開啟後可選 10%–50%，關閉再開啟保留比例', () => {
    const { onChange } = setUp();
    const toggle = () => screen.getByRole<HTMLInputElement>('checkbox', { name: '隨機靜音' });
    const ratio = () => screen.getByRole<HTMLSelectElement>('combobox', { name: '隨機靜音的比例' });
    const last = (): unknown => (onChange.mock.lastCall as [{ randomMute: unknown }])[0].randomMute;
    expect(toggle().checked).toBe(false);
    expect(screen.queryByRole('combobox', { name: '隨機靜音的比例' })).toBeNull();
    fireEvent.click(toggle());
    expect(last()).toBe(0.2);
    expect([...ratio().options].map(({ text }) => text)).toEqual(['10%', '20%', '30%', '40%', '50%']);
    fireEvent.change(ratio(), { target: { value: '0.4' } });
    expect(last()).toBe(0.4);
    fireEvent.click(toggle());
    expect(last()).toBeNull();
    fireEvent.click(toggle());
    expect(last()).toBe(0.4);
  });

  it('每小節一下：可選第 1–4 拍或其反拍，換模式後保留；不在第 1 拍時不能選重音', () => {
    const { onChange } = setUp();
    const place = () => screen.getByRole<HTMLSelectElement>('combobox', { name: '響在第幾拍' });
    expect(screen.queryByRole('combobox', { name: '響在第幾拍' })).toBeNull();
    fireEvent.change(mode(), { target: { value: 'single' } });
    expect([...place().options].map(({ text }) => text)).toEqual([
      '第 1 拍', '1 &', '第 2 拍', '2 &', '第 3 拍', '3 &', '第 4 拍', '4 &',
    ]);
    expect(place().value).toBe('1');
    expect(accent().disabled).toBe(false);
    fireEvent.change(place(), { target: { value: '2.5' } });
    expect(onChange).toHaveBeenLastCalledWith({
      mode: 'single', accentFirstBeat: true, singleBeat: 2.5, gap: null, randomMute: null,
    });
    expect(accent().disabled).toBe(true);
    fireEvent.change(mode(), { target: { value: 'beats' } });
    expect(accent().disabled).toBe(false);
    fireEvent.change(mode(), { target: { value: 'single' } });
    expect(place().value).toBe('2.5');
  });
});
