import type { GenreId, LevelId } from '../domain/exercise';
import { GENRES } from './genres';
import { playableProgressions } from './harmonyGenerator';
import { LEVELS } from './levels';

/** 常用調（設計規劃 5.4）。實際可選的，還要看按法庫彈不彈得到。 */
const COMMON_KEYS = ['C', 'G', 'D', 'A', 'E'];

/** 使用者可以選的項目，只包含已完成且一定能產生的。 */
export interface ExerciseOptions {
  genres: GenreId[];
  levels: LevelId[];
  keys: string[];
  tempo: { min: number; max: number };
  barCounts: readonly number[];
}

export function optionsFor(genreId: GenreId, levelId: LevelId): ExerciseOptions {
  const genre = GENRES[genreId];
  const level = LEVELS[levelId];
  if (!genre || !level) throw new RangeError(`尚未提供：${genreId}、${levelId}`);
  const { progressions, barCounts } = genre;
  const { shapes, tempo } = level;
  return {
    genres: Object.keys(GENRES) as GenreId[],
    levels: Object.keys(LEVELS) as LevelId[],
    keys: COMMON_KEYS.filter((key) => playableProgressions({ key, progressions, shapes }).length > 0),
    tempo,
    barCounts,
  };
}
