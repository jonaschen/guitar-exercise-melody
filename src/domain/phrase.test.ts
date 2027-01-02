import { describe, expect, it } from 'vitest';
import { barsOf, isComplete, lengthOf, obstacleTo, semitonesOf, withRests, type PhraseNote } from './phrase';
import type { NoteValue } from './time';

const value = (base: NoteValue['base'], extra: Partial<NoteValue> = {}): NoteValue => ({ base, dotted: false, triplet: false, ...extra });
const note = (noteValue: NoteValue): PhraseNote => ({ value: noteValue, pitch: { degree: 1, alter: 0, octave: 0 } });
const notes = (...values: NoteValue[]) => values.map(note);
const [half, quarter, eighth, sixteenth] = [value(2), value(4), value(8), value(16)];
const triplet = value(8, { triplet: true });

describe('使用者的段落', () => {
  it('音高以主音為準：1 是 0，高八度的 1 是 12，降 7 是 10', () => {
    expect(semitonesOf({ degree: 1, alter: 0, octave: 0 })).toBe(0);
    expect(semitonesOf({ degree: 1, alter: 0, octave: 1 })).toBe(12);
    expect(semitonesOf({ degree: 7, alter: -1, octave: 0 })).toBe(10);
    expect(semitonesOf({ degree: 5, alter: 0, octave: -1 })).toBe(-5);
  });

  it('依小節分開，最後一小節可以還沒填滿', () => {
    const phrase = notes(half, half, quarter, eighth);
    expect(barsOf(phrase).map((bar) => bar.length)).toEqual([2, 2]);
    expect(lengthOf(phrase)).toBe(3840 + 1440);
    expect(barsOf([])).toEqual([]);
  });

  it('不能超出小節剩下的拍數，也不能超過 32 小節', () => {
    expect(obstacleTo(notes(half, quarter), half)).toBe('barFull');
    expect(obstacleTo(notes(half, quarter), quarter)).toBeNull();
    expect(obstacleTo(notes(...Array<NoteValue>(64).fill(half)), sixteenth)).toBe('phraseFull');
  });

  it('三連音由正拍開始，而且要湊滿三個才能換別的時值', () => {
    expect(obstacleTo(notes(eighth), triplet)).toBe('tripletOffBeat');
    expect(obstacleTo(notes(quarter), triplet)).toBeNull();
    expect(obstacleTo(notes(triplet), eighth)).toBe('finishTriplet');
    expect(obstacleTo(notes(triplet, triplet), sixteenth)).toBe('finishTriplet');
    expect(obstacleTo(notes(triplet, triplet), triplet)).toBeNull();
    expect(obstacleTo(notes(triplet, triplet, triplet), eighth)).toBeNull();
  });

  it('還沒填滿時補上休止，湊滿三連音後再由短到長', () => {
    const rests = (...values: NoteValue[]) => withRests(notes(...values)).slice(values.length).map((rest) => {
      expect(rest.pitch).toBeNull();
      return rest.value;
    });
    expect(rests(sixteenth)).toEqual([sixteenth, eighth, quarter, half]);
    expect(rests(triplet)).toEqual([triplet, triplet, quarter, half]);
    expect(rests(quarter, triplet, triplet)).toEqual([triplet, half]);
    expect(rests(half, half)).toEqual([]);
    expect(withRests([])).toEqual([]);
  });

  it('每小節都填滿，而且至少有一個音才算完成', () => {
    expect(isComplete(notes(half, half))).toBe(true);
    expect(isComplete(notes(half, quarter))).toBe(false);
    expect(isComplete([])).toBe(false);
    expect(isComplete([{ value: value(1), pitch: null }])).toBe(false);
  });
});
