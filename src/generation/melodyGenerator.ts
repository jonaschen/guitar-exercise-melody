import { positionsFor, type FretRange, type MidiPitch } from '../domain/fretboard';
import { chordTones, pitchClassOf, type Chord } from '../domain/harmony';
import { durationOf, inSequence, TICKS_PER_QUARTER, type NoteValue, type Tick } from '../domain/time';
import { positionOf } from './fingeringSolver';
import type { GenreProfile, RhythmPattern } from './genreProfile';
import type { BarPlan } from './phraseForm';
import type { Random } from '../domain/random';
import type { Move } from './slurs';

export interface MelodyOptions extends Pick<GenreProfile, 'scale' | 'passingTones' | 'chordToneBeats'> {
  key: string;
  /** 每小節一個和弦與一種節奏 */
  chords: readonly Chord[];
  rhythm: readonly RhythmPattern[];
  /** 每小節在整首中的角色 */
  form: readonly BarPlan[];
  frets: FretRange;
  maxLeap: number;
  /** 每小節要模仿的高低起伏，音數和節奏相同；沒有時自由選音 */
  contour?: readonly (readonly MidiPitch[])[] | undefined;
  /** 練習目標對「上一個音接這個音」的加權 */
  moveWeight?: (move: Move) => number;
}

/** 選音的偏好。數字越大越常出現，依試聽結果調整。 */
const TASTE = {
  /** 旋律只用第 1 到 4 弦，低音留給和弦 */
  lowestString: 4,
  /** 與前一音差幾個半音的權重；沒列出的用 wideLeap */
  intervals: [2, 5, 7, 3, 2, 0.7, 0.1, 0.3],
  wideLeap: 0.1,
  /** 級進後繼續同方向，與馬上折回原來的音的加權；線條才不會一直來回 */
  flow: 1.6,
  zigzag: 0.5,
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
  spread: 5,
  /** 最高點之前保留幾個半音，以及最高點那一小節的中心升高多少 */
  headroom: 2,
  peakRise: 4,
  /** 移高重複時升高幾個半音 */
  raise: 3,
  /** 和弦不同時，重複的樂句可以偏離幾個半音來配合和弦 */
  echoLooseness: 1.2,
  /** 模仿段落的旋律時，可以偏離幾個半音，以及方向不同時的加權 */
  contourLooseness: 1.8,
  offContour: 0.1,
} as const;

/** 一小節最多重選幾次；選不出來就整首重來 */
const BAR_ATTEMPTS = 20;

/** 每小節的音高，休止為 null。走到沒有音可選時回傳 null，由呼叫端重選。 */
export function generateMelody(options: MelodyOptions, random: Random): (MidiPitch | null)[][] | null {
  const { chords, rhythm, form } = options;
  const range = melodyRange(options.frets);
  const peakBar = form.findIndex(({ isPeak }) => isPeak);
  const contour = options.contour && nearRange(options.contour, range);
  const bars: (MidiPitch | null)[][] = [];
  for (const [bar, pattern] of rhythm.entries()) {
    const plan = form[bar]!;
    const played = notesIn(bars.flat());
    const highest = Math.max(0, ...played);
    const source = plan.echoes === undefined ? null : notesIn(bars[plan.echoes]!);
    // 最高點之前先留一點空間，之後都低於最高點
    const ceiling = bar < peakBar ? range.at(-1)! - TASTE.headroom : bar > peakBar && peakBar >= 0 ? highest - 1 : Infinity;
    const next = form[bar + 1];
    const place: Place = {
      chord: chords[bar]!,
      plan,
      isLast: bar === rhythm.length - 1,
      leadsTo: next?.echoes === undefined || next.isRaised ? undefined : notesIn(bars[next.echoes] ?? [])[0],
      range: range.filter((pitch) => pitch <= ceiling),
      center: (range[0]! + range.at(-1)!) / 2 + (plan.isPeak ? TASTE.peakRise : 0),
      echo: source && {
        source,
        isRaised: plan.isRaised ?? false,
        isExact: !plan.isRaised && chords[bar] === chords[plan.echoes!],
      },
      model: source ? null : (contour?.[bar] ?? null),
    };
    let pitches: (MidiPitch | null)[] | null = null;
    for (let attempt = 0; attempt < BAR_ATTEMPTS && !pitches; attempt++) {
      const candidate = melodyBar(pattern, place, played, reachAfter(rhythm[bar - 1], options.maxLeap), options, random);
      if (candidate && (!plan.isPeak || Math.max(...notesIn(candidate)) > highest)) pitches = candidate;
    }
    if (!pitches) return null;
    bars.push(pitches);
  }
  return bars;
}

