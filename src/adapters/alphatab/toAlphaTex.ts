import type { Bar, ChordEvent, DrumEvent, DrumPiece, Exercise, MelodyEvent, Slur } from '../../domain/exercise';
import { STRING_NUMBERS, type Voicing } from '../../domain/fretboard';
import { isFlatFifth, parseChord } from '../../domain/harmony';
import type { NoteValue } from '../../domain/time';

/** 音軌在樂譜中的順序。 */
export const TRACK = { melody: 0, chords: 1, drums: 2 } as const;

const GUITAR = 'instrument acousticguitarsteel';
const TUNING = '\\tuning (E4 B3 G3 D3 A2 E2)';
const DRUM_ARTICULATIONS: Record<DrumPiece, string> = {
  kick: 'KickHit',
  snare: 'SnareHit',
  ride: 'RideMiddle',
  hihat: 'PedalHiHatHit',
};

export function toAlphaTex(exercise: Exercise): string {
  const { key, tempo } = exercise.request;
  const { bars, feel } = exercise;
  return [
    `\\tempo ${tempo}`,
    `\\track "旋律" { ${GUITAR} }`,
    '\\staff {score tabs}',
    TUNING,
    `\\ks ${key}`,
    '\\ts (4 4)',
    // 只標示在譜上；實際的長短由播放計畫決定
    ...(feel === 'swing' ? ['\\tf t8'] : []),
    ...barLines(bars, (bar) => bar.melody.map((event) => melodyBeat(event, [...spelling(event, bar, key), ...slur(event)]))),
    `\\track "和弦" { ${GUITAR} }`,
    '\\staff {tabs}',
    TUNING,
    ...chordDefinitions(bars),
    `\\ks ${key}`,
    ...chordLines(bars),
    '\\track "鼓" { instrument percussion }',
    '\\articulation defaults',
    ...barLines(bars, (bar) => bar.drums.map(drumBeat)),
  ].join('\n');
}

const drumBeat = ({ pieces, value }: DrumEvent) =>
  beat(`(${pieces.map((piece) => DRUM_ARTICULATIONS[piece]).join(' ')})`, value);

const barLines = (bars: Bar[], beatsOf: (bar: Bar) => string[]) =>
  bars.map((bar) => `${beatsOf(bar).join(' ')} |`);

function beat(content: string, value: NoteValue, extraEffects: string[] = []): string {
  const effects = [...(value.dotted ? ['d'] : []), ...(value.triplet ? ['tu 3'] : []), ...extraEffects];
  return `${content}.${value.base}${effects.length > 0 ? ` {${effects.join(' ')}}` : ''}`;
}

function melodyBeat(event: MelodyEvent, effects: string[]): string {
  if (event.kind === 'rest') return beat('r', event.value);
  const { fret, string } = event.position;
  return beat(`${fret}.${string}${effects.length > 0 ? `{${effects.join(' ')}}` : ''}`, event.value);
}

/** 槌音與勾音用同一種寫法，AlphaTab 依音高標出 H 或 P。sl 是連滑，後一個音不重新撥。 */
const SLUR_EFFECTS: Record<Slur, string> = { hammerOn: 'h', pullOff: 'h', slide: 'sl' };
const slur = (event: MelodyEvent): string[] =>
  event.kind === 'note' && event.slur ? [SLUR_EFFECTS[event.slur]] : [];

/** AlphaTab 依調號決定升降記號，會把藍調的 b5 記成升四音，所以指定用降記號。 */
function spelling(event: MelodyEvent, { chords }: Bar, key: string): string[] {
  if (event.kind === 'rest') return [];
  if (event.spelling) return [event.spelling === 'flat' ? 'acc b' : 'acc #'];
  const chord = chords.findLast(({ start }) => start <= event.start) ?? chords[0]!;
  return isFlatFifth(event.pitch, key, parseChord(chord.symbol)) ? ['acc b'] : [];
}

/** `\chord` 由第 1 弦寫到第 6 弦，和一般和弦譜的寫法相反。 */
function chordDefinitions(bars: Bar[]): string[] {
  const definitions = bars
    .flatMap((bar) => bar.chords)
    .map(({ symbol, voicing }) => {
      const frets = STRING_NUMBERS.map((string) => voicing[string] ?? 'x').join(' ');
      return `\\chord ("${symbol}" ${frets})${diagram(voicing)}`;
    });
  return [...new Set(definitions)];
}

/**
 * 封閉按法的和弦圖由食指封住的那一格開始畫，並在左邊標出是第幾格，同一種手型在任何位置看起來都相同。
 * AlphaTab 只畫 5 格，而且由中間開始畫時，上方的數字也改由那一格算起，所以不能只在放不下時才這樣做。
 */
function diagram(voicing: Voicing): string {
  const frets = STRING_NUMBERS.map((string) => voicing[string]).filter((fret) => fret !== null);
  const lowest = Math.min(...frets);
  return lowest === 0 ? '' : ` {firstfret ${lowest} barre ${lowest}}`;
}

/** 和弦名稱只標在轉換處。 */
function chordLines(bars: Bar[]): string[] {
  let current: string | null = null;
  return barLines(bars, (bar) =>
    bar.chords.map((chord) => {
      const changed = chord.symbol !== current;
      current = chord.symbol;
      return chordBeat(chord, changed);
    }),
  );
}

/** 分解和弦的每個音都讓它延續，不在換下一條弦時切斷。 */
function chordBeat({ symbol, value, voicing, strings = STRING_NUMBERS }: ChordEvent, showSymbol: boolean): string {
  const isPlucked = strings !== STRING_NUMBERS;
  const notes = strings.flatMap((string) => {
    const fret = voicing[string];
    return fret === null ? [] : [`${fret}.${string}${isPlucked ? '{lr}' : ''}`];
  });
  return beat(`(${notes.join(' ')})`, value, showSymbol ? [`ch "${symbol}"`] : []);
}
