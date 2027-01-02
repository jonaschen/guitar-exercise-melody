import type { Accompaniment, GenreId } from './exercise';
import type { DegreeChord } from './harmony';
import { BAR_TICKS, durationOf, TICKS_PER_QUARTER, type NoteValue, type Tick } from './time';

/** 簡譜的一個音，相對於主音，所以可以換到任何調。 */
export interface PhrasePitch {
  degree: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** 升為 1，降為 -1 */
  alter: -1 | 0 | 1;
  /** 高八度為 1，低八度為 -1 */
  octave: -1 | 0 | 1;
}

export interface PhraseNote {
  value: NoteValue;
  /** null 是休止 */
  pitch: PhrasePitch | null;
}

/** 使用者自己輸入的一段旋律。音依序排列，不跨小節。 */
export interface Phrase {
  id: number;
  name: string;
  notes: readonly PhraseNote[];
  /** 匯入的基底才有 */
  backing?: PhraseBacking;
}

/** 基底除了旋律，還指定和弦與適合的設定。 */
export interface PhraseBacking {
  genre: GenreId;
  key: string;
  tempo: number;
  accompaniment: Accompaniment;
  /** 每小節一個 */
  chords: readonly DegreeChord[];
}

/** 一段最長幾小節。 */
export const MAX_PHRASE_BARS = 32;

const SCALE_STEPS = [0, 2, 4, 5, 7, 9, 11];
/** 十六分音符，也就是三連音以外最細的格線 */
const FINEST = TICKS_PER_QUARTER / 4;
const TRIPLET = TICKS_PER_QUARTER / 3;

/** 比中間的主音高幾個半音。 */
export const semitonesOf = ({ degree, alter, octave }: PhrasePitch): number =>
  SCALE_STEPS[degree - 1]! + alter + 12 * octave;

export const lengthOf = (notes: readonly PhraseNote[]): Tick =>
  notes.reduce((sum, { value }) => sum + durationOf(value), 0);

/** 依小節分開；最後一小節可能還沒填滿。 */
export function barsOf(notes: readonly PhraseNote[]): PhraseNote[][] {
  const bars: PhraseNote[][] = [];
  let start = 0;
  for (const note of notes) {
    if (start % BAR_TICKS === 0) bars.push([]);
    bars.at(-1)!.push(note);
    start += durationOf(note.value);
  }
  return bars;
}

/** 為什麼不能在最後加上這個時值；可以加時是 null。 */
export type Obstacle = 'phraseFull' | 'barFull' | 'finishTriplet' | 'tripletOffBeat';

export function obstacleTo(notes: readonly PhraseNote[], value: NoteValue): Obstacle | null {
  const length = lengthOf(notes);
  if (length >= MAX_PHRASE_BARS * BAR_TICKS) return 'phraseFull';
  const inBeat = length % TICKS_PER_QUARTER;
  if (value.triplet && inBeat % TRIPLET !== 0) return 'tripletOffBeat';
  if (!value.triplet && inBeat % FINEST !== 0) return 'finishTriplet';
  return durationOf(value) > BAR_TICKS - (length % BAR_TICKS) ? 'barFull' : null;
}

/** 每小節都填滿、至少有一個音，才能演奏與保存。 */
export const isComplete = (notes: readonly PhraseNote[]): boolean =>
  lengthOf(notes) % BAR_TICKS === 0 && notes.some(({ pitch }) => pitch !== null);

const plain = (base: NoteValue['base'], triplet = false): NoteValue => ({ base, dotted: false, triplet });
/** 補休止時由長到短嘗試 */
const REST_VALUES = ([1, 2, 4, 8, 16] as const).map((base) => plain(base));

/** 最後一小節還沒填滿時補上休止，才能邊輸入邊看譜。 */
export function withRests(notes: readonly PhraseNote[]): PhraseNote[] {
  const filled = [...notes];
  for (let length = lengthOf(filled); length % BAR_TICKS !== 0; length = lengthOf(filled)) {
    const value = length % FINEST === 0 ? REST_VALUES.find((rest) => length % durationOf(rest) === 0)! : plain(8, true);
    filled.push({ value, pitch: null });
  }
  return filled;
}
