import { assert, constantFrom, array, record, option, property } from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { ExerciseRequest } from '../domain/exercise';
import { findViolations } from '../domain/exerciseRules';
import { barsOf, isComplete, obstacleTo, semitonesOf, type Phrase, type PhraseNote } from '../domain/phrase';
import type { NoteValue } from '../domain/time';
import { optionsFor } from './options';
import { phraseExercise } from './phraseExercise';
import { tonicOf } from './phraseReference';

const settings: Omit<ExerciseRequest, 'seed' | 'barCount'> = {
  genre: 'pop', level: 'beginner', key: 'G', tempo: 80, chordVoicing: 'open', accompaniment: 'strum', chordColor: 'triad', position: 'open', melodyGoal: 'none',
};
const value = (base: NoteValue['base'], extra: Partial<NoteValue> = {}): NoteValue => ({ base, dotted: false, triplet: false, ...extra });
/** 每小節寫成一串數字，都是四分音符；0 是休止，' 是高八度。 */
const quarters = (...bars: string[]): Phrase => ({
  id: 1,
  name: '測試',
  notes: bars.flatMap((bar) =>
    bar.split(' ').map((text): PhraseNote => ({
      value: value(4),
      pitch: text === '0' ? null : { degree: Number(text[0]) as 1, alter: 0, octave: text.endsWith("'") ? 1 : 0 },
    })),
  ),
});
function play(phrase: Phrase, changed: Partial<typeof settings> = {}) {
  const result = phraseExercise(phrase, { ...settings, ...changed });
  if (!result.ok) throw new Error(result.reason);
  return result.exercise;
}
const pitches = (exercise: ReturnType<typeof play>) =>
  exercise.bars.flatMap(({ melody }) => melody.map((event) => (event.kind === 'note' ? event.pitch : null)));
const symbols = (exercise: ReturnType<typeof play>) => exercise.bars.map(({ chords }) => chords[0]!.symbol);

describe('演奏使用者的段落', () => {
  it('音高、節奏與休止都照原本的段落，換調時跟著主音移動', () => {
    const phrase = quarters('1 3 5 0', "5 6 5 1'");
    expect(pitches(play(phrase))).toEqual([55, 59, 62, null, 62, 64, 62, 67]);
    expect(pitches(play(phrase, { key: 'D' }))).toEqual([50, 54, 57, null, 57, 59, 57, 62]);
    expect(play(phrase)).toMatchObject({ phraseName: '測試', request: { barCount: 2, key: 'G', tempo: 80 } });
  });

  it('每小節配上涵蓋最多旋律音的和弦；整小節休止時沿用前一個', () => {
    expect(symbols(play(quarters('1 3 5 3', '5 7 2 7', '0 0 0 0', "4 6 1' 6")))).toEqual(['G', 'D', 'D', 'C']);
  });

  it('兩個和弦涵蓋的音一樣多時，選第 1 拍合得來的', () => {
    expect(symbols(play(quarters('2 1 7 6')))).toEqual(['D']); // C 也有兩個音，但不在第 1 拍
  });

  it('選定的把位彈不到時，改用別的八度或把位；完全彈不到時說明原因', () => {
    const high = quarters("5 1' 3' 1'");
    const exercise = play(high, { key: 'A' });
    expect(new Set(pitches(exercise).map((pitch, index) => pitch! - pitches(play(high, { key: 'D' }))[index]!)).size).toBe(1);
    const wide: Phrase = { ...high, notes: [-1, 1, -1, 1].map((octave) => ({ value: value(4), pitch: { degree: octave > 0 ? 7 : 1, alter: 0, octave: octave as 1 } })) };
    expect(phraseExercise(wide, settings)).toEqual({ ok: false, reason: expect.stringContaining('音域太寬') as string });
  });

  it('沒有填滿的段落不能演奏', () => {
    const phrase = quarters('1 2 3 4', '1 2');
    expect(phraseExercise(phrase, settings)).toMatchObject({ ok: false });
  });

  it('藍調與爵士是搖擺；有十六分音符時改用直拍，才不會和移動後的反拍撞在一起', () => {
    const phrase = quarters('1 3 5 3');
    const sixteenths: Phrase = { ...phrase, notes: [...phrase.notes.slice(1), ...Array<PhraseNote>(4).fill({ ...phrase.notes[0]!, value: value(16) })] };
    expect(play(phrase, { genre: 'jazz', chordColor: 'seventh', key: 'C' }).feel).toBe('swing');
    expect(play(sixteenths, { genre: 'jazz', chordColor: 'seventh', key: 'C' }).feel).toBe('straight');
    expect(play(phrase).feel).toBe('straight');
  });

  it('任何段落、曲風與調，彈得到的都符合不變條件，節奏與音程完全照原本', async () => {
    const values = [value(2), value(4), value(4, { dotted: true }), value(8), value(8, { dotted: true }), value(16), value(8, { triplet: true })];
    const step = record({
      value: constantFrom(...values),
      pitch: option(record({ degree: constantFrom(1, 2, 3, 4, 5, 6, 7), alter: constantFrom(-1, 0, 1), octave: constantFrom(0) })),
    });
    await assert(
      property(
        array(step, { minLength: 10, maxLength: 40 }),
        constantFrom('pop', 'blues', 'jazz'),
        constantFrom('beginner', 'intermediate'),
        (steps, genre, level) => {
          const notes: PhraseNote[] = [];
          for (const note of steps as PhraseNote[]) if (!obstacleTo(notes, note.value)) notes.push(note);
          const phrase: Phrase = { id: 1, name: '隨機', notes };
          if (!isComplete(notes)) return;
          const { keys, chordColors, chordVoicings } = optionsFor(genre, level);
          for (const key of keys) {
            const result = phraseExercise(phrase, { ...settings, genre, level, key, chordColor: chordColors[0]!, chordVoicing: chordVoicings[0]! });
            if (!result.ok) {
              expect(result.reason).toContain('音域太寬');
              continue;
            }
            expect(findViolations(result.exercise)).toEqual([]);
            expect(result.exercise.bars).toHaveLength(barsOf(notes).length);
            expect(result.exercise.bars.flatMap(({ melody }) => melody.map((event) => event.value))).toEqual(notes.map((note) => note.value));
            const shifts = pitches(result.exercise).flatMap((pitch, index) =>
              pitch === null ? [] : [pitch - tonicOf(key) - semitonesOf(notes[index]!.pitch!)],
            );
            expect(new Set(shifts).size).toBe(1);
            expect(Math.abs(shifts[0]! % 12)).toBe(0);
          }
        },
      ),
      { numRuns: 300 },
    );
  });
});
