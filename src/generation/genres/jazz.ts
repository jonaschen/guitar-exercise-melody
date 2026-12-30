import { TICKS_PER_QUARTER, type NoteValue } from '../../domain/time';
import type { DegreeChord, GenreProfile, RhythmStep } from '../genreProfile';

const ii: DegreeChord = { degree: 2, quality: 'minor7' };
const V: DegreeChord = { degree: 5, quality: 'dominant7' };
const I: DegreeChord = { degree: 1, quality: 'major7' };

const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });
const [half, quarter, eighth] = [plain(2), plain(4), plain(8)];

const note = (value: NoteValue): RhythmStep => ({ value, rest: false });
const rest = (value: NoteValue): RhythmStep => ({ value, rest: true });
const [h, q, e] = [note(half), note(quarter), note(eighth)];
const [hr, qr] = [rest(half), rest(quarter)];

export const jazz: GenreProfile = {
  feel: 'swing',
  barCounts: [4, 8],
  progressions: [[ii, V, I, I]],
  scale: [0, 2, 4, 5, 7, 9, 11], // 大調音階
  passingTones: [],
  chordToneBeats: [0, 2 * TICKS_PER_QUARTER], // 第 1、3 拍踩在和弦音上，旋律才聽得出和弦在換
  rhythms: {
    // 以連續的八分音符為主
    phrase: [
      [e, e, e, e, q, q],
      [q, e, e, e, e, q],
      [e, e, q, e, e, q],
      [q, e, e, q, e, e],
      [e, e, e, e, h],
      [e, e, e, e, q, qr],
      [qr, e, e, e, e, q],
      [h, e, e, q],
    ],
    ending: [[h, hr], [q, q, hr], [e, e, q, h], [q, e, e, h]],
  },
  // 每拍刷一下，是搖擺樂團節奏吉他的基本伴奏
  strum: [quarter, quarter, quarter, quarter],
  // 搖擺鈸敲「1、2 &、3、4 &」，左腳在 2、4 踩鈸
  drums: [
    { pieces: ['ride'], value: quarter },
    { pieces: ['ride', 'hihat'], value: eighth },
    { pieces: ['ride'], value: eighth },
    { pieces: ['ride'], value: quarter },
    { pieces: ['ride', 'hihat'], value: eighth },
    { pieces: ['ride'], value: eighth },
  ],
};
