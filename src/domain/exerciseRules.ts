import { POSITION_FRETS, type Bar, type ChordEvent, type Exercise, type MelodyEvent } from './exercise';
import { pitchAt, pitchesOf, type FretRange } from './fretboard';
import { chordTones, parseChord } from './harmony';
import { BAR_TICKS, durationOf, type NoteValue, type Tick } from './time';

/** 左手不換把位時，按弦的格數差上限（空弦不計）。 */
const MAX_FRET_SPAN = 3;

/** 任何曲子都要符合的不變條件（設計規劃 4.3）。回傳所有問題的說明；沒有問題時為空陣列。 */
export function findViolations({ bars, request }: Exercise): string[] {
  const frets = POSITION_FRETS[request.position];
  return bars.flatMap((bar, index) => barViolations(bar, frets).map((problem) => `第 ${index + 1} 小節：${problem}`));
}

const barViolations = ({ melody, chords }: Bar, frets: FretRange): string[] => [
  ...(fillsBar(melody) ? [] : ['旋律沒有剛好填滿小節']),
  ...(fillsBar(chords) ? [] : ['和弦沒有剛好填滿小節']),
  ...melodyViolations(melody, frets),
  ...chords.filter((chord) => !matchesSymbol(chord)).map(({ symbol }) => `按法與和弦名稱 ${symbol} 不符`),
];

function fillsBar(events: { start: Tick; value: NoteValue }[]): boolean {
  let end = 0;
  for (const { start, value } of events) {
    if (start !== end) return false;
    end += durationOf(value);
  }
  return end === BAR_TICKS;
}

function melodyViolations(melody: MelodyEvent[], { min, max }: FretRange): string[] {
  const notes = melody.filter((event) => event.kind === 'note');
  const pressed = notes.map(({ position }) => position.fret).filter((fret) => fret > 0);
  return [
    ...(notes.every(({ position, pitch }) => pitchAt(position) === pitch) ? [] : ['旋律的弦格與音高不符']),
    ...(notes.every(({ position }) => position.fret >= min && position.fret <= max) ? [] : ['旋律超出把位']),
    ...(pressed.length === 0 || Math.max(...pressed) - Math.min(...pressed) <= MAX_FRET_SPAN
      ? []
      : ['旋律的按弦格數差太大']),
  ];
}

function matchesSymbol({ symbol, voicing }: ChordEvent): boolean {
  const tones = chordTones(parseChord(symbol));
  const pitches = pitchesOf(voicing);
  const sounding = pitches.map((pitch) => pitch % 12);
  return (
    tones.every((tone) => sounding.includes(tone)) &&
    sounding.every((tone) => tones.includes(tone)) &&
    Math.min(...pitches) % 12 === tones[0]
  );
}
