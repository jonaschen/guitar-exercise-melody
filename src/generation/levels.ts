import type { ExerciseRequest, LevelId } from '../domain/exercise';

/** 一個程度的上限（設計規劃 5.2）。只列出已經做好的選項；節奏型由曲風依程度提供。 */
export interface LevelLimits {
  tempo: { min: number; max: number };
  /** 旋律相鄰兩音最多差幾個半音 */
  maxLeap: number;
  chordVoicings: readonly ExerciseRequest['chordVoicing'][];
  positions: readonly ExerciseRequest['position'][];
  melodyGoals: readonly ExerciseRequest['melodyGoal'][];
}

/** 由低到高排列。 */
export const LEVELS: Partial<Record<LevelId, LevelLimits>> = {
  beginner: {
    tempo: { min: 60, max: 90 },
    maxLeap: 7,
    chordVoicings: ['open'],
    positions: ['open'],
    melodyGoals: ['none', 'alternatePicking'],
  },
  intermediate: {
    tempo: { min: 60, max: 140 },
    maxLeap: 12,
    chordVoicings: ['open', 'barre'],
    positions: ['open', 'fret5', 'fret7'],
    melodyGoals: ['none', 'alternatePicking', 'legato'],
  },
};
