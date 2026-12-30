import type { NoteValue } from '../../domain/time';
import type { DegreeChord, GenreProfile, RhythmStep } from '../genreProfile';

const I: DegreeChord = { degree: 1, quality: 'major' };
const IV: DegreeChord = { degree: 4, quality: 'major' };
const V: DegreeChord = { degree: 5, quality: 'major' };
const vi: DegreeChord = { degree: 6, quality: 'minor' };

const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });
const [half, quarter, eighth] = [plain(2), plain(4), plain(8)];

const note = (value: NoteValue): RhythmStep => ({ value, rest: false });
const [h, q, e] = [note(half), note(quarter), note(eighth)];
const w = note(plain(1));
const qr: RhythmStep = { value: quarter, rest: true };

export const pop: GenreProfile = {
  feel: 'straight',
  barCounts: [4, 8],
  progressions: [
    [I, V, vi, IV],
    [I, IV, V, I],
  ],
  scale: [0, 2, 4, 7, 9], // 大調五聲
  passingTones: [],
  chordToneBeats: [0],
  rhythms: {
    phrase: [
      [q, q, q, q],
      [q, q, e, e, q],
      [e, e, q, q, q],
      [e, e, q, e, e, q],
      [q, e, e, q, q],
      [q, e, e, h],
      [h, q, q],
      [h, e, e, q],
      [q, q, q, qr],
      [e, e, e, e, q, qr],
    ],
    ending: [[h, h], [w], [q, q, h], [e, e, q, h], [q, e, e, h]],
  },
  strum: [half, half],
  drums: [
    { pieces: ['kick'], value: quarter },
    { pieces: ['snare'], value: quarter },
    { pieces: ['kick'], value: quarter },
    { pieces: ['snare'], value: quarter },
  ],
};
