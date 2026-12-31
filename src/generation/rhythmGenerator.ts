import type { RhythmPattern, RhythmSet } from './genreProfile';
import type { BarPlan } from './phraseForm';
import { pick, type Random } from '../domain/random';

/** 問句的句尾至少幾個音，才聽得出是一句話 */
const QUESTION_NOTES = 3;

/** 依樂句安排選節奏：相同代號用同一個節奏，樂句中間的不同代號用不同的節奏。 */
export function generateRhythm(form: readonly BarPlan[], { phrase, ending }: RhythmSet, random: Random): RhythmPattern[] {
  const chosen = new Map<string, RhythmPattern>();
  const questions = ending.filter((pattern) => pattern.filter(({ rest }) => !rest).length >= QUESTION_NOTES);
  return form.map((plan) => {
    const used = [...chosen.values()];
    const candidates = !plan.ending
      ? phrase.filter((pattern) => !used.includes(pattern))
      : plan.ending === 'question'
        ? questions
        : ending;
    const pattern = chosen.get(plan.rhythm) ?? pick(candidates, random);
    chosen.set(plan.rhythm, pattern);
    return pattern;
  });
}
