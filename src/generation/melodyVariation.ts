import type { Exercise, ExerciseRequest, PhraseReference } from '../domain/exercise';
import { barsOf, semitonesOf, type PhraseNote, type PhrasePitch } from '../domain/phrase';
import { pick, type Random } from '../domain/random';
import { durationOf, inSequence, TICKS_PER_QUARTER, type NoteValue } from '../domain/time';
import { majorScale, type DegreeChord, type ScaleDegree } from '../domain/harmony';
import { accompany } from './backing';
import { shapesFor } from './baseHarmony';
import { harmonyFor } from './chordGoals';
import type { GenreProfile } from './genreProfile';
import { articulated, GENERATOR_VERSION, toMelody } from './melodyEvents';
import { MELODY_GOALS } from './melodyGoals';
import { foldedPlacement, placements, type Placement } from './neck';
import type { ChordShape } from './openChords';
import { harmonize, spelled } from './phraseExercise';
import { feelFor, rhythmOf, tonicOf } from './phraseReference';

const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });
const [quarter, eighth] = [plain(4), plain(8)];

/** 每小節最多加花幾次、每個可以加花的地方有多少機會。 */
const EMBELLISH = { most: 2, chance: 0.6 };

/**
 * 保留段落原本的旋律，依長度重複、依程度改變難度：
 * 初階把細碎與切分的節奏化簡；中階照原本，但大部分小節都簡單時，在簡單的小節加花，才和初階有差別。重複的段落都加花，聽起來才不單調。
 */
export function composeVariation(
  request: ExerciseRequest & { reference: PhraseReference },
  genre: GenreProfile,
  random: Random,
): Exercise | null {
  const { key, barCount, level, reference } = request;
  const written = barsOf(reference.notes);
  const bars = level === 'beginner' ? written.map(simplify) : written;
  const isSimple = written.map((bar) => JSON.stringify(simplify(bar)) === JSON.stringify(bar));
  const needsMore = level !== 'beginner' && isSimple.filter(Boolean).length > written.length / 2;
  const tonic = tonicOf(key);
  const toLine = (notes: readonly (readonly PhraseNote[])[]) =>
    notes.map((bar) => bar.map(({ pitch }) => pitch && tonic + semitonesOf(pitch)));
  const chords = reference.chords ?? toDegrees(harmonize(written, toLine(written), genre, request), key);
  if (!chords) return null;

  const simple = repeated(bars, chords, barCount);
  const { bridge } = harmonyFor(genre, request);
  const plans = barCount === WITH_BRIDGE && SECTION % bars.length === 0 && bridge ? [insertBridge(simple, bridge), simple] : [simple];
  const songOf = (plan: readonly VariedBar[], isEmbellished: boolean) =>
    plan.map(({ notes, source }, bar) => {
      const isVaried = isEmbellished && (bar >= bars.length || (needsMore && isSimple[source]!));
      const next = plan[bar + 1]?.notes[0]?.pitch ?? null;
      return isVaried && bar < barCount - 1 ? embellish(notes, next, random) : notes;
    });
  const finish = (plan: readonly VariedBar[], song: PhraseNote[][], place: Placement) =>
    perform(request, genre, random, song, place, shapesFor(plan.map(({ chord }) => chord), request));
  // B 段或加花讓音域變寬而彈不到時，依序改成不換段、不加花
  for (const plan of plans) {
    const song = songOf(plan, true);
    const [place] = placements(toLine(song), request.position);
    if (place) return finish(plan, song, place);
  }
  // 段落本身的音域太寬：每小節各自移動八度
  for (const isEmbellished of [true, false]) {
    const song = songOf(simple, isEmbellished);
    const place = foldedPlacement(toLine(song), request.position);
    if (place) return finish(simple, song, place);
  }
  return null;
}

