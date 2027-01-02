import { describe, expect, it } from 'vitest';
import { chordTones, parseChord } from '../domain/harmony';
import { pitchAt } from '../domain/fretboard';
import { durationOf } from '../domain/time';
import { accompany } from './backing';
import { blues } from './genres/blues';
import { pop } from './genres/pop';
import { OPEN_CHORDS } from './openChords';

const shape = (root: string, quality: string) =>
  OPEN_CHORDS.find(({ chord }) => chord.root === root && chord.quality === quality)!;
const [G, D] = [shape('G', 'add9'), shape('D', 'major')];

describe('伴奏', () => {
  it('分解和弦：第 1 拍是根音，第 3 拍換高一條弦的低音，其餘在上面三條弦', () => {
    const [first, second] = accompany([G, D, G], pop, 'arpeggio');
    expect(first!.chords.map(({ strings }) => strings)).toEqual([[6], [3], [2], [1], [4], [3], [2], [3]]);
    expect(second!.chords.map(({ strings }) => strings?.[0])).toEqual([4, 3, 2, 1, 3, 3, 2, 3]);
  });

  it.each(OPEN_CHORDS.map((each) => [`${each.chord.root} ${each.chord.quality}`, each] as const))(
    '%s：只撥有按的弦，第 1 拍是根音，剛好填滿小節',
    (_, each) => {
      const [bar] = accompany([each, each], pop, 'arpeggio');
      const { voicing } = each;
      const sounding = bar!.chords.map(({ strings }) => ({ string: strings![0]!, fret: voicing[strings![0]!]! }));
      expect(sounding.every(({ fret }) => fret !== null)).toBe(true);
      expect(pitchAt(sounding[0]!) % 12).toBe(chordTones(parseChord(bar!.chords[0]!.symbol))[0]);
      expect(bar!.chords.reduce((sum, { value }) => sum + durationOf(value), 0)).toBe(3840);
    },
  );

  it('最後一小節後半整組撥響；刷奏則每小節相同', () => {
    const last = accompany([G, D], pop, 'arpeggio')[1]!.chords;
    expect(last.map(({ start, strings }) => [start, strings?.length ?? 'all'])).toEqual([[0, 1], [480, 1], [960, 1], [1440, 1], [1920, 'all']]);
    const [a, b] = accompany([G, G], pop, 'strum');
    expect(a).toEqual(b);
    expect(a!.chords.map(({ strings }) => strings)).toEqual([undefined, undefined]);
  });

  it('沒有提供的伴奏不能選', () => {
    expect(() => accompany([G], blues, 'arpeggio')).toThrow('沒有這種伴奏');
  });
});
