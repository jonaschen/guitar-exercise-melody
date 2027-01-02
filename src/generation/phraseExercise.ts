import type { Exercise, ExerciseRequest, MelodyEvent } from '../domain/exercise';
import { findViolations } from '../domain/exerciseRules';
import type { MidiPitch } from '../domain/fretboard';
import { chordTones } from '../domain/harmony';
import { barsOf, isComplete, semitonesOf, type Phrase, type PhraseNote } from '../domain/phrase';
import { durationOf, inSequence, TICKS_PER_QUARTER } from '../domain/time';
import { accompany } from './backing';
import { shapesFor } from './baseHarmony';
import { harmonyFor, type ChordGoals } from './chordGoals';
import type { GenerationResult } from './generateExercise';
import type { GenreProfile } from './genreProfile';
import { GENRES } from './genres';
import { playableChords } from './harmonyGenerator';
import { GENERATOR_VERSION, toMelody } from './melodyEvents';
import { foldedPlacement, placements } from './neck';
import type { ChordShape } from './openChords';
import { feelFor, rhythmOf, tonicOf } from './phraseReference';

/** 把使用者的段落變成可以練習的曲子：照原本的音，配上這個曲風的和弦與鼓。 */
export function phraseExercise(phrase: Phrase, settings: Omit<ExerciseRequest, 'seed' | 'barCount'>): GenerationResult {
  const genre = GENRES[settings.genre];
  if (!genre) return { ok: false, reason: '這個曲風尚未提供' };
  if (!isComplete(phrase.notes)) return { ok: false, reason: '段落的每一小節都要填滿' };
  const bars = barsOf(phrase.notes);
  if (!genre.accompaniments[settings.accompaniment]) return { ok: false, reason: '這個曲風不能選這種伴奏' };
  const tonic = tonicOf(settings.key);
  const line = bars.map((bar) => bar.map(({ pitch }) => pitch && tonic + semitonesOf(pitch)));
  const harmony = phrase.backing ? shapesFor(phrase.backing.chords, settings) : harmonize(bars, line, genre, settings);
  if (!harmony) return { ok: false, reason: `${settings.key} 調沒有可用的和弦` };
  const backing = accompany(harmony, genre, settings.accompaniment);

  // 基底匯入後一定要能顯示；自己輸入的段落則照原本的音程，不各自移動
  const folded = phrase.backing ? foldedPlacement(line, settings.position) : null;
  for (const { position, pitches, fingering } of [...placements(line, settings.position), ...(folded ? [folded] : [])]) {
    const upcoming = fingering.values();
    const exercise: Exercise = {
      request: { ...settings, position, barCount: bars.length, seed: 0 },
      generatorVersion: GENERATOR_VERSION,
      feel: feelFor(genre.feel, bars.flat().map(({ value }) => value)),
      phraseName: phrase.name,
      bars: backing.map((played, bar) => ({
        melody: toMelody(rhythmOf(bars[bar]!), pitches[bar]!, upcoming).map((event, index) => spelled(event, bars[bar]![index]!)),
        ...played,
      })),
    };
    if (findViolations(exercise).length === 0) return { ok: true, exercise };
  }
  return { ok: false, reason: '段落的音域太寬，沒有一個把位能全部彈到。請縮小最高與最低音的距離，或換一個調' };
}

/** 鋼琴黑鍵上的音才有升、降兩種寫法；其餘的音，例如 G 調的降 7（F），由調號決定。 */
const BLACK_KEYS = [1, 3, 6, 8, 10];
export const spelled = (event: MelodyEvent, { pitch }: PhraseNote): MelodyEvent =>
  event.kind === 'note' && pitch && pitch.alter !== 0 && BLACK_KEYS.includes(event.pitch % 12)
    ? { ...event, spelling: pitch.alter > 0 ? 'sharp' : 'flat' }
    : event;

/** 這個調沒有可用的和弦時是 null。每小節選涵蓋最多旋律音的和弦，第 1 拍的音加倍計算。整小節休止時沿用前一個和弦。 */
export function harmonize(
  bars: readonly PhraseNote[][],
  pitches: readonly (MidiPitch | null)[][],
  genre: GenreProfile,
  settings: ChordGoals & { key: string },
): ChordShape[] | null {
  const chords = playableChords({ key: settings.key, ...harmonyFor(genre, settings) });
  if (chords.length === 0) return null;
  const chosen: ChordShape[] = [];
  bars.forEach((bar, index) => {
    const timed = inSequence(bar);
    const fit = ({ chord }: ChordShape) => {
      const tones = chordTones(chord);
      return timed.reduce((sum, { start, value }, place) => {
        const pitch = pitches[index]![place]!;
        if (pitch === null || !tones.includes(pitch % 12)) return sum;
        return sum + durationOf(value) * (start < TICKS_PER_QUARTER ? 2 : 1);
      }, 0);
    };
    const best = chords.reduce((a, b) => (fit(b) > fit(a) ? b : a));
    chosen.push(fit(best) > 0 ? best : (chosen.at(-1) ?? best));
  });
  return chosen;
}
