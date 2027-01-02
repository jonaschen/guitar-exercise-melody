import { assert, constant, constantFrom, integer, property, record, tuple } from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { DrumPiece, Exercise, ExerciseRequest, GenreId, LevelId, MelodyEvent, PositionId } from '../domain/exercise';
import { findViolations } from '../domain/exerciseRules';
import { chordTones, majorScale, parseChord, pitchClassOf } from '../domain/harmony';
import { durationOf } from '../domain/time';
import { BARRE_CHORDS } from './barreChords';
import { generateExercise } from './generateExercise';
import { GENRES } from './genres';
import { optionsFor } from './options';

const REQUEST: ExerciseRequest = {
  genre: 'pop',
  level: 'beginner',
  key: 'G',
  tempo: 80,
  barCount: 4,
  chordVoicing: 'open', accompaniment: 'strum',
  chordColor: 'triad',
  position: 'open',
  melodyGoal: 'none',
  seed: 0,
};
const SEEDS = Array.from({ length: 50 }, (_, seed) => seed);

/** 沒指定和弦色彩時，藍調與爵士用固定的七和弦。 */
function generate(change: Partial<ExerciseRequest> = {}): Exercise {
  const chordColor = (change.genre ?? 'pop') === 'pop' ? 'triad' : 'seventh';
  const result = generateExercise({ ...REQUEST, chordColor, ...change });
  if (!result.ok) throw new Error(result.reason);
  return result.exercise;
}

const pitchesOf = (exercise: Exercise) =>
  exercise.bars.flatMap((bar) => bar.melody.flatMap((event) => (event.kind === 'note' ? [event.pitch] : [])));

const eventsOf = (exercise: Exercise) => exercise.bars.flatMap((bar) => bar.melody);

/** 切分：由正拍以外開始，延續到下一拍的音。 */
const isSyncopated = ({ kind, start, value }: MelodyEvent) =>
  kind === 'note' && start % 960 !== 0 && (start % 960) + durationOf(value) > 960;

const FRETS: Record<PositionId, [number, number]> = { open: [0, 4], fret5: [5, 8], fret7: [7, 10] };
const MAX_LEAP: Record<LevelId, number> = { beginner: 7, intermediate: 12 };
const COMBINATIONS = (Object.keys(GENRES) as GenreId[]).flatMap((genre) =>
  (Object.keys(MAX_LEAP) as LevelId[]).map((level) => [genre, level] as const),
);

