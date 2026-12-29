import type { FretPosition, MidiPitch, Voicing } from './fretboard';
import type { NoteValue, Tick } from './time';

export type GenreId = 'pop' | 'blues' | 'jazz';
export type LevelId = 'beginner' | 'intermediate';
export type PositionId = 'open' | 'fret5' | 'fret7';

/** 決定曲子內容的設定；改了就要重新產生。 */
export interface ExerciseRequest {
  genre: GenreId;
  level: LevelId;
  key: string;
  /** 四分音符 BPM */
  tempo: number;
  barCount: number;
  chordVoicing: 'open' | 'barre';
  chordColor: 'triad' | 'seventh';
  position: PositionId;
  melodyGoal: 'none' | 'alternatePicking' | 'legato';
  seed: number;
}

/** 以下所有 start 都從該小節開頭算起。 */
export type MelodyEvent =
  | { kind: 'note'; start: Tick; value: NoteValue; pitch: MidiPitch; position: FretPosition }
  | { kind: 'rest'; start: Tick; value: NoteValue };

export interface ChordEvent {
  start: Tick;
  value: NoteValue;
  symbol: string;
  voicing: Voicing;
}

export type DrumPiece = 'kick' | 'snare';

export interface DrumEvent {
  start: Tick;
  value: NoteValue;
  piece: DrumPiece;
}

export interface Bar {
  melody: MelodyEvent[];
  chords: ChordEvent[];
  drums: DrumEvent[];
}

export interface Exercise {
  request: ExerciseRequest;
  bars: Bar[];
}
