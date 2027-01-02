import type { MelodyEvent } from '../domain/exercise';
import type { FretPosition, MidiPitch } from '../domain/fretboard';
import type { Random } from '../domain/random';
import { inSequence } from '../domain/time';
import type { RhythmPattern } from './genreProfile';

/** 產生規則改變、同一個 seed 會得到不同曲子時遞增。 */
export const GENERATOR_VERSION = '8';

/** 依時值與音高排成旋律，休止是 null；弦格依序取用。 */
export const toMelody = (
  pattern: RhythmPattern,
  pitches: (MidiPitch | null)[],
  positions: Iterator<FretPosition, undefined>,
): MelodyEvent[] =>
  inSequence(pattern).map(({ start, value }, index) => {
    const pitch = pitches[index]!;
    return pitch === null
      ? { kind: 'rest', start, value }
      : { kind: 'note', start, value, pitch, position: positions.next().value! };
  });

type Articulate = (notes: MelodyEvent[], random: Random) => MelodyEvent[];

/** 完全相同的重複，奏法也相同。 */
export function articulated(articulate: Articulate, random: Random): (notes: MelodyEvent[]) => MelodyEvent[] {
  const played = new Map<string, MelodyEvent[]>();
  return (notes) => {
    const id = JSON.stringify(notes);
    const result = played.get(id) ?? articulate(notes, random);
    played.set(id, result);
    return result;
  };
}
