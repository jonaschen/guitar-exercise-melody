import { assert, constantFrom, integer, property } from 'fast-check';
import { describe, expect, it } from 'vitest';
import { pitchesOf, STRING_NUMBERS, type Voicing } from '../domain/fretboard';
import { chordSymbol, chordTones, pitchClassOf } from '../domain/harmony';
import { BARRE_CHORDS, BARRE_FORMS, moveTo } from './barreChords';

const frets = (voicing: Voicing) => [...STRING_NUMBERS].reverse().map((string) => voicing[string]);
const written = (voicing: Voicing) => frets(voicing).map((fret) => fret ?? 'x').join(' ');

describe('封閉按法', () => {
  it('手型沿指板移到任何一格，組成音都符合和弦名稱，最低音是根音', async () => {
    await assert(
      property(constantFrom(...BARRE_FORMS), integer({ min: 1, max: 12 }), (form, fret) => {
        const { quality, voicing, root } = moveTo(form, fret);
        const pitches = pitchesOf(voicing);
        const expected = chordTones({ root: 'C', quality }).map((tone) => (tone + root) % 12);
        expect([...new Set(pitches.map((pitch) => pitch % 12))].sort()).toEqual(expected.sort());
        expect(Math.min(...pitches) % 12).toBe(root);
      }),
      { seed: 20261231 },
    );
  });

  it.each(BARRE_CHORDS.map(({ chord, voicing }) => [chordSymbol(chord), chord, voicing] as const))(
    '%s：沒有空弦，食指封住最低的那一格，在第 1 到 9 格之間',
    (_symbol, chord, voicing) => {
      const pressed = frets(voicing).filter((fret) => fret !== null);
      const lowest = Math.min(...pressed);
      expect(lowest).toBeGreaterThanOrEqual(1);
      expect(Math.max(...pressed)).toBeLessThanOrEqual(9);
      expect(Math.max(...pressed) - lowest).toBe(2);
      expect(pressed.filter((fret) => fret === lowest).length).toBeGreaterThanOrEqual(2);
      expect(Math.min(...pitchesOf(voicing)) % 12).toBe(pitchClassOf(chord.root));
    },
  );

  it.each([
    ['F', '1 3 3 2 1 1'],
    ['Bm', 'x 2 4 4 3 2'],
    ['Dm7', 'x 5 7 5 6 5'],
    ['G7', '3 5 3 4 3 3'],
    ['Cmaj7', 'x 3 5 4 5 3'],
    ['E', 'x 7 9 9 9 7'],
  ])('%s 用較靠近琴頭的手型：%s', (symbol, expected) => {
    const shape = BARRE_CHORDS.find(({ chord }) => chordSymbol(chord) === symbol)!;
    expect(written(shape.voicing)).toBe(expected);
  });
});
