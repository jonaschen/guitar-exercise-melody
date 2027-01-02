import type { Exercise } from '../domain/exercise';
import { positionsFor, type FretPosition, type FretRange } from '../domain/fretboard';
import { chordTones, parseChord } from '../domain/harmony';
import { BAR_TICKS, type Tick } from '../domain/time';

/** 指板畫出的範圍；12 格之後和開頭相同，只是高八度。 */
export const SHOWN_FRETS: FretRange = { min: 0, max: 12 };

export interface FretboardView {
  chord: string;
  /** 當下和弦的組成音在指板上的所有位置 */
  tones: readonly (FretPosition & { isRoot: boolean })[];
  /** 正在彈的音；休止時是 null */
  note: FretPosition | null;
}

const MIDI_PITCHES = Array.from({ length: 128 }, (_, pitch) => pitch);

/** 曲子的某個位置，指板上該標示什麼。tick 由曲首算起，是譜上的位置。 */
export function fretboardAt({ bars }: Pick<Exercise, 'bars'>, tick: Tick): FretboardView {
  const index = Math.min(bars.length - 1, Math.floor(tick / BAR_TICKS));
  const { melody, chords } = bars[index]!;
  const inBar = tick - index * BAR_TICKS;
  const started = ({ start }: { start: Tick }) => start <= inBar;
  const { symbol } = chords.findLast(started)!;
  const event = melody.findLast(started)!;
  const pitchClasses = chordTones(parseChord(symbol));
  return {
    chord: symbol,
    tones: MIDI_PITCHES.filter((pitch) => pitchClasses.includes(pitch % 12)).flatMap((pitch) =>
      positionsFor(pitch, SHOWN_FRETS).map((position) => ({ ...position, isRoot: pitch % 12 === pitchClasses[0] })),
    ),
    note: event.kind === 'note' ? event.position : null,
  };
}
