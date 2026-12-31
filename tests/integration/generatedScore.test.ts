import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { toAlphaTex, TRACK } from '../../src/adapters/alphatab/toAlphaTex';
import type { Exercise, ExerciseRequest } from '../../src/domain/exercise';
import { STRING_NUMBERS } from '../../src/domain/fretboard';
import { generateExercise } from '../../src/generation/generateExercise';

function generateWith(change: Partial<ExerciseRequest>): { exercise: Exercise } {
  const result = generateExercise({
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
    ...change,
  });
  if (!result.ok) throw new Error(result.reason);
  return result;
}

const generate = (key: string, seed: number): Exercise =>
  generateWith({ key, seed, barCount: seed % 2 === 0 ? 4 : 8 }).exercise;

function parse(exercise: Exercise) {
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(toAlphaTex(exercise), new alphaTab.Settings());
  const score = importer.readScore();
  const diagnostics = [
    ...importer.lexerDiagnostics,
    ...importer.parserDiagnostics,
    ...importer.semanticDiagnostics,
  ];
  const staffOf = (track: number) => score.tracks[track]!.staves[0]!;
  const beatsOf = (track: number) => staffOf(track).bars.flatMap((bar) => bar.voices[0]!.beats);
  return { diagnostics, staffOf, beatsOf };
}

describe.each(['G', 'D', 'A'])('產生的 30 首 %s 調曲子交給 AlphaTab', (key) => {
  const songs = Array.from({ length: 30 }, (_, seed) => {
    const exercise = generate(key, seed);
    return { exercise, parsed: parse(exercise) };
  });

  it('解析後沒有診斷訊息', () => {
    for (const { parsed } of songs) expect(parsed.diagnostics).toEqual([]);
  });

  it('旋律的弦、格與音高一致', () => {
    for (const { exercise, parsed } of songs) {
      const shown = parsed.beatsOf(TRACK.melody).map(({ notes: [note] }) =>
        // AlphaTab 的弦號由低音弦算起
        note ? { position: { string: 7 - note.string, fret: note.fret }, pitch: note.realValue } : null,
      );
      const expected = exercise.bars.flatMap((bar) =>
        bar.melody.map((event) => (event.kind === 'note' ? { position: event.position, pitch: event.pitch } : null)),
      );
      expect(shown).toEqual(expected);
    }
  });

  it('每次和弦轉換處都標示名稱，沒換和弦時不重複', () => {
    for (const { exercise, parsed } of songs) {
      const symbols = exercise.bars.flatMap((bar) => bar.chords.map(({ symbol }) => symbol));
      expect(parsed.beatsOf(TRACK.chords).map((beat) => beat.chord?.name ?? null)).toEqual(
        symbols.map((symbol, index) => (symbol === symbols[index - 1] ? null : symbol)),
      );
    }
  });

  it('用到的每個和弦都有一張和弦圖，按法一致', () => {
    for (const { exercise, parsed } of songs) {
      const diagrams = [...parsed.staffOf(TRACK.chords).chords!.values()].map((chord) => {
        expect(chord.showDiagram).toBe(true);
        return [chord.name, chord.strings];
      });
      const expected = exercise.bars
        .flatMap((bar) => bar.chords)
        // 由第 1 弦到第 6 弦，-1 表示不彈
        .map(({ symbol, voicing }) => [symbol, STRING_NUMBERS.map((string) => voicing[string] ?? -1)] as const);
      expect(new Map(diagrams as [string, number[]][])).toEqual(new Map(expected));
    }
  });
});

describe('產生的圓滑音交給 AlphaTab', () => {
  it.each([['pop', 'G', 'triad', 4], ['blues', 'A', 'seventh', 12], ['jazz', 'C', 'seventh', 4]] as const)(
    '%s：30 首都沒有診斷訊息，每個圓滑音都連到下一個音',
    (genre, key, chordColor, barCount) => {
      for (let seed = 0; seed < 30; seed++) {
        const { exercise } = generateWith({ genre, level: 'intermediate', key, chordColor, barCount, melodyGoal: 'legato', seed });
        const { diagnostics, beatsOf } = parse(exercise);
        expect(diagnostics).toEqual([]);
        const notes = beatsOf(TRACK.melody).map((beat) => beat.notes[0] ?? null);
        const linked = notes.map((note, index) => {
          if (!note) return undefined;
          const next = notes[index + 1];
          if (note.slideTarget && note.slideTarget === next) return 'slide';
          if (note.hammerPullDestination && note.hammerPullDestination === next) {
            return next.realValue > note.realValue ? 'hammerOn' : 'pullOff';
          }
          return undefined;
        });
        const expected = exercise.bars.flatMap((bar) =>
          bar.melody.map((event) => (event.kind === 'note' ? event.slur : undefined)),
        );
        expect(linked).toEqual(expected);
      }
    },
  );
});
