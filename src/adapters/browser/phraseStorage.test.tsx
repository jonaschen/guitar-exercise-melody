import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Phrase } from '../../domain/phrase';
import { loadPhrases, onPhrasesChanged, savePhrases, STORAGE_KEY } from './phraseStorage';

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

  it('看不懂的資料在保存時原樣留著，不因為開過舊版網站就消失', () => {
    const newer = { ...phrase, id: 2, backing: { genre: 'rock' } };
    store([phrase, newer]);
    savePhrases([{ ...phrase, name: '改名' }]);
    savePhrases([{ ...phrase, name: '改名' }]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([{ ...phrase, name: '改名' }, newer]);
  });

  it('編號重複時換成新的，兩段都選得到', () => {
    store([phrase, { ...phrase, name: '主歌' }, { ...phrase, id: 5 }]);
    expect(loadPhrases().map(({ id }) => id)).toEqual([1, 6, 5]);
  });

  it('基底的調不認得時略過，不會讓網站打不開', () => {
    const backing = { genre: 'pop', key: 'G', tempo: 80, accompaniment: 'strum', chords: [{ degree: 1, quality: 'major' }] };
    store([{ ...phrase, backing }, { ...phrase, id: 2, backing: { ...backing, key: 'H' } }]);
    expect(loadPhrases().map(({ id }) => id)).toEqual([1]);
  });

  it('別的分頁改了段落，或清空瀏覽器資料時通知', () => {
    const listener = vi.fn();
    onPhrasesChanged(listener);
    for (const key of [STORAGE_KEY, null, 'other']) window.dispatchEvent(new StorageEvent('storage', { key }));
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('瀏覽器不允許存取時不會中斷，並回報沒有存成功', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    expect(savePhrases([phrase])).toBe(false);
    expect(loadPhrases()).toEqual([]);
  });
});
