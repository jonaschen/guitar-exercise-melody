import type { Obstacle, PhraseNote, PhrasePitch } from '../domain/phrase';
import type { NoteValue } from '../domain/time';

export type NoteValueId =
  | 'whole' | 'dottedHalf' | 'half' | 'dottedQuarter' | 'quarter' | 'dottedEighth' | 'eighth' | 'triplet' | 'sixteenth';

const value = (base: NoteValue['base'], extra: 'dotted' | 'triplet' | null = null): NoteValue => ({
  base,
  dotted: extra === 'dotted',
  triplet: extra === 'triplet',
});

/** 可以輸入的時值，由長到短。只列出合理的組合，就不會選出附點三連音這種時值。 */
export const NOTE_VALUES: Record<NoteValueId, { label: string; value: NoteValue }> = {
  whole: { label: '全音符', value: value(1) },
  dottedHalf: { label: '附點二分', value: value(2, 'dotted') },
  half: { label: '二分', value: value(2) },
  dottedQuarter: { label: '附點四分', value: value(4, 'dotted') },
  quarter: { label: '四分', value: value(4) },
  dottedEighth: { label: '附點八分', value: value(8, 'dotted') },
  eighth: { label: '八分', value: value(8) },
  triplet: { label: '三連音', value: value(8, 'triplet') },
  sixteenth: { label: '十六分', value: value(16) },
};

export const OCTAVE_LABELS: Record<PhrasePitch['octave'], string> = { [-1]: '低', 0: '中', 1: '高' };
export const ALTER_LABELS: Record<PhrasePitch['alter'], string> = { 0: '無', 1: '升 ♯', [-1]: '降 ♭' };

export const OBSTACLE_LABELS: Record<Exclude<Obstacle, 'phraseFull'>, string> = {
  barFull: '這小節剩下的拍數放不下這個時值，請選短一點的。',
  finishTriplet: '三連音還沒湊滿三個，請先補完。',
  tripletOffBeat: '三連音要由正拍開始，請先把這一拍補滿。',
};

const valueName = ({ base, dotted, triplet }: NoteValue) =>
  Object.values(NOTE_VALUES).find((each) => each.value.base === base && each.value.dotted === dotted && each.value.triplet === triplet)?.label ?? '';

/** 給螢幕報讀器念的說法，例如「高音降 7，八分」。 */
export function phraseNoteLabel({ value: noteValue, pitch }: PhraseNote): string {
  if (!pitch) return `休止，${valueName(noteValue)}`;
  const octave = { [-1]: '低音', 0: '', 1: '高音' }[pitch.octave];
  const alter = { [-1]: '降', 0: '', 1: '升' }[pitch.alter];
  return `${[octave + alter, pitch.degree].filter((part) => part !== '').join(' ')}，${valueName(noteValue)}`;
}
