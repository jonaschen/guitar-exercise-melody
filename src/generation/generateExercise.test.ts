import { assert, constant, constantFrom, integer, property, record } from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { DrumPiece, Exercise, ExerciseRequest, GenreId } from '../domain/exercise';
import { findViolations } from '../domain/exerciseRules';
import { chordTones, majorScale, parseChord, pitchClassOf } from '../domain/harmony';
import { durationOf } from '../domain/time';
import { generateExercise } from './generateExercise';
import { GENRES } from './genres';
import { optionsFor } from './options';

const REQUEST: ExerciseRequest = {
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
};
const SEEDS = Array.from({ length: 50 }, (_, seed) => seed);

function generate(change: Partial<ExerciseRequest> = {}): Exercise {
  const result = generateExercise({ ...REQUEST, ...change });
  if (!result.ok) throw new Error(result.reason);
  return result.exercise;
}

const pitchesOf = (exercise: Exercise) =>
  exercise.bars.flatMap((bar) => bar.melody.flatMap((event) => (event.kind === 'note' ? [event.pitch] : [])));

/** 每個曲風都跑同一套；新增曲風時自動套用。 */
describe.each(Object.keys(GENRES) as GenreId[])('GenreProfile 契約：%s、初階', (genre) => {
  const { keys, barCounts, tempo } = optionsFor(genre, 'beginner');
  const anyRequest = record({
    genre: constant(genre),
    key: constantFrom(...keys),
    tempo: integer(tempo),
    barCount: constantFrom(...barCounts),
    seed: integer(),
  });
  const forAnyRequest = (check: (exercise: Exercise, change: Partial<ExerciseRequest>) => void) =>
    // 固定 fast-check 自己的 seed，測試結果才能重現
    assert(property(anyRequest, (change) => check(generate(change), change)), { numRuns: 300, seed: 20261229 });

  it('任意設定與 seed 都符合設計規劃 4.3 的不變條件', async () => {
    await forAnyRequest((exercise, { barCount }) => {
      expect(findViolations(exercise)).toEqual([]);
      expect(exercise.bars).toHaveLength(barCount!);
    });
  });

  it('只出現全、二分、四分、八分音符與休止符', async () => {
    await forAnyRequest((exercise) => {
      for (const { value } of exercise.bars.flatMap((bar) => bar.melody)) {
        expect([1, 2, 4, 8]).toContain(value.base);
        expect(value.dotted || value.triplet).toBe(false);
      }
    });
  });

  it('相鄰音不超過 7 半音，格數在 0–4', async () => {
    await forAnyRequest((exercise) => {
      const pitches = pitchesOf(exercise);
      pitches.slice(1).forEach((pitch, index) => {
        expect(Math.abs(pitch - pitches[index]!)).toBeLessThanOrEqual(7);
      });
      for (const event of exercise.bars.flatMap((bar) => bar.melody)) {
        if (event.kind === 'note') expect(event.position.fret).toBeLessThanOrEqual(4);
      }
    });
  });

  it('每小節第 1 拍若是音符，必為該小節和弦的組成音', async () => {
    await forAnyRequest((exercise) => {
      for (const { melody, chords } of exercise.bars) {
        const first = melody[0]!;
        if (first.kind === 'note') {
          expect(chordTones(parseChord(chords[0]!.symbol))).toContain(first.pitch % 12);
        }
      }
    });
  });

  it('沒有切分：長於半拍的音都從正拍開始', async () => {
    await forAnyRequest((exercise) => {
      for (const { start, value } of exercise.bars.flatMap((bar) => bar.melody)) {
        if (durationOf(value) > 480) expect(start % 960).toBe(0);
      }
    });
  });

  it('同一個音最多連續三次', async () => {
    await forAnyRequest((exercise) => {
      const pitches = pitchesOf(exercise);
      pitches.slice(3).forEach((pitch, index) => {
        expect(pitches.slice(index, index + 3).every((earlier) => earlier === pitch)).toBe(false);
      });
    });
  });

  it('相同設定與 seed 的結果完全相同，50 個不同的 seed 得到 50 首不同的曲子', () => {
    const change = { genre, key: keys[0]!, barCount: barCounts[0]! };
    const songs = SEEDS.map((seed) => generate({ ...change, seed }));
    expect(SEEDS.map((seed) => generate({ ...change, seed }))).toEqual(songs);
    expect(new Set(songs.map((song) => JSON.stringify(song.bars))).size).toBe(SEEDS.length);
  });
});

