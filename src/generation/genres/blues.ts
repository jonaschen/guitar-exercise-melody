import type { NoteValue } from '../../domain/time';
import type { DegreeChord, GenreProfile, RhythmStep } from '../genreProfile';

/** 藍調的 I、IV、V 都是屬七和弦。 */
const I: DegreeChord = { degree: 1, quality: 'dominant7' };
const IV: DegreeChord = { degree: 4, quality: 'dominant7' };
const V: DegreeChord = { degree: 5, quality: 'dominant7' };

const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });
const [half, quarter, eighth] = [plain(2), plain(4), plain(8)];

const note = (value: NoteValue): RhythmStep => ({ value, rest: false });
const rest = (value: NoteValue): RhythmStep => ({ value, rest: true });
const [h, q, e] = [note(half), note(quarter), note(eighth)];
const [hr, qr] = [rest(half), rest(quarter)];

export const blues: GenreProfile = {
  barCounts: [12],
  progressions: [[I, I, I, I, IV, IV, I, I, V, IV, I, V]],
  /** 藍調音階中不需升降的三個音；降三、降五、降七由 US-13 加入 */
  scaleDegrees: [1, 4, 5],
  rhythms: {
    // 一句唱、一句留白，所以休止比流行多
    phrase: [
      [e, e, q, e, e, q],
      [e, e, e, e, q, qr],
      [q, e, e, q, qr],
      [q, e, e, h],
      [q, q, e, e, q],
      [e, e, q, h],
      [qr, e, e, q, q],
    ],
    ending: [[h, hr], [q, q, hr], [e, e, q, hr], [q, e, e, h]],
  },
  strum: [quarter, quarter, quarter, quarter],
  drums: [
    { piece: 'kick', value: quarter },
    { piece: 'snare', value: quarter },
    { piece: 'kick', value: quarter },
    { piece: 'snare', value: quarter },
  ],
};
