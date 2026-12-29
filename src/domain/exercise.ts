import type { FretPosition, FretRange, MidiPitch, Voicing } from './fretboard';
import type { NoteValue, Tick } from './time';

export type GenreId = 'pop' | 'blues' | 'jazz';
export type LevelId = 'beginner' | 'intermediate';
export type PositionId = 'open' | 'fret5' | 'fret7';

/** 各把位使用的格數（設計規劃 5.2）。 */
export const POSITION_FRETS: Record<PositionId, FretRange> = {
  open: { min: 0, max: 4 },
  fret5: { min: 5, max: 8 },
  fret7: { min: 7, max: 10 },
};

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
  /** 產生規則改變時遞增；同一個版本與設定必定得到同一首曲子。 */
  generatorVersion: string;
  bars: Bar[];
}
