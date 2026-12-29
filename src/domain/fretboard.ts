/** 實際發聲的 MIDI 編號，比吉他記譜低八度（設計規劃 4.2）。 */
export type MidiPitch = number;

/** 1 是最細的高音 E 弦，6 是最粗的低音 E 弦。 */
export type StringNo = 1 | 2 | 3 | 4 | 5 | 6;

export const STRING_NUMBERS: readonly StringNo[] = [1, 2, 3, 4, 5, 6];

export interface FretPosition {
  string: StringNo;
  fret: number;
}

const OPEN_PITCHES: Record<StringNo, MidiPitch> = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };

export function pitchAt({ string, fret }: FretPosition): MidiPitch {
  return OPEN_PITCHES[string] + fret;
}

/** 頭尾都包含。 */
export interface FretRange {
  min: number;
  max: number;
}

/** 在指定的格數範圍內，能彈出這個音的所有位置，由細弦到粗弦。 */
export const positionsFor = (pitch: MidiPitch, { min, max }: FretRange): FretPosition[] =>
  STRING_NUMBERS.map((string) => ({ string, fret: pitch - OPEN_PITCHES[string] })).filter(
    ({ fret }) => fret >= min && fret <= max,
  );

/** 按法實際發出的音，由細弦到粗弦。 */
export const pitchesOf = (voicing: Voicing): MidiPitch[] =>
  STRING_NUMBERS.flatMap((string) => {
    const fret = voicing[string];
    return fret === null ? [] : [pitchAt({ string, fret })];
  });

/** 每條弦按第幾格；null 表示不彈。以弦號為鍵，避免弄錯排列順序。 */
export type Voicing = Record<StringNo, number | null>;
