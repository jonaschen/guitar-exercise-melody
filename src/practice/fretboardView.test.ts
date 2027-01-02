import { describe, expect, it } from 'vitest';
import type { Bar, MelodyEvent } from '../domain/exercise';
import { pitchAt } from '../domain/fretboard';
import type { NoteValue } from '../domain/time';
import { fretboardAt } from './fretboardView';

const quarter: NoteValue = { base: 4, dotted: false, triplet: false };
const half: NoteValue = { base: 2, dotted: false, triplet: false };
const voicing = { 1: 3, 2: 0, 3: 0, 4: 0, 5: 2, 6: 3 };
const note = (start: number, string: 1 | 2 | 3, fret: number): MelodyEvent => ({
  kind: 'note', start, value: quarter, pitch: pitchAt({ string, fret }), position: { string, fret },
});
const bars: Bar[] = [
  {
    melody: [note(0, 3, 0), note(960, 2, 3), { kind: 'rest', start: 1920, value: half }],
    chords: [{ start: 0, value: half, symbol: 'G', voicing }, { start: 1920, value: half, symbol: 'Em', voicing }],
    drums: [],
  },
  { melody: [note(0, 1, 2)], chords: [{ start: 0, value: half, symbol: 'D7', voicing }], drums: [] },
];
const at = (tick: number) => fretboardAt({ bars }, tick);

describe('指板', () => {
  it('標示正在彈的音，音延長時不變，休止時沒有', () => {
    expect(at(0).note).toEqual({ string: 3, fret: 0 });
    expect(at(959).note).toEqual({ string: 3, fret: 0 });
    expect(at(960).note).toEqual({ string: 2, fret: 3 });
    expect(at(1920).note).toBeNull();
    expect(at(3840).note).toEqual({ string: 1, fret: 2 });
  });

  it('和弦在小節中間改變時也跟著換；超過曲尾時停在最後', () => {
    expect([0, 1919, 1920, 3840, 99_999].map((tick) => at(tick).chord)).toEqual(['G', 'G', 'Em', 'D7', 'D7']);
  });

  it('標出 0–12 格內所有組成音，不多也不少，並分出根音', () => {
    const { tones } = at(3840); // D F# A C
    const every = ([1, 2, 3, 4, 5, 6] as const).flatMap((string) => Array.from({ length: 13 }, (_, fret) => ({ string, fret })));
    const expected = every.filter((position) => [2, 6, 9, 0].includes(pitchAt(position) % 12));
    const key = ({ string, fret }: { string: number; fret: number }) => `${string}-${fret}`;
    expect(tones.map(key).sort()).toEqual(expected.map(key).sort());
    expect(tones.filter(({ isRoot }) => isRoot).every((position) => pitchAt(position) % 12 === 2)).toBe(true);
    expect(tones).toContainEqual({ string: 4, fret: 0, isRoot: true });
  });
});
