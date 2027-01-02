import { CHORD_QUALITIES, type ChordQuality } from '../../domain/harmony';
import { barsOf, isComplete, lengthOf, MAX_PHRASE_BARS, obstacleTo, type Phrase, type PhraseBacking, type PhraseNote } from '../../domain/phrase';
import { BAR_TICKS } from '../../domain/time';

export const STORAGE_KEY = 'guitar-exercise.phrases';

/** 讀回之前存的段落。看不懂的資料略過，不讓一筆壞掉的資料擋住整個網站。 */
export function loadPhrases(): Phrase[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter(isPhrase) : [];
  } catch {
    return []; // 瀏覽器不允許存取，或內容不是 JSON
  }
}

/** 是否存成功；無痕模式或空間不足時可能失敗。 */
export function savePhrases(phrases: readonly Phrase[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(phrases));
    return true;
  } catch {
    return false;
  }
}

type Fields = Record<string, unknown>;
const isObject = (data: unknown): data is Fields => typeof data === 'object' && data !== null;

const isPhrase = (data: unknown): data is Phrase =>
  isObject(data) &&
  Number.isInteger(data['id']) &&
  typeof data['name'] === 'string' &&
  Array.isArray(data['notes']) &&
  data['notes'].every(isNote) &&
  canBeEntered(data['notes']) &&
  (data['backing'] === undefined || isBacking(data['backing'], barsOf(data['notes']).length));

const isBacking = (data: unknown, barCount: number): data is PhraseBacking =>
  isObject(data) &&
  ['pop', 'blues', 'jazz'].includes(data['genre'] as string) &&
  ['arpeggio', 'strum'].includes(data['accompaniment'] as string) &&
  typeof data['key'] === 'string' &&
  Number.isInteger(data['tempo']) &&
  Array.isArray(data['chords']) &&
  data['chords'].length === barCount &&
  data['chords'].every(isChord);

const isChord = (data: unknown): boolean =>
  isObject(data) &&
  [1, 2, 3, 4, 5, 6, 7].includes(data['degree'] as number) &&
  CHORD_QUALITIES.includes(data['quality'] as ChordQuality);

const isNote = (data: unknown): data is PhraseNote =>
  isObject(data) && isValue(data['value']) && (data['pitch'] === null || isPitch(data['pitch']));

const isValue = (data: unknown): boolean =>
  isObject(data) &&
  [1, 2, 4, 8, 16].includes(data['base'] as number) &&
  typeof data['dotted'] === 'boolean' &&
  typeof data['triplet'] === 'boolean';

const isPitch = (data: unknown): boolean =>
  isObject(data) &&
  [1, 2, 3, 4, 5, 6, 7].includes(data['degree'] as number) &&
  [-1, 0, 1].includes(data['alter'] as number) &&
  [-1, 0, 1].includes(data['octave'] as number);

/** 和逐一輸入時的規則相同：不跨小節，而且每小節都填滿。 */
const canBeEntered = (notes: readonly PhraseNote[]): boolean =>
  isComplete(notes) &&
  lengthOf(notes) <= MAX_PHRASE_BARS * BAR_TICKS &&
  notes.every(({ value }, index) => obstacleTo(notes.slice(0, index), value) === null);