/** 把排好的音、把位與和弦變成曲子。 */
function perform(
  request: ExerciseRequest, genre: GenreProfile, random: Random, song: PhraseNote[][], place: Placement, chords: ChordShape[],
): Exercise {
  const upcoming = place.fingering.values();
  const play = articulated(MELODY_GOALS[request.melodyGoal].articulate, random);
  return {
    request: { ...request, position: place.position },
    generatorVersion: GENERATOR_VERSION,
    feel: feelFor(genre.feel, song.flat().map(({ value }) => value)),
    bars: accompany(chords, genre, request.accompaniment).map((played, bar) => ({
      melody: play(
        toMelody(rhythmOf(song[bar]!), place.pitches[bar]!, upcoming).map((event, index) => spelled(event, song[bar]![index]!)),
      ),
      ...played,
    })),
  };
}

/** 每段幾小節、幾小節的曲子才換段。 */
const SECTION = 8;
const WITH_BRIDGE = 4 * SECTION;
/** B 段每小節取自主題的哪一小節：動機連續出現，第 4、8 小節用句尾。 */
const BRIDGE_SOURCES = [0, 1, 0, 3, 4, 5, 4, 3];

/** 一小節取自段落的哪一小節、有哪些音與和弦。 */
interface VariedBar {
  source: number;
  notes: PhraseNote[];
  chord: DegreeChord;
}

/** 依序重複段落。一定用原本的最後一小節收尾，長度不是整數倍時也聽得出結束。 */
function repeated(bars: readonly PhraseNote[][], chords: readonly DegreeChord[], barCount: number): VariedBar[] {
  return Array.from({ length: barCount }, (_, bar) => {
    const source = bar === barCount - 1 ? bars.length - 1 : bar % bars.length;
    return { source, notes: bars[source]!, chord: chords[source]! };
  });
}

/**
 * A A B A 的 B 段：用主題的動機做模進，隨新的和弦整小節上下移動。
 * 在音階上移動的級數和和弦相同，所以原本的和弦音移動後仍是和弦音。
 */
function insertBridge(plan: readonly VariedBar[], progression: readonly DegreeChord[]): VariedBar[] {
  const steps = plan.flatMap(({ notes }) => stepsOf(notes));
  const [lowest, highest] = [Math.min(...steps), Math.max(...steps)];
  const result = [...plan];
  for (const [index, place] of BRIDGE_SOURCES.entries()) {
    const from = plan[place]!;
    const chord = progression[index % progression.length]!;
    const up = (chord.degree - from.chord.degree + 7) % 7;
    const previous = stepsOf(result[2 * SECTION + index - 1]!.notes).at(-1);
    const range = stepsOf(from.notes);
    /** 先求不超出主題的音域，再求和前一個音接得近 */
    const cost = (move: number) => {
      const outside = range.reduce((sum, step) => sum + Math.max(0, lowest - step - move, step + move - highest), 0);
      return outside * 10 + Math.abs((range[0] ?? 0) + move - (previous ?? range[0] ?? 0));
    };
    const move = cost(up - 7) < cost(up) ? up - 7 : up;
    result[2 * SECTION + index] = { source: from.source, notes: move === 0 ? from.notes : shifted(from.notes, move), chord };
  }
  return result;
}

const stepsOf = (notes: readonly PhraseNote[]) => notes.flatMap(({ pitch }) => (pitch ? [stepOf(pitch)] : []));
const shifted = (notes: readonly PhraseNote[], move: number): PhraseNote[] =>
  notes.map(({ value, pitch }) => ({ value, pitch: pitch && toPitch(stepOf(pitch) + move) }));

const toDegrees = (shapes: readonly ChordShape[] | null, key: string): DegreeChord[] | null =>
  shapes?.map(({ chord: { root, quality } }) => ({ degree: (majorScale(key).indexOf(root) + 1) as ScaleDegree, quality })) ?? null;

const isPlain = ({ value }: PhraseNote, base: NoteValue['base']) =>
  value.base === base && !value.dotted && !value.triplet;
