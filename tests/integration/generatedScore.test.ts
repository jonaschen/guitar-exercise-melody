import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { endAtBarLines } from '../../src/adapters/alphatab/metronomeEvents';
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
    accompaniment: 'strum',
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

describe('分解和弦交給 AlphaTab', () => {
  const songs = ['G', 'C'].flatMap((key) =>
    [0, 1, 2].map((seed) => generateWith({ key, seed, accompaniment: 'arpeggio', chordColor: 'added' }).exercise),
  );

  it('每一下只撥指定的弦，和弦圖仍是整個按法', () => {
    for (const exercise of songs) {
      const { diagnostics, beatsOf, staffOf } = parse(exercise);
      expect(diagnostics).toEqual([]);
      const events = exercise.bars.flatMap((bar) => bar.chords);
      expect(beatsOf(TRACK.chords).map((beat) => beat.notes.map((note) => 7 - note.string).sort())).toEqual(
        events.map(({ strings, voicing }) => strings ?? STRING_NUMBERS.filter((string) => voicing[string] !== null)),
      );
      expect(new Map([...staffOf(TRACK.chords).chords!.values()].map(({ name, strings }) => [name, strings]))).toEqual(
        new Map(events.map(({ symbol, voicing }) => [symbol, STRING_NUMBERS.map((string) => voicing[string] ?? -1)])),
      );
    }
  });

  it('撥完的音會延續，不在撥下一條弦時切斷', () => {
    const { beatsOf } = parse(songs[0]!);
    const [bass] = beatsOf(TRACK.chords)[0]!.notes;
    expect(bass!.isLetRing).toBe(true);
    // 延續到同一條弦再撥，或換和弦
    expect(bass!.letRingDestination!.beat.absolutePlaybackStart).toBeGreaterThanOrEqual(1920);
  });

  it('播放時在小節線停住，不和下一個和弦混在一起；每個音仍有頭有尾', () => {
    for (const exercise of songs) {
      const importer = new alphaTab.importer.AlphaTexImporter();
      importer.initFromString(toAlphaTex(exercise), new alphaTab.Settings());
      const score = importer.readScore();
      const midi = new alphaTab.midi.MidiFile();
      const handler = new alphaTab.midi.AlphaSynthMidiFileHandler(midi);
      new alphaTab.midi.MidiFileGenerator(score, new alphaTab.Settings(), handler).generate();
      const chordChannel = score.tracks[TRACK.chords]!.playbackInfo.primaryChannel;
      const played = () => {
        const open = new Map<number, number>();
        const spans: [number, number][] = [];
        for (const event of midi.tracks.flatMap(({ events }) => events)) {
          if (!(event instanceof alphaTab.midi.NoteEvent) || event.channel !== chordChannel) continue;
          if (event instanceof alphaTab.midi.NoteOnEvent) open.set(event.noteKey, event.tick);
          else spans.push([open.get(event.noteKey)!, event.tick]);
        }
        return spans;
      };
      const crosses = ([start, end]: [number, number]) => Math.floor(start / 3840) !== Math.floor((end - 1) / 3840);
      const before = played();
      expect(before.some(crosses)).toBe(true);
      endAtBarLines(midi);
      const after = played();
      expect(after).toHaveLength(before.length);
      expect(after.filter(crosses)).toEqual([]);
      expect(after.every(([start, end]) => end > start)).toBe(true);
    }
  });
});
