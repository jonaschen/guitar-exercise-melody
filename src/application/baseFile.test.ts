import { describe, expect, it } from 'vitest';
import { barsOf } from '../domain/phrase';
import { readBases } from './baseFile';

const valid = {
  format: 'guitar-exercise-base', version: 1, name: ' 傍晚 ', genre: 'pop', key: 'G', tempo: 72, accompaniment: 'arpeggio',
  bars: [
    { chord: 'Gadd9', melody: "3:4. b7:8 0:4 #4':4" },
    { chord: 'A7', melody: '1:8t 2:8t 3:8t 5:8. 6:16 5,:2' },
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
      { value: { base: 8, dotted: false, triplet: false }, pitch: { degree: 7, alter: -1, octave: 0 } },
      { value: { base: 4, dotted: false, triplet: false }, pitch: null },
      { value: { base: 4, dotted: false, triplet: false }, pitch: { degree: 4, alter: 1, octave: 1 } },
    ]);
    expect(second!.at(-1)!.pitch).toEqual({ degree: 5, alter: 0, octave: -1 });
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
    [{ key: 'Am' }, 'key'], [{ tempo: '很慢' }, 'tempo'], [{ tempo: 200 }, 'tempo'],
    [{ accompaniment: 'fingerstyle' }, 'accompaniment'], [{ bars: [] }, 'bars'], [{ bars: Array(33).fill(valid.bars[0]) }, 'bars'],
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

  describe('看得出原意的寫法直接接受', () => {
    const expected = read();
    const same = (text: string) => expect(readBases(text)).toEqual(expected);
    const json = JSON.stringify(valid, null, 2);

    it.each<[string, string]>([
      ['檔案開頭的隱形標記', `\ufeff${json}`],
      ['前後有說明文字，含沒有成對的括號', `好的 :{ 這是基底（第 1 版）[注意\n${json}\n匯入 [網站](http://x) 即可 }`],
      ['Windows 換行與大寫的程式碼標記', `\`\`\`JSON\r\n${json.replaceAll('\n', '\r\n')}\r\n\`\`\``],
      ['尾端多了逗號', json.replace(/\}(\s*)\]/, '},$1]').replace(/\](\s*)\}$/, '],$1}')],
      ['註解', json.replace('"bars"', '// 旋律 "x"\n/* 和弦 } */ "bars"')],
      ['彎引號', json.replace(/"([^"]*)"/g, '“$1”')],
      ['全形標點', json.replaceAll('": ', '"： ').replaceAll(',\n', '，\n')],
      ['不換行空白與隱形字元', json.replaceAll('  ', '\u00a0\u200b ')],
      ['包在另一層裡', JSON.stringify({ bases: [valid] })],
      ['貼上時字串被折行', json.replace('0:4 #4', '0:4\n#4')],
    ])('%s', (_name, text) => same(text));

    it.each<[string, object]>([
      ['沒寫 format 與 version', { format: undefined, version: undefined }], ['版本寫成文字', { version: '1' }],
      ['大寫與中文名稱', { genre: 'Pop', key: 'g major', accompaniment: '分解和弦' }], ['中文曲風', { genre: '流行', key: 'G 大調' }],
      ['速度帶單位', { tempo: '72 BPM' }], ['速度有小數', { tempo: 72.3 }], ['沒寫伴奏時用預設的', { accompaniment: undefined }],
    ])('%s', (_name, changed) => expect(read(changed)).toEqual(expected));

    it('藍調與爵士只有刷奏，寫別的也直接改用刷奏', () => {
      const result = read({ genre: 'blues', accompaniment: 'arpeggio' });
      expect(result.ok && result.bases[0]!.backing.accompaniment).toBe('strum');
    });

    it.each([
      "3:4., b7:8, 0:4, #4':4", "3:4.,b7:8,0:4,#4':4", '| 3:4. b7:8 | 0:4 #4’:4 |', "3:4· ♭7:8 r:4 ♯4':4", '３：４． 7b:8 0 : 4 4#′:4',
    ])('旋律「%s」', (melody) => expect(read({ bars: [{ chord: 'Gadd9', melody }, valid.bars[1]] })).toEqual(expected));

    it('旋律寫成一個一個音的陣列', () => {
      const split = valid.bars.map(({ chord, melody }) => ({ chord, melody: melody.split(' ') }));
      expect(read({ bars: split })).toEqual(expected);
    });

    it.each([
      ['GM7', 'major7'], ['GΔ', 'major7'], ['G△7', 'major7'], ['Gma7', 'major7'], ['Gmin7', 'minor7'], ['G-7', 'minor7'], ['Gmin', 'minor'], ['g', 'major'],
      ['Gmaj', 'major'], ['G(add9)', 'add9'], ['Gadd2', 'add9'], ['Ｇ７', 'dominant7'],
    ])('和弦 %s', (chord, quality) => {
      const result = read({ bars: [{ chord, melody: '1:1' }] });
      expect(result.ok && result.bases[0]!.backing.chords).toEqual([{ degree: 1, quality }]);
    });

    it('同音異名：D 調的 Gbm 就是 F#m', () => {
      const result = read({ key: 'D', bars: [{ chord: 'Gbm', melody: '1:1' }] });
      expect(result.ok && result.bases[0]!.backing.chords).toEqual([{ degree: 3, quality: 'minor' }]);
    });
  });

  it('分成好幾段程式碼的多首也全部讀到', () => {
    const text = ['a', 'b', 'c'].map((name) => `### ${name}\n\`\`\`json\n${JSON.stringify({ ...valid, name })}\n\`\`\``).join('\n');
    const result = readBases(text);
    expect(result.ok && result.bases.map(({ name }) => name)).toEqual(['a', 'b', 'c']);
  });

  it('只複製到一半、或其中一首壞掉時，說明內容不完整，不會只匯入一部分', () => {
    const json = JSON.stringify(valid, null, 2);
    for (const text of [json.slice(0, -2), json.slice(0, 200), `${json}\n${json.replace('"key": "G"', '"key": G')}`]) {
      const result = readBases(text);
      expect(!result.ok && result.problems).toEqual([expect.stringContaining('不完整') as string]);
    }
  });

  it('小調說明該改成哪個大調', () => {
    expect(problemsIn({ key: 'Em' }).join()).toContain('請改成 G');
    expect(problemsIn({ key: 'F#m' }).join()).toContain('請改成 A');
    expect(problemsIn({ key: 'Cm' }).join()).toContain('可用的有');
  });

  it('一小節的音域一個把位彈不到時不接受', () => {
    expect(withMelody("1:4 4':4 1:2")).toEqual([]); // 17 個半音
    expect(withMelody("1:4 5':4 1:2").join()).toContain('第 1 小節：最高與最低音差了 19 個半音');
  });

  it.each(['constructor', 'toString', '__proto__'])('genre 是 %s 也只是不認得的曲風', (genre) => {
    expect(problemsIn({ genre }).join()).toContain('genre');
  });

  it('問題很多時只列前面的；很大的檔案與大量括號不會卡住', () => {
    expect(problemsIn({ bars: Array.from({ length: 32 }, () => ({ chord: 'X', melody: '9' })) })).toHaveLength(21);
    const start = performance.now();
    for (const text of ['['.repeat(400_000), '{"bars"'.repeat(50_000), 'x'.repeat(5_000_000), '{},'.repeat(100_000)]) expect(readBases(text).ok).toBe(false);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});
