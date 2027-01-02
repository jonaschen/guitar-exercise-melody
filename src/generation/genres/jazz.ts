import { TICKS_PER_QUARTER } from '../../domain/time';
import type { DegreeChord, GenreProfile } from '../genreProfile';
import { e, eighth, h, hr, q, qd, qr, quarter, t } from './notation';

const ii: DegreeChord = { degree: 2, quality: 'minor7' };
const V: DegreeChord = { degree: 5, quality: 'dominant7' };
const I: DegreeChord = { degree: 1, quality: 'major7' };

export const jazz: GenreProfile = {
  feel: 'swing',
  barCounts: [4, 8, 16, 32],
  progressions: [[ii, V, I, I]],
  bridge: [ii, ii, V, V], // 每個和弦拉長成兩小節
  chordColors: ['seventh'],
  scale: [0, 2, 4, 5, 7, 9, 11], // 大調音階
  passingTones: [],
  chordToneBeats: [0, 2 * TICKS_PER_QUARTER], // 第 1、3 拍踩在和弦音上，旋律才聽得出和弦在換
  rhythms: {
    beginner: {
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
    // 三連音只放在第 1、3 拍，原因和藍調相同
    intermediate: {
      phrase: [
        [t, t, t, e, e, q, q],
        [t, t, t, e, e, e, e, q],
        [e, e, e, e, t, t, t, q],
        [q, e, e, t, t, t, q],
        [qr, e, e, t, t, t, q],
        [e, q, e, e, e, q],
        [e, q, e, t, t, t, q],
        [e, e, e, e, e, q, e],
        [qd, e, e, e, q],
      ],
      ending: [[h, hr], [e, q, e, h], [t, t, t, q, h], [qd, e, h], [q, e, e, h]],
    },
  },
  accompaniments: {
    strum: {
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
    },
  },
};
