import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { sampleExercise } from './sampleExercise';
import type { Bar, Exercise, MelodyEvent, Slur } from '../../domain/exercise';
import { pitchAt, STRING_NUMBERS, type Voicing } from '../../domain/fretboard';
import { BAR_TICKS, durationOf, type NoteValue } from '../../domain/time';
import { toAlphaTex, TRACK } from './toAlphaTex';

/** 用真正的 AlphaTab 解析，確認它理解的內容和我們的資料一致。 */
function parse(exercise: Exercise) {
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.logErrors = true;
  importer.initFromString(toAlphaTex(exercise), new alphaTab.Settings());
  const score = importer.readScore();
  const diagnostics = [
    ...importer.lexerDiagnostics,
    ...importer.parserDiagnostics,
    ...importer.semanticDiagnostics,
  ].map((d) => d.message);
  const beats = (track: number) =>
    score.tracks[track]!.staves[0]!.bars.flatMap((bar) => bar.voices[0]!.beats);
  return { score, diagnostics, beats };
}

type ParsedBeat = ReturnType<ReturnType<typeof parse>['beats']>[number];

/** AlphaTab 的弦號由低音弦算起，和我們（與 AlphaTex）相反。 */
const notesOf = (beat: ParsedBeat) =>
  beat.notes
    .map((note) => ({ string: 7 - note.string, fret: note.fret, pitch: note.realValue }))
    .sort((a, b) => a.string - b.string);

const melodyOf = (exercise: Exercise) =>
  exercise.bars.flatMap((bar, index) =>
    bar.melody.map((event) => ({
      start: index * BAR_TICKS + event.start,
      duration: durationOf(event.value),
      notes: event.kind === 'note' ? [{ ...event.position, pitch: event.pitch }] : [],
    })),
  );

const parsedMelodyOf = (beats: ParsedBeat[]) =>
  beats.map((beat) => ({
    start: beat.absolutePlaybackStart,
    duration: beat.playbackDuration,
    notes: notesOf(beat),
  }));

describe('toAlphaTex：固定曲子', () => {
  const { score, diagnostics, beats } = parse(sampleExercise);

  it('解析後沒有任何診斷訊息', () => {
    expect(diagnostics).toEqual([]);
  });

  it('三條音軌的小節數都和輸入一致', () => {
    expect(score.tracks.map((track) => track.staves[0]!.bars.length)).toEqual([4, 4, 4]);
  });

  it('速度、調號與拍號一致', () => {
    expect(score.tempo).toBe(80);
    const [masterBar] = score.masterBars;
    expect([masterBar!.timeSignatureNumerator, masterBar!.timeSignatureDenominator]).toEqual([4, 4]);
    for (const track of [TRACK.melody, TRACK.chords]) {
      expect(score.tracks[track]!.staves[0]!.bars.map((bar) => bar.keySignature)).toEqual([1, 1, 1, 1]);
    }
  });

  it('旋律的起點、時值、弦格與音高一致', () => {
    expect(parsedMelodyOf(beats(TRACK.melody))).toEqual(melodyOf(sampleExercise));
  });

  it('和弦的起點與每條弦的音高一致', () => {
    const expected = sampleExercise.bars.flatMap((bar, index) =>
      bar.chords.map((chord) => ({
        start: index * BAR_TICKS + chord.start,
        notes: STRING_NUMBERS.flatMap((string) => {
          const fret = chord.voicing[string];
          return fret === null ? [] : [{ string, fret, pitch: pitchAt({ string, fret }) }];
        }),
      })),
    );
    expect(
      beats(TRACK.chords).map((beat) => ({ start: beat.absolutePlaybackStart, notes: notesOf(beat) })),
    ).toEqual(expected);
  });

  it('和弦名稱只標在轉換處', () => {
    expect(beats(TRACK.chords).map((beat) => beat.chord?.name ?? null)).toEqual([
      'G', null, 'D', null, 'Em', null, 'C', null,
    ]);
  });

  it('鼓是大鼓 1、3，小鼓 2、4', () => {
    const drums = beats(TRACK.drums);
    expect(drums.map((beat) => beat.absolutePlaybackStart)).toEqual(
      Array.from({ length: 16 }, (_, beat) => beat * 960),
    );
    expect(drums.map((beat) => beat.notes[0]!.realValue)).toEqual(
      Array.from({ length: 16 }, (_, beat) => (beat % 2 === 0 ? 35 : 38)),
    );
  });

  it('旋律顯示五線譜與六線譜，和弦只顯示六線譜', () => {
    const shown = [TRACK.melody, TRACK.chords].map((track) => {
      const staff = score.tracks[track]!.staves[0]!;
      return [staff.showStandardNotation, staff.showTablature];
    });
    expect(shown).toEqual([[true, true], [false, true]]);
  });
});

