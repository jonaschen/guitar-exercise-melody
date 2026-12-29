import type { GenreProfile, RhythmPattern } from './genreProfile';
import type { LevelLimits } from './levels';
import { pick, type Random } from './random';

const PHRASE_BARS = 4;

/**
 * 每 4 小節為一句，節奏是 A B A 加上收尾。重複 A 讓旋律有記憶點。
 * 8 小節時兩句的 A、B 相同，只有收尾各自選。
 */
export function generateRhythm(
  barCount: number,
  { phrase, ending }: GenreProfile['rhythms'],
  { allowsValue }: Pick<LevelLimits, 'allowsValue'>,
  random: Random,
): RhythmPattern[] {
  const allowed = (patterns: readonly RhythmPattern[]) =>
    patterns.filter((pattern) => pattern.every(({ value }) => allowsValue(value)));
  const a = pick(allowed(phrase), random);
  const b = pick(allowed(phrase).filter((pattern) => pattern !== a), random);
  return Array.from({ length: barCount }, (_, bar) => {
    const place = bar % PHRASE_BARS;
    if (place === PHRASE_BARS - 1) return pick(allowed(ending), random);
    return place === 1 ? b : a;
  });
}
