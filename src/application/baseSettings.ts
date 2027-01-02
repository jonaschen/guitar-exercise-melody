import type { Phrase } from '../domain/phrase';
import { DEFAULT_SETTINGS, withinOptions, type ExerciseSettings } from './exerciseStudio';
import { optionsFor } from '../generation/options';

/** 基底建議的設定，其餘沿用目前的選擇；不能選的換成可選的。 */
export function settingsForBase(
  { backing }: Required<Pick<Phrase, 'backing'>>,
  current: Partial<ExerciseSettings> = {},
): ExerciseSettings {
  const { genre, key, tempo, accompaniment, chords } = backing;
  const level = current.level ?? DEFAULT_SETTINGS.level;
  const isTriads = chords.every(({ quality }) => quality === 'major' || quality === 'minor');
  // 長度放得下整個基底；都放不下時用最長的
  const { barCounts } = optionsFor(genre, level);
  const barCount = current.barCount ?? barCounts.find((count) => count >= chords.length) ?? barCounts.at(-1)!;
  return withinOptions({
    ...DEFAULT_SETTINGS, ...current, level, genre, key, tempo, accompaniment, barCount,
    chordColor: isTriads ? 'triad' : 'added',
  });
}

/** 演奏段落時用的設定：基底照它自己寫的，其他段落照面板目前的選擇。 */
export const settingsFor = ({ backing }: Phrase, current: ExerciseSettings): ExerciseSettings =>
  backing ? settingsForBase({ backing }, { level: current.level }) : current;
