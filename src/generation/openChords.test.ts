import { describe, expect, it } from 'vitest';
import { chordSymbol, chordTones, pitchClassOf } from '../domain/harmony';
import { pitchAt, STRING_NUMBERS } from '../domain/fretboard';
import { OPEN_CHORDS } from './openChords';

describe('開放按法庫', () => {
  it('以第 6 弦到第 1 弦表示時，和設計規劃 5.4 的表一致', () => {
    const table = OPEN_CHORDS.map(({ chord, voicing }) => {
      const frets = [...STRING_NUMBERS].reverse().map((string) => voicing[string] ?? 'x');
      return `${chordSymbol(chord)} ${frets.join('')}`;
    });
    expect(table).toEqual(['G 320003', 'C x32010', 'D xx0232', 'A x02220', 'E 022100', 'Em 022000']);
  });

  it.each(OPEN_CHORDS.map((shape) => [chordSymbol(shape.chord), shape] as const))(
    '%s 的組成音符合和弦名稱，最低音是根音',
    (_symbol, { chord, voicing }) => {
      const pitches = STRING_NUMBERS.flatMap((string) => {
        const fret = voicing[string];
        return fret === null ? [] : [pitchAt({ string, fret })];
      });
      const sounding = new Set(pitches.map((pitch) => pitch % 12));
      expect([...sounding].sort()).toEqual(chordTones(chord).sort());
      expect(Math.min(...pitches) % 12).toBe(pitchClassOf(chord.root));
    },
  );
});
