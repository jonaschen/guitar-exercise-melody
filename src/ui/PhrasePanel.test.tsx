import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhraseBook } from '../application/phraseBook';
import type { Phrase } from '../domain/phrase';
import { PhrasePanel } from './PhrasePanel';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function setUp(stored: Phrase[] = [], canSave = true) {
  const onShow = vi.fn<(phrase: Phrase) => void>();
  const book = new PhraseBook({ load: () => stored, save: () => canSave });
  render(<PhrasePanel book={book} onShow={onShow} />);
  fireEvent.click(screen.getByText('我的段落'));
  return { onShow, book };
}
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (...names: string[]) => names.forEach((name) => fireEvent.click(button(name)));
const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const entered = () =>
  within(screen.getByRole('list', { name: '輸入的音' }))
    .queryAllByRole('img')
    .map((note) => note.getAttribute('aria-label'));
const hint = () => screen.getByRole('status', { name: '輸入進度' }).textContent;
const saved: Phrase = {
  id: 1,
  name: '副歌',
  notes: [{ value: { base: 1, dotted: false, triplet: false }, pitch: { degree: 5, alter: 0, octave: 0 } }],
};

describe('PhrasePanel', () => {
  it('先選時值再點音；八度保留，升降只用在下一個音', () => {
    setUp();
    press('1');
    choose('八分');
    choose('高');
    choose('降 ♭');
    press('7', '1');
    choose('四分');
    press('休止');
    expect(entered()).toEqual(['1，四分', '高音降 7，八分', '高音 1，八分', '休止，四分']);
  });

  it('每加一個音就顯示成譜，沒填滿的部分用休止補上；刪除上一個也會更新', () => {
    const { onShow } = setUp();
    press('休止');
    expect(onShow).not.toHaveBeenCalled(); // 只有休止，還沒有東西可看
    press('3', '5');
    const shown = onShow.mock.lastCall![0].notes;
    expect(shown.map(({ value, pitch }) => [value.base, pitch?.degree])).toEqual([[4, undefined], [4, 3], [4, 5], [4, undefined]]);
    press('刪除上一個');
    expect(entered()).toHaveLength(2);
    expect(onShow.mock.lastCall![0].notes[2]!.pitch).toBeNull();
  });

  it('提示還差幾拍，補滿才能保存；放不下的時值不能加，並說明原因', () => {
    const { book } = setUp();
    choose('附點二分');
    press('1');
    expect(hint()).toContain('第 1 小節還差 1 拍');
    expect(button('保存').disabled).toBe(true);
    expect(button('5').disabled).toBe(true);
    expect(screen.getByText(/放不下/)).toBeTruthy();
    choose('三連音');
    press('2');
    expect(hint()).toContain('還差 0.67 拍');
    choose('八分');
    expect(screen.getByText(/湊滿三個/)).toBeTruthy();
    choose('三連音');
    press('3', '4');
    fireEvent.change(screen.getByRole('textbox', { name: '段落名稱' }), { target: { value: '主歌' } });
    press('保存');
    expect(book.getState().phrases).toMatchObject([{ id: 1, name: '主歌' }]);
    press('保存'); // 再存一次是更新，不是多一段
    expect(book.getState().phrases).toHaveLength(1);
  });

  it('點已保存的段落會顯示成譜並可以修改；還沒保存的內容要先確認才放棄', () => {
    const { onShow } = setUp([saved]);
    press('副歌');
    expect(onShow).toHaveBeenLastCalledWith(saved);
    expect(entered()).toEqual(['5，全音符']);
    press('1');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    press('新的一段');
    expect(entered()).toHaveLength(2);
    confirm.mockReturnValue(true);
    press('新的一段');
    expect(entered()).toEqual([]);
  });

  it('確認後才刪除；正在修改的內容留著，再保存時是新的一段', () => {
    const { book } = setUp([saved]);
    press('副歌');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    press('刪除 副歌');
    expect(book.getState().phrases).toHaveLength(1);
    confirm.mockReturnValue(true);
    press('刪除 副歌');
    expect(book.getState().phrases).toEqual([]);
    press('保存');
    expect(book.getState().phrases).toMatchObject([{ name: '副歌' }]);
  });

  it('瀏覽器存不下時要提醒', () => {
    setUp([], false);
    choose('全音符');
    press('1', '保存');
    expect(screen.getByRole('alert').textContent).toContain('消失');
  });
});
