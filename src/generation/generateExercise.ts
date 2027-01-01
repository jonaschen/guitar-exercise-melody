import {
  POSITION_FRETS,
  type Bar,
  type Exercise,
  type ExerciseRequest,
  type MelodyEvent,
} from '../domain/exercise';
import { findViolations } from '../domain/exerciseRules';
import type { FretPosition, MidiPitch } from '../domain/fretboard';
import { chordSymbol } from '../domain/harmony';
import { isComplete } from '../domain/phrase';
import { inSequence } from '../domain/time';
import { harmonyFor } from './chordGoals';
import { solveFingering } from './fingeringSolver';
import type { GenreProfile, RhythmPattern } from './genreProfile';
import { GENRES } from './genres';
import { generateHarmony, playableProgressions } from './harmonyGenerator';
import { LEVELS, type LevelLimits } from './levels';
import { generateMelody } from './melodyGenerator';
import { MELODY_GOALS } from './melodyGoals';
import type { ChordShape } from './openChords';
import { PHRASE_FORMS } from './phraseForm';
import { arrange, feelFor } from './phraseReference';
import { seededRandom, type Random } from '../domain/random';
import { generateRhythm } from './rhythmGenerator';

/** 產生規則改變、同一個 seed 會得到不同曲子時遞增。 */
export const GENERATOR_VERSION = '5';
/** 長的曲子條件多，一次成功的機會約三分之一；每次不到 1 毫秒，所以多試幾次 */
const MAX_ATTEMPTS = 100;

export type GenerationResult = { ok: true; exercise: Exercise } | { ok: false; reason: string };

/** 由設定產生一首曲子（設計規劃 5.1）。不合格的曲子不會回傳，只說明原因。 */
export function generateExercise(request: ExerciseRequest): GenerationResult {
  const genre = GENRES[request.genre];
  const limits = LEVELS[request.level];
  if (!genre) return failure('這個曲風尚未提供');
  if (!limits) return failure('這個程度尚未提供');
  const conflict = findConflict(request, genre, limits);
  if (conflict) return failure(conflict);

  const random = seededRandom(request.seed);
  const { isPractised } = MELODY_GOALS[request.melodyGoal];
  /** 參考的段落可能沒有短音，練不到旋律目標；這時照段落的節奏，不強求目標 */
  let fallback: Exercise | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const exercise = compose(request, genre, limits, random);
    if (!exercise || findViolations(exercise).length > 0) continue;
    if (isPractised(exercise.bars)) return { ok: true, exercise };
    if (request.reference) fallback ??= exercise;
  }
  if (fallback) return { ok: true, exercise: fallback };
  const { min, max } = POSITION_FRETS[request.position];
  return failure(`在第 ${min}–${max} 格內試了 ${MAX_ATTEMPTS} 次仍找不到合適的旋律，請換一首或改用其他把位`);
}

const failure = (reason: string): GenerationResult => ({ ok: false, reason });

/** 設定超出程度或曲風的範圍時，說明是哪一項。 */
function findConflict(request: ExerciseRequest, genre: GenreProfile, limits: LevelLimits): string | null {
  const { tempo, barCount, key } = request;
  if (!limits.chordVoicings.includes(request.chordVoicing)) return '這個程度不能選這種和弦按法';
  if (!genre.chordColors.includes(request.chordColor)) return '這個曲風不能選這種和弦色彩';
  if (!limits.positions.includes(request.position)) return '這個程度不能選這個把位';
  if (!limits.melodyGoals.includes(request.melodyGoal)) return '這個程度不能選這種旋律目標';
  if (tempo < limits.tempo.min || tempo > limits.tempo.max) {
    return `這個程度的速度範圍是 ${limits.tempo.min}–${limits.tempo.max} BPM`;
  }
  if (!genre.barCounts.includes(barCount)) return `這個曲風的小節數可以是 ${genre.barCounts.join('、')}`;
  if (request.reference && !isComplete(request.reference.notes)) return '參考的段落每一小節都要填滿';
  return hasPlayableProgression(request, genre) ? null : `${key} 調沒有可用的和弦進行`;
}

function hasPlayableProgression(request: ExerciseRequest, genre: GenreProfile): boolean {
  try {
    return playableProgressions({ key: request.key, ...harmonyFor(genre, request) }).length > 0;
  } catch {
    return false; // 不是調的名稱
  }
}

function compose(
  request: ExerciseRequest,
  genre: GenreProfile,
  { maxLeap }: LevelLimits,
  random: Random,
): Exercise | null {
  const { key, barCount, reference } = request;
  const frets = POSITION_FRETS[request.position];
  const arranged = reference && arrange(reference, key, PHRASE_FORMS[barCount]!);
  const form = arranged?.form ?? PHRASE_FORMS[barCount]!;
  const harmony = generateHarmony({ key, form, ...harmonyFor(genre, request) }, random);
  const { rhythmsFrom, moveWeight, articulate } = MELODY_GOALS[request.melodyGoal];
  const rhythm = arranged?.rhythm ?? generateRhythm(form, rhythmsFrom(genre.rhythms[request.level]), random);
  const chords = harmony.map(({ chord }) => chord);
  const { scale, passingTones, chordToneBeats } = genre;
  const melody = generateMelody(
    { key, scale, passingTones, chordToneBeats, chords, rhythm, form, frets, maxLeap, moveWeight, contour: arranged?.contour },
    random,
  );
  if (!melody) return null;
  const positions = solveFingering(
    melody.flat().filter((pitch) => pitch !== null),
    frets,
  );
  if (!positions) return null;

  const upcoming = positions.values();
  // 完全相同的重複，奏法也相同
  const articulated = new Map<string, MelodyEvent[]>();
  const play = (notes: MelodyEvent[]) => {
    const id = JSON.stringify(notes);
    const played = articulated.get(id) ?? articulate(notes, random);
    articulated.set(id, played);
    return played;
  };
  return {
    request,
    generatorVersion: GENERATOR_VERSION,
    feel: feelFor(genre.feel, reference?.notes.map(({ value }) => value) ?? []),
    bars: harmony.map((shape, bar) => ({
      melody: play(toMelody(rhythm[bar]!, melody[bar]!, upcoming)),
      ...accompany(shape, genre),
    })),
  };
}

export const toMelody = (
  pattern: RhythmPattern,
  pitches: (MidiPitch | null)[],
  positions: Iterator<FretPosition, undefined>,
): MelodyEvent[] =>
  inSequence(pattern).map(({ start, value }, index) => {
    const pitch = pitches[index]!;
    return pitch === null
      ? { kind: 'rest', start, value }
      : { kind: 'note', start, value, pitch, position: positions.next().value! };
  });

export const accompany = ({ chord, voicing }: ChordShape, { strum, drums }: GenreProfile): Omit<Bar, 'melody'> => ({
  chords: inSequence(strum.map((value) => ({ value, symbol: chordSymbol(chord), voicing }))),
  drums: inSequence(drums),
});
