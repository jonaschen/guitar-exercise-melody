import type { DegreeChord, GenreProfile } from '../genreProfile';

const I: DegreeChord = { degree: 1, quality: 'major' };
const IV: DegreeChord = { degree: 4, quality: 'major' };
const V: DegreeChord = { degree: 5, quality: 'major' };
const vi: DegreeChord = { degree: 6, quality: 'minor' };

export const pop: GenreProfile = {
  progressions: [
    [I, V, vi, IV],
    [I, IV, V, I],
  ],
};
