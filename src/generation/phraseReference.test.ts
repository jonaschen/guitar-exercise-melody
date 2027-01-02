import { describe, expect, it } from 'vitest';
import type { Exercise, ExerciseRequest, Likeness } from '../domain/exercise';
import { findViolations } from '../domain/exerciseRules';
import { barsOf, obstacleTo, type PhraseNote } from '../domain/phrase';
import { pick, seededRandom } from '../domain/random';
import type { NoteValue } from '../domain/time';
import { generateExercise } from './generateExercise';
import { optionsFor } from './options';

const base: ExerciseRequest = {
  genre: 'pop', level: 'beginner', key: 'G', tempo: 80, barCount: 8, chordVoicing: 'open', accompaniment: 'strum', chordColor: 'triad', position: 'open', melodyGoal: 'none', seed: 5,
};
const value = (length: NoteValue['base'], extra: Partial<NoteValue> = {}): NoteValue => ({ base: length, dotted: false, triplet: false, ...extra });
const note = (noteValue: NoteValue, degree: number | null): PhraseNote => ({
  value: noteValue,
  pitch: degree === null ? null : { degree: degree as 1, alter: 0, octave: 0 },
});
const [half, quarter, eighth, sixteenth] = [value(2), value(4), value(8), value(16)];
/** 兩小節：附點四分、八分、三連音、四分｜四分、休止、二分，走向先上後下。 */
const phrase: PhraseNote[] = [
  note(value(4, { dotted: true }), 1), note(eighth, 2),
  ...[3, 5, 6].map((degree) => note(value(8, { triplet: true }), degree)), note(quarter, 5),
  note(quarter, 3), note(quarter, null), note(half, 1),
];

function generate(notes: readonly PhraseNote[], likeness: Likeness, changed: Partial<ExerciseRequest> = {}): Exercise {
  const result = generateExercise({ ...base, ...changed, reference: { name: '測試', notes, likeness } });
  if (!result.ok) throw new Error(result.reason);
  return result.exercise;
}
const rhythms = ({ bars }: Exercise) => bars.map(({ melody }) => melody.map(({ kind, value: length }) => [kind === 'rest', length]));
const pitches = ({ bars }: Exercise) => bars.map(({ melody }) => melody.flatMap((event) => (event.kind === 'note' ? [event.pitch] : [])));
const signs = (line: number[]) => line.slice(1).map((pitch, index) => Math.sign(pitch - line[index]!));

/** 隨機的段落，包含所有可以輸入的時值與整小節休止。 */
function randomPhrase(seed: number): PhraseNote[] {
  const random = seededRandom(seed);
  const values = [value(1), half, value(2, { dotted: true }), quarter, value(4, { dotted: true }), eighth, value(8, { dotted: true }), value(8, { triplet: true }), sixteenth];
  const bars = 1 + Math.floor(random() * 8);
  const notes: PhraseNote[] = [];
  while (barsOf(notes).length < bars || notes.reduce((sum, { value: length }) => sum + 3840 / length.base * (length.dotted ? 1.5 : 1) * (length.triplet ? 2 / 3 : 1), 0) % 3840 !== 0) {
    const usable = values.filter((each) => !obstacleTo(notes, each));
    notes.push(note(pick(usable, random), random() < 0.2 ? null : 1 + Math.floor(random() * 7)));
  }
  return notes.some(({ pitch }) => pitch) ? notes : [note(value(1), 1), ...notes].slice(0, 1);
}

describe('參考使用者的段落產生新曲', () => {
  it.each(['rhythm', 'contour'] as const)('%s：每小節的節奏依序來自段落，每首的旋律不同', (likeness) => {
    const wanted = barsOf(phrase).map((bar) => bar.map(({ value: length, pitch }) => [pitch === null, length]));
    const songs = [1, 2, 3, 4, 5].map((seed) => generate(phrase, likeness, { seed }));
    for (const song of songs) expect(rhythms(song)).toEqual([0, 1, 0, 1, 0, 1, 0, 1].map((bar) => wanted[bar]));
    expect(new Set(songs.map((song) => JSON.stringify(pitches(song)))).size).toBe(5);
  });

  it('相同的段落、設定與編號得到同一首', () => {
    expect(generate(phrase, 'contour')).toEqual(generate(phrase, 'contour'));
  });

  it('參考旋律走向時，高低起伏明顯比只參考節奏時接近原本', () => {
    const wanted = barsOf(phrase).map((bar) => signs(bar.flatMap(({ pitch }) => (pitch ? [pitch.degree] : []))));
    const share = (likeness: Likeness) => {
      const same = Array.from({ length: 60 }, (_, seed) => pitches(generate(phrase, likeness, { seed })))
        .flatMap((song) => song.flatMap((bar, index) => signs(bar).map((sign, step) => sign === wanted[index % 2]![step])));
      return same.filter(Boolean).length / same.length;
    };
    expect(share('contour')).toBeGreaterThan(0.75);
    expect(share('rhythm')).toBeLessThan(0.6);
  });

  it('藍調與爵士的段落有十六分音符時改用直拍', () => {
    const jazz = { genre: 'jazz', key: 'C', chordColor: 'seventh' } as const;
    expect(generate(phrase, 'rhythm', jazz).feel).toBe('swing');
    expect(generate([...Array<PhraseNote>(4).fill(note(sixteenth, 1)), note(value(2, { dotted: true }), 3)], 'rhythm', jazz).feel).toBe('straight');
  });

  it('段落沒有短音、練不到圓滑音時，仍照段落的節奏產生', () => {
    const song = generate([note(half, 1), note(half, 3)], 'rhythm', { level: 'intermediate', melodyGoal: 'legato' });
    expect(song.bars[0]!.melody).toHaveLength(2);
  });

  it('參考的段落沒有填滿時說明原因', () => {
    const reference = { name: '', notes: [note(quarter, 1)], likeness: 'rhythm' } as const;
    expect(generateExercise({ ...base, reference })).toEqual({ ok: false, reason: expect.stringContaining('填滿') as string });
  });

  it('任何段落、曲風、程度、調、把位與長度都產生得出來，而且符合不變條件', () => {
    const failures: string[] = [];
    for (let seed = 0; seed < 150; seed++) {
      const notes = randomPhrase(seed);
      for (const genre of ['pop', 'blues', 'jazz'] as const) {
        for (const level of ['beginner', 'intermediate'] as const) {
          const random = seededRandom(seed);
          const options = optionsFor(genre, level);
          const request = {
            genre, level, seed, key: pick(options.keys, random), barCount: pick(options.barCounts, random), position: pick(options.positions, random),
            chordVoicing: options.chordVoicings[0]!, accompaniment: pick(options.accompaniments, random), chordColor: options.chordColors[0]!, melodyGoal: pick(options.melodyGoals, random),
          };
          const likeness = seed % 2 ? 'contour' : 'rhythm';
          const result = generateExercise({ ...base, ...request, reference: { name: '', notes, likeness } });
          if (!result.ok) failures.push(`${JSON.stringify(request)} ${likeness} ${result.reason}`);
          else expect(findViolations(result.exercise)).toEqual([]);
        }
      }
    }
    expect(failures).toEqual([]);
  }, 20_000); // 900 首，電腦忙碌時會超過預設的 5 秒
});
