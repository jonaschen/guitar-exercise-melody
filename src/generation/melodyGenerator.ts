import { positionsFor, type FretRange, type MidiPitch } from '../domain/fretboard';
import { chordTones, pitchClassOf, type Chord } from '../domain/harmony';
import { durationOf, inSequence, TICKS_PER_QUARTER, type NoteValue, type Tick } from '../domain/time';
import { positionOf } from './fingeringSolver';
import type { GenreProfile, RhythmPattern } from './genreProfile';
import type { Random } from './random';
import type { Move } from './slurs';

export interface MelodyOptions extends Pick<GenreProfile, 'scale' | 'passingTones' | 'chordToneBeats'> {
  key: string;
  /** 每小節一個和弦與一種節奏 */
  chords: readonly Chord[];
  rhythm: readonly RhythmPattern[];
  frets: FretRange;
  maxLeap: number;
  /** 練習目標對「上一個音接這個音」的加權 */
  moveWeight?: (move: Move) => number;
}

/** 選音的偏好。數字越大越常出現，依試聽結果調整。 */
const TASTE = {
  /** 旋律只用第 1 到 4 弦，低音留給和弦 */
  lowestString: 4,
  /** 與前一音差幾個半音的權重；沒列出的用 wideLeap */
  intervals: [0.6, 4, 5, 3, 2.5, 1.2, 0.2, 0.6],
  wideLeap: 0.2,
  /** 第 3 拍與其他位置的和弦音加權 */
  strongBeatChordTone: 4,
  chordTone: 1.5,
  /** 大跳（5 半音以上）之後，反向級進與同向前進的加權 */
  leap: 5,
  turnBack: 3,
  keepGoing: 0.3,
  /** 比八分音符短的音之後最多跳幾個半音，太遠手跟不上 */
  fastLeap: 5,
  /** 離音域中央多遠時開始變少，單位為半音 */
  spread: 6,
} as const;

/** 每小節的音高，休止為 null。走到沒有音可選時回傳 null，由呼叫端重選。 */
export function generateMelody(options: MelodyOptions, random: Random): (MidiPitch | null)[][] | null {
  const { chords, rhythm, maxLeap, chordToneBeats, frets, moveWeight = () => 1 } = options;
  const tonic = pitchClassOf(options.key);
  const inKey = (steps: readonly number[]) => steps.map((step) => (tonic + step) % 12);
  const [scale, passing] = [inKey(options.scale), inKey(options.passingTones)];
  const range = melodyRange(options.frets);
  const center = (range[0]! + range.at(-1)!) / 2;
  const lastNote = rhythm.flat().filter(({ rest }) => !rest).length - 1;

  const played: MidiPitch[] = [];
  let reach = maxLeap; // 由上一個音最多能走多遠
  let resolving = false; // 上一個音是經過音，這個音要走到隔壁
  const bars: (MidiPitch | null)[][] = [];
  for (const [bar, pattern] of rhythm.entries()) {
    const chord = chordTones(chords[bar]!);
    const pitches: (MidiPitch | null)[] = [];
    for (const [index, { start, rest, value }] of inSequence(pattern).entries()) {
      if (rest) {
        pitches.push(null);
        continue;
      }
      const canPass: boolean = !resolving && isShortAndOffBeat(start, value) && pattern[index + 1]?.rest === false;
      const targets =
        played.length === lastNote
          ? closingTones(chord, tonic)
          : chordToneBeats.includes(start)
            ? chord
            : [...scale, ...chord, ...(canPass ? passing : [])];
      const before = pattern[index - 1];
      const previous = played.at(-1);
      const connection = (pitch: MidiPitch) =>
        before && !before.rest && previous !== undefined
          ? moveWeight({
              from: positionOf(previous, frets)!,
              fromValue: before.value,
              to: positionOf(pitch, frets)!,
              start,
            })
          : 1;
      const weights: number[] = range.map((pitch) =>
        targets.includes(pitch % 12) && fits(pitch, played, reach)
          ? preference(pitch, played, center) * chordToneWeight(chord.includes(pitch % 12), start) * connection(pitch)
          : 0,
      );
      const pitch = pickWeighted(range, weights, random);
      if (pitch === null) return null;
      played.push(pitch);
      resolving = passing.includes(pitch % 12) && !chord.includes(pitch % 12);
      if (resolving) reach = 1;
      else reach = durationOf(value) < TICKS_PER_QUARTER / 2 ? Math.min(TASTE.fastLeap, maxLeap) : maxLeap;
      pitches.push(pitch);
    }
    bars.push(pitches);
  }
  return bars;
}

/** 把位內旋律可用的音，由低到高。 */
const melodyRange = (frets: FretRange): MidiPitch[] =>
  Array.from({ length: 128 }, (_, pitch) => pitch).filter((pitch) =>
    positionsFor(pitch, frets).some(({ string }) => string <= TASTE.lowestString),
  );

/** 正拍之間的短音，彈完馬上接下一個音。 */
const isShortAndOffBeat = (start: Tick, value: NoteValue) =>
  start % TICKS_PER_QUARTER !== 0 && durationOf(value) < TICKS_PER_QUARTER;

/** 最後一個音停在主音，聽起來才像結束；和弦不含主音時停在和弦音。 */
const closingTones = (chord: number[], tonic: number) => (chord.includes(tonic) ? [tonic] : chord);

/** 不超過最大跳進，也不連續四次彈同一個音。 */
function fits(pitch: MidiPitch, played: MidiPitch[], maxLeap: number): boolean {
  const previous = played.at(-1);
  if (previous === undefined) return true;
  const repeated = played.length >= 3 && played.slice(-3).every((earlier) => earlier === pitch);
  return Math.abs(pitch - previous) <= maxLeap && !repeated;
}

function preference(pitch: MidiPitch, played: MidiPitch[], center: number): number {
  const nearCenter = Math.exp(-(((pitch - center) / TASTE.spread) ** 2) / 2);
  const [beforePrevious, previous] = [played.at(-2), played.at(-1)];
  if (previous === undefined) return nearCenter;
  const step = pitch - previous;
  const smoothness = TASTE.intervals[Math.abs(step)] ?? TASTE.wideLeap;
  const lastStep = beforePrevious === undefined ? 0 : previous - beforePrevious;
  if (Math.abs(lastStep) < TASTE.leap || step === 0) return nearCenter * smoothness;
  const sameDirection = Math.sign(step) === Math.sign(lastStep);
  return nearCenter * smoothness * (sameDirection ? TASTE.keepGoing : TASTE.turnBack);
}

const chordToneWeight = (isChordTone: boolean, start: number) => {
  if (!isChordTone) return 1;
  return start === 2 * TICKS_PER_QUARTER ? TASTE.strongBeatChordTone : TASTE.chordTone;
};

function pickWeighted<T>(items: readonly T[], weights: readonly number[], random: Random): T | null {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total === 0) return null;
  let remaining = random() * total;
  for (const [index, weight] of weights.entries()) {
    remaining -= weight;
    if (weight > 0 && remaining < 0) return items[index]!;
  }
  return items[weights.findLastIndex((weight) => weight > 0)]!;
}
