import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../application/exerciseStudio';
import { SettingsPanel } from './SettingsPanel';

afterEach(cleanup);

function setUp() {
  const onGenerate = vi.fn();
  render(<SettingsPanel initial={DEFAULT_SETTINGS} onGenerate={onGenerate} />);
  return { onGenerate, submit: () => fireEvent.click(screen.getByRole('button', { name: '產生練習曲' })) };
}
const choices = (group: string) =>
  within(screen.getByRole('group', { name: group }))
    .getAllByRole<HTMLInputElement>('radio')
    .map((radio) => radio.labels![0]!.textContent);

describe('SettingsPanel', () => {
  it('只顯示已完成的選項', () => {
    setUp();
    expect(choices('曲風')).toEqual(['流行']);
    expect(choices('程度')).toEqual(['初階']);
    expect(choices('調')).toEqual(['G', 'D', 'A']);
    expect(choices('長度')).toEqual(['4 小節', '8 小節']);
  });

  it('速度只能在 60–90 BPM', () => {
    setUp();
    const tempo = screen.getByRole<HTMLInputElement>('slider', { name: '速度' });
    expect([tempo.min, tempo.max, tempo.step]).toEqual(['60', '90', '1']);
    fireEvent.change(tempo, { target: { value: '72' } });
    expect(screen.getByText('72 BPM')).toBeTruthy();
  });

  it('改變設定時不會產生，按下按鈕才以目前的設定產生', () => {
    const { onGenerate, submit } = setUp();
    fireEvent.click(screen.getByRole('radio', { name: 'D' }));
    fireEvent.click(screen.getByRole('radio', { name: '8 小節' }));
    fireEvent.change(screen.getByRole('slider', { name: '速度' }), { target: { value: '65' } });
    expect(onGenerate).not.toHaveBeenCalled();
    submit();
    expect(onGenerate).toHaveBeenCalledExactlyOnceWith({ ...DEFAULT_SETTINGS, key: 'D', tempo: 65, barCount: 8 });
  });
});
