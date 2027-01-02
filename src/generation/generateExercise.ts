import {
  POSITION_FRETS,
  type Exercise,
  type ExerciseRequest,
} from '../domain/exercise';
import { findViolations } from '../domain/exerciseRules';
import { isComplete } from '../domain/phrase';
import { accompany } from './backing';
import { harmonyFor } from './chordGoals';
import { solveFingering } from './fingeringSolver';
import type { GenreProfile } from './genreProfile';
import { GENRES } from './genres';
import { generateHarmony, playableProgressions } from './harmonyGenerator';
import { articulated, GENERATOR_VERSION, toMelody } from './melodyEvents';
import { LEVELS, type LevelLimits } from './levels';
import { generateMelody } from './melodyGenerator';
import { MELODY_GOALS } from './melodyGoals';
import { PHRASE_FORMS } from './phraseForm';
import { arrange, feelFor } from './phraseReference';
import { composeVariation } from './melodyVariation';
import { seededRandom, type Random } from '../domain/random';
import { generateRhythm } from './rhythmGenerator';

/** 長的曲子條件多，一次成功的機會約三分之一；每次不到 1 毫秒，所以多試幾次 */
const MAX_ATTEMPTS = 100;
/** 參考的段落節奏特別時，最高點不一定排得進去；試完之後放寬這一項，再試這麼多次 */
const RELAXED_ATTEMPTS = 400;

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
  const attempts = MAX_ATTEMPTS + (request.reference ? RELAXED_ATTEMPTS : 0);
  for (let attempt = 0; attempt < attempts && !(fallback && attempt >= MAX_ATTEMPTS); attempt++) {
    const exercise = request.reference?.likeness === 'melody'
      ? composeVariation({ ...request, reference: request.reference }, genre, random)
      : compose(request, genre, limits, random, attempt < MAX_ATTEMPTS);
    if (!exercise || findViolations(exercise).length > 0) continue;
    if (isPractised(exercise.bars)) return { ok: true, exercise };
    if (request.reference) fallback ??= exercise;
  }
  if (fallback) return { ok: true, exercise: fallback };
  if (request.reference?.likeness === 'melody') {
    return failure('段落有一小節的音域太寬，在這個調彈不到。請換一個調，或縮小那一小節最高與最低音的距離');
  }
  const { min, max } = POSITION_FRETS[request.position];
  return failure(`在第 ${min}–${max} 格內試了 ${attempts} 次仍找不到合適的旋律，請換一首或改用其他把位`);
}

const failure = (reason: string): GenerationResult => ({ ok: false, reason });

/** 設定超出程度或曲風的範圍時，說明是哪一項。 */
function findConflict(request: ExerciseRequest, genre: GenreProfile, limits: LevelLimits): string | null {
  const { tempo, barCount, key } = request;
  if (!limits.chordVoicings.includes(request.chordVoicing)) return '這個程度不能選這種和弦按法';
  if (!genre.chordColors.includes(request.chordColor)) return '這個曲風不能選這種和弦色彩';
  if (!genre.accompaniments[request.accompaniment]) return '這個曲風不能選這種伴奏';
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
  hasPeak: boolean,
): Exercise | null {
  const { key, barCount, reference } = request;
  const frets = POSITION_FRETS[request.position];
  const arranged = reference && arrange(reference, key, PHRASE_FORMS[barCount]!);
  const planned = arranged?.form ?? PHRASE_FORMS[barCount]!;
  const form = hasPeak ? planned : planned.map((plan) => ({ ...plan, isPeak: false }));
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
  const play = articulated(articulate, random);
  const backing = accompany(harmony, genre, request.accompaniment);
  return {
    request,
    generatorVersion: GENERATOR_VERSION,
    feel: feelFor(genre.feel, reference?.notes.map(({ value }) => value) ?? []),
    bars: backing.map((played, bar) => ({
      melody: play(toMelody(rhythm[bar]!, melody[bar]!, upcoming)),
      ...played,
    })),
  };
}
