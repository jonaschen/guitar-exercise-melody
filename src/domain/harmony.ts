/** 不分八度的音，C 為 0，往上每半音加 1，範圍 0–11。 */
export type PitchClass = number;

export type ChordQuality = 'major' | 'minor' | 'dominant7' | 'minor7' | 'major7' | 'add9';

export interface Chord {
  /** 音名，例如 `F#`、`Bb` */
  root: string;
  quality: ChordQuality;
}

export type ScaleDegree = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** 以大調音階的第幾級表示和弦，與調無關。 */
export interface DegreeChord {
  degree: ScaleDegree;
  quality: ChordQuality;
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PITCHES = [0, 2, 4, 5, 7, 9, 11];
const ACCIDENTALS: Record<string, number> = { '': 0, '#': 1, b: -1 };
const MAJOR_SCALE_STEPS = [0, 2, 4, 5, 7, 9, 11];
const CHORDS: Record<ChordQuality, { suffix: string; intervals: number[] }> = {
  major: { suffix: '', intervals: [0, 4, 7] },
  minor: { suffix: 'm', intervals: [0, 3, 7] },
  dominant7: { suffix: '7', intervals: [0, 4, 7, 10] },
  minor7: { suffix: 'm7', intervals: [0, 3, 7, 10] },
  major7: { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  add9: { suffix: 'add9', intervals: [0, 4, 7, 2] },
};

export const CHORD_QUALITIES = Object.keys(CHORDS) as ChordQuality[];

const wrap = (semitones: number): PitchClass => ((semitones % 12) + 12) % 12;

export function pitchClassOf(noteName: string): PitchClass {
  const letter = LETTER_PITCHES[LETTERS.indexOf(noteName.charAt(0))];
  const accidental = ACCIDENTALS[noteName.slice(1)];
  if (letter === undefined || accidental === undefined) throw new RangeError(`不是音名：${noteName}`);
  return wrap(letter + accidental);
}

/** 大調的七個音名。每個字母各用一次，所以 G 調的第七音是 F#，不是 Gb。 */
export function majorScale(key: string): string[] {
  const tonic = pitchClassOf(key);
  const firstLetter = LETTERS.indexOf(key.charAt(0));
  return MAJOR_SCALE_STEPS.map((step, index) => {
    const letter = LETTERS[(firstLetter + index) % LETTERS.length]!;
    const target = wrap(tonic + step);
    const accidental = Object.keys(ACCIDENTALS).find((sign) => pitchClassOf(letter + sign) === target);
    if (accidental === undefined) throw new RangeError(`不支援的調：${key}`);
    return letter + accidental;
  });
}

export const chordSymbol = ({ root, quality }: Chord): string => root + CHORDS[quality].suffix;

/** 由和弦名稱還原，是 chordSymbol 的反向。 */
export function parseChord(symbol: string): Chord {
  const [, root, suffix] = /^([A-G][#b]?)(.*)$/.exec(symbol) ?? [];
  const quality = (Object.keys(CHORDS) as ChordQuality[]).find((name) => CHORDS[name].suffix === suffix);
  if (root === undefined || quality === undefined) throw new RangeError(`不認得的和弦：${symbol}`);
  return { root, quality };
}

const FLAT_FIFTH = 6;

/** 這個音在此時是不是藍調的 b5：比主音高 6 個半音，又不是當下和弦的組成音（那時是升四音）。 */
export const isFlatFifth = (pitch: number, key: string, chord: Chord): boolean =>
  wrap(pitch - pitchClassOf(key)) === FLAT_FIFTH && !chordTones(chord).includes(wrap(pitch));

/** 和弦的組成音，由根音開始。 */
export const chordTones = ({ root, quality }: Chord): PitchClass[] =>
  CHORDS[quality].intervals.map((interval) => wrap(pitchClassOf(root) + interval));
