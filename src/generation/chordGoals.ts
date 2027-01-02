import type { ChordColor, ChordVoicing } from '../domain/exercise';
import { BARRE_CHORDS } from './barreChords';
import type { DegreeChord, GenreProfile, Progression } from './genreProfile';
import { OPEN_CHORDS, type ChordShape } from './openChords';

/** 和弦方面的練習目標（設計規劃 5.3）。 */
export interface ChordGoals {
  chordVoicing: ChordVoicing;
  chordColor: ChordColor;
}

const SHAPES: Record<ChordVoicing, readonly ChordShape[]> = { open: OPEN_CHORDS, barre: BARRE_CHORDS };

/** 依練習目標決定可用的和弦進行與按法。 */
export function harmonyFor(
  { progressions, bridge }: Pick<GenreProfile, 'progressions' | 'bridge'>,
  { chordVoicing, chordColor }: ChordGoals,
): { progressions: Progression[]; bridge: Progression | undefined; shapes: readonly ChordShape[] } {
  return { progressions: progressions.map((chords) => chords.map(COLORS[chordColor])), bridge: bridge?.map(COLORS[chordColor]), shapes: SHAPES[chordVoicing] };
}

/**
 * 加九和弦：第一、四級加九度，小三和弦加七度；第五級維持三和弦，回到第一級才有力。
 * 已經是七和弦的不變。
 */
function withAdded({ degree, quality }: DegreeChord): DegreeChord {
  if (quality === 'minor') return { degree, quality: 'minor7' };
  return { degree, quality: quality === 'major' && degree !== 5 ? 'add9' : quality };
}

/** 三和弦加上調內的七音：第五級是屬七和弦，其餘的大三和弦是大七和弦。已經是七和弦的不變。 */
export function withSeventh({ degree, quality }: DegreeChord): DegreeChord {
  if (quality === 'minor') return { degree, quality: 'minor7' };
  if (quality === 'major') return { degree, quality: degree === 5 ? 'dominant7' : 'major7' };
  return { degree, quality };
}

const COLORS: Record<ChordColor, (chord: DegreeChord) => DegreeChord> = {
  triad: (chord) => chord,
  seventh: withSeventh,
  added: withAdded,
};