/** 一小節在整首中的位置，選音時依據它。 */
interface Place {
  chord: Chord;
  plan: BarPlan;
  isLast: boolean;
  /** 下一小節要重複的旋律由哪個音開始，這一小節的最後要接得上 */
  leadsTo: MidiPitch | undefined;
  range: readonly MidiPitch[];
  center: number;
  /** 要重複的旋律；和弦也相同時，一個音都不改 */
  echo: { source: readonly MidiPitch[]; isRaised: boolean; isExact: boolean } | null;
  /** 沒有重複的小節要模仿的旋律 */
  model: readonly MidiPitch[] | null;
}

function melodyBar(
  pattern: RhythmPattern,
  { chord: chordName, plan, isLast, leadsTo, range, center, echo, model }: Place,
  before: readonly MidiPitch[],
  firstReach: number,
  { key, scale: scaleSteps, passingTones, chordToneBeats, frets, maxLeap, moveWeight = () => 1 }: MelodyOptions,
  random: Random,
): (MidiPitch | null)[] | null {
  const tonic = pitchClassOf(key);
  const inKey = (steps: readonly number[]) => steps.map((step) => (tonic + step) % 12);
  const [scale, passing, chord] = [inKey(scaleSteps), inKey(passingTones), chordTones(chordName)];
  const lastNote = pattern.findLastIndex(({ rest }) => !rest);
  const played = [...before];
  let reach = firstReach; // 由上一個音最多能走多遠
  let resolving = false; // 上一個音是經過音，這個音要走到隔壁
  const pitches: (MidiPitch | null)[] = [];
  for (const [index, { start, rest, value }] of inSequence(pattern).entries()) {
    if (rest) {
      pitches.push(null);
      continue;
    }
    const canPass: boolean = !resolving && isShortAndOffBeat(start, value) && pattern[index + 1]?.rest === false;
    const targets =
      index === lastNote && (isLast || plan.ending)
        ? endingTones(chord, tonic, isLast ? 'final' : plan.ending!)
        : chordToneBeats.includes(start)
          ? chord
          : [...scale, ...chord, ...(canPass ? passing : [])];
    const earlier = pattern[index - 1];
    const previous = played.at(-1);
    const connection = (pitch: MidiPitch) =>
      earlier && !earlier.rest && previous !== undefined
        ? moveWeight({
            from: positionOf(previous, frets)!,
            fromValue: earlier.value,
            to: positionOf(pitch, frets)!,
            start,
          })
        : 1;
    const position = played.length - before.length;
    const likeness = (pitch: MidiPitch) => 
      echo ? resemblance(pitch, position, previous, echo) : model ? imitation(pitch, position, previous, model) : 1;
    const isWithinReach = (pitch: MidiPitch) =>
      index !== lastNote || leadsTo === undefined || Math.abs(pitch - leadsTo) <= reachAfter(pattern, maxLeap);
    const weights: number[] = range.map((pitch) =>
      targets.includes(pitch % 12) && fits(pitch, played, reach) && isWithinReach(pitch)
        ? preference(pitch, played, center) *
          chordToneWeight(chord.includes(pitch % 12), start) *
          connection(pitch) *
          likeness(pitch)
        : 0,
    );
    const pitch = pickWeighted(range, weights, random);
    if (pitch === null) return null;
    played.push(pitch);
    resolving = passing.includes(pitch % 12) && !chord.includes(pitch % 12);
    reach = resolving ? 1 : reachAfter([{ value, rest }], maxLeap);
    pitches.push(pitch);
  }
  return pitches;
}

const notesIn = (pitches: readonly (MidiPitch | null)[]) => pitches.filter((pitch) => pitch !== null);

/** 比八分音符短的音之後不能跳太遠。 */
function reachAfter(pattern: RhythmPattern | undefined, maxLeap: number): number {
  const last = pattern?.findLast(({ rest }) => !rest);
  return last && durationOf(last.value) < TICKS_PER_QUARTER / 2 ? Math.min(TASTE.fastLeap, maxLeap) : maxLeap;
}