/** 每個曲風與程度都跑同一套；新增曲風時自動套用。 */
describe.each(COMBINATIONS)('GenreProfile 契約：%s、%s', (genre, level) => {
  const { keys, barCounts, tempo, chordVoicings, positions, melodyGoals } = optionsFor(genre, level);
  // 可選的色彩與調隨按法改變，所以三項一起列出
  const harmonies = chordVoicings.flatMap((chordVoicing) =>
    optionsFor(genre, level, { chordVoicing }).chordColors.flatMap((chordColor) =>
      optionsFor(genre, level, { chordVoicing, chordColor }).keys.map((key) => ({ chordVoicing, chordColor, key })),
    ),
  );
  const anyRequest = tuple(
    constantFrom(...harmonies),
    record({
      genre: constant(genre),
      level: constant(level),
      tempo: integer(tempo),
      position: constantFrom(...positions),
      melodyGoal: constantFrom(...melodyGoals),
      barCount: constantFrom(...barCounts),
      seed: integer(),
    }),
  ).map(([harmony, others]) => ({ ...harmony, ...others }));
  const forAnyRequest = (check: (exercise: Exercise, change: Partial<ExerciseRequest>) => void) =>
    // 固定 fast-check 自己的 seed，測試結果才能重現
    assert(property(anyRequest, (change) => check(generate(change), change)), { numRuns: 300, seed: 20261229 });

  it('任意設定與 seed 都符合設計規劃 4.3 的不變條件', async () => {
    await forAnyRequest((exercise, { barCount }) => {
      expect(findViolations(exercise)).toEqual([]);
      expect(exercise.bars).toHaveLength(barCount!);
    });
  });

  it('節奏不超出程度：初階沒有附點、三連音、十六分音符與切分；中階的直拍沒有三連音，搖擺沒有十六分音符', async () => {
    await forAnyRequest((exercise) => {
      const isSwing = exercise.feel === 'swing';
      for (const event of eventsOf(exercise)) {
        const { base, dotted, triplet } = event.value;
        expect(base).toBeLessThanOrEqual(level === 'beginner' || isSwing ? 8 : 16);
        if (level === 'beginner') expect([dotted, triplet, isSyncopated(event)]).toEqual([false, false, false]);
        else if (!isSwing) expect(triplet).toBe(false);
      }
    });
  });

  it('不跨過小節中央：第 3 拍的位置一眼就看得出來', async () => {
    await forAnyRequest((exercise) => {
      for (const { start, value } of eventsOf(exercise)) {
        if (start > 0 && start < 1920) expect(start + durationOf(value)).toBeLessThanOrEqual(1920);
      }
    });
  });

  it('比八分音符短的音之後，最多跳 5 半音，手才跟得上', async () => {
    await forAnyRequest((exercise) => {
      const notes = eventsOf(exercise).filter((event) => event.kind === 'note');
      notes.slice(1).forEach((note, index) => {
        const previous = notes[index]!;
        if (durationOf(previous.value) < 480) expect(Math.abs(note.pitch - previous.pitch)).toBeLessThanOrEqual(5);
      });
    });
  });

  it(`相鄰音不超過 ${MAX_LEAP[level]} 半音，格數在所選的把位內`, async () => {
    await forAnyRequest((exercise) => {
      const pitches = pitchesOf(exercise);
      pitches.slice(1).forEach((pitch, index) => {
        expect(Math.abs(pitch - pitches[index]!)).toBeLessThanOrEqual(MAX_LEAP[level]);
      });
      for (const event of exercise.bars.flatMap((bar) => bar.melody)) {
        const [lowest, highest] = FRETS[exercise.request.position];
        if (event.kind !== 'note') continue;
        expect(event.position.fret).toBeGreaterThanOrEqual(lowest);
        expect(event.position.fret).toBeLessThanOrEqual(highest);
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

  it('同一個音最多連續三次', async () => {
    await forAnyRequest((exercise) => {
      const pitches = pitchesOf(exercise);
      pitches.slice(3).forEach((pitch, index) => {
        expect(pitches.slice(index, index + 3).every((earlier) => earlier === pitch)).toBe(false);
      });
    });
  });

  it('相同設定與 seed 的結果完全相同，50 個不同的 seed 得到 50 首不同的曲子', () => {
    const change = { genre, level, key: keys[0]!, barCount: barCounts[0]! };
    const songs = SEEDS.map((seed) => generate({ ...change, seed }));
    expect(SEEDS.map((seed) => generate({ ...change, seed }))).toEqual(songs);
    expect(new Set(songs.map((song) => JSON.stringify(song.bars))).size).toBe(SEEDS.length);
  });
});

describe('generateExercise：中階', () => {
  const songs = (genre: GenreId) => {
    const { keys, barCounts } = optionsFor(genre, 'intermediate');
    return SEEDS.map((seed) =>
      eventsOf(generate({ genre, level: 'intermediate', key: keys[0]!, barCount: barCounts[0]!, tempo: 140, seed })),
    );
  };
  const howMany = (genre: GenreId, has: (event: MelodyEvent) => boolean) => songs(genre).filter((song) => song.some(has)).length;
  const isSixteenth = ({ kind, value }: MelodyEvent) => kind === 'note' && value.base === 16;
  const isTriplet = ({ kind, value }: MelodyEvent) => kind === 'note' && value.triplet;

  it('流行有一半以上的曲子出現十六分音符，一半以上出現切分', () => {
    expect(howMany('pop', isSixteenth)).toBeGreaterThan(25);
    expect(howMany('pop', isSyncopated)).toBeGreaterThan(25);
  });

  it.each(['blues', 'jazz'] as const)('%s 有一半以上的曲子出現八分三連音，也會出現切分', (genre) => {
    expect(howMany(genre, isTriplet)).toBeGreaterThan(25);
    expect(howMany(genre, isSyncopated)).toBeGreaterThan(10);
  });

  it.each(Object.keys(GENRES) as GenreId[])('%s 的每一首都有初階沒有的節奏', (genre) => {
    const isNew = (event: MelodyEvent) =>
      isSixteenth(event) || isTriplet(event) || isSyncopated(event) || event.value.dotted;
    expect(howMany(genre, isNew)).toBe(SEEDS.length);
  });

  it.each(['blues', 'jazz'] as const)('%s 的三連音填滿第 1 或第 3 拍，避開搖擺鈸敲反拍的第 2、4 拍', (genre) => {
    for (const { start, value } of songs(genre).flat()) {
      if (value.triplet) expect([0, 2]).toContain(Math.floor(start / 960));
    }
  });

  it('會用到超過 7 半音的跳進', () => {
    const leaps = songs('jazz').flatMap((song) => {
      const pitches = song.flatMap((event) => (event.kind === 'note' ? [event.pitch] : []));
      return pitches.slice(1).map((pitch, index) => Math.abs(pitch - pitches[index]!));
    });
    expect(Math.max(...leaps)).toBeGreaterThan(7);
  });
});

describe('generateExercise：和弦按法與色彩', () => {
  const symbols = (change: Partial<ExerciseRequest>) =>
    new Set(SEEDS.map((seed) => generate({ ...change, seed }).bars.map(({ chords }) => chords[0]!.symbol).join(' ')));

  it('流行的七和弦使用調內的七音，第五級是屬七和弦', () => {
    expect(symbols({ chordColor: 'seventh' })).toEqual(new Set(['Gmaj7 D7 Em7 Cmaj7', 'Gmaj7 Cmaj7 D7 Gmaj7']));
    expect(symbols({ chordColor: 'seventh', key: 'C' })).toContain('Cmaj7 G7 Am7 Fmaj7');
    expect(symbols({ chordColor: 'added' })).toEqual(new Set(['Gadd9 D Em7 Cadd9', 'Gadd9 Cadd9 D Gadd9']));
    expect(symbols({ chordColor: 'triad' })).toEqual(new Set(['G D Em C', 'G C D G']));
  });

  it.each(Object.keys(GENRES) as GenreId[])('%s：選封閉和弦時，每個和弦都用封閉按法，沒有空弦', (genre) => {
    const { chordColors } = optionsFor(genre, 'intermediate', { chordVoicing: 'barre' });
    const { barCounts } = optionsFor(genre, 'intermediate');
    for (const chordColor of chordColors) {
      const { keys } = optionsFor(genre, 'intermediate', { chordVoicing: 'barre', chordColor });
      expect(keys).toEqual(['C', 'G', 'D', 'A', 'E']);
      for (const key of keys) {
        const song = generate({ genre, level: 'intermediate', key, chordColor, chordVoicing: 'barre', barCount: barCounts[0]! });
        for (const { symbol, voicing } of song.bars.flatMap(({ chords }) => chords)) {
          expect(Object.values(voicing), symbol).not.toContain(0);
          expect(BARRE_CHORDS.map((shape) => shape.voicing)).toContain(voicing);
        }
      }
    }
  });
});

describe('generateExercise：把位', () => {
  const used = (genre: GenreId, position: PositionId) => {
    const { keys, barCounts } = optionsFor(genre, 'intermediate');
    // 有些調的音階在某一格沒有音，例如 G 大調的第 6 格，所以看所有的調
    const songs = keys.flatMap((key) =>
      SEEDS.flatMap((seed) =>
        eventsOf(generate({ genre, level: 'intermediate', key, barCount: barCounts[0]!, position, seed })),
      ),
    );
    return new Set(songs.flatMap((event) => (event.kind === 'note' ? [event.position.fret] : [])));
  };

  it.each(Object.keys(GENRES) as GenreId[])('%s：第 5、第 7 把位的四格都用得到，不用其他格與空弦', (genre) => {
    expect([...used(genre, 'fret5')].sort((a, b) => a - b)).toEqual([5, 6, 7, 8]);
    expect([...used(genre, 'fret7')].sort((a, b) => a - b)).toEqual([7, 8, 9, 10]);
  });
});

/** 一首曲子中相鄰的兩個音，中間沒有休止。跨小節也算。 */
const pairsOf = (exercise: Exercise) => {
  const events = eventsOf(exercise);
  return events.slice(1).flatMap((to, index) => {
    const from = events[index]!;
    return from.kind === 'note' && to.kind === 'note' ? [{ from, to }] : [];
  });
};
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

describe('generateExercise：交替撥弦', () => {
  it.each(COMBINATIONS)('%s、%s：跨弦與最短時值音符的平均比例都高於「無目標」', (genre, level) => {
    const { keys, barCounts } = optionsFor(genre, level);
    const songs = (melodyGoal: ExerciseRequest['melodyGoal']) =>
      SEEDS.map((seed) => generate({ genre, level, key: keys[0]!, barCount: barCounts.at(-1)!, melodyGoal, seed }));
    const shortest = Math.min(
      ...songs('none').flatMap(eventsOf).map(({ value }) => durationOf(value)),
    );
    const crossing = (song: Exercise) =>
      mean(pairsOf(song).map(({ from, to }) => Number(from.position.string !== to.position.string)));
    const fast = (song: Exercise) => {
      const notes = eventsOf(song).filter(({ kind }) => kind === 'note');
      return mean(notes.map(({ value }) => Number(durationOf(value) === shortest)));
    };
    const [practice, plain] = [songs('alternatePicking'), songs('none')];
    expect(mean(practice.map(crossing))).toBeGreaterThan(mean(plain.map(crossing)) + 0.1);
    expect(mean(practice.map(fast))).toBeGreaterThan(mean(plain.map(fast)));
  });
});

describe('generateExercise：圓滑音', () => {
  const songsOf = (genre: GenreId) => {
    const { keys, barCounts, positions } = optionsFor(genre, 'intermediate');
    return positions.flatMap((position) =>
      SEEDS.map((seed) =>
        generate({
          genre,
          level: 'intermediate',
          key: keys[seed % keys.length]!,
          barCount: barCounts[0]!,
          position,
          melodyGoal: 'legato',
          seed,
        }),
      ),
    );
  };

  describe.each(Object.keys(GENRES) as GenreId[])('%s', (genre) => {
    const songs = songsOf(genre);

    it('每首平均每小節至少一次；槌音、勾音、滑音都會出現', () => {
      const slurs = songs.map((song) => eventsOf(song).flatMap((event) => (event.kind === 'note' && event.slur) || []));
      songs.forEach((song, index) => expect(slurs[index]!.length).toBeGreaterThanOrEqual(song.bars.length));
      expect(new Set(slurs.flat())).toEqual(new Set(['hammerOn', 'pullOff', 'slide']));
    });

    it('正拍一律撥弦；撥一次最多連兩次，滑音前後不再連', () => {
      for (const { melody } of songs.flatMap((song) => song.bars)) {
        const slurs = melody.map((event) => (event.kind === 'note' ? event.slur : undefined));
        for (const [index, slur] of slurs.entries()) {
          if (!slur) continue;
          expect(melody[index + 1]!.start % 960).not.toBe(0);
          expect(slurs[index + 1] && slurs[index + 2]).toBeUndefined();
          if (slur === 'slide') expect([slurs[index - 1], slurs[index + 1]]).toEqual([undefined, undefined]);
        }
      }
    });

    it('滑音只滑 1 到 2 格，出發的音至少有八分音符長，才聽得出來', () => {
      const slides = songs.flatMap(pairsOf).filter(({ from }) => from.slur === 'slide');
      for (const { from, to } of slides) {
        expect(to.position.fret - from.position.fret).toBeLessThanOrEqual(2);
        expect(durationOf(from.value)).toBeGreaterThanOrEqual(480);
      }
    });
  });

  it('沒選圓滑音時，譜上沒有圓滑音', () => {
    for (const melodyGoal of ['none', 'alternatePicking'] as const) {
      const events = SEEDS.flatMap((seed) => eventsOf(generate({ level: 'intermediate', melodyGoal, seed })));
      expect(events.filter((event) => event.kind === 'note' && event.slur)).toEqual([]);
    }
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
        "G: 2弦0/4 2弦3/4 2弦0/4 3弦2/4",
        "D: 3弦2/8 2弦0/8 3弦0/4 3弦2/2",
        "Em: 1弦0/4 1弦3/4 1弦0/4 2弦3/4",
        "C: 2弦1/4 2弦0/4 3弦0/2",
      ]
    `);
  });

  it('保留原本的設定與產生器版本', () => {
    const exercise = generate({ seed: 12 });
    expect(exercise.request).toEqual({ ...REQUEST, seed: 12 });
    expect(exercise.generatorVersion).toBe('6');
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
  const notes = (key: string, seed: number, level: LevelId = 'beginner') =>
    generate({ genre: 'blues', level, key, barCount: 12, seed }).bars.flatMap(({ melody, chords }) =>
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

  it.each(['E', 'A', 'D'])('%s 調的 b5 只是經過：不在正拍，短於一拍，下一個音緊接在隔壁半音', (key) => {
    const found = { beginner: 0, intermediate: 0 };
    for (const level of ['beginner', 'intermediate'] as const) {
      for (const seed of SEEDS) {
        const played = notes(key, seed, level);
        played.forEach(({ pitch, value, start }, index) => {
          if (pitch % 12 !== FLAT_FIFTH[key]) return;
          found[level]++;
          const next = played[index + 1]!;
          expect(start % 960).not.toBe(0);
          expect(durationOf(value)).toBeLessThan(960);
          expect(next.start).toBe(start + durationOf(value));
          expect(Math.abs(next.pitch - pitch)).toBe(1);
        });
      }
    }
    expect(Math.min(found.beginner, found.intermediate)).toBeGreaterThan(10);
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
    ['沒有的程度', { level: 'advanced' as LevelId }, '程度'],
    ['開放和弦彈不了的調', { key: 'E' }, 'E'],
    ['不是調的名稱', { key: 'H' }, 'H'],
    ['初階不能用封閉和弦', { chordVoicing: 'barre' as const }, '和弦按法'],
    ['藍調固定七和弦', { genre: 'blues' as const, key: 'E', barCount: 12, chordColor: 'triad' as const }, '和弦色彩'],
    ['初階只有開放把位', { position: 'fret5' as const }, '把位'],
    ['初階不能練圓滑音', { melodyGoal: 'legato' as const }, '旋律目標'],
    ['速度超出初階範圍', { tempo: 120 }, '60–90'],
    ['速度超出中階範圍', { level: 'intermediate' as const, tempo: 141 }, '60–140'],
    ['小節數不符', { barCount: 5 }, '4、8'],
    ['藍調只有刷奏', { genre: 'blues' as const, key: 'E', barCount: 12, chordColor: 'seventh' as const, accompaniment: 'arpeggio' as const }, '伴奏'],
    ['藍調固定 12 小節', { genre: 'blues' as const, key: 'E', chordColor: 'seventh' as const }, '12'],
    ['藍調沒有開放按法的調', { genre: 'blues' as const, key: 'G', barCount: 12, chordColor: 'seventh' as const }, 'G'],
    ['爵士沒有開放按法的調', { genre: 'jazz' as const, key: 'A', chordColor: 'seventh' as const }, 'A'],
  ])('%s：回傳原因，不會丟出例外', (_name, change, mentioned) => {
    const result = generateExercise({ ...REQUEST, ...change });
    expect(result).toEqual({ ok: false, reason: expect.stringContaining(mentioned) as string });
  });
});
