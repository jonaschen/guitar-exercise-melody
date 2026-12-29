import type { Bar, ChordEvent, DrumPiece, Exercise, MelodyEvent } from '../../domain/exercise';
import { STRING_NUMBERS } from '../../domain/fretboard';
import type { NoteValue } from '../../domain/time';

/** 音軌在樂譜中的順序。 */
export const TRACK = { melody: 0, chords: 1, drums: 2 } as const;

const GUITAR = 'instrument acousticguitarsteel';
const TUNING = '\\tuning (E4 B3 G3 D3 A2 E2)';
const DRUM_ARTICULATIONS: Record<DrumPiece, string> = { kick: 'KickHit', snare: 'SnareHit' };

export function toAlphaTex(exercise: Exercise): string {
  const { key, tempo } = exercise.request;
  const { bars } = exercise;
  return [
    `\\tempo ${tempo}`,
    `\\track "Melody" { ${GUITAR} }`,
    '\\staff {score tabs}',
    TUNING,
    `\\ks ${key}`,
    '\\ts (4 4)',
    ...barLines(bars, (bar) => bar.melody.map(melodyBeat)),
    `\\track "Chords" { ${GUITAR} }`,
    '\\staff {tabs}',
    TUNING,
    ...chordDefinitions(bars),
    `\\ks ${key}`,
    ...chordLines(bars),
    '\\track "Drums" { instrument percussion }',
    '\\articulation defaults',
    ...barLines(bars, (bar) => bar.drums.map(({ piece, value }) => beat(DRUM_ARTICULATIONS[piece], value))),
  ].join('\n');
}

const barLines = (bars: Bar[], beatsOf: (bar: Bar) => string[]) =>
  bars.map((bar) => `${beatsOf(bar).join(' ')} |`);

function beat(content: string, value: NoteValue, extraEffects: string[] = []): string {
  const effects = [...(value.dotted ? ['d'] : []), ...(value.triplet ? ['tu 3'] : []), ...extraEffects];
  return `${content}.${value.base}${effects.length > 0 ? ` {${effects.join(' ')}}` : ''}`;
}

const melodyBeat = (event: MelodyEvent) =>
  beat(event.kind === 'note' ? `${event.position.fret}.${event.position.string}` : 'r', event.value);

/** `\chord` 由第 1 弦寫到第 6 弦，和一般和弦譜的寫法相反。 */
function chordDefinitions(bars: Bar[]): string[] {
  const definitions = bars
    .flatMap((bar) => bar.chords)
    .map(({ symbol, voicing }) => {
      const frets = STRING_NUMBERS.map((string) => voicing[string] ?? 'x').join(' ');
      return `\\chord ("${symbol}" ${frets})`;
    });
  return [...new Set(definitions)];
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

function chordBeat({ symbol, value, voicing }: ChordEvent, showSymbol: boolean): string {
  const notes = STRING_NUMBERS.flatMap((string) => {
    const fret = voicing[string];
    return fret === null ? [] : [`${fret}.${string}`];
  });
  return beat(`(${notes.join(' ')})`, value, showSymbol ? [`ch "${symbol}"`] : []);
}
