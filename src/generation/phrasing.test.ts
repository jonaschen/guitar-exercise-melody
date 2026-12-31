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
            chordVoicing: chordVoicings[0]!, chordColor: chordColors[0]!,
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
};
/** 〔問句結束的小節，答句結束的小節〕 */
const PHRASE_ENDS: Record<number, { questions: number[]; answers: number[] }> = {
  4: { questions: [2], answers: [4] },
  8: { questions: [2, 6], answers: [4, 8] },
  12: { questions: [2, 6], answers: [4, 8, 12] },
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
