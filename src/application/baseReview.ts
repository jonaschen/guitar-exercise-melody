import type { ExerciseRequest, LevelId } from '../domain/exercise';
import { chordTones, majorScale } from '../domain/harmony';
import { barsOf, semitonesOf } from '../domain/phrase';
import { pitchClassOf } from '../domain/harmony';
import { generateExercise } from '../generation/generateExercise';
import { optionsFor } from '../generation/options';
import type { ExerciseBase } from './baseFile';
import { settingsForBase } from './baseSettings';

/** 比這寬的音域，一個把位彈不完 */
const COMFORTABLE_RANGE = 16;
const MAX_LEAP = 9;

/** 聽感方面的建議。不影響匯入，只幫寫基底的 AI 自我檢查。 */
export function adviceFor({ notes, backing }: ExerciseBase): string[] {
  const bars = barsOf(notes);
  const line = notes.flatMap(({ pitch }) => (pitch ? [semitonesOf(pitch)] : []));
  const leaps = line.slice(1).filter((pitch, index) => Math.abs(pitch - line[index]!) > MAX_LEAP).length;
  const rhythms = bars.map((bar) => JSON.stringify(bar.map(({ value, pitch }) => [value, pitch === null])));
  const repeated = rhythms.filter((rhythm, index) => rhythms.indexOf(rhythm) !== index).length;
  const tonic = pitchClassOf(backing.key);
  const scale = majorScale(backing.key);
  const offChord = bars.flatMap(([first], index) => {
    const { degree, quality } = backing.chords[index]!;
    const tones = chordTones({ root: scale[degree - 1]!, quality });
    return first!.pitch && !tones.includes((((tonic + semitonesOf(first!.pitch)) % 12) + 12) % 12) ? [index + 1] : [];
  });
  const last = notes.findLast(({ pitch }) => pitch)!.pitch!;
  // 小調的感覺以 6 為中心，停在第六級和弦的 6 也像結束
  const isMinorEnding = last.degree === 6 && backing.chords.at(-1)!.degree === 6;
  return [
    ...(Math.max(...line) - Math.min(...line) > COMFORTABLE_RANGE ? ['音域太寬，盡量在一個八度多一點以內'] : []),
    ...(leaps > 1 ? [`有 ${leaps} 處大跳超過六度，不容易唱，也不好彈`] : []),
    ...(bars.length >= 4 && repeated === 0 ? ['每小節節奏都不同，沒有重複的動機，會不好記'] : []),
    ...(bars.length >= 4 && repeated === bars.length - 1 ? ['每小節節奏都一樣，會單調'] : []),
    ...(offChord.length > bars.length / 4 ? [`第 ${offChord.join('、')} 小節的第一個音不在和弦內，聽起來會不穩`] : []),
    ...(([1, 3, 5].includes(last.degree) || isMinorEnding) && last.alter === 0 ? [] : ['最後一個音停在 1、3 或 5，才像結束']),
  ];
}

/** 實際用每種程度與長度試產一次，回傳失敗的原因。 */
export function trialProblems(base: ExerciseBase): string[] {
  const { genre } = base.backing;
  const problems = optionsFor(genre, 'beginner').levels.flatMap((level: LevelId) =>
    optionsFor(genre, level).barCounts.flatMap((barCount) => {
      const settings = settingsForBase(base, { level, barCount });
      const request: ExerciseRequest = {
        ...settings,
        reference: { name: base.name, notes: base.notes, likeness: 'melody', chords: base.backing.chords },
        seed: 0,
      };
      const result = generateExercise(request);
      return result.ok ? [] : [result.reason];
    }),
  );
  return [...new Set(problems)];
}
