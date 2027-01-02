import { chosen, optionsFor } from '../generation/options';
import type { Phrase } from '../domain/phrase';
import { DEFAULT_SETTINGS, withinOptions, type ExerciseSettings } from './exerciseStudio';

type Base = Required<Pick<Phrase, 'backing'>>;

/** 基底建議的設定，其餘沿用目前的選擇。可能超出目前的程度，例如初階最快只到 90 BPM。 */
export function suggestedBy({ backing }: Base, current: Partial<ExerciseSettings> = {}): ExerciseSettings {
  const { genre, key, tempo, accompaniment, chords } = backing;
  const level = current.level ?? DEFAULT_SETTINGS.level;
  const { barCounts, chordColors } = optionsFor(genre, level);
  const isTriads = chords.every(({ quality }) => quality === 'major' || quality === 'minor');
  // 長度放得下整個基底；都放不下時用最長的
  const barCount = current.barCount ?? barCounts.find((count) => count >= chords.length) ?? barCounts.at(-1)!;
  return {
    ...DEFAULT_SETTINGS, ...current, level, genre, key, tempo, accompaniment, barCount,
    chordColor: chosen(chordColors, isTriads ? 'triad' : 'added'),
  };
}

/** 不能選的換成可選的。 */
export const settingsForBase = (base: Base, current: Partial<ExerciseSettings> = {}): ExerciseSettings =>
  withinOptions(suggestedBy(base, current));

/** 演奏段落時用的設定：基底照它自己寫的調與速度，不受程度限制；其他段落照面板目前的選擇。 */
export const settingsFor = ({ backing }: Phrase, current: ExerciseSettings): ExerciseSettings =>
  backing ? suggestedBy({ backing }, { level: current.level }) : current;
