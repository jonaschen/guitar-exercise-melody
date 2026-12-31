import { POSITION_FRETS, type Exercise, type ExerciseRequest, type Feel, type MelodyEvent, type PositionId } from '../domain/exercise';
import { findViolations } from '../domain/exerciseRules';
import type { MidiPitch } from '../domain/fretboard';
import { chordTones, pitchClassOf } from '../domain/harmony';
import { barsOf, isComplete, semitonesOf, type Phrase, type PhraseNote } from '../domain/phrase';
import { durationOf, inSequence, TICKS_PER_QUARTER, type NoteValue } from '../domain/time';
import { harmonyFor } from './chordGoals';
import { solveFingering } from './fingeringSolver';
import { accompany, GENERATOR_VERSION, toMelody, type GenerationResult } from './generateExercise';
import type { RhythmPattern } from './genreProfile';
import { GENRES } from './genres';
import { playableChords } from './harmonyGenerator';
import type { ChordShape } from './openChords';

/** 簡譜的「1」不加點時是 C3 到 B3 之間的主音（實音），和譜上顯示的相同。 */
const LOWEST_TONIC = 48;
export const tonicOf = (key: string): MidiPitch => LOWEST_TONIC + pitchClassOf(key);

/** 選定的把位彈不到時依序改試的八度與把位。 */
const OCTAVES = [0, -12, 12];
const POSITIONS = Object.keys(POSITION_FRETS) as PositionId[];

/** 把使用者的段落變成可以練習的曲子：照原本的音，配上這個曲風的和弦與鼓。 */
export function phraseExercise(phrase: Phrase, settings: Omit<ExerciseRequest, 'seed' | 'barCount'>): GenerationResult {
  const genre = GENRES[settings.genre];
  if (!genre) return { ok: false, reason: '這個曲風尚未提供' };
  if (!isComplete(phrase.notes)) return { ok: false, reason: '段落的每一小節都要填滿' };
  const bars = barsOf(phrase.notes);
  const chords = playableChords({ key: settings.key, ...harmonyFor(genre, settings) });
  if (chords.length === 0) return { ok: false, reason: `${settings.key} 調沒有可用的和弦` };
  const tonic = tonicOf(settings.key);
  const pitches = bars.map((bar) => bar.map(({ pitch }) => pitch && tonic + semitonesOf(pitch)));
  const harmony = harmonize(bars, pitches, chords);

  for (const position of [settings.position, ...POSITIONS.filter((other) => other !== settings.position)]) {
    for (const octave of OCTAVES) {
      const moved = pitches.map((bar) => bar.map((pitch) => pitch === null ? null : pitch + octave));
      const fingering = solveFingering(moved.flat().filter((pitch) => pitch !== null), POSITION_FRETS[position]);
      if (!fingering) continue;
      const upcoming = fingering.values();
      const exercise: Exercise = {
        request: { ...settings, position, barCount: bars.length, seed: 0 },
        generatorVersion: GENERATOR_VERSION,
        feel: feelFor(genre.feel, bars.flat().map(({ value }) => value)),
        phraseName: phrase.name,
        bars: harmony.map((shape, bar) => ({
          melody: toMelody(rhythmOf(bars[bar]!), moved[bar]!, upcoming).map((event, index) => spelled(event, bars[bar]![index]!)),
          ...accompany(shape, genre),
        })),
      };
      if (findViolations(exercise).length === 0) return { ok: true, exercise };
    }
  }
  return { ok: false, reason: '段落的音域太寬，沒有一個把位能全部彈到。請縮小最高與最低音的距離，或換一個調' };
}

export const rhythmOf = (bar: readonly PhraseNote[]): RhythmPattern =>
  bar.map(({ value, pitch }) => ({ value, rest: pitch === null }));

/** 鋼琴黑鍵上的音才有升、降兩種寫法；其餘的音，例如 G 調的降 7（F），由調號決定。 */
const BLACK_KEYS = [1, 3, 6, 8, 10];
const spelled = (event: MelodyEvent, { pitch }: PhraseNote): MelodyEvent =>
  event.kind === 'note' && pitch && pitch.alter !== 0 && BLACK_KEYS.includes(event.pitch % 12)
    ? { ...event, spelling: pitch.alter > 0 ? 'sharp' : 'flat' }
    : event;

/** 搖擺只移動八分音符的反拍，會和十六分音符撞在一起，所以有十六分音符時改用直拍。 */
export const feelFor = (feel: Feel, values: readonly NoteValue[]): Feel =>
  values.some(({ base }) => base === 16) ? 'straight' : feel;

/** 每小節選涵蓋最多旋律音的和弦，第 1 拍的音加倍計算。整小節休止時沿用前一個和弦。 */
function harmonize(
  bars: readonly PhraseNote[][],
  pitches: readonly (MidiPitch | null)[][],
  chords: readonly ChordShape[],
): ChordShape[] {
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
