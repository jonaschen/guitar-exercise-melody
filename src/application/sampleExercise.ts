import type { Bar, ChordEvent, Exercise, MelodyEvent } from '../domain/exercise';
import { pitchAt, type StringNo, type Voicing } from '../domain/fretboard';
import { durationOf, type NoteValue } from '../domain/time';

/**
 * 設計規劃 7.2 的固定曲子：流行、初階、G 調、80 BPM、4 小節。
 * 只用來走通「資料 → 譜 → 聲音」，US-01、US-02 能產生曲子後就移除。
 */
const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });
const [half, quarter, eighth] = [plain(2), plain(4), plain(8)];

/** 依序排列，自動算出每個事件的起點。 */
function inSequence<T extends { value: NoteValue }>(events: T[]): (T & { start: number })[] {
  let next = 0;
  return events.map((event) => {
    const start = next;
    next += durationOf(event.value);
    return { ...event, start };
  });
}

const note = (string: StringNo, fret: number, value: NoteValue) => {
  const position = { string, fret };
  return { kind: 'note' as const, value, position, pitch: pitchAt(position) };
};
const rest = (value: NoteValue) => ({ kind: 'rest' as const, value });

const melodies: MelodyEvent[][] = [
  inSequence([note(2, 0, quarter), note(2, 3, quarter), note(2, 0, eighth), note(3, 2, eighth), note(3, 0, quarter)]),
  inSequence([note(3, 2, quarter), note(2, 3, quarter), note(3, 2, quarter), rest(quarter)]),
  inSequence([note(2, 0, eighth), note(1, 0, eighth), note(2, 3, quarter), note(2, 0, quarter), note(3, 2, quarter)]),
  inSequence([note(2, 1, quarter), note(2, 0, eighth), note(3, 2, eighth), note(3, 0, half)]),
];

const chords: { symbol: string; voicing: Voicing }[] = [
  { symbol: 'G', voicing: { 6: 3, 5: 2, 4: 0, 3: 0, 2: 0, 1: 3 } },
  { symbol: 'D', voicing: { 6: null, 5: null, 4: 0, 3: 2, 2: 3, 1: 2 } },
  { symbol: 'Em', voicing: { 6: 0, 5: 2, 4: 2, 3: 0, 2: 0, 1: 0 } },
  { symbol: 'C', voicing: { 6: null, 5: 3, 4: 2, 3: 0, 2: 1, 1: 0 } },
];

const strumTwice = (chord: (typeof chords)[number]): ChordEvent[] =>
  inSequence([
    { ...chord, value: half },
    { ...chord, value: half },
  ]);

const drums: Bar['drums'] = inSequence([
  { piece: 'kick', value: quarter },
  { piece: 'snare', value: quarter },
  { piece: 'kick', value: quarter },
  { piece: 'snare', value: quarter },
]);

export const sampleExercise: Exercise = {
  request: {
    genre: 'pop',
    level: 'beginner',
    key: 'G',
    tempo: 80,
    barCount: 4,
    chordVoicing: 'open',
    chordColor: 'triad',
    position: 'open',
    melodyGoal: 'none',
    seed: 0,
  },
  bars: chords.map((chord, index) => ({
    melody: melodies[index]!,
    chords: strumTwice(chord),
    drums,
  })),
};