describe('toAlphaTex：固定曲子沒用到的時值', () => {
  const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });
  const triplet: NoteValue = { base: 8, dotted: false, triplet: true };

  const withRhythm = (values: NoteValue[]): Exercise => {
    let start = 0;
    const melody: Bar['melody'] = values.map((value, index) => {
      const event =
        index % 3 === 2
          ? { kind: 'rest' as const, start, value }
          : { kind: 'note' as const, start, value, position: { string: 1 as const, fret: index % 5 }, pitch: 64 + (index % 5) };
      start += durationOf(value);
      return event;
    });
    const { chords, drums } = sampleExercise.bars[0]!;
    return { ...sampleExercise, bars: [{ melody, chords, drums }] };
  };

  it.each([
    ['附點與十六分音符', [{ ...plain(4), dotted: true }, plain(8), { ...plain(8), dotted: true }, plain(16), plain(4)]],
    ['三連音', [triplet, triplet, triplet, plain(4), triplet, triplet, triplet, plain(4)]],
    ['全音符', [plain(1)]],
  ])('%s', (_name, values) => {
    const exercise = withRhythm(values);
    const { diagnostics, beats } = parse(exercise);
    expect(diagnostics).toEqual([]);
    expect(parsedMelodyOf(beats(TRACK.melody))).toEqual(melodyOf(exercise));
  });
});

describe('toAlphaTex：圓滑音', () => {
  const eighth: NoteValue = { base: 8, dotted: false, triplet: false };
  const note = (index: number, fret: number, slur?: Slur): MelodyEvent => ({
    kind: 'note',
    start: index * 480,
    value: eighth,
    position: { string: 3, fret },
    pitch: pitchAt({ string: 3, fret }),
    ...(slur && { slur }),
  });
  const melody = [
    note(0, 0, 'hammerOn'),
    note(1, 2, 'pullOff'),
    note(2, 0),
    note(3, 2),
    note(4, 2, 'slide'),
    note(5, 4),
    note(6, 2),
    note(7, 2),
  ];

  it('槌音、勾音與滑音連到下一個音，其餘照常', () => {
    const { chords, drums } = sampleExercise.bars[0]!;
    const { diagnostics, beats } = parse({ ...sampleExercise, bars: [{ melody, chords, drums }] });
    expect(diagnostics).toEqual([]);
    const notes = beats(TRACK.melody).map((beat) => beat.notes[0]!);
    const reached = (target: alphaTab.model.Note | null) => (target ? notes.indexOf(target) : null);
    expect(notes.map((from) => reached(from.hammerPullDestination))).toEqual([1, 2, null, null, null, null, null, null]);
    expect(notes.map((from) => reached(from.slideTarget))).toEqual([null, null, null, null, 5, null, null, null]);
    // 連滑時後一個音不重新撥
    expect(notes[4]!.slideOutType).toBe(alphaTab.model.SlideOutType.Legato);
  });

  it('藍調的 b5 同時有指定的降記號與圓滑音', () => {
    const { chords, drums } = sampleExercise.bars[0]!;
    const { request } = sampleExercise;
    const flatFifth = pitchAt({ string: 3, fret: 3 }); // Bb，E 調的 b5
    const events = [{ ...note(0, 3, 'pullOff'), pitch: flatFifth }, ...melody.slice(1)];
    const e7 = chords.map((chord) => ({ ...chord, symbol: 'E7', voicing: { 6: 0, 5: 2, 4: 0, 3: 1, 2: 0, 1: 0 } }));
    const exercise = { ...sampleExercise, request: { ...request, genre: 'blues' as const, key: 'E' } };
    const { diagnostics, beats } = parse({ ...exercise, bars: [{ melody: events, chords: e7, drums }] });
    expect(diagnostics).toEqual([]);
    const [first] = beats(TRACK.melody)[0]!.notes;
    expect(first!.accidentalMode).toBe(alphaTab.model.NoteAccidentalMode.ForceFlat);
    expect(first!.isHammerPullOrigin).toBe(true);
  });
});

