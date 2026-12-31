import type { ChordColor, ChordVoicing, GenreId, LevelId, MelodyGoal, PositionId } from '../domain/exercise';
import { harmonyFor, type ChordGoals } from './chordGoals';
import { GENRES } from './genres';
import { playableProgressions } from './harmonyGenerator';
import { LEVELS } from './levels';

/** 常用調（設計規劃 5.4）。實際可選的，還要看按法庫彈不彈得到。 */
const COMMON_KEYS = ['C', 'G', 'D', 'A', 'E'];

/** 使用者可以選的項目，只包含已完成且一定能產生的。 */
export interface ExerciseOptions {
  genres: GenreId[];
  levels: LevelId[];
  chordVoicings: readonly ChordVoicing[];
  chordColors: readonly ChordColor[];
  /** 隨和弦按法與色彩改變 */
  keys: string[];
  positions: readonly PositionId[];
  melodyGoals: readonly MelodyGoal[];
  tempo: { min: number; max: number };
  barCounts: readonly number[];
}

/** 沒指定按法或色彩、或指定的不能選時，以第一個可選的計算。 */
export function optionsFor(genreId: GenreId, levelId: LevelId, wanted: Partial<ChordGoals> = {}): ExerciseOptions {
  const genre = GENRES[genreId];
  const level = LEVELS[levelId];
  if (!genre || !level) throw new RangeError(`尚未提供：${genreId}、${levelId}`);
  const { barCounts, chordColors } = genre;
  const { tempo, chordVoicings, positions, melodyGoals } = level;
  const harmony = harmonyFor(genre, {
    chordVoicing: chosen(chordVoicings, wanted.chordVoicing),
    chordColor: chosen(chordColors, wanted.chordColor),
  });
  return {
    genres: Object.keys(GENRES) as GenreId[],
    levels: Object.keys(LEVELS) as LevelId[],
    chordVoicings,
    chordColors,
    positions,
    melodyGoals,
    keys: COMMON_KEYS.filter((key) => playableProgressions({ key, ...harmony }).length > 0),
    tempo,
    barCounts,
  };
}

/** 想要的項目能選就用它，否則用第一個可選的。 */
export const chosen = <T>(options: readonly T[], wanted: T | undefined): T =>
  wanted !== undefined && options.includes(wanted) ? wanted : options[0]!;
