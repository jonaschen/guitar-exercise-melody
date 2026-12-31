import { describe, expect, it, vi } from 'vitest';
import type { Phrase, PhraseNote } from '../domain/phrase';
import { PhraseBook } from './phraseBook';

const notes: PhraseNote[] = [
  { value: { base: 1, dotted: false, triplet: false }, pitch: { degree: 1, alter: 0, octave: 0 } },
];
function setUp(stored: Phrase[] = [], canSave = true) {
  const save = vi.fn(() => canSave);
  return { save, book: new PhraseBook({ load: () => stored, save }) };
}

describe('PhraseBook', () => {
  it('新增、覆蓋與刪除都會存起來；沒有名稱時編一個', () => {
    const { book, save } = setUp([{ id: 3, name: '副歌', notes }]);
    const added = book.save('  ', notes);
    expect(added).toEqual({ id: 4, name: '段落 4', notes });
    book.save('新副歌', [...notes, ...notes], 3);
    expect(book.getState().phrases.map(({ id, name, notes: { length } }) => [id, name, length])).toEqual([[3, '新副歌', 2], [4, '段落 4', 1]]);
    book.remove(3);
    expect(save).toHaveBeenLastCalledWith([added]);
    expect(book.getState()).toEqual({ phrases: [added], isUnsaved: false });
  });

  it('存不進瀏覽器時仍可使用，但要讓使用者知道', () => {
    const { book } = setUp([], false);
    book.save('主歌', notes);
    expect(book.getState()).toMatchObject({ phrases: [{ name: '主歌' }], isUnsaved: true });
  });

  it('改變時通知，沒改變時回傳同一個物件', () => {
    const { book } = setUp();
    const listener = vi.fn();
    const stop = book.onStateChange(listener);
    expect(book.getState()).toBe(book.getState());
    book.save('a', notes);
    stop();
    book.save('b', notes);
    expect(listener).toHaveBeenCalledOnce();
  });
});
