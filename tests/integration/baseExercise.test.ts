import { describe, expect, it } from 'vitest';
import { readBases } from '../../src/application/baseFile';
import type { Exercise, ExerciseRequest } from '../../src/domain/exercise';
import { barsOf, semitonesOf, type PhraseNote } from '../../src/domain/phrase';
import { durationOf } from '../../src/domain/time';
import { generateExercise } from '../../src/generation/generateExercise';
import { simplify } from '../../src/generation/melodyVariation';
import { optionsFor } from '../../src/generation/options';

const baseOf = (bars: [string, string][], genre = 'pop', key = 'G') => {
  const result = readBases(JSON.stringify({
    format: 'guitar-exercise-base', version: 1, name: '測試', genre, key, tempo: 80, accompaniment: 'strum',
    bars: bars.map(([chord, melody]) => ({ chord, melody })),
  }));
  if (!result.ok) throw new Error(result.problems.join());
  return result.bases[0]!;
};
const request: ExerciseRequest = {
  genre: 'pop', level: 'intermediate', key: 'G', tempo: 80, barCount: 4, chordVoicing: 'open', accompaniment: 'strum', chordColor: 'added', position: 'open', melodyGoal: 'none', seed: 1,
};
function generate({ name, notes, backing }: ReturnType<typeof baseOf>, changed: Partial<ExerciseRequest> = {}): Exercise {
  const result = generateExercise({ ...request, ...changed, reference: { name, notes, likeness: 'melody', chords: backing.chords } });
  if (!result.ok) throw new Error(result.reason);
  return result.exercise;
}
const pitches = ({ bars }: Exercise) => bars.map(({ melody }) => melody.map((event) => (event.kind === 'note' ? event.pitch : null)));
const symbols = ({ bars }: Exercise) => bars.map(({ chords }) => chords[0]!.symbol);
const notesOf = (melody: string) => barsOf(baseOf([['G', melody]]).notes)[0]!;
const text = (notes: readonly PhraseNote[]) =>
  notes.map(({ value, pitch }) => `${pitch?.degree ?? 0}:${value.base}${value.dotted ? '.' : ''}${value.triplet ? 't' : ''}`).join(' ');

/** 有十六分與切分，算中階 */
const rich = baseOf([
  ['Gadd9', '3:8. 5:16 3:4 2:4. 1:8'], ['Em7', '6,:4 1:8 2:8 3:2'], ['Cadd9', '6:4. 5:8 3:4 5:4'], ['D', '2:2 1:2'],
]);
/** 只有四分音符 */
const easy = baseOf([['G', '1:4 3:4 5:4 5:4'], ['C', '6:4 4:4 1:2'], ['D', '2:4 5:4 7:4 5:4'], ['G', '3:2 1:2']]);

