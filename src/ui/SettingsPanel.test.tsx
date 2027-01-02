import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../application/exerciseStudio';
import type { Phrase } from '../domain/phrase';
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
    expect(choices('長度')).toEqual(['4 小節', '8 小節', '16 小節', '32 小節']);
  });

  it('換曲風時，調與長度換成該曲風可選的；仍可選的設定保留', () => {
    const { onGenerate, submit } = setUp();
    fireEvent.change(screen.getByRole('slider', { name: '速度' }), { target: { value: '66' } });
    fireEvent.click(screen.getByRole('radio', { name: '藍調' }));
    expect(choices('調')).toEqual(['D', 'A', 'E']);
    expect(choices('長度')).toEqual(['12 小節']);
    submit();
    expect(onGenerate).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, genre: 'blues', key: 'D', tempo: 66, barCount: 12, chordColor: 'seventh', accompaniment: 'strum' });

    fireEvent.click(screen.getByRole('radio', { name: '流行' }));
    submit();
    expect(onGenerate).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, key: 'D', tempo: 66, barCount: 4, chordColor: 'seventh', accompaniment: 'strum' });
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

  it('初階：封閉和弦、第 5 與第 7 把位、圓滑音停用，說明「中階開始提供」；其餘可選', () => {
    setUp();
    const listed = (name: string) =>
      [...screen.getByRole<HTMLSelectElement>('combobox', { name }).options].map(({ text, disabled }) => [text, disabled]);
    expect(listed('和弦按法')).toEqual([['開放', false], ['封閉（中階開始提供）', true]]);
    expect(listed('把位')).toEqual([
      ['開放', false],
      ['第 5 把位（中階開始提供）', true],
      ['第 7 把位（中階開始提供）', true],
    ]);
    expect(listed('旋律目標')).toEqual([['無', false], ['交替撥弦', false], ['圓滑音（中階開始提供）', true]]);
    expect(listed('和弦色彩')).toEqual([['三和弦', false], ['七和弦', false], ['色彩和弦', false]]);

    fireEvent.click(screen.getByRole('radio', { name: '中階' }));
    expect(listed('把位')).toEqual([['開放', false], ['第 5 把位', false], ['第 7 把位', false]]);
  });

  describe('設定被自動改掉時的提示', () => {
    const notice = () => screen.getByRole('status', { name: '自動更改的設定' });
    const changes = () => within(notice()).queryAllByRole('listitem').map(({ textContent }) => textContent);
    const choose = (name: string, value: string) =>
      fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });

    it('從中階切回初階，列出改了哪些；產生的曲子用改過的設定', () => {
      const { onGenerate, submit } = setUp();
      expect(notice().textContent).toBe('');
      fireEvent.click(screen.getByRole('radio', { name: '中階' }));
      choose('和弦按法', 'barre');
      choose('把位', 'fret5');
      choose('旋律目標', 'legato');
      fireEvent.click(screen.getByRole('radio', { name: 'C' }));
      fireEvent.change(screen.getByRole('slider', { name: '速度' }), { target: { value: '120' } });
      expect(changes()).toEqual([]); // 自己改的不提示

      fireEvent.click(screen.getByRole('radio', { name: '初階' }));
      expect(changes()).toEqual([
        '和弦按法：封閉 → 開放',
        '把位：第 5 把位 → 開放',
        '旋律目標：圓滑音 → 無',
        '調：C → G',
        '速度：120 BPM → 90 BPM',
      ]);
      submit();
      expect(onGenerate).toHaveBeenCalledExactlyOnceWith({ ...DEFAULT_SETTINGS, tempo: 90 });
    });

    it('只列出真的改掉的；沒有東西要改時不提示', () => {
      setUp();
      fireEvent.click(screen.getByRole('radio', { name: '中階' }));
      choose('把位', 'fret7');
      fireEvent.click(screen.getByRole('radio', { name: '初階' }));
      expect(changes()).toEqual(['把位：第 7 把位 → 開放']);
      fireEvent.click(screen.getByRole('radio', { name: '中階' }));
      expect(notice().textContent).toBe('');
      fireEvent.click(screen.getByRole('radio', { name: '初階' }));
      expect(notice().textContent).toBe('');
    });

    it('換曲風時也適用；產生後提示消失', () => {
      const { submit } = setUp();
      fireEvent.click(screen.getByRole('radio', { name: '藍調' }));
      expect(changes()).toEqual(['和弦色彩：三和弦 → 七和弦', '伴奏：分解和弦 → 刷奏', '調：G → D', '長度：4 小節 → 12 小節']);
      submit();
      expect(notice().textContent).toBe('');
    });
  });

  it('和弦按法、色彩、把位與旋律目標可以選；調跟著改變', () => {
    const { onGenerate, submit } = setUp();
    const select = (name: string) => screen.getByRole<HTMLSelectElement>('combobox', { name });
    const listed = (name: string) => [...select(name).options].map(({ text }) => text);
    expect(listed('和弦色彩')).toEqual(['三和弦', '七和弦', '色彩和弦']);
    expect(listed('伴奏')).toEqual(['分解和弦', '刷奏']);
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

  describe('參考段落', () => {
    const phrase = (id: number, name: string, bars = 1): Phrase => ({
      id,
      name,
      notes: Array.from({ length: bars }, () => ({ value: { base: 1, dotted: false, triplet: false }, pitch: { degree: 1, alter: 0, octave: 0 } })),
    });
    const choosePhrase = (name: string) => {
      const select = screen.getByRole<HTMLSelectElement>('combobox', { name: '參考我的段落' });
      const option = within(select).getByRole<HTMLOptionElement>('option', { name });
      fireEvent.change(select, { target: { value: option.value } });
    };

    it('沒有保存的段落時不顯示；有的話，預設不參考', () => {
      setUp();
      expect(screen.queryByRole('combobox', { name: '參考我的段落' })).toBeNull();
      cleanup();
      const onGenerate = vi.fn();
      render(<SettingsPanel initial={DEFAULT_SETTINGS} phrases={[phrase(1, '副歌')]} onGenerate={onGenerate} />);
      expect(screen.queryByRole('group', { name: '旋律' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: '產生練習曲' }));
      expect(onGenerate).toHaveBeenLastCalledWith(DEFAULT_SETTINGS);
    });

    it('選了段落與程度後，一起送出；刪除那個段落後就不再參考', () => {
      const onGenerate = vi.fn();
      const phrases = [phrase(1, '主歌'), phrase(2, '副歌', 8)];
      const { rerender } = render(<SettingsPanel initial={DEFAULT_SETTINGS} phrases={phrases} onGenerate={onGenerate} />);
      const submit = () => fireEvent.click(screen.getByRole('button', { name: '產生練習曲' }));
      choosePhrase('副歌');
      expect(screen.getByText(/只用到段落的前 4 小節/)).toBeTruthy();
      submit();
      expect(onGenerate).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, reference: { name: '副歌', notes: phrases[1]!.notes, likeness: 'rhythm' } });
      fireEvent.click(screen.getByRole('radio', { name: '節奏加旋律走向' }));
      choosePhrase('主歌');
      expect(screen.queryByText(/只用到/)).toBeNull();
      submit();
      expect(onGenerate).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, reference: { name: '主歌', notes: phrases[0]!.notes, likeness: 'contour' } });
      rerender(<SettingsPanel initial={DEFAULT_SETTINGS} phrases={[phrases[1]!]} onGenerate={onGenerate} />);
      submit();
      expect(onGenerate).toHaveBeenLastCalledWith(DEFAULT_SETTINGS);
    });

    it('選基底時換成它建議的設定並保留旋律；程度不變，之後仍可自己改', () => {
      const onGenerate = vi.fn();
      const base: Phrase = {
        ...phrase(1, '藍調', 8),
        backing: { genre: 'jazz', key: 'C', tempo: 120, accompaniment: 'strum', chords: Array.from({ length: 8 }, () => ({ degree: 1, quality: 'major7' })) },
      };
      render(<SettingsPanel initial={DEFAULT_SETTINGS} phrases={[base]} onGenerate={onGenerate} />);
      const submit = () => fireEvent.click(screen.getByRole('button', { name: '產生練習曲' }));
      choosePhrase('藍調');
      expect(screen.getByRole('status', { name: '自動更改的設定' }).textContent).toContain('120 BPM → 90 BPM');
      submit();
      const settings = { ...DEFAULT_SETTINGS, genre: 'jazz', key: 'C', tempo: 90, accompaniment: 'strum', chordColor: 'seventh', barCount: 8 };
      const reference = { name: '藍調', notes: base.notes, likeness: 'melody', chords: base.backing!.chords };
      expect(onGenerate).toHaveBeenLastCalledWith({ ...settings, reference });
      fireEvent.click(screen.getByRole('radio', { name: '4 小節' }));
      fireEvent.click(screen.getByRole('radio', { name: '中階' }));
      expect(screen.getByText(/只用到段落的前 3 小節，再接原本的結尾/)).toBeTruthy();
      submit();
      expect(onGenerate).toHaveBeenLastCalledWith({ ...settings, level: 'intermediate', barCount: 4, reference });
    });
  });
});