/** 重複的樂句：每一步的方向必須和原本相同，音越接近越好。 */
function resemblance(
  pitch: MidiPitch,
  position: number,
  previous: MidiPitch | undefined,
  { source, isRaised, isExact }: NonNullable<Place['echo']>,
): number {
  const original = source[position]!;
  if (isExact) return pitch === original ? 1 : 0;
  const isFirst = position === 0;
  const originalStep = isFirst ? 0 : original - source[position - 1]!;
  if (!isFirst && Math.sign(pitch - previous!) !== Math.sign(originalStep)) return 0;
  const wanted = !isRaised ? original : isFirst ? original + TASTE.raise : previous! + originalStep;
  return Math.exp(-(((pitch - wanted) / TASTE.echoLooseness) ** 2) / 2);
}

/** 模仿段落的旋律：盡量照著高低起伏走，但要配合和弦，所以不強制。 */
function imitation(pitch: MidiPitch, position: number, previous: MidiPitch | undefined, model: readonly MidiPitch[]): number {
  const original = model[position]!;
  const closeness = Math.exp(-(((pitch - original) / TASTE.contourLooseness) ** 2) / 2);
  const follows = position === 0 || Math.sign(pitch - previous!) === Math.sign(original - model[position - 1]!);
  return closeness * (follows ? 1 : TASTE.offContour);
}

/** 整段移動八度，讓平均的高度最接近把位音域的中央。 */
function nearRange(contour: readonly (readonly MidiPitch[])[], range: readonly MidiPitch[]): MidiPitch[][] {
  const pitches = contour.flat();
  const average = pitches.reduce((sum, pitch) => sum + pitch, 0) / pitches.length;
  const shift = 12 * Math.round(((range[0]! + range.at(-1)!) / 2 - average) / 12);
  return contour.map((bar) => bar.map((pitch) => pitch + shift));
}

/** 句尾可以停的音。問句不停在主音，聽起來還沒說完；全曲最後停在主音，和弦不含主音時停在和弦音。 */
function endingTones(chord: number[], tonic: number, ending: 'question' | 'answer' | 'final'): number[] {
  if (ending === 'question') return chord.filter((tone) => tone !== tonic);
  return ending === 'final' && chord.includes(tonic) ? [tonic] : chord;
}

/** 把位內旋律可用的音，由低到高。 */
const melodyRange = (frets: FretRange): MidiPitch[] =>
  Array.from({ length: 128 }, (_, pitch) => pitch).filter((pitch) =>
    positionsFor(pitch, frets).some(({ string }) => string <= TASTE.lowestString),
  );

/** 正拍之間的短音，彈完馬上接下一個音。 */
const isShortAndOffBeat = (start: Tick, value: NoteValue) =>
  start % TICKS_PER_QUARTER !== 0 && durationOf(value) < TICKS_PER_QUARTER;

/** 不超過最大跳進，也不連續四次彈同一個音。 */
function fits(pitch: MidiPitch, played: readonly MidiPitch[], maxLeap: number): boolean {
  const previous = played.at(-1);
  if (previous === undefined) return true;
  const repeated = played.length >= 3 && played.slice(-3).every((earlier) => earlier === pitch);
  return Math.abs(pitch - previous) <= maxLeap && !repeated;
}

function preference(pitch: MidiPitch, played: readonly MidiPitch[], center: number): number {
  const nearCenter = Math.exp(-(((pitch - center) / TASTE.spread) ** 2) / 2);
  const [beforePrevious, previous] = [played.at(-2), played.at(-1)];
  if (previous === undefined) return nearCenter;
  const step = pitch - previous;
  const smoothness = TASTE.intervals[Math.abs(step)] ?? TASTE.wideLeap;
  const lastStep = beforePrevious === undefined ? 0 : previous - beforePrevious;
  if (step === 0 || lastStep === 0) return nearCenter * smoothness;
  const sameDirection = Math.sign(step) === Math.sign(lastStep);
  if (Math.abs(lastStep) < TASTE.leap) {
    return nearCenter * smoothness * (sameDirection ? TASTE.flow : pitch === beforePrevious ? TASTE.zigzag : 1);
  }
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
