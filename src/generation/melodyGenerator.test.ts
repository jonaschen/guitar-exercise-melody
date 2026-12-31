import { describe, expect, it } from 'vitest';
import { POSITION_FRETS } from '../domain/exercise';
import type { NoteValue } from '../domain/time';
import type { RhythmStep } from './genreProfile';
import { generateMelody } from './melodyGenerator';
import { seededRandom } from '../domain/random';

const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });
const e: RhythmStep = { value: plain(8), rest: false };
const q: RhythmStep = { value: plain(4), rest: false };
const qr: RhythmStep = { value: plain(4), rest: true };

describe('generateMelody：只用和弦音的位置', () => {
  it('列出的位置只用和弦音，其他位置也用得到音階', () => {
    const outside = new Set<number>();
    for (let seed = 0; seed < 300; seed++) {
      const melody = generateMelody(
        {
          key: 'C',
          scale: [0, 2, 4, 5, 7, 9, 11],
          passingTones: [],
          chordToneBeats: [0, 1920],
          chords: [{ root: 'C', quality: 'major7' }, { root: 'C', quality: 'major7' }],
          rhythm: [[q, q, q, q], [q, q, q, q]],
          form: [{ rhythm: 'a' }, { rhythm: 'b' }],
          frets: POSITION_FRETS.open,
          maxLeap: 7,
        },
        seededRandom(seed),
      );
      melody?.[0]!.forEach((pitch, index) => {
        if (pitch !== null && [2, 5, 9].includes(pitch % 12)) outside.add(index);
      });
    }
    expect([...outside].sort()).toEqual([1, 3]);
  });
});

describe('generateMelody：經過音', () => {
  it('後面馬上接音符才用，接休止就不用', () => {
    const FLAT_FIFTH = 10; // E 調的 Bb
    const E7 = { root: 'E', quality: 'dominant7' } as const;
    const usedAt = new Set<number>();
    for (let seed = 0; seed < 300; seed++) {
      const melody = generateMelody(
        {
          key: 'E',
          scale: [0, 3, 5, 7, 10],
          passingTones: [6],
          chordToneBeats: [0],
          chords: [E7, E7],
          rhythm: [[e, e, qr, e, e, q], [q, q, q, q]], // 第二小節讓最後一個音離開測試範圍
          form: [{ rhythm: 'a' }, { rhythm: 'b' }],
          frets: POSITION_FRETS.open,
          maxLeap: 7,
        },
        seededRandom(seed),
      );
      melody?.[0]!.forEach((pitch, index) => {
        if (pitch !== null && pitch % 12 === FLAT_FIFTH) usedAt.add(index);
      });
    }
    expect([...usedAt]).toEqual([4]);
  });
});