const lengthOf = (notes: readonly PhraseNote[]) => notes.reduce((sum, { value }) => sum + durationOf(value), 0);

/** 幾拍的音用哪個時值。 */
const BEATS: readonly NoteValue[] = [quarter, plain(2), { ...plain(2), dotted: true }, plain(1)];

/** 化簡成初階的節奏：一拍內只有四分或兩個八分，其餘的音都從正拍開始，不切分。 */
export function simplify(bar: readonly PhraseNote[]): PhraseNote[] {
  const simple: PhraseNote[] = [];
  let group: PhraseNote[] = [];
  for (const note of bar) {
    group.push(note);
    if (lengthOf(group) % TICKS_PER_QUARTER !== 0) continue; // 還沒回到正拍
    const isEighths = group.length === 2 && group.every((each) => isPlain(each, 8));
    simple.push(...(group.length === 1 || isEighths ? group : onBeats(group)));
    group = [];
  }
  return simple;
}

/** 每拍只留一個音，就是在這一拍中最先開始的；沒有音開始的拍，由前一個音延長。 */
function onBeats(notes: readonly PhraseNote[]): PhraseNote[] {
  const timed = inSequence(notes);
  const held: { pitch: PhrasePitch | null; beats: number }[] = [];
  for (let beat = 0; beat * TICKS_PER_QUARTER < lengthOf(notes); beat++) {
    const started = timed.filter(({ start }) => Math.floor(start / TICKS_PER_QUARTER) === beat);
    if (started.length === 0) held.at(-1)!.beats++;
    else held.push({ pitch: started.find(({ pitch }) => pitch)?.pitch ?? null, beats: 1 });
  }
  return held.map(({ pitch, beats }) => ({ value: BEATS[beats - 1]!, pitch }));
}

/** 音階上的位置，中間的 1 是 0。 */
const stepOf = ({ degree, octave }: PhrasePitch) => degree - 1 + 7 * octave;
const toPitch = (step: number): PhrasePitch => ({
  degree: ((((step % 7) + 7) % 7) + 1) as PhrasePitch['degree'],
  alter: 0,
  octave: Math.floor(step / 7) as PhrasePitch['octave'],
});

/** 把幾個四分音符分成兩個八分：原本的音仍在正拍，後面加一個走向下一個音的音。 */
function embellish(bar: readonly PhraseNote[], nextBar: PhrasePitch | null, random: Random): PhraseNote[] {
  const places = bar.flatMap((note, index) => {
    const next = index + 1 < bar.length ? bar[index + 1]!.pitch : nextBar;
    const added = isPlain(note, 4) && note.pitch && next ? between(note.pitch, next) : null;
    return added ? [{ index, added }] : [];
  });
  const chosen = new Map<number, PhrasePitch>();
  while (places.length > 0 && chosen.size < EMBELLISH.most) {
    const place = pick(places, random);
    places.splice(places.indexOf(place), 1);
    if (random() < EMBELLISH.chance) chosen.set(place.index, place.added);
  }
  return inSequence(bar).flatMap(({ value, pitch }, index) => {
    const added = chosen.get(index);
    return added ? [{ value: eighth, pitch }, { value: eighth, pitch: added }] : [{ value, pitch }];
  });
}

/** 兩音之間加什麼：相同時加上方的鄰音，相差三度以上時由隔壁的音走過去；已經是級進就不加。 */
function between(from: PhrasePitch, to: PhrasePitch): PhrasePitch | null {
  if (from.alter !== 0 || to.alter !== 0) return null;
  const distance = stepOf(to) - stepOf(from);
  if (Math.abs(distance) === 1) return null;
  const step = distance === 0 ? stepOf(from) + 1 : stepOf(to) - Math.sign(distance);
  return step >= -7 && step < 14 ? toPitch(step) : null;
}
