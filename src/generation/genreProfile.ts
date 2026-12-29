import type { ChordQuality } from '../domain/harmony';

/** 以大調音階的第幾級表示和弦，與調無關。 */
export interface DegreeChord {
  degree: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  quality: ChordQuality;
}

/** 每小節一個和弦。 */
export type Progression = readonly DegreeChord[];

/** 一種曲風的資料，不含流程控制（設計規劃第 9 節）。欄位隨 Story 逐步加入。 */
export interface GenreProfile {
  progressions: readonly Progression[];
}
