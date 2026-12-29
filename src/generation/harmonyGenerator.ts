import { chordSymbol, majorScale, type Chord } from '../domain/harmony';
import type { DegreeChord, Progression } from './genreProfile';
import type { ChordShape } from './openChords';
import { pick, type Random } from './random';

export interface HarmonyOptions {
  key: string;
  barCount: number;
  progressions: readonly Progression[];
  /** 可以使用的按法 */
  shapes: readonly ChordShape[];
}

/** 這個調中，每個和弦都有按法可用的進行。沒有任何一種時，這個調就不能選（設計規劃 5.4）。 */
export function playableProgressions({
  key,
  progressions,
  shapes,
}: Omit<HarmonyOptions, 'barCount'>): Progression[] {
  const scale = majorScale(key);
  return progressions.filter((progression) =>
    progression.every((degreeChord) => findShape(toChord(degreeChord, scale), shapes) !== undefined),
  );
}

/** 每小節一個和弦；小節數比進行長時，重複同一個進行。 */
export function generateHarmony(options: HarmonyOptions, random: Random): ChordShape[] {
  const playable = playableProgressions(options);
  if (playable.length === 0) throw new RangeError(`${options.key} 調沒有可用的和弦進行`);
  const progression = pick(playable, random);
  const scale = majorScale(options.key);
  const shapes = progression.map((degreeChord) => findShape(toChord(degreeChord, scale), options.shapes)!);
  return Array.from({ length: options.barCount }, (_, bar) => shapes[bar % shapes.length]!);
}

const toChord = ({ degree, quality }: DegreeChord, scale: string[]): Chord => ({
  root: scale[degree - 1]!,
  quality,
});

const findShape = (chord: Chord, shapes: readonly ChordShape[]) =>
  shapes.find((shape) => chordSymbol(shape.chord) === chordSymbol(chord));
