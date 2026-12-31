import type { RhythmPattern, RhythmSet } from './genreProfile';
import { pick, type Random } from './random';

const PHRASE_BARS = 4;

/**
 * 每 4 小節為一句，節奏是 A B A 加上收尾。重複 A 讓旋律有記憶點。
 * 8 小節時兩句的 A、B 相同，只有收尾各自選。
 */
export function generateRhythm(barCount: number, { phrase, ending }: RhythmSet, random: Random): RhythmPattern[] {
  const a = pick(phrase, random);
  const b = pick(phrase.filter((pattern) => pattern !== a), random);
  return Array.from({ length: barCount }, (_, bar) => {
    const place = bar % PHRASE_BARS;
    if (place === PHRASE_BARS - 1) return pick(ending, random);
    return place === 1 ? b : a;
  });
}
