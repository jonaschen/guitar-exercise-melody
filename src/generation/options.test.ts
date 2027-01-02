import { describe, expect, it } from 'vitest';
import type { GenreId } from '../domain/exercise';
import { generateExercise } from './generateExercise';
import { optionsFor } from './options';

describe('optionsFor', () => {
  const options = optionsFor('pop', 'beginner');
  const levels = ['beginner', 'intermediate'] as const;

  it('只列出已完成的曲風與程度', () => {
    expect(options.genres).toEqual(['pop', 'blues', 'jazz']);
    expect(options.levels).toEqual(['beginner', 'intermediate']);
  });

  it('流行、初階：調是 G、D、A，速度 60–90，4、8、16 或 32 小節', () => {
    expect(options).toMatchObject({ keys: ['G', 'D', 'A'], tempo: { min: 60, max: 90 }, barCounts: [4, 8, 16, 32] });
  });

  it('藍調、初階：調是 D、A、E，固定 12 小節', () => {
    expect(optionsFor('blues', 'beginner')).toMatchObject({ keys: ['D', 'A', 'E'], barCounts: [12] });
  });

  it('爵士、初階：調是 C、G、D、A，4、8、16 或 32 小節', () => {
    expect(optionsFor('jazz', 'beginner')).toMatchObject({ keys: ['C', 'G', 'D', 'A'], barCounts: [4, 8, 16, 32] });
  });

  it('中階的速度是 60–140，調與長度和初階相同', () => {
    for (const genre of options.genres) {
      const beginner = optionsFor(genre, 'beginner');
      expect(optionsFor(genre, 'intermediate')).toEqual({
        ...beginner,
        tempo: { min: 60, max: 140 },
        chordVoicings: ['open', 'barre'],
        positions: ['open', 'fret5', 'fret7'],
        melodyGoals: ['none', 'alternatePicking', 'legato'],
        locked: { chordVoicings: [], positions: [], melodyGoals: [] },
      });
      expect(beginner.melodyGoals).toEqual(['none', 'alternatePicking']);
      expect(beginner.positions).toEqual(['open']);
    }
  });

  it('初階不能選的項目，說明由哪個程度開始提供；中階全部可選', () => {
    const from = 'intermediate';
    for (const genre of options.genres) {
      expect(optionsFor(genre, 'beginner').locked).toEqual({
        chordVoicings: [{ option: 'barre', from }],
        positions: [{ option: 'fret5', from }, { option: 'fret7', from }],
        melodyGoals: [{ option: 'legato', from }],
      });
      expect(optionsFor(genre, 'intermediate').locked).toEqual({ chordVoicings: [], positions: [], melodyGoals: [] });
    }
  });

  it.each(options.genres.flatMap((genre) => levels.map((level) => [genre, level] as const)))(
    '%s、%s：可選的每一種組合，20 個 seed 都能產生',
    (genre, level) => {
      const { chordVoicings, positions, melodyGoals, barCounts, tempo, accompaniments } = optionsFor(genre, level);
      const failed: unknown[] = [];
      let tried = 0;
      for (const chordVoicing of chordVoicings) {
        for (const chordColor of optionsFor(genre, level, { chordVoicing }).chordColors) {
          for (const key of optionsFor(genre, level, { chordVoicing, chordColor }).keys) {
            for (const position of positions) {
              for (const melodyGoal of melodyGoals) {
                for (const barCount of barCounts) {
                  for (let seed = 0; seed < 20; seed++) {
                    // 伴奏不影響選音，輪流用每一種
                    const accompaniment = accompaniments[seed % accompaniments.length]!;
                    const goals = { chordVoicing, chordColor, accompaniment, position, melodyGoal };
                    // 速度不影響選音，輪流用最慢與最快的
                    const request = { genre, level, ...goals, key, barCount, tempo: seed % 2 ? tempo.max : tempo.min, seed };
                    tried++;
                    if (!generateExercise(request).ok) failed.push(request);
                  }
                }
              }
            }
          }
        }
      }
      expect(failed).toEqual([]);
      expect(tried).toBeGreaterThanOrEqual(20 * chordVoicings.length * positions.length * melodyGoals.length * 3);
    },
    60_000,
  );

  it('和弦按法：初階只有開放，中階加上封閉；和弦色彩：流行三種，藍調與爵士固定七和弦', () => {
    expect(options.chordVoicings).toEqual(['open']);
    expect(options.chordColors).toEqual(['triad', 'seventh', 'added']);
    // 沒有加九的封閉按法時改用大三和弦
    expect(optionsFor('pop', 'intermediate', { chordVoicing: 'barre' }).chordColors).toEqual(['triad', 'seventh', 'added']);
    expect(options.accompaniments).toEqual(['arpeggio', 'strum']);
    for (const genre of ['blues', 'jazz'] as const) {
      expect(optionsFor(genre, 'intermediate').accompaniments).toEqual(['strum']);
      expect(optionsFor(genre, 'intermediate')).toMatchObject({ chordVoicings: ['open', 'barre'], chordColors: ['seventh'] });
    }
  });

  it('可選的調隨按法與色彩改變；指定的項目不能選時，以第一個可選的計算', () => {
    const keysWith = (level: 'beginner' | 'intermediate', chords: Parameters<typeof optionsFor>[2]) =>
      optionsFor('pop', level, chords).keys;
    expect(keysWith('beginner', { chordVoicing: 'open', chordColor: 'seventh' })).toEqual(['C', 'G', 'D', 'A']);
    expect(keysWith('beginner', { chordVoicing: 'open', chordColor: 'added' })).toEqual(['C', 'G', 'D', 'A']);
    expect(keysWith('intermediate', { chordVoicing: 'barre', chordColor: 'triad' })).toEqual(['C', 'G', 'D', 'A', 'E']);
    expect(keysWith('beginner', { chordVoicing: 'barre', chordColor: 'triad' })).toEqual(['G', 'D', 'A']);
    expect(optionsFor('blues', 'beginner', { chordVoicing: 'open', chordColor: 'triad' }).keys).toEqual(['D', 'A', 'E']);
  });

  it('沒有的曲風會說明', () => {
    expect(() => optionsFor('rock' as GenreId, 'beginner')).toThrow('rock');
  });
});
