import type { Feel, PhraseReference } from '../domain/exercise';
import type { MidiPitch } from '../domain/fretboard';
import { pitchClassOf } from '../domain/harmony';
import { barsOf, semitonesOf, type PhraseNote } from '../domain/phrase';
import type { NoteValue } from '../domain/time';
import type { RhythmPattern } from './genreProfile';
import type { BarPlan } from './phraseForm';

/** 簡譜的「1」不加點時是 C3 到 B3 之間的主音（實音），和譜上顯示的相同。 */
const LOWEST_TONIC = 48;
export const tonicOf = (key: string): MidiPitch => LOWEST_TONIC + pitchClassOf(key);

export const rhythmOf = (bar: readonly PhraseNote[]): RhythmPattern =>
  bar.map(({ value, pitch }) => ({ value, rest: pitch === null }));

/** 搖擺只移動八分音符的反拍，會和十六分音符撞在一起，所以有十六分音符時改用直拍。 */
export const feelFor = (feel: Feel, values: readonly NoteValue[]): Feel =>
  values.some(({ base }) => base === 16) ? 'straight' : feel;

export interface Arrangement {
  form: BarPlan[];
  rhythm: RhythmPattern[];
  /** 每小節要模仿的旋律；只參考節奏時沒有 */
  contour?: MidiPitch[][];
}

/**
 * 依序重複段落的每一小節，直到填滿整首。樂句安排照舊，但只重複節奏相同的小節，
 * 所以段落第一次出現時每小節都有自己的旋律，之後才回到主題。
 * 模仿旋律走向時，最高點由段落決定，不再另外指定，否則兩者會互相衝突而找不到旋律。
 */
export function arrange({ notes, likeness }: PhraseReference, key: string, form: readonly BarPlan[]): Arrangement {
  const bars = barsOf(notes);
  const isFree = likeness === 'rhythm';
  const barFor = (index: number) => bars[index % bars.length]!;
  return {
    rhythm: form.map((_, index) => rhythmOf(barFor(index))),
    form: form.map(({ echoes, isRaised, isPeak, ...plan }, index) => ({
      ...plan,
      ...(echoes !== undefined && barFor(echoes) === barFor(index) && { echoes, isRaised: isRaised ?? false }),
      ...(isPeak && isFree && barFor(index).some(({ pitch }) => pitch) && { isPeak }),
    })),
    ...(!isFree && {
      contour: form.map((_, index) =>
        barFor(index).flatMap(({ pitch }) => (pitch ? [tonicOf(key) + semitonesOf(pitch)] : [])),
      ),
    }),
  };
}
