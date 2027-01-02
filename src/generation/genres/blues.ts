import type { DegreeChord, GenreProfile } from '../genreProfile';
import { e, eighth, h, hr, q, qd, qr, quarter, t } from './notation';

/** 藍調的 I、IV、V 都是屬七和弦。 */
const I: DegreeChord = { degree: 1, quality: 'dominant7' };
const IV: DegreeChord = { degree: 4, quality: 'dominant7' };
const V: DegreeChord = { degree: 5, quality: 'dominant7' };

export const blues: GenreProfile = {
  feel: 'swing',
  barCounts: [12],
  progressions: [[I, I, I, I, IV, IV, I, I, V, IV, I, V]],
  chordColors: ['seventh'],
  scale: [0, 3, 5, 7, 10], // 小調五聲
  passingTones: [6], // b5，與上面合起來就是藍調音階；停在這個音上會像彈錯
  chordToneBeats: [0],
  rhythms: {
    beginner: {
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
    // 三連音只放在第 1、3 拍：第 2、4 拍的後半有搖擺鈸，兩者差一點點，聽起來會像沒對齊
    intermediate: {
      phrase: [
        [t, t, t, q, e, e, q],
        [t, t, t, q, q, qr],
        [e, e, q, t, t, t, q],
        [qr, e, e, t, t, t, q],
        [t, t, t, e, e, h],
        [qd, e, t, t, t, q],
        [e, q, e, q, qr],
        [e, q, e, t, t, t, q],
      ],
      ending: [[h, hr], [q, q, hr], [t, t, t, q, hr], [e, q, e, hr], [t, t, t, q, h]],
    },
  },
  accompaniments: {
    strum: {
      strum: [quarter, quarter, quarter, quarter],
      // 搖擺鈸敲「1、2 &、3、4 &」
      drums: [
        { pieces: ['kick', 'ride'], value: quarter },
        { pieces: ['snare', 'ride'], value: eighth },
        { pieces: ['ride'], value: eighth },
        { pieces: ['kick', 'ride'], value: quarter },
        { pieces: ['snare', 'ride'], value: eighth },
        { pieces: ['ride'], value: eighth },
      ],
    },
  },
};
