import { POSITION_FRETS, type PositionId } from '../domain/exercise';
import type { FretPosition, MidiPitch } from '../domain/fretboard';
import { solveFingering } from './fingeringSolver';

/** 選定的把位彈不到時依序改試的八度與把位。 */
const OCTAVES = [0, -12, 12];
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
