import { describe, expect, it } from 'vitest';
import { barsOf } from '../domain/phrase';
import { readBases } from './baseFile';

const valid = {
  format: 'guitar-exercise-base', version: 1, name: ' 傍晚 ', genre: 'pop', key: 'G', tempo: 72, accompaniment: 'arpeggio',
  bars: [
    { chord: 'Gadd9', melody: "3:4. b7,:8 0:4 #4':4" },
    { chord: 'A7', melody: '1:8t 2:8t 3:8t 5:8. 6:16 1:2' },
  ],
};
const read = (changed: object = {}) => readBases(JSON.stringify({ ...valid, ...changed }));
const problemsIn = (changed: object) => {
  const result = read(changed);
  return result.ok ? [] : result.problems;
};
const withMelody = (melody: unknown) => problemsIn({ bars: [{ chord: 'G', melody }] });

describe('讀取基底', () => {
  it('和弦換成級數，旋律換成段落的音', () => {
    const result = read();
    if (!result.ok) throw new Error(result.problems.join());
    const [base] = result.bases;
    expect(base).toMatchObject({
      name: '傍晚',
      backing: {
        genre: 'pop', key: 'G', tempo: 72, accompaniment: 'arpeggio',
        chords: [{ degree: 1, quality: 'add9' }, { degree: 2, quality: 'dominant7' }],
      },
    });
    const [first, second] = barsOf(base!.notes);
    expect(first).toEqual([
      { value: { base: 4, dotted: true, triplet: false }, pitch: { degree: 3, alter: 0, octave: 0 } },
      { value: { base: 8, dotted: false, triplet: false }, pitch: { degree: 7, alter: -1, octave: -1 } },
      { value: { base: 4, dotted: false, triplet: false }, pitch: null },
      { value: { base: 4, dotted: false, triplet: false }, pitch: { degree: 4, alter: 1, octave: 1 } },
    ]);
    expect(second!.map(({ value }) => value.triplet)).toEqual([true, true, true, false, false, false]);
  });

  it('可以一次讀多首，也接受連同程式碼標記一起貼上的內容', () => {
    const two = `這是你要的基底：\n\`\`\`json\n${JSON.stringify([valid, { ...valid, name: 'b' }], null, 2)}\n\`\`\`\n請匯入。`;
    const result = readBases(two);
    expect(result.ok && result.bases.map(({ name }) => name)).toEqual(['傍晚', 'b']);
  });

  it.each([
    ['少了一拍', '1:4 2:4 3:4', '只有 3 拍'],
    ['超過四拍', '1:2 2:4 3:2', '第 3 個音「3:2」後超過 4 拍'],
    ['多一個音', '1:1 2:8', '已超出 4 拍'],
    ['沒有這個音', '8:4 1:2.', '第 1 個音「8:4」'],
    ['休止不能升降', '#0:4 1:2.', '「#0:4」'],
    ['沒有附點十六分', '1:16. 1:2', '「1:16.」'],
    ['只有八分三連音', '1:4t 1:2', '「1:4t」'],
    ['三連音不完整', '1:8t 2:8t 3:4 1:2', '三連音'],
    ['空白', '', 'melody'],
    ['不是文字', 5, 'melody'],
  ])('旋律%s：指出是哪個音', (_name, melody, mentioned) => {
    const [problem, ...others] = withMelody(melody);
    expect(others).toEqual([]);
    expect(problem).toContain('第 1 小節');
    expect(problem).toContain(mentioned);
  });

  it.each([
    [{ format: 'x' }, 'format'], [{ version: 2 }, 'version'], [{ name: '' }, 'name'], [{ genre: 'rock' }, 'genre'],
    [{ key: 'Am' }, 'key'], [{ tempo: '80' }, 'tempo'], [{ tempo: 200 }, 'tempo'],
    [{ genre: 'blues' }, 'accompaniment'], [{ bars: [] }, 'bars'], [{ bars: Array(17).fill(valid.bars[0]) }, 'bars'],
    [{ bars: [{ chord: 'Gsus4', melody: '1:1' }] }, 'Gsus4'], [{ bars: [{ chord: 'Bb', melody: '1:1' }] }, 'Bb'],
    [{ bars: [null] }, '第 1 小節'], [{ bars: [{ chord: 'G', melody: '0:1' }] }, '休止'],
  ])('%o：說明哪裡不對', (changed, mentioned) => {
    expect(problemsIn(changed).join()).toContain(mentioned);
  });

  it('一次列出所有問題；多首時寫出是第幾首', () => {
    expect(problemsIn({ tempo: 1, bars: [{ chord: 'H', melody: '1:2' }] })).toHaveLength(3);
    const many = readBases(JSON.stringify([valid, { ...valid, tempo: 1 }]));
    expect(!many.ok && many.problems).toEqual([expect.stringContaining('第 2 首') as string]);
  });

  it.each(['', '{', 'null', '5', '[]', '[[]]'])('不是基底的內容「%s」不會出錯', (text) => {
    expect(readBases(text).ok).toBe(false);
  });
});
