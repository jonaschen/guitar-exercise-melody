import type { ChordColor, ChordVoicing } from '../domain/exercise';
import { chordSymbol, majorScale, type ChordQuality, type DegreeChord } from '../domain/harmony';
import { BARRE_CHORDS } from './barreChords';
import { withSeventh } from './chordGoals';
import { toChord } from './harmonyGenerator';
import { OPEN_CHORDS, type ChordShape } from './openChords';

const TRIADS: Record<ChordQuality, ChordQuality> = {
  major: 'major', minor: 'minor', dominant7: 'major', minor7: 'minor', major7: 'major', add9: 'major',
};

/** 段落指定的和弦。選三和弦時簡化，選七和弦時加七音，其餘照原本寫的。 */
export function shapesFor(
  chords: readonly DegreeChord[],
  { key, chordColor, chordVoicing }: { key: string; chordColor: ChordColor; chordVoicing: ChordVoicing },
): ChordShape[] {
  const scale = majorScale(key);
  return chords.map((written) => {
    const triad: DegreeChord = { degree: written.degree, quality: TRIADS[written.quality] };
    // 藍調的 I7、IV7 與副屬和弦的屬七和弦是刻意寫的，不換成大七
    const seventh = written.quality === 'dominant7' ? written : withSeventh(triad);
    const wanted = { triad, seventh, added: written }[chordColor];
    // 沒有開放按法時先換成相近的和弦，例如 F 改 Fmaj7，都沒有才用封閉
    const similar = [wanted, triad, seventh].map((chord) => chordSymbol(toChord(chord, scale)));
    const find = (shapes: readonly ChordShape[]) =>
      similar.flatMap((symbol) => shapes.find(({ chord }) => chordSymbol(chord) === symbol) ?? [])[0];
    return (chordVoicing === 'open' ? find(OPEN_CHORDS) : undefined) ?? find(BARRE_CHORDS)!;
  });
}