describe('generateExercise：流行、初階', () => {
  it('固定 seed 的結果沒有改變；刻意修改規則時，遞增產生器版本並更新快照', () => {
    const bars = generate({ seed: 2 }).bars.map(({ chords, melody }) => {
      const notes = melody.map((event) => {
        const what = event.kind === 'note' ? `${event.position.string}弦${event.position.fret}` : '休止';
        return `${what}/${event.value.base}`;
      });
      return `${chords[0]!.symbol}: ${notes.join(' ')}`;
    });
    expect(bars).toMatchInlineSnapshot(`
      [
        "G: 2弦3/8 1弦0/8 2弦3/4 2弦0/8 2弦3/8 3弦2/4",
        "C: 2弦1/8 3弦2/8 2弦0/4 2弦3/4 2弦1/4",
        "D: 3弦2/8 2弦0/8 3弦2/4 2弦3/8 3弦0/8 2弦0/4",
        "G: 3弦0/4 4弦2/4 3弦0/2",
      ]
    `);
  });

  it('保留原本的設定與產生器版本', () => {
    const exercise = generate({ seed: 12 });
    expect(exercise.request).toEqual({ ...REQUEST, seed: 12 });
    expect(exercise.generatorVersion).toBe('3');
  });
});

describe('generateExercise：藍調、初階', () => {
  const symbols = (key: string, seed: number) =>
    generate({ genre: 'blues', key, barCount: 12, seed }).bars.map(({ chords }) => chords[0]!.symbol).join(' ');

  it.each([
    ['E', 'E7 E7 E7 E7 A7 A7 E7 E7 B7 A7 E7 B7'],
    ['A', 'A7 A7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7'],
    ['D', 'D7 D7 D7 D7 G7 G7 D7 D7 A7 G7 D7 A7'],
  ])('%s 調的 12 小節和弦，每個 seed 都相同', (key, expected) => {
    for (const seed of SEEDS) expect(symbols(key, seed)).toBe(expected);
  });

  it('節奏是搖擺，流行則是直拍', () => {
    expect(generate({ genre: 'blues', key: 'E', barCount: 12 }).feel).toBe('swing');
    expect(generate().feel).toBe('straight');
  });

  it('鼓是大鼓 1、3，小鼓 2、4，加上搖擺鈸', () => {
    for (const { drums } of generate({ genre: 'blues', key: 'E', barCount: 12 }).bars) {
      const startsOf = (piece: DrumPiece) => drums.flatMap(({ start, pieces }) => (pieces.includes(piece) ? [start / 960 + 1] : []));
      expect(startsOf('kick')).toEqual([1, 3]);
      expect(startsOf('snare')).toEqual([2, 4]);
      expect(startsOf('ride')).toEqual([1, 2, 2.5, 3, 4, 4.5]);
    }
  });

  const FLAT_FIFTH: Record<string, number> = { E: 10, A: 3, D: 8 }; // Bb、Eb、Ab
  const notes = (key: string, seed: number) =>
    generate({ genre: 'blues', key, barCount: 12, seed }).bars.flatMap(({ melody, chords }) =>
      melody.flatMap((event) => (event.kind === 'note' ? [{ ...event, chord: chords[0]!.symbol }] : [])),
    );
  const pitchClasses = (key: string, seed: number) => notes(key, seed).map(({ pitch }) => pitch % 12);

  it.each([
    ['E', 'E G A Bb B D'],
    ['A', 'A C D Eb E G'],
    ['D', 'D F G Ab A C'],
  ])('%s 調的旋律只使用藍調音階或當下和弦的組成音', (key, scale) => {
    const inScale = scale.split(' ').map(pitchClassOf);
    for (const seed of SEEDS) {
      for (const { pitch, chord } of notes(key, seed)) {
        expect([...inScale, ...chordTones(parseChord(chord))]).toContain(pitch % 12);
      }
    }
    const used = new Set(SEEDS.flatMap((seed) => pitchClasses(key, seed)));
    expect(inScale.filter((tone) => !used.has(tone))).toEqual([]);
  });

  it.each(['E', 'A', 'D'])('%s 調的 8 首中至少有 1 首出現 b5', (key) => {
    const songs = SEEDS.slice(0, 8).filter((seed) => pitchClasses(key, seed).includes(FLAT_FIFTH[key]!));
    expect(songs.length).toBeGreaterThanOrEqual(1);
  });

  it.each(['E', 'A', 'D'])('%s 調的 b5 只是經過：八分音符，下一個音緊接在隔壁半音', (key) => {
    for (const seed of SEEDS) {
      const played = notes(key, seed);
      played.forEach(({ pitch, value, start }, index) => {
        if (pitch % 12 !== FLAT_FIFTH[key]) return;
        const next = played[index + 1]!;
        expect(value.base).toBe(8);
        expect(next.start).toBe(start + 480);
        expect(Math.abs(next.pitch - pitch)).toBe(1);
      });
    }
  });
});

