import type { ChordColor, DrumPiece, Feel, LevelId } from '../domain/exercise';
import type { ChordQuality } from '../domain/harmony';
import type { NoteValue, Tick } from '../domain/time';

export type ScaleDegree = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** 以大調音階的第幾級表示和弦，與調無關。 */
export interface DegreeChord {
  degree: ScaleDegree;
  quality: ChordQuality;
}

/** 每小節一個和弦。 */
export type Progression = readonly DegreeChord[];

export interface RhythmStep {
  value: NoteValue;
  rest: boolean;
}

/** 一小節的節奏。 */
export type RhythmPattern = readonly RhythmStep[];

export interface RhythmSet {
  /** 樂句中間的小節 */
  phrase: readonly RhythmPattern[];
  /** 每 4 小節的最後一小節，留出換氣的空間 */
  ending: readonly RhythmPattern[];
}

/** 一種曲風的資料，不含流程控制（設計規劃第 9 節）。欄位隨 Story 逐步加入。 */
export interface GenreProfile {
  feel: Feel;
  barCounts: readonly number[];
  progressions: readonly Progression[];
  /** AABA 的 B 段用的 4 小節，停在第五級帶回主題。只用 progressions 已有的和弦，可選的調才不會變少 */
  bridge?: Progression;
  /** 可以選的和弦色彩，第一個是預設 */
  chordColors: readonly ChordColor[];
  /** 旋律在和弦音以外可以使用的音，以高於主音幾個半音表示 */
  scale: readonly number[];
  /** 只能短暫經過的音，表示法同上：在正拍之間彈一下，下一個音緊接著走到隔壁的半音 */
  passingTones: readonly number[];
  /** 小節中只能用和弦音的位置，由小節開頭算起；其他位置也能用音階 */
  chordToneBeats: readonly Tick[];
  /** 各程度的節奏型 */
  rhythms: Record<LevelId, RhythmSet>;
  /** 每小節和弦刷奏的時值 */
  strum: readonly NoteValue[];
  /** 每小節的鼓 */
  drums: readonly { pieces: readonly DrumPiece[]; value: NoteValue }[];
}