describe('由基底產生練習曲', () => {
  it('中階：第一次出現時照原本的音與和弦', () => {
    const song = generate(rich);
    expect(pitches(song)).toEqual(barsOf(rich.notes).map((bar) => bar.map(({ pitch }) => pitch && 55 + semitonesOf(pitch))));
    expect(symbols(song)).toEqual(['Gadd9', 'Em7', 'Cadd9', 'D']);
  });

  it.each([
    ['3:8. 5:16 3:4 2:4. 1:8', '3:4 3:4 2:4 1:4'], ['1:8t 2:8t 3:8t 5:4 1:2', '1:4 5:4 1:2'], ['1:8 2:4 3:8 5:8 6:8 1:4', '1:4 3:4 5:8 6:8 1:4'],
    ['1:8 2:2 3:8 5:4', '1:2 3:4 5:4'], ['0:16 1:16 2:8 3:2.', '1:4 3:2.'], ['1:8 0:8 3:4 0:2', '1:8 0:8 3:4 0:2'],
  ])('初階化簡節奏：%s → %s', (before, after) => {
    expect(text(simplify(notesOf(before)))).toBe(after);
  });

  it('初階的曲子沒有十六分、三連音與切分，拍點上的音不變', () => {
    const song = generate(rich, { level: 'beginner', barCount: 8 });
    for (const { melody } of song.bars) {
      for (const { start, value } of melody) {
        expect(value.triplet || value.base === 16).toBe(false);
        expect(start % 960 === 0 || durationOf(value) === 480).toBe(true);
      }
    }
    expect(pitches(song)[0]![0]).toBe(59);
  });

  it('基底很簡單時，中階會加花：正拍的音都保留，只多出八分音符', () => {
    const plain = generate(easy, { level: 'beginner' });
    const harder = [1, 2, 3, 4].map((seed) => generate(easy, { seed }));
    expect(harder.some((song) => pitches(song).flat().length > pitches(plain).flat().length)).toBe(true);
    for (const song of harder) {
      const onBeats = song.bars.map(({ melody }) => melody.filter(({ start }) => start % 960 === 0).map((event) => event.kind === 'note' && event.pitch));
      expect(onBeats).toEqual(pitches(plain));
    }
  });

  it('大部分小節簡單時，中階只在簡單的小節加花，原本較難的小節照原樣', () => {
    const mixed = baseOf([['G', '1:4 3:4 5:4 5:4'], ['C', '6:4 4:4. 3:8 1:4'], ['D', '2:4 5:4 7:4 5:4'], ['G', '3:2 1:2']]);
    const songs = [1, 2, 3, 4, 5, 6].map((seed) => pitches(generate(mixed, { seed })));
    for (const song of songs) expect(song[1]).toEqual([64, 60, 59, 55]);
    expect(songs.some(([first, , third]) => first!.length + third!.length > 8)).toBe(true);
  });

  it('變長時重複並變奏，最後一定是原本的結尾；變短時也是', () => {
    const songs = [1, 2, 3, 4, 5, 6].map((seed) => generate(rich, { barCount: 16, seed }));
    for (const song of songs) {
      expect(song.bars).toHaveLength(16);
      expect(symbols(song)).toEqual(Array.from({ length: 16 }, (_, bar) => ['Gadd9', 'Em7', 'Cadd9', 'D'][bar % 4]));
      expect(pitches(song)[15]).toEqual(pitches(song)[3]);
    }
    expect(new Set(songs.map((song) => JSON.stringify(pitches(song)))).size).toBeGreaterThan(3);
    const long = baseOf([...Array<[string, string]>(7).fill(['C', '1:1']), ['G', '5:1']]);
    expect(symbols(generate(long, { barCount: 4, key: 'G' }))).toEqual(['C', 'C', 'C', 'G']);
  });

  it('32 小節是 AABA：第三個 8 小節用同樣的動機換和弦，停在第五級再回到主題', () => {
    for (const { name, notes, backing } of [rich, easy]) {
      const songs = [1, 2, 3, 4].map((seed) => generate({ name, notes, backing }, { barCount: 32, seed, chordColor: 'triad' }));
      for (const song of songs) {
        const chords = symbols(song);
        const theme = Array.from({ length: 8 }, (_, bar) => chords[bar]);
        expect(chords.slice(8, 16)).toEqual(theme);
        expect(chords.slice(16, 24)).toEqual(['C', 'G', 'C', 'D', 'C', 'G', 'C', 'D']);
        expect(chords.slice(24)).toEqual(theme);
        const line = pitches(song);
        expect(line.slice(16, 20)).not.toEqual(line.slice(0, 4));
        expect(line[24]![0]).toBe(line[0]![0]);
        expect(line[31]).toEqual(line[3]);
        // 整段的每個音仍在大調音階上，音域不比主題寬太多
        for (const pitch of line.flat()) if (pitch !== null) expect([7, 9, 11, 0, 2, 4, 6]).toContain(pitch % 12);
        const range = (bars: (number | null)[][]) => bars.flat().filter((pitch) => pitch !== null);
        expect(Math.max(...range(line.slice(16, 24)))).toBeLessThanOrEqual(Math.max(...range(line.slice(0, 8))) + 5);
      }
    }
  });

  it('B 段跟著和弦整小節移動：主題的和弦音，移動後仍是和弦音', () => {
    const song = generate(easy, { barCount: 32, chordColor: 'triad', level: 'beginner' });
    const onBeats = song.bars[16]!.melody.filter(({ start }) => start % 960 === 0);
    expect(onBeats.map((event) => event.kind === 'note' && event.pitch % 12)).toEqual([0, 4, 7, 7]); // 1 3 5 5 在 C 和弦上
  });

  it('基底已有 16 小節時自己就有段落，32 小節是完整唱兩次', () => {
    const whole = baseOf([...Array<[string, string]>(15).fill(['C', '4:1']), ['G', '1:1']]);
    expect(symbols(generate(whole, { barCount: 32 })).map((symbol) => symbol === 'G')).toEqual(Array.from({ length: 32 }, (_, bar) => bar % 16 === 15));
  });

  it('沒有指定和弦的段落也有 B 段', () => {
    const song = generateExercise({ ...request, barCount: 32, chordColor: 'triad', reference: { name: 'x', notes: easy.notes, likeness: 'melody' } });
    expect(song.ok && symbols(song.exercise).slice(16, 20)).toEqual(['C', 'G', 'C', 'D']);
  });

  it('和弦色彩：三和弦簡化，七和弦加七音；刻意寫的屬七保留', () => {
    const written = baseOf([['Gadd9', '1:1'], ['A7', '2:1'], ['Cmaj7', '1:1'], ['D', '2:1']]);
    expect(symbols(generate(written, { chordColor: 'triad' }))).toEqual(['G', 'A', 'C', 'D']);
    expect(symbols(generate(written, { chordColor: 'seventh' }))).toEqual(['Gmaj7', 'A7', 'Cmaj7', 'D7']);
    expect(symbols(generate(written))).toEqual(['Gadd9', 'A7', 'Cmaj7', 'D']);
  });

  it('移調時和弦一起移；沒有開放按法時換相近的和弦', () => {
    const written = baseOf([['G', '1:1'], ['Em', '6:1'], ['C', '4:1'], ['D', '5:1']]);
    expect(symbols(generate(written, { key: 'C' }))).toEqual(['C', 'Am7', 'Fmaj7', 'G']);
    expect(symbols(generate(written, { key: 'C', chordVoicing: 'barre', chordColor: 'triad' }))).toEqual(['C', 'Am', 'F', 'G']);
  });

  it('沒有指定和弦的段落也可以保留旋律，由旋律配和弦', () => {
    const song = generateExercise({ ...request, chordColor: 'triad', reference: { name: 'x', notes: easy.notes, likeness: 'melody' } });
    expect(song.ok && symbols(song.exercise)[0]).toBe('G');
  });

  it('每個調、程度、按法、色彩與長度都產生得出來', () => {
    const blues = baseOf([['A7', '1:8 b3:8 4:4 5:8 4:8 b3:4'], ['D7', '1:2 0:2'], ['E7', '5:4 b7:8 5:8 4:2'], ['A7', '1:1']], 'blues', 'A');
    const jazz = baseOf([['Dm7', '2:8 4:8 6:4 5:8 4:8 2:4'], ['G7', '5:4 7,:4 2:2'], ['Cmaj7', '3:1'], ['Cmaj7', '1:2 0:2']], 'jazz', 'C');
    const failed: unknown[] = [];
    for (const [genre, base] of [['pop', rich], ['blues', blues], ['jazz', jazz]] as const) {
      for (const level of ['beginner', 'intermediate'] as const) {
        const { chordVoicings, positions, melodyGoals, barCounts } = optionsFor(genre, level);
        for (const chordVoicing of chordVoicings) for (const chordColor of optionsFor(genre, level, { chordVoicing }).chordColors) {
          for (const key of optionsFor(genre, level, { chordVoicing, chordColor }).keys) for (const position of positions) {
            for (const melodyGoal of melodyGoals) for (const barCount of barCounts) {
              const settings = { genre, level, chordVoicing, chordColor, key, position, melodyGoal, barCount };
              const { name, notes, backing } = base;
              const result = generateExercise({ ...request, ...settings, reference: { name, notes, likeness: 'melody', chords: backing.chords } });
              if (!result.ok) failed.push({ ...settings, reason: result.reason });
            }
          }
        }
      }
    }
    expect(failed).toEqual([]);
  }, 20_000);
});