describe('generateExercise：爵士、初階', () => {
  const jazz = (key: string, seed: number, barCount = 4) => generate({ genre: 'jazz', key, barCount, seed });
  const symbols = (exercise: Exercise) => exercise.bars.map(({ chords }) => chords[0]!.symbol).join(' ');

  it.each([
    ['C', 'Dm7 G7 Cmaj7 Cmaj7'],
    ['G', 'Am7 D7 Gmaj7 Gmaj7'],
    ['D', 'Em7 A7 Dmaj7 Dmaj7'],
  ])('%s 調的 4 小節是 ii–V–I–I，8 小節時重複一次', (key, expected) => {
    for (const seed of SEEDS) expect(symbols(jazz(key, seed))).toBe(expected);
    expect(symbols(jazz(key, 1, 8))).toBe(`${expected} ${expected}`);
  });

  it.each(['C', 'G', 'D'])('%s 調的第 1、3 拍若是音符，必為當下和弦的組成音', (key) => {
    let onBeat3 = 0;
    for (const seed of SEEDS) {
      for (const { melody, chords } of jazz(key, seed, 8).bars) {
        for (const event of melody) {
          if (event.kind === 'rest' || event.start % 1920 !== 0) continue;
          if (event.start > 0) onBeat3++;
          expect(chordTones(parseChord(chords[0]!.symbol))).toContain(event.pitch % 12);
        }
      }
    }
    expect(onBeat3).toBeGreaterThan(SEEDS.length);
  });

  it.each(['C', 'G', 'D'])('%s 調的旋律只使用大調音階，而且七個音都用得到', (key) => {
    const scale = majorScale(key).map(pitchClassOf);
    const used = new Set(SEEDS.flatMap((seed) => pitchesOf(jazz(key, seed)).map((pitch) => pitch % 12)));
    expect([...used].sort()).toEqual(scale.sort());
  });

  it('節奏是搖擺，搖擺鈸敲「1、2 &、3、4 &」，踩鈸在 2、4', () => {
    const exercise = jazz('C', 1);
    expect(exercise.feel).toBe('swing');
    for (const { drums } of exercise.bars) {
      expect(drums.map(({ start, pieces }) => `${start / 960 + 1} ${pieces.join('+')}`)).toEqual([
        '1 ride',
        '2 ride+hihat',
        '2.5 ride',
        '3 ride',
        '4 ride+hihat',
        '4.5 ride',
      ]);
    }
  });
});

describe('generateExercise：無法產生', () => {
  it.each([
    ['沒有的曲風', { genre: 'rock' as GenreId }, '曲風'],
    ['尚未提供的程度', { level: 'intermediate' as const }, '程度'],
    ['開放和弦彈不了的調', { key: 'E' }, 'E'],
    ['不是調的名稱', { key: 'H' }, 'H'],
    ['初階不能用封閉和弦', { chordVoicing: 'barre' as const }, '和弦按法'],
    ['尚未提供的和弦色彩', { chordColor: 'seventh' as const }, '和弦色彩'],
    ['初階只有開放把位', { position: 'fret5' as const }, '把位'],
    ['尚未提供的旋律目標', { melodyGoal: 'legato' as const }, '旋律目標'],
    ['速度超出初階範圍', { tempo: 120 }, '60–90'],
    ['小節數不符', { barCount: 5 }, '4、8'],
    ['藍調固定 12 小節', { genre: 'blues' as const, key: 'E' }, '12'],
    ['藍調沒有開放按法的調', { genre: 'blues' as const, key: 'G', barCount: 12 }, 'G'],
    ['爵士沒有開放按法的調', { genre: 'jazz' as const, key: 'A' }, 'A'],
  ])('%s：回傳原因，不會丟出例外', (_name, change, mentioned) => {
    const result = generateExercise({ ...REQUEST, ...change });
    expect(result).toEqual({ ok: false, reason: expect.stringContaining(mentioned) as string });
  });
});
