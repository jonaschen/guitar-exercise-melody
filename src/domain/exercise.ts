import type { FretPosition, FretRange, MidiPitch, StringNo, Voicing } from './fretboard';
import type { DegreeChord } from './harmony';
import type { PhraseNote } from './phrase';
import type { NoteValue, Tick } from './time';

export type GenreId = 'pop' | 'blues' | 'jazz';
export type LevelId = 'beginner' | 'intermediate';
export type PositionId = 'open' | 'fret5' | 'fret7';

export type ChordVoicing = 'open' | 'barre';
/** added 是加九和弦為主的色彩和弦，聽起來比較開闊。 */
export type ChordColor = 'triad' | 'seventh' | 'added';

/** 和弦軌的彈法：整組刷下去，或一條一條撥的分解和弦。 */
export type Accompaniment = 'arpeggio' | 'strum';

export type MelodyGoal = 'none' | 'alternatePicking' | 'legato';

/** 各把位使用的格數（設計規劃 5.2）。 */
export const POSITION_FRETS: Record<PositionId, FretRange> = {
  open: { min: 0, max: 4 },
  fret5: { min: 5, max: 8 },
  fret7: { min: 7, max: 10 },
};

/** 只參考節奏、連旋律的高低起伏也參考，或保留原本的旋律，只依程度與長度變化。 */
export type Likeness = 'rhythm' | 'contour' | 'melody';

/** 產生新曲時參考的段落。內容整份放進設定，之後修改段落也不影響這首曲子。 */
export interface PhraseReference {
  name: string;
  notes: readonly PhraseNote[];
  likeness: Likeness;
  /** 段落指定的和弦，每小節一個。只有保留旋律時使用 */
  chords?: readonly DegreeChord[];
}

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
  accompaniment: Accompaniment;
  position: PositionId;
  melodyGoal: MelodyGoal;
  reference?: PhraseReference;
  seed: number;
}

/** 圓滑音：只撥前一個音，由左手在同一條弦上連到下一個音。槌音與滑音往上，勾音往下。 */
export type Slur = 'hammerOn' | 'pullOff' | 'slide';

/** 以下所有 start 都從該小節開頭算起。 */
export type MelodyEvent =
  | {
      kind: 'note';
      start: Tick;
      value: NoteValue;
      pitch: MidiPitch;
      position: FretPosition;
      /** 如何連到下一個音；沒有時，下一個音照常撥弦 */
      slur?: Slur;
      /** 使用者輸入時寫的是升或降；沒有時由調號決定怎麼記 */
      spelling?: 'sharp' | 'flat';
    }
  | { kind: 'rest'; start: Tick; value: NoteValue };

export interface ChordEvent {
  start: Tick;
  value: NoteValue;
  symbol: string;
  /** 左手按的整個和弦 */
  voicing: Voicing;
  /** 分解和弦這一下撥哪幾條弦，撥完讓聲音延續；沒有時整組刷下去 */
  strings?: readonly StringNo[];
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
  /** 使用者自己輸入的段落的名稱；系統產生的曲子沒有 */
  phraseName?: string;
  bars: Bar[];
}
