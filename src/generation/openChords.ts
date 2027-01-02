import type { Voicing } from '../domain/fretboard';
import type { Chord } from '../domain/harmony';

/** 一個和弦與它在指板上的按法。 */
export interface ChordShape {
  chord: Chord;
  voicing: Voicing;
}

/** 初階的開放按法庫（設計規劃 5.4）。 */
export const OPEN_CHORDS: readonly ChordShape[] = [
  { chord: { root: 'G', quality: 'major' }, voicing: { 6: 3, 5: 2, 4: 0, 3: 0, 2: 0, 1: 3 } },
  { chord: { root: 'C', quality: 'major' }, voicing: { 6: null, 5: 3, 4: 2, 3: 0, 2: 1, 1: 0 } },
  { chord: { root: 'D', quality: 'major' }, voicing: { 6: null, 5: null, 4: 0, 3: 2, 2: 3, 1: 2 } },
  { chord: { root: 'A', quality: 'major' }, voicing: { 6: null, 5: 0, 4: 2, 3: 2, 2: 2, 1: 0 } },
  { chord: { root: 'E', quality: 'major' }, voicing: { 6: 0, 5: 2, 4: 2, 3: 1, 2: 0, 1: 0 } },
  { chord: { root: 'E', quality: 'minor' }, voicing: { 6: 0, 5: 2, 4: 2, 3: 0, 2: 0, 1: 0 } },
  { chord: { root: 'E', quality: 'dominant7' }, voicing: { 6: 0, 5: 2, 4: 0, 3: 1, 2: 0, 1: 0 } },
  { chord: { root: 'A', quality: 'dominant7' }, voicing: { 6: null, 5: 0, 4: 2, 3: 0, 2: 2, 1: 0 } },
  { chord: { root: 'B', quality: 'dominant7' }, voicing: { 6: null, 5: 2, 4: 1, 3: 2, 2: 0, 1: 2 } },
  { chord: { root: 'D', quality: 'dominant7' }, voicing: { 6: null, 5: null, 4: 0, 3: 2, 2: 1, 1: 2 } },
  { chord: { root: 'G', quality: 'dominant7' }, voicing: { 6: 3, 5: 2, 4: 0, 3: 0, 2: 0, 1: 1 } },
  { chord: { root: 'D', quality: 'minor7' }, voicing: { 6: null, 5: null, 4: 0, 3: 2, 2: 1, 1: 1 } },
  { chord: { root: 'A', quality: 'minor7' }, voicing: { 6: null, 5: 0, 4: 2, 3: 0, 2: 1, 1: 0 } },
  { chord: { root: 'E', quality: 'minor7' }, voicing: { 6: 0, 5: 2, 4: 2, 3: 0, 2: 3, 1: 0 } },
  { chord: { root: 'C', quality: 'major7' }, voicing: { 6: null, 5: 3, 4: 2, 3: 0, 2: 0, 1: 0 } },
  { chord: { root: 'G', quality: 'major7' }, voicing: { 6: 3, 5: 2, 4: 0, 3: 0, 2: 0, 1: 2 } },
  { chord: { root: 'D', quality: 'major7' }, voicing: { 6: null, 5: null, 4: 0, 3: 2, 2: 2, 1: 2 } },
  { chord: { root: 'F', quality: 'major7' }, voicing: { 6: null, 5: null, 4: 3, 3: 2, 2: 1, 1: 0 } },
  { chord: { root: 'A', quality: 'major7' }, voicing: { 6: null, 5: 0, 4: 2, 3: 1, 2: 2, 1: 0 } },
  { chord: { root: 'G', quality: 'add9' }, voicing: { 6: 3, 5: null, 4: 0, 3: 2, 2: 0, 1: 3 } },
  { chord: { root: 'C', quality: 'add9' }, voicing: { 6: null, 5: 3, 4: 2, 3: 0, 2: 3, 1: 0 } },
  { chord: { root: 'F', quality: 'add9' }, voicing: { 6: null, 5: null, 4: 3, 3: 2, 2: 1, 1: 3 } },
  { chord: { root: 'A', quality: 'add9' }, voicing: { 6: null, 5: 0, 4: 2, 3: 4, 2: 2, 1: 0 } },
  { chord: { root: 'B', quality: 'minor7' }, voicing: { 6: null, 5: 2, 4: 0, 3: 2, 2: 0, 1: 2 } },
  { chord: { root: 'F#', quality: 'minor7' }, voicing: { 6: 2, 5: null, 4: 2, 3: 2, 2: 2, 1: 0 } },
];
