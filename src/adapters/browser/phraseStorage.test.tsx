import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Phrase } from '../../domain/phrase';
import { loadPhrases, savePhrases, STORAGE_KEY } from './phraseStorage';

const phrase: Phrase = {
  id: 1,
  name: '副歌',
  notes: [
    { value: { base: 2, dotted: false, triplet: false }, pitch: { degree: 7, alter: -1, octave: 1 } },
    { value: { base: 2, dotted: false, triplet: false }, pitch: null },
  ],
};
const store = (data: unknown) => localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('段落的保存', () => {
  it('存了之後讀得回來；還沒存過時是空的', () => {
    expect(loadPhrases()).toEqual([]);
    expect(savePhrases([phrase])).toBe(true);
    expect(loadPhrases()).toEqual([phrase]);
  });

  it('看不懂的資料略過，其餘照常讀出', () => {
    const [first, second] = phrase.notes;
    store([
      phrase,
      null,
      { ...phrase, id: 'x' },
      { ...phrase, notes: [first] },
      { ...phrase, notes: [{ ...first, value: { base: 3, dotted: false, triplet: false } }, second] },
      { ...phrase, notes: [{ ...first, pitch: { degree: 9, alter: 0, octave: 0 } }, second] },
      { ...phrase, notes: [{ ...first, value: { base: 2, dotted: true, triplet: false } }, { ...second, value: { base: 1, dotted: false, triplet: false } }, first] },
    ]);
    expect(loadPhrases()).toEqual([phrase]);
    store({ not: 'a list' });
    expect(loadPhrases()).toEqual([]);
    localStorage.setItem(STORAGE_KEY, '{壞掉');
    expect(loadPhrases()).toEqual([]);
  });

  it('瀏覽器不允許存取時不會中斷，並回報沒有存成功', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    expect(savePhrases([phrase])).toBe(false);
    expect(loadPhrases()).toEqual([]);
  });
});
