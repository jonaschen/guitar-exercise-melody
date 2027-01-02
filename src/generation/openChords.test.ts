import { describe, expect, it } from 'vitest';
import { chordSymbol, chordTones, pitchClassOf } from '../domain/harmony';
import { pitchesOf, STRING_NUMBERS } from '../domain/fretboard';
import { OPEN_CHORDS } from './openChords';

describe('開放按法庫', () => {
  it('以第 6 弦到第 1 弦表示時，和設計規劃 5.4 的表一致', () => {
    const table = OPEN_CHORDS.map(({ chord, voicing }) => {
      const frets = [...STRING_NUMBERS].reverse().map((string) => voicing[string] ?? 'x');
      return `${chordSymbol(chord)} ${frets.join('')}`;
    });
    expect(table).toEqual([
      ...['G 320003', 'C x32010', 'D xx0232', 'A x02220', 'E 022100', 'Em 022000'],
      ...['E7 020100', 'A7 x02020', 'B7 x21202', 'D7 xx0212', 'G7 320001'],
      ...['Dm7 xx0211', 'Am7 x02010', 'Em7 022030'],
      ...['Cmaj7 x32000', 'Gmaj7 320002', 'Dmaj7 xx0222', 'Fmaj7 xx3210', 'Amaj7 x02120'],
      ...['Gadd9 3x0203', 'Cadd9 x32030', 'Fadd9 xx3213', 'Aadd9 x02420', 'Bm7 x20202', 'F#m7 2x2220'],
    ]);
  });

  it.each(OPEN_CHORDS.map((shape) => [chordSymbol(shape.chord), shape] as const))(
    '%s 的組成音符合和弦名稱，最低音是根音',
    (_symbol, { chord, voicing }) => {
      const pitches = pitchesOf(voicing);
      const sounding = new Set(pitches.map((pitch) => pitch % 12));
      expect([...sounding].sort()).toEqual(chordTones(chord).sort());
      expect(Math.min(...pitches) % 12).toBe(pitchClassOf(chord.root));
    },
  );
});
