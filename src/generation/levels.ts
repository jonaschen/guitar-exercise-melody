import type { ExerciseRequest, LevelId } from '../domain/exercise';
import { OPEN_CHORDS, type ChordShape } from './openChords';

/** 一個程度的上限（設計規劃 5.2）。只列出已經做好的選項；節奏型由曲風依程度提供。 */
export interface LevelLimits {
  tempo: { min: number; max: number };
  /** 旋律相鄰兩音最多差幾個半音 */
  maxLeap: number;
  shapes: readonly ChordShape[];
  chordVoicings: readonly ExerciseRequest['chordVoicing'][];
  chordColors: readonly ExerciseRequest['chordColor'][];
  positions: readonly ExerciseRequest['position'][];
  melodyGoals: readonly ExerciseRequest['melodyGoal'][];
}

export const LEVELS: Partial<Record<LevelId, LevelLimits>> = {
  beginner: {
    tempo: { min: 60, max: 90 },
    maxLeap: 7,
    shapes: OPEN_CHORDS,
    chordVoicings: ['open'],
    chordColors: ['triad'],
    positions: ['open'],
    melodyGoals: ['none'],
  },
  intermediate: {
    tempo: { min: 60, max: 140 },
    maxLeap: 12,
    shapes: OPEN_CHORDS,
    chordVoicings: ['open'],
    chordColors: ['triad'],
    positions: ['open'],
    melodyGoals: ['none'],
  },
};
