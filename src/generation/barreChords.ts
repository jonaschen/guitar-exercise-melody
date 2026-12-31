import type { StringNo, Voicing } from '../domain/fretboard';
import { pitchAt, STRING_NUMBERS } from '../domain/fretboard';
import { pitchClassOf, type ChordQuality, type PitchClass } from '../domain/harmony';
import type { ChordShape } from './openChords';

/** 可以沿指板移動的手型。食指封住一格，其餘手指的位置以高於食指幾格表示。 */
interface BarreForm {
  quality: ChordQuality;
  /** 根音在哪一條弦，由食指按住 */
  rootString: StringNo;
  /** 由第 6 弦到第 1 弦；null 表示不彈 */
  offsets: readonly (number | null)[];
}

const form = (quality: ChordQuality, rootString: StringNo, ...offsets: (number | null)[]): BarreForm => ({
  quality,
  rootString,
  offsets,
});

export const BARRE_FORMS: readonly BarreForm[] = [
  form('major', 6, 0, 2, 2, 1, 0, 0),
  form('minor', 6, 0, 2, 2, 0, 0, 0),
  form('dominant7', 6, 0, 2, 0, 1, 0, 0),
  form('minor7', 6, 0, 2, 0, 0, 0, 0),
  form('major7', 6, 0, 2, 1, 1, 0, 0),
  form('major', 5, null, 0, 2, 2, 2, 0),
  form('minor', 5, null, 0, 2, 2, 1, 0),
  form('dominant7', 5, null, 0, 2, 0, 2, 0),
  form('minor7', 5, null, 0, 2, 0, 1, 0),
  form('major7', 5, null, 0, 2, 1, 2, 0),
];

/** 食指封住指定的格時，得到的和弦。 */
export function moveTo({ quality, rootString, offsets }: BarreForm, fret: number) {
  const lowToHigh = [...STRING_NUMBERS].reverse();
  const voicing = Object.fromEntries(
    lowToHigh.map((string, index) => {
      const offset = offsets[index]!;
      return [string, offset === null ? null : fret + offset];
    }),
  ) as Voicing;
  const root: PitchClass = pitchAt({ string: rootString, fret }) % 12;
  return { quality, voicing, root };
}

const FRETS = Array.from({ length: 12 }, (_, index) => index + 1);
const ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'].flatMap((letter) => ['b', '', '#'].map((sign) => letter + sign));
const QUALITIES = [...new Set(BARRE_FORMS.map(({ quality }) => quality))];

/** 由琴頭往下找，用最先遇到的手型。 */
const nearestTheNut = FRETS.flatMap((fret) => BARRE_FORMS.map((barre) => moveTo(barre, fret)));

/** 每個根音與和弦種類各一個封閉按法，食指在第 1 到 7 格。 */
export const BARRE_CHORDS: readonly ChordShape[] = ROOTS.flatMap((root) =>
  QUALITIES.map((quality) => ({
    chord: { root, quality },
    voicing: nearestTheNut.find((moved) => moved.quality === quality && moved.root === pitchClassOf(root))!.voicing,
  })),
);
