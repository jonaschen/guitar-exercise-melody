import type { Notation } from '../application/notation';
import type { Part } from '../application/mixer';
import type { CountStyle } from '../application/countGuide';
import type { MetronomeMode } from '../application/practice';
import { optionsFor, type ExerciseSettings } from '../application/exerciseStudio';
import type { Accompaniment, ChordColor, ChordVoicing, ExerciseRequest, GenreId, LevelId, Likeness, MelodyGoal, PositionId } from '../domain/exercise';

/** 旋律的譜面，由上到下。 */
export const NOTATION_LABELS: Record<Notation, string> = { standard: '五線譜', numbered: '簡譜', tab: '六線譜' };

export const GENRE_LABELS: Record<GenreId, string> = { pop: '流行', blues: '藍調', jazz: '爵士' };
export const LEVEL_LABELS: Record<LevelId, string> = { beginner: '初階', intermediate: '中階' };
export const CHORD_VOICING_LABELS: Record<ChordVoicing, string> = { open: '開放', barre: '封閉' };
export const CHORD_COLOR_LABELS: Record<ChordColor, string> = { triad: '三和弦', seventh: '七和弦', added: '色彩和弦' };
export const ACCOMPANIMENT_LABELS: Record<Accompaniment, string> = { arpeggio: '分解和弦', strum: '刷奏' };
export const POSITION_LABELS: Record<PositionId, string> = {
  open: '開放',
  fret5: '第 5 把位',
  fret7: '第 7 把位',
};
export const MELODY_GOAL_LABELS: Record<MelodyGoal, string> = {
  none: '無',
  alternatePicking: '交替撥弦',
  legato: '圓滑音',
};
export const LIKENESS_LABELS: Record<Likeness, string> = { rhythm: '只參考節奏', contour: '節奏加旋律走向', melody: '保留旋律' };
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
  single: '每小節一下',
};
/** 2.5 是「2 &」。 */
export const beatLabel = (beat: number) => (Number.isInteger(beat) ? `第 ${beat} 拍` : `${Math.floor(beat)} &`);
export const COUNT_STYLE_LABELS: Record<CountStyle, string> = {
  off: '關閉',
  traditional: '1 e & a',
  takadimi: 'Takadimi',
};
/** 藍調的調性介於大調與小調之間，所以只說是哪個調。 */
const keyLabel = (genre: GenreId, key: string) => (genre === 'blues' ? `${key} 調` : `${key} 大調`);
export const barCountLabel = (barCount: number) => `${barCount} 小節`;
export const tempoLabel = (tempo: number) => `${tempo} BPM`;

/** 面板上每項設定的名稱，以及目前的值怎麼寫。 */
export const SETTING_LABELS: Record<
  keyof ExerciseSettings,
  { name: string; valueOf: (settings: ExerciseSettings) => string }
> = {
  genre: { name: '曲風', valueOf: ({ genre }) => GENRE_LABELS[genre] },
  level: { name: '程度', valueOf: ({ level }) => LEVEL_LABELS[level] },
  chordVoicing: { name: '和弦按法', valueOf: ({ chordVoicing }) => CHORD_VOICING_LABELS[chordVoicing] },
  chordColor: { name: '和弦色彩', valueOf: ({ chordColor }) => CHORD_COLOR_LABELS[chordColor] },
  accompaniment: { name: '伴奏', valueOf: ({ accompaniment }) => ACCOMPANIMENT_LABELS[accompaniment] },
  position: { name: '把位', valueOf: ({ position }) => POSITION_LABELS[position] },
  melodyGoal: { name: '旋律目標', valueOf: ({ melodyGoal }) => MELODY_GOAL_LABELS[melodyGoal] },
  key: { name: '調', valueOf: ({ key }) => key },
  tempo: { name: '速度', valueOf: ({ tempo }) => tempoLabel(tempo) },
  barCount: { name: '長度', valueOf: ({ barCount }) => barCountLabel(barCount) },
};

/** 目前練的是使用者的段落時，不需要編號，寫出段落的名稱。 */
export const describePhrase = (name: string, { genre, key, tempo, barCount }: ExerciseRequest): string =>
  [`我的段落「${name}」`, GENRE_LABELS[genre], keyLabel(genre, key), tempoLabel(tempo), barCountLabel(barCount)].join('・');

/**
 * 目前這首曲子的設定，例如「流行・初階・G 大調・80 BPM・4 小節・編號 77」。
 * 找回曲子要用相同的設定，所以按法、色彩、把位與旋律目標和預設不同時也要寫出來。
 */
export function describeExercise(request: ExerciseRequest): string {
  const { genre, level, chordVoicing, chordColor, accompaniment, position, melodyGoal, key, tempo, barCount, seed, reference } = request;
  const { chordVoicings, chordColors, accompaniments, positions, melodyGoals } = optionsFor(genre, level);
  return [
    GENRE_LABELS[genre],
    LEVEL_LABELS[level],
    ...(chordVoicing === chordVoicings[0] ? [] : [`${CHORD_VOICING_LABELS[chordVoicing]}和弦`]),
    ...(chordColor === chordColors[0] ? [] : [CHORD_COLOR_LABELS[chordColor]]),
    ...(accompaniment === accompaniments[0] ? [] : [ACCOMPANIMENT_LABELS[accompaniment]]),
    ...(position === positions[0] ? [] : [POSITION_LABELS[position]]),
    ...(melodyGoal === melodyGoals[0] ? [] : [MELODY_GOAL_LABELS[melodyGoal]]),
    keyLabel(genre, key),
    tempoLabel(tempo),
    barCountLabel(barCount),
    ...(reference ? [`參考「${reference.name}」（${LIKENESS_LABELS[reference.likeness]}）`] : []),
    `編號 ${seed}`,
  ].join('・');
}
