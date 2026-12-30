import { describe, expect, it } from 'vitest';
import type { Bar, Exercise, MelodyEvent } from '../domain/exercise';
import { inSequence, type NoteValue } from '../domain/time';
import { countLabels, type CountSystem } from './countLabels';

const value = (base: NoteValue['base'], changes: Partial<NoteValue> = {}): NoteValue => ({
  base,
  dotted: false,
  triplet: false,
  ...changes,
});
const quarter = value(4);
const eighth = value(8);
const sixteenth = value(16);
const triplet = value(8, { triplet: true });

type Written = { value: NoteValue; rest?: boolean };
function exerciseOf(...bars: Written[][]): Pick<Exercise, 'bars'> {
  const toEvent = ({ start, value, rest }: Written & { start: number }): MelodyEvent =>
    rest
      ? { kind: 'rest', start, value }
      : { kind: 'note', start, value, pitch: 64, position: { string: 1, fret: 0 } };
  return { bars: bars.map((events): Bar => ({ melody: inSequence(events).map(toEvent), chords: [], drums: [] })) };
}
const notes = (...values: NoteValue[]): Written[] => values.map((value) => ({ value }));
const texts = (events: Written[], system: CountSystem = 'traditional', tempo = 80) =>
  countLabels(exerciseOf(events), system, tempo).map(({ text }) => text);

const SIXTEENTHS = notes(...Array<NoteValue>(4).fill(sixteenth), quarter, quarter, quarter);
const TRIPLETS = notes(quarter, triplet, triplet, triplet, quarter, quarter);

describe('數拍字幕', () => {
  it('傳統：正拍是第幾拍，之後依位置是 e、&、a，三連音是 trip、let', () => {
    expect(texts(SIXTEENTHS)).toEqual(['1', 'e', '&', 'a', '2', '3', '4']);
    expect(texts(TRIPLETS)).toEqual(['1', '2', 'trip', 'let', '3', '4']);
  });

  it('Takadimi：正拍一律是 Ta，其餘是 ka、di、mi，三連音是 ki、da', () => {
    expect(texts(SIXTEENTHS, 'takadimi')).toEqual(['Ta', 'ka', 'di', 'mi', 'Ta', 'Ta', 'Ta']);
    expect(texts(TRIPLETS, 'takadimi')).toEqual(['Ta', 'Ta', 'ki', 'da', 'Ta', 'Ta']);
  });

  it('只標在起點，長音中間不標；附點之後的位置正確', () => {
    expect(texts(notes(value(2), value(4, { dotted: true }), eighth))).toEqual(['1', '3', '&']);
  });

  it('休止符加括號', () => {
    const events: Written[] = [{ value: quarter }, { value: eighth }, { value: eighth, rest: true }, { value: value(2), rest: true }];
    expect(texts(events)).toEqual(['1', '2', '(&)', '(3)']);
    expect(texts(events, 'takadimi')).toEqual(['Ta', 'Ta', '(di)', '(Ta)']);
  });

  it('位置由曲首算起，每一小節重新由 1 數', () => {
    const bar = notes(value(2), value(2));
    expect(countLabels(exerciseOf(bar, bar), 'traditional', 80)).toEqual([
      { tick: 0, text: '1' },
      { tick: 1920, text: '3' },
      { tick: 3840, text: '1' },
      { tick: 5760, text: '3' },
    ]);
  });

  it.each([
    [119, ['1', 'e', '&', 'a', '2', '3', '4'], ['1', '2', 'trip', 'let', '3', '4']],
    [120, ['1', '&', '2', '3', '4'], ['1', '2', 'trip', 'let', '3', '4']],
    [159, ['1', '&', '2', '3', '4'], ['1', '2', 'trip', 'let', '3', '4']],
    [160, ['1', '2', '3', '4'], ['1', '2', '3', '4']],
  ])('%i BPM 時精簡成適合開口數的密度', (tempo, sixteenths, triplets) => {
    expect(texts(SIXTEENTHS, 'traditional', tempo)).toEqual(sixteenths);
    expect(texts(TRIPLETS, 'traditional', tempo)).toEqual(triplets);
  });
});
