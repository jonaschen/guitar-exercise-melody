import { POSITION_FRETS, type PositionId } from '../domain/exercise';
import type { FretPosition, MidiPitch } from '../domain/fretboard';
import { solveFingering } from './fingeringSolver';

/** 選定的把位彈不到時依序改試的八度與把位。 */
const OCTAVES = [0, -12, 12];
/** 每小節各自移動時可以移多少 */
const FOLDS = [0, -12, 12, -24, 24];
const POSITIONS = Object.keys(POSITION_FRETS) as PositionId[];

type Line = readonly (readonly (MidiPitch | null)[])[];

export interface Placement {
  position: PositionId;
  /** 整段移動八度之後的音高 */
  pitches: (MidiPitch | null)[][];
  fingering: FretPosition[];
}

/** 依序找出彈得到整段旋律的把位與八度；移動的是整段，不會只移一個音。 */
export function placements(line: Line, wanted: PositionId): Placement[] {
  return [wanted, ...POSITIONS.filter((other) => other !== wanted)].flatMap((position) =>
    OCTAVES.flatMap((octave) => {
      const pitches = line.map((bar) => bar.map((pitch) => (pitch === null ? null : pitch + octave)));
      const fingering = solveFingering(pitches.flat().filter((pitch) => pitch !== null), POSITION_FRETS[position]);
      return fingering ? [{ position, pitches, fingering }] : [];
    }),
  );
}

/**
 * 整段放不進任何把位時的退路：每小節各自移動八度，小節內的音程不變。
 * 盡量和前一小節移動得一樣多，只在必要時改變。
 */
export function foldedPlacement(line: Line, wanted: PositionId): Placement | null {
  for (const position of [wanted, ...POSITIONS.filter((other) => other !== wanted)]) {
    let previous = 0;
    const pitches: (MidiPitch | null)[][] = [];
    for (const bar of line) {
      const moved = [previous, ...FOLDS.filter((octave) => octave !== previous)]
        .map((octave) => ({ octave, notes: bar.map((pitch) => (pitch === null ? null : pitch + octave)) }))
        .find(({ notes }) => solveFingering(notes.filter((pitch) => pitch !== null), POSITION_FRETS[position]));
      if (!moved) break;
      previous = moved.octave;
      pitches.push(moved.notes);
    }
    if (pitches.length < line.length) continue;
    const fingering = solveFingering(pitches.flat().filter((pitch) => pitch !== null), POSITION_FRETS[position])!;
    return { position, pitches, fingering };
  }
  return null;
}
