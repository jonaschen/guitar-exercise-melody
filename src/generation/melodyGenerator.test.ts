import { describe, expect, it } from 'vitest';
import { POSITION_FRETS } from '../domain/exercise';
import type { NoteValue } from '../domain/time';
import type { RhythmStep } from './genreProfile';
import { generateMelody } from './melodyGenerator';
import { seededRandom } from './random';

const plain = (base: NoteValue['base']): NoteValue => ({ base, dotted: false, triplet: false });
const e: RhythmStep = { value: plain(8), rest: false };
const q: RhythmStep = { value: plain(4), rest: false };
const qr: RhythmStep = { value: plain(4), rest: true };

describe('generateMelody：經過音', () => {
  it('後面馬上接音符才用，接休止就不用', () => {
    const FLAT_FIFTH = 10; // E 調的 Bb
    const usedAt = new Set<number>();
    for (let seed = 0; seed < 300; seed++) {
      const melody = generateMelody(
        {
          key: 'E',
          scale: [0, 3, 5, 7, 10],
          passingTones: [6],
          chords: [{ root: 'E', quality: 'dominant7' }],
          rhythm: [[e, e, qr, e, e, q]],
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
