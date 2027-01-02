import type { Accompaniment, Bar, ChordEvent } from '../domain/exercise';
import { STRING_NUMBERS, type StringNo, type Voicing } from '../domain/fretboard';
import { chordSymbol } from '../domain/harmony';
import { inSequence } from '../domain/time';
import type { GenreProfile, Pluck } from './genreProfile';
import { eighth, half } from './genres/notation';
import type { ChordShape } from './openChords';

/** 每小節一個和弦，配上曲風的伴奏與鼓。 */
export function accompany(
  shapes: readonly ChordShape[],
  { accompaniments }: Pick<GenreProfile, 'accompaniments'>,
  accompaniment: Accompaniment,
): Omit<Bar, 'melody'>[] {
  const pattern = accompaniments[accompaniment];
  if (!pattern) throw new RangeError(`這個曲風沒有這種伴奏：${accompaniment}`);
  const { strum = [], pluck, drums } = pattern;
  return shapes.map((shape, bar) => ({
    chords: pluck ? arpeggiate(shape, pluck, bar === shapes.length - 1) : strummed(shape, strum),
    drums: inSequence(drums),
  }));
}

const strummed = ({ chord, voicing }: ChordShape, values: readonly ChordEvent['value'][]): ChordEvent[] =>
  inSequence(values.map((value) => ({ value, symbol: chordSymbol(chord), voicing })));

/** 最後一小節的後半改成整組撥響，聽起來才像結束。 */
function arpeggiate({ chord, voicing }: ChordShape, pluck: readonly Pluck[], isLast: boolean): ChordEvent[] {
  const symbol = chordSymbol(chord);
  const plucked = pluck.map((each) => ({ value: eighth, symbol, voicing, strings: [stringFor(each, voicing)] }));
  return inSequence(isLast ? [...plucked.slice(0, pluck.length / 2), { value: half, symbol, voicing }] : plucked);
}

function stringFor(pluck: Pluck, voicing: Voicing): StringNo {
  const [bass, altBass] = STRING_NUMBERS.filter((string) => voicing[string] !== null).reverse();
  if (pluck === 'bass') return bass!;
  return pluck === 'altBass' ? altBass! : pluck;
}
