import { describe, expect, it } from 'vitest';
import type { Bar, Exercise, ExerciseRequest, GenreId, LevelId } from '../domain/exercise';
import { chordTones, parseChord, pitchClassOf } from '../domain/harmony';
import { BAR_TICKS } from '../domain/time';
import { generateExercise } from './generateExercise';
import { optionsFor } from './options';

const levels = ['beginner', 'intermediate'] as const satisfies LevelId[];
const cases = optionsFor('pop', 'beginner').genres.flatMap((genre) =>
  levels.flatMap((level) => optionsFor(genre, level).barCounts.map((barCount) => [genre, level, barCount] as const)),
);

/** 各種調、把位與練習目標的曲子。 */
function songsOf(genre: GenreId, level: LevelId, barCount: number): Exercise[] {
  const { keys, positions, melodyGoals, chordVoicings, chordColors } = optionsFor(genre, level);
  return keys.flatMap((key) =>
    positions.flatMap((position) =>
      melodyGoals.flatMap((melodyGoal) =>
        Array.from({ length: 10 }, (_, seed) => {
          const request: ExerciseRequest = {
            genre, level, key, position, melodyGoal, barCount, seed, tempo: 80,
            chordVoicing: chordVoicings[0]!, accompaniment: 'strum', chordColor: chordColors[0]!,
          };
          const result = generateExercise(request);
          if (!result.ok) throw new Error(result.reason);
          return result.exercise;
        }),
      ),
    ),
  );
}

const notesOf = ({ melody }: Bar) => melody.filter((event) => event.kind === 'note');
const pitchesOf = (bar: Bar) => notesOf(bar).map(({ pitch }) => pitch);
const rhythmOf = ({ melody }: Bar) => melody.map(({ kind, start }) => `${kind}${start}`).join(' ');
/** 每個音比前一個高、低或相同。 */
const contourOf = (bar: Bar) => pitchesOf(bar).slice(1).map((pitch, index) => Math.sign(pitch - pitchesOf(bar)[index]!));

/** 〔重複的小節，原本的小節〕，由 1 起算。 */
const ECHOES: Record<number, [number, number][]> = {
  4: [[3, 1]],
  8: [[3, 1], [5, 1], [6, 2]],
  12: [[3, 1], [5, 1], [6, 2], [7, 3], [8, 4], [10, 9], [11, 1]],
  16: [[3, 1], [5, 1], [6, 2], [7, 3], [8, 4], [11, 9], [13, 1], [14, 2], [15, 3]],
  32: [
    [3, 1], [5, 1], [6, 2], ...[1, 2, 3, 4, 5, 6, 7].map((bar): [number, number] => [bar + 8, bar]),
    [19, 17], [21, 17], [22, 18], [23, 17], ...[1, 2, 3, 4, 5, 6, 7].map((bar): [number, number] => [bar + 24, bar]),
  ],
};
/** 〔問句結束的小節，答句結束的小節〕 */
const PHRASE_ENDS: Record<number, { questions: number[]; answers: number[] }> = {
  4: { questions: [2], answers: [4] },
  8: { questions: [2, 6], answers: [4, 8] },
  12: { questions: [2, 6], answers: [4, 8, 12] },
  16: { questions: [2, 6, 10, 12, 14], answers: [4, 8, 16] },
  32: { questions: [2, 6, 8, 18, 20, 22, 24], answers: [4, 16, 32] },
};

describe.each(cases)('樂句：%s、%s、%i 小節', (genre, level, barCount) => {
  const songs = songsOf(genre, level, barCount);

  it('重複的樂句節奏與走向都相同', () => {
    for (const { bars } of songs) {
      for (const [repeat, original] of ECHOES[barCount]!) {
        expect(rhythmOf(bars[repeat - 1]!)).toBe(rhythmOf(bars[original - 1]!));
        expect(contourOf(bars[repeat - 1]!)).toEqual(contourOf(bars[original - 1]!));
      }
    }
  });

  it('問句停在主音以外的和弦音，答句停在和弦音；句尾都延長到小節結束，至少兩拍', () => {
    const { questions, answers } = PHRASE_ENDS[barCount]!;
    for (const { bars, request } of songs) {
      const tonic = pitchClassOf(request.key);
      for (const number of [...questions, ...answers]) {
        const bar = bars[number - 1]!;
        const last = notesOf(bar).at(-1)!;
        expect(chordTones(parseChord(bar.chords[0]!.symbol))).toContain(last.pitch % 12);
        expect(BAR_TICKS - last.start).toBeGreaterThanOrEqual(BAR_TICKS / 2);
        if (questions.includes(number)) expect(last.pitch % 12).not.toBe(tonic);
      }
    }
  });

  it('最高的音只出現在一小節，而且不在第一小節', () => {
    for (const { bars } of songs) {
      const tops = bars.map((bar) => Math.max(...pitchesOf(bar)));
      const highest = Math.max(...tops);
      expect(tops.filter((top) => top === highest)).toHaveLength(1);
      expect(tops[0]).toBeLessThan(highest);
    }
  });
});

it('和弦也相同的重複，一個音都不改，圓滑音也相同', () => {
  for (const { bars } of [...songsOf('pop', 'beginner', 8), ...songsOf('jazz', 'intermediate', 8)]) {
    expect(bars[4]!.melody).toEqual(bars[0]!.melody);
    expect(bars[5]!.melody).toEqual(bars[1]!.melody);
  }
});

describe.each([['pop', 16], ['pop', 32], ['jazz', 16], ['jazz', 32]] as const)('AABA：%s、%i 小節', (genre, barCount) => {
  const songs = levels.flatMap((level) => songsOf(genre, level, barCount));
  const size = barCount / 4;
  const chordsOf = (bars: Bar[]) => bars.map(({ chords }) => chords[0]!.symbol);

  it('A 段唱三次，只有最後一小節可以不同', () => {
    for (const { bars } of songs) {
      expect(bars.slice(size, 2 * size - 1)).toEqual(bars.slice(0, size - 1));
      expect(bars.slice(3 * size, 4 * size - 1)).toEqual(bars.slice(0, size - 1));
    }
  });

  it('B 段的節奏與和弦都和 A 段不同，最高點在這裡；最後停在第五級，帶回主題', () => {
    for (const { bars, request } of songs) {
      const [a, b] = [bars.slice(0, size), bars.slice(2 * size, 3 * size)];
      expect(rhythmOf(b[0]!)).not.toBe(rhythmOf(a[0]!));
      expect(chordsOf(b)).not.toEqual(chordsOf(a));
      const highest = Math.max(...bars.flatMap(pitchesOf));
      expect(b.flatMap(pitchesOf)).toContain(highest);
      const fifth = (pitchClassOf(request.key) + 7) % 12;
      expect(chordTones(parseChord(chordsOf(b).at(-1)!))[0]).toBe(fifth);
    }
  });
});
