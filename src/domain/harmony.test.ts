import { describe, expect, it } from 'vitest';
import { chordSymbol, chordTones, majorScale, parseChord, pitchClassOf } from './harmony';

describe('pitchClassOf', () => {
  it.each([
    ['C', 0],
    ['F#', 6],
    ['Bb', 10],
    ['B', 11],
    ['Cb', 11],
  ])('%s 是 %i', (name, pitchClass) => {
    expect(pitchClassOf(name)).toBe(pitchClass);
  });

  it('不是音名時會說明', () => {
    expect(() => pitchClassOf('H')).toThrow('H');
  });
});

describe('majorScale', () => {
  it.each([
    ['C', 'C D E F G A B'],
    ['G', 'G A B C D E F#'],
    ['D', 'D E F# G A B C#'],
    ['A', 'A B C# D E F# G#'],
    ['E', 'E F# G# A B C# D#'],
    ['F', 'F G A Bb C D E'],
  ])('%s 大調', (key, scale) => {
    expect(majorScale(key).join(' ')).toBe(scale);
  });
});

describe('和弦', () => {
  it('大三和弦', () => {
    const chord = { root: 'D', quality: 'major' } as const;
    expect(chordSymbol(chord)).toBe('D');
    expect(chordTones(chord)).toEqual([2, 6, 9]); // D F# A
  });

  it('小三和弦', () => {
    const chord = { root: 'E', quality: 'minor' } as const;
    expect(chordSymbol(chord)).toBe('Em');
    expect(chordTones(chord)).toEqual([4, 7, 11]); // E G B
  });

  it('屬七和弦', () => {
    const chord = { root: 'B', quality: 'dominant7' } as const;
    expect(chordSymbol(chord)).toBe('B7');
    expect(chordTones(chord)).toEqual([11, 3, 6, 9]); // B D# F# A
  });

  it('小七和弦與大七和弦', () => {
    const [ii, I] = [{ root: 'D', quality: 'minor7' } as const, { root: 'C', quality: 'major7' } as const];
    expect([ii, I].map(chordSymbol)).toEqual(['Dm7', 'Cmaj7']);
    expect(chordTones(ii)).toEqual([2, 5, 9, 0]); // D F A C
    expect(chordTones(I)).toEqual([0, 4, 7, 11]); // C E G B
  });

  it.each(['G', 'F#', 'Bb', 'Em', 'C#m', 'E7', 'F#7', 'F#m7', 'Bbmaj7'])('由名稱 %s 還原成和弦，再轉回來相同', (symbol) => {
    expect(chordSymbol(parseChord(symbol))).toBe(symbol);
  });

  it('不認得的和弦名稱會說明', () => {
    expect(() => parseChord('Gsus4')).toThrow('Gsus4');
  });
});
