import type { DegreeChord, GenreProfile } from '../genreProfile';
import { e, ed, h, half, q, qd, qr, quarter, s, w } from './notation';

const I: DegreeChord = { degree: 1, quality: 'major' };
const IV: DegreeChord = { degree: 4, quality: 'major' };
const V: DegreeChord = { degree: 5, quality: 'major' };
const vi: DegreeChord = { degree: 6, quality: 'minor' };

export const pop: GenreProfile = {
  feel: 'straight',
  barCounts: [4, 8, 16, 32],
  progressions: [
    [I, V, vi, IV],
    [I, IV, V, I],
  ],
  bridge: [IV, I, IV, V],
  chordColors: ['triad', 'seventh', 'added'],
  scale: [0, 2, 4, 7, 9], // 大調五聲
  passingTones: [],
  chordToneBeats: [0],
  rhythms: {
    beginner: {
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
    // 十六分音符每次只有一兩拍，其餘留給四分與八分音符
    intermediate: {
      phrase: [
        [s, s, s, s, q, e, e, q],
        [q, s, s, s, s, q, q],
        [e, s, s, q, e, s, s, q],
        [s, s, e, q, s, s, e, q],
        [ed, s, q, e, q, e],
        [e, q, e, q, q],
        [e, q, e, s, s, s, s, q],
        [s, s, e, q, e, q, e],
        [qd, e, e, q, e],
      ],
      ending: [[h, h], [e, q, e, h], [s, s, s, s, q, h], [qd, e, h], [q, e, e, h]],
    },
  },
  accompaniments: {
    // 低音在第 1、3 拍，其餘在上面三條弦來回，是流行歌最常見的分解和弦
    arpeggio: {
      pluck: ['bass', 3, 2, 1, 'altBass', 3, 2, 3],
      // 小鼓太搶，改成輕踩的踏鈸
      drums: [
        { pieces: ['kick'], value: quarter },
        { pieces: ['hihat'], value: quarter },
        { pieces: ['kick'], value: quarter },
        { pieces: ['hihat'], value: quarter },
      ],
    },
    strum: {
      strum: [half, half],
      drums: [
        { pieces: ['kick'], value: quarter },
        { pieces: ['snare'], value: quarter },
        { pieces: ['kick'], value: quarter },
        { pieces: ['snare'], value: quarter },
      ],
    },
  },
};
