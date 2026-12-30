import { describe, expect, it } from 'vitest';
import type { Bar, Exercise } from './exercise';
import { findViolations } from './exerciseRules';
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
    chordVoicing: 'open',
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
  ])('%s', (_name, exercise, mentioned) => {
    const violations = findViolations(exercise);
    expect(violations.length).toBeGreaterThan(0);
    expect(violations[0]).toContain('第 1 小節');
    expect(violations[0]).toContain(mentioned);
  });
});
