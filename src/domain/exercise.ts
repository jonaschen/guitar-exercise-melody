import type { FretPosition, FretRange, MidiPitch, Voicing } from './fretboard';
import type { NoteValue, Tick } from './time';

export type GenreId = 'pop' | 'blues' | 'jazz';
export type LevelId = 'beginner' | 'intermediate';
export type PositionId = 'open' | 'fret5' | 'fret7';

export type ChordVoicing = 'open' | 'barre';
export type ChordColor = 'triad' | 'seventh';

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
  chordVoicing: ChordVoicing;
  chordColor: ChordColor;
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

/** hihat 是用腳踩的踩鈸。 */
export type DrumPiece = 'kick' | 'snare' | 'ride' | 'hihat';

export interface DrumEvent {
  start: Tick;
  value: NoteValue;
  /** 同時敲的鼓，至少一個 */
  pieces: readonly DrumPiece[];
}

export interface Bar {
  melody: MelodyEvent[];
  chords: ChordEvent[];
  drums: DrumEvent[];
}

/** 直拍，或播放時長短音交替的搖擺；譜上都寫成一般的八分音符。 */
export type Feel = 'straight' | 'swing';

export interface Exercise {
  request: ExerciseRequest;
  /** 產生規則改變時遞增；同一個版本與設定必定得到同一首曲子。 */
  generatorVersion: string;
  feel: Feel;
  bars: Bar[];
}
