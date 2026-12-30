import type { Part } from '../application/mixer';
import type { CountStyle } from '../application/countGuide';
import type { MetronomeMode } from '../application/practice';
import type { ExerciseRequest, GenreId, LevelId } from '../domain/exercise';

export const GENRE_LABELS: Record<GenreId, string> = { pop: '流行', blues: '藍調', jazz: '爵士' };
export const LEVEL_LABELS: Record<LevelId, string> = { beginner: '初階', intermediate: '中階' };
export const PART_LABELS: Record<Part, string> = {
  melody: '旋律',
  chords: '和弦',
  drums: '鼓',
  metronome: '節拍器',
};
export const METRONOME_LABELS: Record<MetronomeMode, string> = {
  eighths: '八分細分',
  beats: '每拍',
  backbeat: '只響 2、4',
};
export const COUNT_STYLE_LABELS: Record<CountStyle, string> = {
  off: '關閉',
  traditional: '1 e & a',
  takadimi: 'Takadimi',
};
/** 藍調的調性介於大調與小調之間，所以只說是哪個調。 */
const keyLabel = (genre: GenreId, key: string) => (genre === 'blues' ? `${key} 調` : `${key} 大調`);
export const barCountLabel = (barCount: number) => `${barCount} 小節`;
export const tempoLabel = (tempo: number) => `${tempo} BPM`;

/** 目前這首曲子的設定，例如「流行・初階・G 大調・80 BPM・4 小節・編號 77」。 */
export const describeExercise = ({ genre, level, key, tempo, barCount, seed }: ExerciseRequest) =>
  [
    GENRE_LABELS[genre],
    LEVEL_LABELS[level],
    keyLabel(genre, key),
    tempoLabel(tempo),
    barCountLabel(barCount),
    `編號 ${seed}`,
  ].join('・');
