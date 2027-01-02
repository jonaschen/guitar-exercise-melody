import { chordSymbol, majorScale, type Chord } from '../domain/harmony';
import type { DegreeChord, Progression } from './genreProfile';
import type { BarPlan } from './phraseForm';
import type { ChordShape } from './openChords';
import { pick, type Random } from '../domain/random';

export interface HarmonyOptions {
  key: string;
  form: readonly BarPlan[];
  progressions: readonly Progression[];
  bridge?: Progression | undefined;
  /** 可以使用的按法 */
  shapes: readonly ChordShape[];
}

/** 這個調中，每個和弦都有按法可用的進行。沒有任何一種時，這個調就不能選（設計規劃 5.4）。 */
export function playableProgressions({
  key,
  progressions,
  shapes,
}: Omit<HarmonyOptions, 'form' | 'bridge'>): Progression[] {
  const scale = majorScale(key);
  return progressions.filter((progression) =>
    progression.every((degreeChord) => findShape(toChord(degreeChord, scale), shapes) !== undefined),
  );
}

/** 這個調的進行中用得到的和弦，不重複，由第一級開始。 */
export function playableChords(options: Omit<HarmonyOptions, 'form' | 'bridge'>): ChordShape[] {
  const scale = majorScale(options.key);
  const degrees = playableProgressions(options).flat().sort((a, b) => a.degree - b.degree);
  return [...new Set(degrees.map((degreeChord) => findShape(toChord(degreeChord, scale), options.shapes)!))];
}

/** 每小節一個和弦；小節數比進行長時，重複同一個進行，B 段則用自己的進行。 */
export function generateHarmony(options: HarmonyOptions, random: Random): ChordShape[] {
  const playable = playableProgressions(options);
  if (playable.length === 0) throw new RangeError(`${options.key} 調沒有可用的和弦進行`);
  const progression = pick(playable, random);
  const scale = majorScale(options.key);
  const shapesOf = (chords: Progression) =>
    chords.map((degreeChord) => findShape(toChord(degreeChord, scale), options.shapes)!);
  const verse = shapesOf(progression);
  const bridge = shapesOf(options.bridge ?? progression);
  return options.form.map(({ isBridge }, bar) => {
    const shapes = isBridge ? bridge : verse;
    return shapes[bar % shapes.length]!;
  });
}

export const toChord = ({ degree, quality }: DegreeChord, scale: string[]): Chord => ({
  root: scale[degree - 1]!,
  quality,
});

/** 加九和弦沒有順手的按法時，改用大三和弦。 */
const findShape = (chord: Chord, shapes: readonly ChordShape[]): ChordShape | undefined =>
  shapes.find((shape) => chordSymbol(shape.chord) === chordSymbol(chord)) ??
  (chord.quality === 'add9' ? findShape({ ...chord, quality: 'major' }, shapes) : undefined);
