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

  it('匯入基底：同名的基底直接取代，同名的段落不受影響；改音後保留和弦，改變長度就不再適用', () => {
    const { book } = setUp([{ id: 1, name: '夜', notes }]);
    const backing = { genre: 'pop', key: 'G', tempo: 70, accompaniment: 'strum', chords: [{ degree: 1, quality: 'major' }] } as const;
    const added = book.import({ name: '夜', notes, backing });
    expect(added.id).toBe(2);
    expect(book.import({ name: '夜', notes, backing: { ...backing, tempo: 80 } }).id).toBe(2);
    expect(book.getState().phrases.map(({ backing: each }) => each?.tempo)).toEqual([undefined, 80]);
    expect(book.save('夜', notes, 2).backing?.tempo).toBe(80);
    expect(book.save('夜', [...notes, ...notes], 2).backing).toBeUndefined();
  });

  it('同名的基底可以兩首都留，新的名稱加上沒用過的數字', () => {
    const { book } = setUp([{ id: 1, name: '夜 2', notes }]);
    const backing = { genre: 'pop', key: 'G', tempo: 70, accompaniment: 'strum', chords: [{ degree: 1, quality: 'major' }] } as const;
    book.import({ name: '夜', notes, backing });
    book.import({ name: '夜', notes, backing }, true);
    expect(book.getState().phrases.map(({ id, name }) => [id, name])).toEqual([[1, '夜 2'], [2, '夜'], [3, '夜 3']]);
    expect(book.baseNamed('夜 2')).toBeUndefined(); // 自己輸入的段落不算
  });

  it('別的分頁匯入後跟著更新，再保存時兩邊的都在', () => {
    let stored: Phrase[] = [];
    let notify = () => {};
    const book = new PhraseBook({
      load: () => stored,
      save: (phrases) => { stored = [...phrases]; return true; },
      onExternalChange: (listener) => { notify = listener; },
    });
    const listener = vi.fn();
    book.onStateChange(listener);
    stored = [{ id: 1, name: '別的分頁', notes }];
    notify();
    expect(listener).toHaveBeenCalledOnce();
    book.save('這個分頁', notes);
    expect(stored.map(({ name }) => name)).toEqual(['別的分頁', '這個分頁']);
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
