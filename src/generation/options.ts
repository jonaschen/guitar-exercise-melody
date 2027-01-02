import type { Accompaniment, ChordColor, ChordVoicing, GenreId, LevelId, MelodyGoal, PositionId } from '../domain/exercise';
import { harmonyFor, type ChordGoals } from './chordGoals';
import { GENRES } from './genres';
import { playableProgressions } from './harmonyGenerator';
import { LEVELS, type LevelLimits } from './levels';

/** 常用調（設計規劃 5.4）。實際可選的，還要看按法庫彈不彈得到。 */
const COMMON_KEYS = ['C', 'G', 'D', 'A', 'E'];

/** 目前的程度還不能選的項目，以及由哪個程度開始提供。 */
export interface Locked<T> {
  option: T;
  from: LevelId;
}

/** 使用者可以選的項目，只包含已完成且一定能產生的。 */
export interface ExerciseOptions {
  genres: GenreId[];
  levels: LevelId[];
  chordVoicings: readonly ChordVoicing[];
  /** 隨和弦按法改變：封閉按法沒有加九和弦 */
  chordColors: readonly ChordColor[];
  accompaniments: Accompaniment[];
  /** 隨和弦按法與色彩改變 */
  keys: string[];
  positions: readonly PositionId[];
  melodyGoals: readonly MelodyGoal[];
  tempo: { min: number; max: number };
  barCounts: readonly number[];
  locked: {
    chordVoicings: Locked<ChordVoicing>[];
    positions: Locked<PositionId>[];
    melodyGoals: Locked<MelodyGoal>[];
  };
}

/** 沒指定按法或色彩、或指定的不能選時，以第一個可選的計算。 */
export function optionsFor(genreId: GenreId, levelId: LevelId, wanted: Partial<ChordGoals> = {}): ExerciseOptions {
  const genre = GENRES[genreId];
  const level = LEVELS[levelId];
  if (!genre || !level) throw new RangeError(`尚未提供：${genreId}、${levelId}`);
  const { barCounts } = genre;
  const { tempo, chordVoicings, positions, melodyGoals } = level;
  const chordVoicing = chosen(chordVoicings, wanted.chordVoicing);
  const keysWith = (chordColor: ChordColor) => {
    const harmony = harmonyFor(genre, { chordVoicing, chordColor });
    return COMMON_KEYS.filter((key) => playableProgressions({ key, ...harmony }).length > 0);
  };
  const chordColors = genre.chordColors.filter((color) => keysWith(color).length > 0);
  return {
    genres: Object.keys(GENRES) as GenreId[],
    levels: Object.keys(LEVELS) as LevelId[],
    chordVoicings,
    chordColors,
    positions,
    melodyGoals,
    accompaniments: Object.keys(genre.accompaniments) as Accompaniment[],
    keys: keysWith(chosen(chordColors, wanted.chordColor)),
    tempo,
    barCounts,
    locked: {
      chordVoicings: lockedOptions(level, (limits) => limits.chordVoicings),
      positions: lockedOptions(level, (limits) => limits.positions),
      melodyGoals: lockedOptions(level, (limits) => limits.melodyGoals),
    },
  };
}

/** 其他程度有、這個程度沒有的選項。程度由低到高排列，所以最先遇到的就是開始提供的程度。 */
function lockedOptions<T>(level: LevelLimits, optionsOf: (limits: LevelLimits) => readonly T[]): Locked<T>[] {
  const startsAt = new Map<T, LevelId>();
  for (const [id, limits] of Object.entries(LEVELS) as [LevelId, LevelLimits][]) {
    for (const option of optionsOf(limits)) if (!startsAt.has(option)) startsAt.set(option, id);
  }
  return [...startsAt]
    .filter(([option]) => !optionsOf(level).includes(option))
    .map(([option, from]) => ({ option, from }));
}

/** 想要的項目能選就用它，否則用第一個可選的。 */
export const chosen = <T>(options: readonly T[], wanted: T | undefined): T =>
  wanted !== undefined && options.includes(wanted) ? wanted : options[0]!;
