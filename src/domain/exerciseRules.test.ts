import { describe, expect, it } from 'vitest';
import type { Bar, Exercise, MelodyEvent, Slur } from './exercise';
import { findViolations } from './exerciseRules';
import type { FretPosition } from './fretboard';
import { pitchAt } from './fretboard';
import type { NoteValue } from './time';

const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });

const BAR: Bar = {
  melody: [
    { kind: 'note', start: 0, value: plain(4), position: { string: 2, fret: 0 }, pitch: 59 },
    { kind: 'rest', start: 960, value: plain(4) },
    { kind: 'note', start: 1920, value: plain(2), position: { string: 3, fret: 0 }, pitch: 55 },
  ],
  chords: [{ start: 0, value: plain(1), symbol: 'G', voicing: { 6: 3, 5: 2, 4: 0, 3: 0, 2: 0, 1: 3 } }],
  drums: [],
};

const withFirstBar = (change: (bar: Bar) => Partial<Bar>): Exercise => ({
  request: {
    genre: 'pop',
    level: 'beginner',
    key: 'G',
    tempo: 80,
    barCount: 2,
    chordVoicing: 'open', accompaniment: 'strum',
    chordColor: 'triad',
    position: 'open',
    melodyGoal: 'none',
    seed: 0,
  },
  generatorVersion: 'test',
  feel: 'straight',
  bars: [{ ...BAR, ...change(BAR) }, BAR],
});
const firstNote = (change: object) =>
  withFirstBar(({ melody }) => ({ melody: [{ ...melody[0]!, ...change }, ...melody.slice(1)] }));

describe('findViolations（設計規劃 4.3）', () => {
  it('合格的曲子沒有問題', () => {
    expect(findViolations(withFirstBar(() => ({})))).toEqual([]);
  });

  it.each([
    ['旋律沒有填滿小節', withFirstBar(({ melody }) => ({ melody: melody.slice(0, -1) })), '旋律'],
    ['旋律中間有空隙', withFirstBar(({ melody }) => ({ melody: melody.filter((_, index) => index !== 1) })), '旋律'],
    ['和弦超出小節', withFirstBar(({ chords }) => ({ chords: [...chords, chords[0]!] })), '和弦'],
    ['弦格與音高不符', firstNote({ pitch: 60 }), '音高'],
    ['超出把位', firstNote({ position: { string: 2, fret: 5 }, pitch: 64 }), '把位'],
    [
      '按法含有和弦以外的音',
      withFirstBar(({ chords }) => ({ chords: chords.map((c) => ({ ...c, voicing: { ...c.voicing, 1: 1 } })) })),
      'G',
    ],
    [
      '最低音不是根音',
      withFirstBar(({ chords }) => ({ chords: chords.map((c) => ({ ...c, voicing: { ...c.voicing, 6: null } })) })),
      'G',
    ],
    [
      '分解和弦撥到沒有按的弦',
      withFirstBar(({ chords }) => ({ chords: chords.map((c) => ({ ...c, voicing: { ...c.voicing, 5: null }, strings: [5] as const })) })),
      '沒有按的弦',
    ],
  ])('%s', (_name, exercise, mentioned) => {
    const violations = findViolations(exercise);
    expect(violations.length).toBeGreaterThan(0);
    expect(violations[0]).toContain('第 1 小節');
    expect(violations[0]).toContain(mentioned);
  });
});

describe('findViolations：圓滑音', () => {
  const note = (start: number, string: FretPosition['string'], fret: number, slur?: Slur): MelodyEvent => {
    const position = { string, fret };
    return { kind: 'note', start, value: plain(4), position, pitch: pitchAt(position), ...(slur && { slur }) };
  };
  const problemsOf = (...melody: MelodyEvent[]) => findViolations(withFirstBar(() => ({ melody })));

  it('槌音與滑音上行、勾音下行，在同一條弦上，都合格', () => {
    expect(
      problemsOf(note(0, 3, 0, 'hammerOn'), note(960, 3, 2, 'slide'), note(1920, 3, 4, 'pullOff'), note(2880, 3, 2)),
    ).toEqual([]);
  });

  it.each([
    ['槌音下行', [note(0, 3, 2, 'hammerOn'), note(960, 3, 0)]],
    ['勾音上行', [note(0, 3, 0, 'pullOff'), note(960, 3, 2)]],
    ['滑音下行', [note(0, 3, 4, 'slide'), note(960, 3, 2)]],
    ['由空弦開始滑', [note(0, 3, 0, 'slide'), note(960, 3, 2)]],
    ['連到同一個音', [note(0, 3, 2, 'hammerOn'), note(960, 3, 2)]],
    ['連到另一條弦', [note(0, 3, 2, 'hammerOn'), note(960, 2, 3)]],
    ['連到休止符', [note(0, 3, 2, 'hammerOn'), { kind: 'rest', start: 960, value: plain(4) } as const]],
  ])('%s：不合格', (_name, [first, second]) => {
    expect(problemsOf(first!, second!, note(1920, 3, 2), note(2880, 3, 2))).toEqual([
      expect.stringContaining('圓滑音') as string,
    ]);
  });

  it('小節的最後一個音不能連出去', () => {
    const quarters = [0, 960, 1920].map((start) => note(start, 3, 2));
    expect(problemsOf(...quarters, note(2880, 3, 2, 'hammerOn'))).toHaveLength(1);
  });
});
