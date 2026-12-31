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
    expect(choices('曲風')).toEqual(['流行', '藍調', '爵士']);
    expect(choices('程度')).toEqual(['初階', '中階']);
    expect(choices('調')).toEqual(['G', 'D', 'A']);
    expect(choices('長度')).toEqual(['4 小節', '8 小節']);
  });

  it('換曲風時，調與長度換成該曲風可選的；仍可選的設定保留', () => {
    const { onGenerate, submit } = setUp();
    fireEvent.change(screen.getByRole('slider', { name: '速度' }), { target: { value: '66' } });
    fireEvent.click(screen.getByRole('radio', { name: '藍調' }));
    expect(choices('調')).toEqual(['D', 'A', 'E']);
    expect(choices('長度')).toEqual(['12 小節']);
    submit();
    expect(onGenerate).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, genre: 'blues', key: 'D', tempo: 66, barCount: 12, chordColor: 'seventh' });

    fireEvent.click(screen.getByRole('radio', { name: '流行' }));
    submit();
    expect(onGenerate).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, key: 'D', tempo: 66, barCount: 4, chordColor: 'seventh' });
  });

  it('速度只能在 60–90 BPM', () => {
    setUp();
    const tempo = screen.getByRole<HTMLInputElement>('slider', { name: '速度' });
    expect([tempo.min, tempo.max, tempo.step]).toEqual(['60', '90', '1']);
    fireEvent.change(tempo, { target: { value: '72' } });
    expect(screen.getByText('72 BPM')).toBeTruthy();
  });

  it('選中階後速度可到 140 BPM；換回初階時降到 90', () => {
    const { onGenerate, submit } = setUp();
    const tempo = screen.getByRole<HTMLInputElement>('slider', { name: '速度' });
    fireEvent.click(screen.getByRole('radio', { name: '中階' }));
    expect([tempo.min, tempo.max]).toEqual(['60', '140']);
    fireEvent.change(tempo, { target: { value: '132' } });
    submit();
    expect(onGenerate).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, level: 'intermediate', tempo: 132 });
    fireEvent.click(screen.getByRole('radio', { name: '初階' }));
    submit();
    expect(onGenerate).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, tempo: 90 });
  });

  it('和弦按法、色彩、把位與旋律目標只列出可選的；調跟著改變', () => {
    const { onGenerate, submit } = setUp();
    const select = (name: string) => screen.getByRole<HTMLSelectElement>('combobox', { name });
    const listed = (name: string) => [...select(name).options].map(({ text }) => text);
    expect([listed('和弦按法'), listed('和弦色彩'), listed('把位')]).toEqual([['開放'], ['三和弦', '七和弦'], ['開放']]);
    expect(listed('旋律目標')).toEqual(['無', '交替撥弦']);
    fireEvent.click(screen.getByRole('radio', { name: '中階' }));
    expect(listed('和弦按法')).toEqual(['開放', '封閉']);
    expect(listed('把位')).toEqual(['開放', '第 5 把位', '第 7 把位']);
    fireEvent.change(select('把位'), { target: { value: 'fret7' } });
    expect(listed('旋律目標')).toEqual(['無', '交替撥弦', '圓滑音']);
    fireEvent.change(select('旋律目標'), { target: { value: 'legato' } });
    fireEvent.change(select('和弦按法'), { target: { value: 'barre' } });
    fireEvent.change(select('和弦色彩'), { target: { value: 'seventh' } });
    expect(choices('調')).toEqual(['C', 'G', 'D', 'A', 'E']);
    submit();
    expect(onGenerate).toHaveBeenLastCalledWith({
      ...DEFAULT_SETTINGS,
      level: 'intermediate',
      chordVoicing: 'barre',
      chordColor: 'seventh',
      position: 'fret7',
      melodyGoal: 'legato',
    });
    fireEvent.click(screen.getByRole('radio', { name: '爵士' }));
    expect(listed('和弦色彩')).toEqual(['七和弦']);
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

  it.each(['n', 'N'])('按 %s 以目前的設定產生新曲', (key) => {
    const { onGenerate } = setUp();
    fireEvent.click(screen.getByRole('radio', { name: 'D' }));
    fireEvent.keyDown(document.body, { key });
    expect(onGenerate).toHaveBeenCalledExactlyOnceWith({ ...DEFAULT_SETTINGS, key: 'D' });
  });

  describe('找回曲子', () => {
    const seedField = () => screen.getByRole('textbox', { name: '曲子編號' });
    const recall = (text: string) => {
      fireEvent.change(seedField(), { target: { value: text } });
      fireEvent.click(screen.getByRole('button', { name: '找回這首' }));
    };

    it('以目前的設定與輸入的編號產生', () => {
      const { onGenerate } = setUp();
      fireEvent.click(screen.getByRole('radio', { name: 'A' }));
      recall('48213');
      expect(onGenerate).toHaveBeenCalledExactlyOnceWith({ ...DEFAULT_SETTINGS, key: 'A' }, 48213);
    });

    it('編號不合法時說明範圍，不產生；改正後說明消失', () => {
      const { onGenerate } = setUp();
      recall('100000');
      expect(onGenerate).not.toHaveBeenCalled();
      expect(screen.getByRole('alert').textContent).toContain('0–99999');
      expect(seedField().getAttribute('aria-invalid')).toBe('true');
      recall('99999');
      expect(onGenerate).toHaveBeenCalledOnce();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('找回後離開編號欄位，快速鍵立刻可用；編號不合法時留在欄位', () => {
      setUp();
      const submitWith = (text: string) => {
        seedField().focus();
        fireEvent.change(seedField(), { target: { value: text } });
        fireEvent.submit(seedField());
        return document.activeElement;
      };
      expect(submitWith('abc')).toBe(seedField());
      expect(submitWith('5')).toBe(document.body);
    });

    it('在編號欄位輸入時，N 不會產生新曲', () => {
      const { onGenerate } = setUp();
      fireEvent.keyDown(seedField(), { key: 'n' });
      expect(onGenerate).not.toHaveBeenCalled();
    });
  });
});
