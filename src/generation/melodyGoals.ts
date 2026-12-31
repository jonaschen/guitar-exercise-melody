import type { Bar, MelodyEvent, MelodyGoal } from '../domain/exercise';
import { durationOf, TICKS_PER_QUARTER } from '../domain/time';
import type { RhythmPattern, RhythmSet } from './genreProfile';
import type { Random } from '../domain/random';
import { addSlurs, canSlur, countSlurs, type Move } from './slurs';

/** 一種旋律目標如何改變節奏、選音與奏法（設計規劃 5.3）。新增目標時加在 MELODY_GOALS。 */
interface MelodyGoalProfile {
  rhythmsFrom: (rhythms: RhythmSet) => RhythmSet;
  /** 由上一個音走到這個音的加權，和其他選音偏好相乘 */
  moveWeight: (move: Move) => number;
  articulate: (melody: MelodyEvent[], random: Random) => MelodyEvent[];
  /** 整首曲子練得到這個目標；練不到就重新產生 */
  isPractised: (bars: readonly Bar[]) => boolean;
}

const unchanged: MelodyGoalProfile = {
  rhythmsFrom: (rhythms) => rhythms,
  moveWeight: () => 1,
  articulate: (melody) => melody,
  isPractised: () => true,
};

/** 數字越大，該目標的動作越常出現，依試彈結果調整。 */
const CROSSING = 3;
const SLURRING = 5;

export const MELODY_GOALS: Record<MelodyGoal, MelodyGoalProfile> = {
  none: unchanged,
  alternatePicking: {
    ...unchanged,
    rhythmsFrom: busier,
    moveWeight: ({ from, to }) => (from.string === to.string ? 1 : CROSSING),
  },
  legato: {
    ...unchanged,
    rhythmsFrom: busier,
    moveWeight: (move) => (canSlur(move) ? SLURRING : 1),
    articulate: addSlurs,
    isPractised: (bars) => countSlurs(bars) >= bars.length, // 平均每小節至少一次
  },
};

/** 短音越多的節奏型越常抽到；沒有短音的不用。有 n 個短音就放 n² 份。 */
function busier({ phrase, ending }: RhythmSet): RhythmSet {
  return { phrase: byShortNotes(phrase), ending: byShortNotes(ending) };
}

const byShortNotes = (patterns: readonly RhythmPattern[]): RhythmPattern[] =>
  patterns.flatMap((pattern) => Array<RhythmPattern>(shortNotes(pattern) ** 2).fill(pattern));

const shortNotes = (pattern: RhythmPattern) =>
  pattern.filter(({ rest, value }) => !rest && durationOf(value) < TICKS_PER_QUARTER).length;