describe('toAlphaTex：和弦圖', () => {
  const diagramOf = (symbol: string, voicing: Voicing) => {
    const [bar] = sampleExercise.bars;
    const bars = [{ ...bar!, chords: bar!.chords.map((chord) => ({ ...chord, symbol, voicing })) }];
    const { score, diagnostics } = parse({ ...sampleExercise, bars });
    expect(diagnostics).toEqual([]);
    const [chord] = score.tracks[TRACK.chords]!.staves[0]!.chords!.values();
    return { firstFret: chord!.firstFret, barreFrets: chord!.barreFrets };
  };

  it('封閉按法由食指封住的那一格開始畫', () => {
    expect(diagramOf('F', { 6: 1, 5: 3, 4: 3, 3: 2, 2: 1, 1: 1 })).toEqual({ firstFret: 1, barreFrets: [1] });
    expect(diagramOf('C', { 6: null, 5: 3, 4: 5, 3: 5, 2: 5, 1: 3 })).toEqual({ firstFret: 3, barreFrets: [3] });
    expect(diagramOf('D', { 6: null, 5: 5, 4: 7, 3: 7, 2: 7, 1: 5 })).toEqual({ firstFret: 5, barreFrets: [5] });
  });

  it('開放按法不標', () => {
    expect(diagramOf('Dm7', { 6: null, 5: null, 4: 0, 3: 2, 2: 1, 1: 1 })).toEqual({ firstFret: 1, barreFrets: [] });
  });
});

describe('toAlphaTex：搖擺的曲子', () => {
  it('標示搖擺記號，音符仍寫成一般的八分音符；直拍的曲子不標', () => {
    const { score, diagnostics, beats } = parse({ ...sampleExercise, feel: 'swing' });
    expect(diagnostics).toEqual([]);
    expect(new Set(score.masterBars.map((bar) => bar.tripletFeel))).toEqual(new Set([alphaTab.model.TripletFeel.Triplet8th]));
    expect(parsedMelodyOf(beats(TRACK.melody))).toEqual(melodyOf(sampleExercise));
    expect(parse(sampleExercise).score.masterBars[0]!.tripletFeel).toBe(alphaTab.model.TripletFeel.NoTripletFeel);
  });

  it('同一拍可以同時敲多種鼓', () => {
    const bars = sampleExercise.bars.slice(0, 1).map((bar) => ({
      ...bar,
      drums: [{ start: 0, value: { base: 1, dotted: false, triplet: false } as const, pieces: ['kick', 'ride', 'hihat'] as const }],
    }));
    const { diagnostics, beats } = parse({ ...sampleExercise, bars });
    expect(diagnostics).toEqual([]);
    expect(beats(TRACK.drums)[0]!.notes.map((note) => note.realValue).sort()).toEqual([35, 44, 51]);
  });
});

describe('toAlphaTex：降五音的記號', () => {
  const eighth: NoteValue = { base: 8, dotted: false, triplet: false };
  /** 在指定的調與和弦上，彈一小節同一個音，回傳譜上的記號。 */
  const accidentalOf = (key: string, symbol: string, position: { string: 1 | 2 | 3 | 4; fret: number }) => {
    const { chords, drums } = sampleExercise.bars[0]!;
    const melody = Array.from({ length: 8 }, (_, index) => ({
      kind: 'note' as const, start: index * 480, value: eighth, position, pitch: pitchAt(position),
    }));
    const { diagnostics, beats } = parse({
      ...sampleExercise,
      request: { ...sampleExercise.request, key },
      bars: [{ melody, chords: chords.map((chord) => ({ ...chord, symbol })), drums }],
    });
    expect(diagnostics).toEqual([]);
    expect(beats(TRACK.melody)[0]!.notes[0]!.realValue).toBe(pitchAt(position));
    return alphaTab.model.NoteAccidentalMode[beats(TRACK.melody)[0]!.notes[0]!.accidentalMode];
  };

  it('藍調的 b5 記成降 B、降 E，不是升 A、升 D', () => {
    expect(accidentalOf('E', 'E7', { string: 3, fret: 3 })).toBe('ForceFlat');
    expect(accidentalOf('A', 'A7', { string: 2, fret: 4 })).toBe('ForceFlat');
  });

  it('同一個音是和弦的組成音時照和弦記，例如 G 調 A 和弦的升 C', () => {
    expect(accidentalOf('G', 'A', { string: 2, fret: 2 })).toBe('Default');
  });

  it('其他音照調號', () => {
    expect(accidentalOf('E', 'E7', { string: 3, fret: 0 })).toBe('Default');
  });
});
